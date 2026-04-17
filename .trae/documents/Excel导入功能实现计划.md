# Excel导入功能实现计划

## 需求概述

添加通过导入Excel文件创建数据表的功能，自动解析Excel表头作为字段，数据行作为记录。

## 功能设计

### Excel文件格式要求

```
| 名称(必填) | 状态     | IP地址      | 备注        |
|-----------|----------|-------------|-------------|
| 服务器1   | 运行中   | 192.168.1.1 | 主服务器    |
| 服务器2   | 维护中   | 192.168.1.2 | 备用服务器  |
| 服务器3   | 已停止   | 192.168.1.3 | 测试服务器  |
```

- **第一行**: 表头作为字段名称
- **后续行**: 数据记录
- **自动推断字段类型**: 根据数据内容推断（文本/数字/日期等）

### 字段类型推断规则

| 数据特征 | 推断类型 |
|---------|---------|
| 纯数字 | number |
| 日期格式 (YYYY-MM-DD) | date |
| 日期时间格式 | datetime |
| 布尔值 (是/否/true/false) | checkbox |
| URL格式 | url |
| 邮箱格式 | email |
| 其他 | text |

## 实现步骤

### 步骤1: 后端依赖安装

**文件**: `backend/requirements.txt`

添加依赖:
```
openpyxl==3.1.2
```

### 步骤2: 后端API实现

**文件**: `backend/routers/cmdb.py`

添加Excel导入API:

```python
@router.post("/tables/import-excel")
async def import_table_from_excel(
    file: UploadFile = File(...),
    table_name: str = Form(...),
    group_name: str = Form(default="默认分组"),
    db: Session = Depends(get_db)
):
    """从Excel导入创建数据表"""
    # 1. 读取Excel文件
    # 2. 解析表头作为字段
    # 3. 推断字段类型
    # 4. 创建数据表和字段
    # 5. 导入数据记录
    # 6. 返回创建结果
```

### 步骤3: 前端API扩展

**文件**: `src/lib/api.ts`

添加导入方法:
```typescript
importTableFromExcel: (formData: FormData) => 
  api.post<CMDBTable>('/cmdb/tables/import-excel', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
```

### 步骤4: 前端UI实现

**文件**: `src/app/page.tsx`

添加导入功能:
1. 导入按钮（在创建数据表按钮旁边）
2. 导入对话框
3. 文件上传组件
4. 表名输入
5. 分组选择
6. 预览功能（可选）
7. 导入进度显示

## 详细实现方案

### 后端实现

#### 1. Excel解析函数

```python
def parse_excel_file(file_content: bytes) -> tuple[list[str], list[list[Any]]]:
    """解析Excel文件，返回表头和数据行"""
    import openpyxl
    from io import BytesIO
    
    workbook = openpyxl.load_workbook(BytesIO(file_content))
    sheet = workbook.active
    
    # 获取表头
    headers = [cell.value for cell in sheet[1] if cell.value]
    
    # 获取数据行
    rows = []
    for row in sheet.iter_rows(min_row=2, values_only=True):
        if any(cell is not None for cell in row):
            rows.append(list(row[:len(headers)]))
    
    return headers, rows
```

#### 2. 字段类型推断函数

```python
def infer_field_type(values: list[Any]) -> str:
    """根据数据值推断字段类型"""
    import re
    from datetime import datetime
    
    # 过滤空值
    non_empty = [v for v in values if v is not None and str(v).strip()]
    if not non_empty:
        return 'text'
    
    # 检查是否为数字
    try:
        [float(str(v)) for v in non_empty]
        return 'number'
    except:
        pass
    
    # 检查是否为日期
    date_patterns = [
        r'^\d{4}-\d{2}-\d{2}$',
        r'^\d{4}/\d{2}/\d{2}$',
        r'^\d{2}-\d{2}-\d{4}$',
    ]
    if all(any(re.match(p, str(v)) for p in date_patterns) for v in non_empty):
        return 'date'
    
    # 检查是否为URL
    if all(re.match(r'^https?://', str(v)) for v in non_empty):
        return 'url'
    
    # 检查是否为邮箱
    if all(re.match(r'^[\w\.-]+@[\w\.-]+\.\w+$', str(v)) for v in non_empty):
        return 'email'
    
    # 检查是否为布尔值
    bool_values = {'是', '否', 'true', 'false', 'yes', 'no', '1', '0'}
    if all(str(v).lower() in bool_values for v in non_empty):
        return 'checkbox'
    
    return 'text'
```

#### 3. 导入API完整实现

```python
@router.post("/tables/import-excel", response_model=TableWithFields)
async def import_table_from_excel(
    file: UploadFile = File(...),
    table_name: str = Form(...),
    group_name: str = Form(default="默认分组"),
    db: Session = Depends(get_db)
):
    """从Excel导入创建数据表"""
    # 验证文件类型
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(status_code=400, detail="只支持Excel文件(.xlsx, .xls)")
    
    # 读取文件内容
    content = await file.read()
    headers, rows = parse_excel_file(content)
    
    if not headers:
        raise HTTPException(status_code=400, detail="Excel文件没有表头")
    
    # 创建数据表
    db_table = CMDBTable(
        name=table_name,
        icon='table',
        description=f'从Excel导入: {file.filename}',
        group_name=group_name
    )
    db.add(db_table)
    db.flush()
    
    # 推断并创建字段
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
    
    # 导入数据记录
    for row in rows:
        record_data = {}
        for i, field in enumerate(db_table.fields):
            if i < len(row):
                value = row[i]
                # 转换数据类型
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
```

### 前端实现

#### 1. 导入对话框组件

```tsx
{/* 导入Excel对话框 */}
<Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
  <DialogContent className="max-w-md">
    <DialogHeader>
      <DialogTitle>从Excel导入数据表</DialogTitle>
    </DialogHeader>
    <div className="space-y-4 py-4">
      <div className="space-y-2">
        <Label>Excel文件 *</Label>
        <Input
          type="file"
          accept=".xlsx,.xls"
          onChange={(e) => setImportFile(e.target.files?.[0] || null)}
        />
        <p className="text-xs text-muted-foreground">
          支持 .xlsx 和 .xls 格式，第一行为表头
        </p>
      </div>
      
      <div className="space-y-2">
        <Label>数据表名称 *</Label>
        <Input
          value={importForm.table_name}
          onChange={(e) => setImportForm({ ...importForm, table_name: e.target.value })}
          placeholder="输入数据表名称"
        />
      </div>
      
      <div className="space-y-2">
        <Label>所属分组</Label>
        <Select 
          value={importForm.group_name} 
          onValueChange={(v) => setImportForm({ ...importForm, group_name: v })}
        >
          <SelectTrigger>
            <SelectValue placeholder="选择分组" />
          </SelectTrigger>
          <SelectContent>
            {groups.map((group) => (
              <SelectItem key={group} value={group}>{group}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
    <DialogFooter>
      <Button variant="outline" onClick={() => setImportDialogOpen(false)}>取消</Button>
      <Button onClick={handleImportExcel} disabled={!importFile || !importForm.table_name}>
        导入
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
```

#### 2. 导入处理函数

```tsx
const handleImportExcel = async () => {
  if (!importFile || !importForm.table_name) return;
  
  const formData = new FormData();
  formData.append('file', importFile);
  formData.append('table_name', importForm.table_name);
  formData.append('group_name', importForm.group_name);
  
  try {
    await cmdbApi.importTableFromExcel(formData);
    fetchTables();
    setImportDialogOpen(false);
    setImportFile(null);
    setImportForm({ table_name: '', group_name: '根目录' });
  } catch (error: any) {
    alert(error.response?.data?.detail || '导入失败');
  }
};
```

## 文件修改清单

| 文件 | 修改内容 |
|------|---------|
| `backend/requirements.txt` | 添加 openpyxl 依赖 |
| `backend/routers/cmdb.py` | 添加 Excel 导入 API |
| `src/lib/api.ts` | 添加 importTableFromExcel 方法 |
| `src/app/page.tsx` | 添加导入按钮和对话框 |

## 验收标准

- [ ] 可以选择并上传Excel文件
- [ ] 自动解析表头作为字段名称
- [ ] 自动推断字段类型
- [ ] 创建数据表成功
- [ ] 数据记录正确导入
- [ ] 错误处理完善（文件格式、空文件等）
- [ ] TypeScript类型检查通过

## 注意事项

1. **文件大小限制**: 建议限制上传文件大小（如10MB）
2. **数据验证**: 验证Excel数据格式
3. **错误处理**: 提供清晰的错误提示
4. **性能优化**: 大数据量时考虑分批导入
