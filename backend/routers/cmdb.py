from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from typing import List, Any
import json
from datetime import datetime
import traceback
import re
from io import BytesIO

from database import get_db
from models import CMDBTable, CMDBField, CMDBRecord, ChangeLog, CustomFunction
from schemas import (
    TableCreate, TableUpdate, TableResponse, TableWithFields, TableSummary,
    FieldCreate, FieldUpdate, FieldResponse,
    RecordCreate, RecordUpdate, RecordResponse, RecordDetail,
    ChangeLogResponse, RelationOption
)

router = APIRouter(prefix="/api/cmdb", tags=["cmdb"])

# 安全的执行环境
SAFE_BUILTINS = {
    'print': print,
    'len': len,
    'str': str,
    'int': int,
    'float': float,
    'bool': bool,
    'list': list,
    'dict': dict,
    'set': set,
    'tuple': tuple,
    'range': range,
    'enumerate': enumerate,
    'zip': zip,
    'map': map,
    'filter': filter,
    'sorted': sorted,
    'reversed': reversed,
    'sum': sum,
    'min': min,
    'max': max,
    'abs': abs,
    'round': round,
    'isinstance': isinstance,
    'type': type,
    'hasattr': hasattr,
    'getattr': getattr,
    'setattr': setattr,
    '__import__': __import__,
}

def compute_function_field(func, record_data: dict, all_records: list = None) -> str:
    """计算函数字段的值"""
    if not func or not func.is_active:
        return "函数未启用"
    
    try:
        # 准备执行环境
        execution_context = {
            '__builtins__': SAFE_BUILTINS,
            'record': record_data,
            'records': all_records or [],
            'datetime': datetime,
        }
        
        exec(func.code, execution_context)
        result = execution_context.get('result', None)
        return str(result) if result is not None else ""
    except Exception as e:
        return f"计算错误: {str(e)}"

def parse_excel_file(file_content: bytes) -> tuple:
    """解析Excel文件，返回表头和数据行，处理合并单元格"""
    import openpyxl
    
    workbook = openpyxl.load_workbook(BytesIO(file_content))
    sheet = workbook.active
    
    # 收集合并单元格信息：构建坐标到值的映射
    merged_values = {}
    for merged_range in sheet.merged_cells.ranges:
        min_col, min_row, max_col, max_row = merged_range.min_col, merged_range.min_row, merged_range.max_col, merged_range.max_row
        # 获取合并区域左上角的值
        cell_value = sheet.cell(row=min_row, column=min_col).value
        # 记录合并区域的所有坐标对应的值
        for row in range(min_row, max_row + 1):
            for col in range(min_col, max_col + 1):
                merged_values[(row, col)] = cell_value
    
    # 读取表头
    headers = []
    for col_idx, cell in enumerate(sheet[1], 1):
        if cell.value:
            headers.append(cell.value)
        elif (1, col_idx) in merged_values:
            headers.append(merged_values[(1, col_idx)])
    
    # 读取数据行
    rows = []
    for row_idx, row in enumerate(sheet.iter_rows(min_row=2), 2):
        row_data = []
        for col_idx, cell in enumerate(row, 1):
            if cell.value is not None:
                row_data.append(cell.value)
            elif (row_idx, col_idx) in merged_values:
                row_data.append(merged_values[(row_idx, col_idx)])
            else:
                row_data.append(None)
        
        if any(cell is not None for cell in row_data):
            rows.append(row_data[:len(headers)])
    
    return headers, rows

def infer_field_type(values: list) -> str:
    """根据数据值推断字段类型"""
    non_empty = [v for v in values if v is not None and str(v).strip()]
    if not non_empty:
        return 'text'
    
    try:
        [float(str(v)) for v in non_empty]
        return 'number'
    except:
        pass
    
    date_patterns = [
        r'^\d{4}-\d{2}-\d{2}$',
        r'^\d{4}/\d{2}/\d{2}$',
        r'^\d{2}-\d{2}-\d{4}$',
    ]
    if all(any(re.match(p, str(v)) for p in date_patterns) for v in non_empty):
        return 'date'
    
    if all(re.match(r'^https?://', str(v)) for v in non_empty):
        return 'url'
    
    if all(re.match(r'^[\w\.-]+@[\w\.-]+\.\w+$', str(v)) for v in non_empty):
        return 'email'
    
    bool_values = {'是', '否', 'true', 'false', 'yes', 'no', '1', '0'}
    if all(str(v).lower() in bool_values for v in non_empty):
        return 'checkbox'
    
    return 'text'

# ==================== 数据表管理 ====================
@router.get("/tables", response_model=List[TableWithFields])
def get_tables(db: Session = Depends(get_db)):
    """获取所有数据表"""
    tables = db.query(CMDBTable).order_by(CMDBTable.order).all()
    return tables

@router.get("/tables/summary", response_model=List[TableSummary])
def get_tables_summary(db: Session = Depends(get_db)):
    """获取数据表摘要（含记录数）"""
    tables = db.query(CMDBTable).order_by(CMDBTable.order).all()
    result = []
    for table in tables:
        count = db.query(CMDBRecord).filter(CMDBRecord.table_id == table.id).count()
        result.append(TableSummary(
            id=table.id,
            name=table.name,
            icon=table.icon,
            group_name=table.group_name or "默认分组",
            record_count=count
        ))
    return result

@router.get("/tables/{table_id}", response_model=TableWithFields)
def get_table(table_id: int, db: Session = Depends(get_db)):
    """获取数据表详情"""
    table = db.query(CMDBTable).filter(CMDBTable.id == table_id).first()
    if not table:
        raise HTTPException(status_code=404, detail="数据表不存在")
    return table

@router.post("/tables", response_model=TableWithFields)
def create_table(table_data: TableCreate, db: Session = Depends(get_db)):
    """创建数据表"""
    # 创建表
    db_table = CMDBTable(
        name=table_data.name,
        icon=table_data.icon,
        description=table_data.description,
        group_name=table_data.group_name,
        order=table_data.order
    )
    db.add(db_table)
    db.flush()  # 获取ID
    
    # 创建字段
    for i, field in enumerate(table_data.fields):
        db_field = CMDBField(
            table_id=db_table.id,
            name=field.name,
            field_type=field.field_type,
            options=field.options,
            relation_table_id=field.relation_table_id,
            is_required=field.is_required,
            is_unique=field.is_unique,
            default_value=field.default_value,
            order=i
        )
        db.add(db_field)
    
    db.commit()
    db.refresh(db_table)
    return db_table

@router.post("/tables/import-excel", response_model=TableWithFields)
async def import_table_from_excel(
    file: UploadFile = File(...),
    table_name: str = Form(...),
    group_name: str = Form(default=""),
    db: Session = Depends(get_db)
):
    """从Excel导入创建数据表"""
    try:
        if not file.filename or not file.filename.endswith(('.xlsx', '.xls')):
            raise HTTPException(status_code=400, detail="只支持Excel文件(.xlsx, .xls)")
        
        content = await file.read()
        if not content:
            raise HTTPException(status_code=400, detail="文件内容为空")
        
        headers, rows = parse_excel_file(content)
        
        if not headers:
            raise HTTPException(status_code=400, detail="Excel文件没有表头")
        
        db_table = CMDBTable(
            name=table_name,
            icon='table',
            description=f'从Excel导入: {file.filename}',
            group_name=group_name
        )
        db.add(db_table)
        db.flush()
        
        for i, header in enumerate(headers):
            column_values = [row[i] if i < len(row) else None for row in rows]
            field_type = infer_field_type(column_values)
            
            db_field = CMDBField(
                table_id=db_table.id,
                name=str(header),
                field_type=field_type,
                order=i
            )
            db.add(db_field)
        
        db.flush()
        
        for row in rows:
            record_data = {}
            for i, field in enumerate(db_table.fields):
                if i < len(row):
                    value = row[i]
                    if field.field_type == 'number' and value is not None:
                        try:
                            value = float(str(value))
                        except:
                            value = None
                    elif field.field_type == 'checkbox' and value is not None:
                        value = str(value).lower() in ['是', 'true', 'yes', '1']
                    
                    record_data[str(field.id)] = value
            
            db_record = CMDBRecord(
                table_id=db_table.id,
                data=record_data
            )
            db.add(db_record)
        
        db.commit()
        db.refresh(db_table)
        return db_table
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        print(f"导入Excel失败: {str(e)}")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"导入失败: {str(e)}")

@router.put("/tables/{table_id}", response_model=TableResponse)
def update_table(table_id: int, table_data: TableUpdate, db: Session = Depends(get_db)):
    """更新数据表"""
    db_table = db.query(CMDBTable).filter(CMDBTable.id == table_id).first()
    if not db_table:
        raise HTTPException(status_code=404, detail="数据表不存在")
    
    for key, value in table_data.model_dump(exclude_unset=True).items():
        setattr(db_table, key, value)
    
    db.commit()
    db.refresh(db_table)
    return db_table

@router.delete("/tables/{table_id}")
def delete_table(table_id: int, db: Session = Depends(get_db)):
    """删除数据表"""
    db_table = db.query(CMDBTable).filter(CMDBTable.id == table_id).first()
    if not db_table:
        raise HTTPException(status_code=404, detail="数据表不存在")
    
    db.delete(db_table)
    db.commit()
    return {"message": "删除成功"}

# ==================== 字段管理 ====================
@router.get("/tables/{table_id}/fields", response_model=List[FieldResponse])
def get_fields(table_id: int, db: Session = Depends(get_db)):
    """获取表的所有字段"""
    fields = db.query(CMDBField).filter(
        CMDBField.table_id == table_id
    ).order_by(CMDBField.order).all()
    return fields

@router.post("/tables/{table_id}/fields", response_model=FieldResponse)
def create_field(table_id: int, field_data: FieldCreate, db: Session = Depends(get_db)):
    """创建字段"""
    # 检查表是否存在
    table = db.query(CMDBTable).filter(CMDBTable.id == table_id).first()
    if not table:
        raise HTTPException(status_code=404, detail="数据表不存在")
    
    # 如果是关联字段，检查关联表是否存在
    if field_data.relation_table_id:
        relation_table = db.query(CMDBTable).filter(CMDBTable.id == field_data.relation_table_id).first()
        if not relation_table:
            raise HTTPException(status_code=400, detail="关联的数据表不存在")
    
    # 如果是函数字段，检查函数是否存在
    if field_data.field_type == "function" and field_data.function_id:
        func = db.query(CustomFunction).filter(CustomFunction.id == field_data.function_id).first()
        if not func:
            raise HTTPException(status_code=400, detail="关联的函数不存在")
    
    # 获取最大排序
    max_order = db.query(CMDBField).filter(CMDBField.table_id == table_id).count()
    
    db_field = CMDBField(
        table_id=table_id,
        name=field_data.name,
        field_type=field_data.field_type,
        options=field_data.options,
        relation_table_id=field_data.relation_table_id,
        function_id=field_data.function_id,
        is_required=field_data.is_required,
        is_unique=field_data.is_unique,
        default_value=field_data.default_value,
        order=field_data.order or max_order
    )
    db.add(db_field)
    db.commit()
    db.refresh(db_field)
    return db_field

@router.put("/fields/{field_id}", response_model=FieldResponse)
def update_field(field_id: int, field_data: FieldUpdate, db: Session = Depends(get_db)):
    """更新字段"""
    db_field = db.query(CMDBField).filter(CMDBField.id == field_id).first()
    if not db_field:
        raise HTTPException(status_code=404, detail="字段不存在")
    
    for key, value in field_data.model_dump(exclude_unset=True).items():
        setattr(db_field, key, value)
    
    db.commit()
    db.refresh(db_field)
    return db_field

@router.delete("/fields/{field_id}")
def delete_field(field_id: int, db: Session = Depends(get_db)):
    """删除字段"""
    db_field = db.query(CMDBField).filter(CMDBField.id == field_id).first()
    if not db_field:
        raise HTTPException(status_code=404, detail="字段不存在")
    
    db.delete(db_field)
    db.commit()
    return {"message": "删除成功"}

@router.put("/fields/reorder")
def reorder_fields(field_orders: List[dict], db: Session = Depends(get_db)):
    """重新排序字段"""
    for item in field_orders:
        db_field = db.query(CMDBField).filter(CMDBField.id == item["id"]).first()
        if db_field:
            db_field.order = item["order"]
    db.commit()
    return {"message": "排序已更新"}

# ==================== 记录管理 ====================
@router.get("/tables/{table_id}/records", response_model=List[RecordResponse])
def get_records(table_id: int, skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    """获取表的所有记录"""
    records = db.query(CMDBRecord).filter(
        CMDBRecord.table_id == table_id
    ).order_by(CMDBRecord.updated_at.desc()).offset(skip).limit(limit).all()
    return records

@router.get("/records/{record_id}", response_model=RecordDetail)
def get_record(record_id: int, db: Session = Depends(get_db)):
    """获取记录详情"""
    record = db.query(CMDBRecord).filter(CMDBRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="记录不存在")
    
    # 获取字段定义
    fields = db.query(CMDBField).filter(CMDBField.table_id == record.table_id).all()
    
    # 获取同表所有记录（用于函数计算）
    all_records = db.query(CMDBRecord).filter(CMDBRecord.table_id == record.table_id).all()
    all_records_data = [{
        'id': r.id,
        'table_id': r.table_id,
        'data': r.data or {},
    } for r in all_records]
    
    # 构建字段值字典
    field_values = {}
    for field in fields:
        value = record.data.get(str(field.id))
        # 如果是关联字段，获取关联记录的显示值
        if field.field_type == "relation" and field.relation_table_id and value:
            try:
                related_record = db.query(CMDBRecord).filter(CMDBRecord.id == int(value)).first()
                if related_record:
                    # 获取关联表的第一个字段作为显示标签
                    related_fields = db.query(CMDBField).filter(
                        CMDBField.table_id == field.relation_table_id
                    ).order_by(CMDBField.order).first()
                    if related_fields:
                        field_values[f"{field.id}_display"] = related_record.data.get(str(related_fields.id), "")
            except:
                pass
        # 如果是函数字段，计算值
        elif field.field_type == "function" and field.function_id:
            func = db.query(CustomFunction).filter(CustomFunction.id == field.function_id).first()
            if func:
                record_data = {
                    'id': record.id,
                    'table_id': record.table_id,
                    'data': record.data or {},
                }
                computed_value = compute_function_field(func, record_data, all_records_data)
                field_values[str(field.id)] = computed_value
                field_values[f"{field.id}_computed"] = True
                continue
        
        field_values[str(field.id)] = value
    
    return RecordDetail(
        id=record.id,
        table_id=record.table_id,
        data=record.data,
        created_at=record.created_at,
        updated_at=record.updated_at,
        field_values=field_values
    )

@router.post("/tables/{table_id}/records", response_model=RecordResponse)
def create_record(table_id: int, record_data: RecordCreate, db: Session = Depends(get_db)):
    """创建记录"""
    # 检查表是否存在
    table = db.query(CMDBTable).filter(CMDBTable.id == table_id).first()
    if not table:
        raise HTTPException(status_code=404, detail="数据表不存在")
    
    # 验证必填字段
    fields = db.query(CMDBField).filter(CMDBField.table_id == table_id).all()
    for field in fields:
        if field.is_required and str(field.id) not in record_data.data:
            raise HTTPException(status_code=400, detail=f"字段 '{field.name}' 为必填项")
    
    db_record = CMDBRecord(
        table_id=table_id,
        data=record_data.data
    )
    db.add(db_record)
    db.commit()
    db.refresh(db_record)
    
    # 记录创建日志
    log = ChangeLog(
        table_id=table_id,
        record_id=db_record.id,
        field_id=0,
        field_name="__created__",
        old_value=None,
        new_value="记录创建",
        change_reason="创建记录"
    )
    db.add(log)
    db.commit()
    
    return db_record

@router.put("/records/{record_id}", response_model=RecordResponse)
def update_record(record_id: int, record_data: RecordUpdate, db: Session = Depends(get_db)):
    """更新记录"""
    db_record = db.query(CMDBRecord).filter(CMDBRecord.id == record_id).first()
    if not db_record:
        raise HTTPException(status_code=404, detail="记录不存在")
    
    # 获取字段定义
    fields = db.query(CMDBField).filter(CMDBField.table_id == db_record.table_id).all()
    field_map = {str(f.id): f for f in fields}
    
    # 记录变更日志
    if record_data.data:
        for field_id, new_value in record_data.data.items():
            old_value = db_record.data.get(field_id)
            if old_value != new_value:
                field = field_map.get(field_id)
                field_name = field.name if field else field_id
                
                log = ChangeLog(
                    table_id=db_record.table_id,
                    record_id=db_record.id,
                    field_id=int(field_id) if field_id.isdigit() else 0,
                    field_name=field_name,
                    old_value=str(old_value) if old_value else None,
                    new_value=str(new_value) if new_value else None,
                    change_reason="更新记录"
                )
                db.add(log)
        
        db_record.data = {**db_record.data, **record_data.data}
    
    db.commit()
    db.refresh(db_record)
    return db_record

@router.delete("/records/{record_id}")
def delete_record(record_id: int, db: Session = Depends(get_db)):
    """删除记录"""
    db_record = db.query(CMDBRecord).filter(CMDBRecord.id == record_id).first()
    if not db_record:
        raise HTTPException(status_code=404, detail="记录不存在")
    
    db.delete(db_record)
    db.commit()
    return {"message": "删除成功"}

# ==================== 关联数据查询 ====================
@router.get("/tables/{table_id}/relation-options", response_model=List[RelationOption])
def get_relation_options(table_id: int, field_id: int = None, search: str = None, db: Session = Depends(get_db)):
    """获取关联字段的可选项"""
    table = db.query(CMDBTable).filter(CMDBTable.id == table_id).first()
    if not table:
        raise HTTPException(status_code=404, detail="数据表不存在")
    
    records = db.query(CMDBRecord).filter(CMDBRecord.table_id == table_id)
    
    if search:
        # 简单搜索：在所有字段值中查找
        records = records.all()
        filtered = []
        for r in records:
            for v in r.data.values():
                if search.lower() in str(v).lower():
                    filtered.append(r)
                    break
        records = filtered
    else:
        records = records.all()
    
    # 获取表的第一个字段作为显示标签
    first_field = db.query(CMDBField).filter(
        CMDBField.table_id == table_id
    ).order_by(CMDBField.order).first()
    
    result = []
    for record in records:
        label = ""
        if first_field:
            label = str(record.data.get(str(first_field.id), f"记录 #{record.id}"))
        else:
            label = f"记录 #{record.id}"
        
        result.append(RelationOption(
            id=record.id,
            label=label
        ))
    
    return result

# ==================== 变更历史 ====================
@router.get("/records/{record_id}/history", response_model=List[ChangeLogResponse])
def get_record_history(record_id: int, db: Session = Depends(get_db)):
    """获取记录变更历史"""
    logs = db.query(ChangeLog).filter(
        ChangeLog.record_id == record_id
    ).order_by(ChangeLog.changed_at.desc()).all()
    return logs
