from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import json
import traceback
from datetime import datetime

from database import get_db
from models import CustomFunction, CMDBTable, CMDBField, CMDBRecord, Alert
from schemas import (
    CustomFunctionCreate, CustomFunctionUpdate, CustomFunctionResponse,
    FunctionExecutionResult
)

router = APIRouter(prefix="/api/functions", tags=["functions"])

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
    'datetime': datetime,
}

@router.get("", response_model=List[CustomFunctionResponse])
def get_functions(db: Session = Depends(get_db)):
    """获取所有自定义函数"""
    return db.query(CustomFunction).all()

# 预置函数模板 - 必须在 /{function_id} 之前定义
@router.get("/templates")
def get_function_templates():
    """获取函数模板"""
    return [
        {
            "name": "字段计算 - 到期天数",
            "description": "计算日期字段距离今天还有多少天",
            "code": '''
# 字段计算函数 - 到期天数
# 计算记录中某个日期字段距离今天还有多少天

from datetime import datetime

date_field_id = '7'  # 修改为实际的日期字段ID

date_str = record.get('data', {}).get(date_field_id)
if date_str:
    try:
        expire_date = datetime.strptime(date_str, '%Y-%m-%d')
        days_left = (expire_date - datetime.now()).days
        result = days_left
    except:
        result = "日期格式错误"
else:
    result = "未设置日期"
''',
            "trigger_type": "manual"
        },
        {
            "name": "字段计算 - 组合名称",
            "description": "组合多个字段值生成名称",
            "code": '''
# 字段计算函数 - 组合名称
# 将多个字段值组合成一个名称

# 修改为实际的字段ID
field1 = record.get('data', {}).get('1', '')  # 例如：应用名
field2 = record.get('data', {}).get('2', '')  # 例如：环境

result = f"{field1}-{field2}" if field1 and field2 else field1 or field2 or "未命名"
''',
            "trigger_type": "manual"
        },
        {
            "name": "字段计算 - 统计计数",
            "description": "统计满足条件的记录数量",
            "code": '''
# 字段计算函数 - 统计计数
# 统计同表中满足条件的记录数量

field_id = '5'  # 要统计的字段ID
target_value = '运行中'  # 目标值

count = 0
for r in records:
    if r.get('data', {}).get(field_id) == target_value:
        count += 1

result = count
''',
            "trigger_type": "manual"
        },
        {
            "name": "到期检测",
            "description": "检测记录中的日期字段是否即将到期或已过期",
            "code": '''
# 到期检测函数
# 检测记录的某个日期字段是否即将到期或已过期

from datetime import datetime

date_field_id = '7'  # 修改为实际的日期字段ID（在表字段设置中查看）
warning_days = 7  # 提前多少天警告

for record in records:
    date_str = record['data'].get(date_field_id)
    if date_str:
        try:
            expire_date = datetime.strptime(date_str, '%Y-%m-%d')
            days_left = (expire_date - datetime.now()).days
            
            if days_left < 0:
                create_alert(record['id'], f"记录 #{record['id']} 已过期 {abs(days_left)} 天", 'error')
            elif days_left <= warning_days:
                create_alert(record['id'], f"记录 #{record['id']} 将在 {days_left} 天后到期", 'warning')
        except:
            pass

result = f"检测了 {len(records)} 条记录"
''',
            "trigger_type": "scheduled"
        },
        {
            "name": "字段统计",
            "description": "统计某个字段的值分布情况",
            "code": '''
# 字段统计函数
# 统计某个字段的值分布

field_id = '5'  # 修改为实际的字段ID
field_name = '状态'  # 字段名称（用于显示）

stats = {}
for record in records:
    value = record['data'].get(field_id, '未设置')
    stats[str(value)] = stats.get(str(value), 0) + 1

result = f"{field_name}统计:\\n" + "\\n".join([f"{k}: {v}条" for k, v in stats.items()])
''',
            "trigger_type": "manual"
        },
        {
            "name": "状态检查",
            "description": "检查记录状态并生成提醒",
            "code": '''
# 状态检查函数
# 检查记录状态并生成提醒

status_field_id = '5'  # 状态字段ID
warning_status = ['异常', '故障', '已停止']  # 需要警告的状态

for record in records:
    status = record['data'].get(status_field_id, '')
    
    if status in warning_status:
        # 获取第一条字段的值作为名称
        name = list(record['data'].values())[0] if record['data'] else f"记录#{record['id']}"
        create_alert(
            record['id'],
            f"{name} 状态异常: {status}",
            'error'
        )

result = f"检查完成，发现 {len(alerts)} 个异常"
''',
            "trigger_type": "manual"
        }
    ]

@router.get("/{function_id}", response_model=CustomFunctionResponse)
def get_function(function_id: int, db: Session = Depends(get_db)):
    """获取函数详情"""
    func = db.query(CustomFunction).filter(CustomFunction.id == function_id).first()
    if not func:
        raise HTTPException(status_code=404, detail="函数不存在")
    return func

@router.post("", response_model=CustomFunctionResponse)
def create_function(func_data: CustomFunctionCreate, db: Session = Depends(get_db)):
    """创建自定义函数"""
    if db.query(CustomFunction).filter(CustomFunction.name == func_data.name).first():
        raise HTTPException(status_code=400, detail="函数名称已存在")
    
    try:
        compile(func_data.code, '<string>', 'exec')
    except SyntaxError as e:
        raise HTTPException(status_code=400, detail=f"代码语法错误: {str(e)}")
    
    db_func = CustomFunction(**func_data.model_dump())
    db.add(db_func)
    db.commit()
    db.refresh(db_func)
    return db_func

@router.put("/{function_id}", response_model=CustomFunctionResponse)
def update_function(function_id: int, func_data: CustomFunctionUpdate, db: Session = Depends(get_db)):
    """更新函数"""
    db_func = db.query(CustomFunction).filter(CustomFunction.id == function_id).first()
    if not db_func:
        raise HTTPException(status_code=404, detail="函数不存在")
    
    if func_data.code:
        try:
            compile(func_data.code, '<string>', 'exec')
        except SyntaxError as e:
            raise HTTPException(status_code=400, detail=f"代码语法错误: {str(e)}")
    
    for key, value in func_data.model_dump(exclude_unset=True).items():
        setattr(db_func, key, value)
    
    db.commit()
    db.refresh(db_func)
    return db_func

@router.delete("/{function_id}")
def delete_function(function_id: int, db: Session = Depends(get_db)):
    """删除函数"""
    db_func = db.query(CustomFunction).filter(CustomFunction.id == function_id).first()
    if not db_func:
        raise HTTPException(status_code=404, detail="函数不存在")
    
    db.delete(db_func)
    db.commit()
    return {"message": "删除成功"}

@router.post("/{function_id}/execute", response_model=FunctionExecutionResult)
def execute_function(function_id: int, table_id: int = None, record_ids: List[int] = None, db: Session = Depends(get_db)):
    """执行函数"""
    func = db.query(CustomFunction).filter(CustomFunction.id == function_id).first()
    if not func:
        raise HTTPException(status_code=404, detail="函数不存在")
    
    if not func.is_active:
        raise HTTPException(status_code=400, detail="函数未启用")
    
    # 获取记录数据
    query = db.query(CMDBRecord)
    if table_id:
        query = query.filter(CMDBRecord.table_id == table_id)
    if record_ids:
        query = query.filter(CMDBRecord.id.in_(record_ids))
    
    records = query.all()
    
    # 准备执行环境
    alerts = []
    execution_context = {
        '__builtins__': SAFE_BUILTINS,
        'records': [{
            'id': r.id,
            'table_id': r.table_id,
            'data': r.data or {},
            'created_at': r.created_at.isoformat() if r.created_at else None,
            'updated_at': r.updated_at.isoformat() if r.updated_at else None,
        } for r in records],
        'db': db,
        'create_alert': lambda record_id, message, severity='info': alerts.append({
            'record_id': record_id,
            'message': message,
            'severity': severity
        }),
        'datetime': datetime,
    }
    
    try:
        exec(func.code, execution_context)
        result = execution_context.get('result', None)
        
        # 创建提醒记录
        for alert_data in alerts:
            record_id = alert_data.get('record_id')
            # 获取记录的table_id
            record = db.query(CMDBRecord).filter(CMDBRecord.id == record_id).first() if record_id else None
            alert = Alert(
                table_id=record.table_id if record else None,
                record_id=record_id,
                function_id=func.id,
                message=alert_data['message'],
                severity=alert_data.get('severity', 'info')
            )
            db.add(alert)
        
        if alerts:
            db.commit()
        
        return FunctionExecutionResult(
            success=True,
            result=result,
            alerts=alerts
        )
    except Exception as e:
        error_msg = f"{str(e)}\n{traceback.format_exc()}"
        return FunctionExecutionResult(
            success=False,
            error=error_msg
        )

@router.post("/execute-batch")
def execute_batch_functions(db: Session = Depends(get_db)):
    """批量执行所有定时函数"""
    functions = db.query(CustomFunction).filter(
        CustomFunction.is_active == 1,
        CustomFunction.trigger_type == 'scheduled'
    ).all()
    
    results = []
    for func in functions:
        result = execute_function(func.id, None, None, db)
        results.append({
            'function_id': func.id,
            'function_name': func.name,
            'result': result
        })
    
    return results
