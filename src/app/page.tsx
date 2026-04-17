'use client';

import { useState, useEffect, useCallback } from 'react';
import { Plus, Table2, Settings, Trash2, ChevronRight, Search, Edit2, History, X, Folder, FileUp, ChevronDown, Upload, File, XCircle, Eye, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cmdbApi, CMDBTable, CMDBField, CMDBRecord, TableSummary, FieldCreate, RelationOption, CustomFunction, functionApi } from '@/lib/api';
import MainLayout from '@/components/layout/main-layout';

// 字段类型配置
const FIELD_TYPES = [
  { value: 'text', label: '文本' },
  { value: 'number', label: '数字' },
  { value: 'date', label: '日期' },
  { value: 'datetime', label: '日期时间' },
  { value: 'select', label: '单选' },
  { value: 'multi_select', label: '多选' },
  { value: 'relation', label: '关联' },
  { value: 'url', label: '链接' },
  { value: 'email', label: '邮箱' },
  { value: 'phone', label: '电话' },
  { value: 'checkbox', label: '复选框' },
  { value: 'textarea', label: '长文本' },
  { value: 'function', label: '函数计算' },
  { value: 'file', label: '文件' },
];

export default function CMDBPage() {
  const [tables, setTables] = useState<TableSummary[]>([]);
  const [selectedTable, setSelectedTable] = useState<CMDBTable | null>(null);
  const [records, setRecords] = useState<CMDBRecord[]>([]);
  const [loading, setLoading] = useState(true);
  
  // 对话框状态
  const [tableDialogOpen, setTableDialogOpen] = useState(false);
  const [fieldDialogOpen, setFieldDialogOpen] = useState(false);
  const [recordDialogOpen, setRecordDialogOpen] = useState(false);
  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
  
  // 表单数据
  const [tableForm, setTableForm] = useState({ name: '', icon: 'table', description: '', group_name: '根目录' });
  const [fieldForm, setFieldForm] = useState<FieldCreate>({ name: '', field_type: 'text', options: [], relation_table_id: undefined, function_id: undefined });
  const [recordForm, setRecordForm] = useState<Record<string, any>>({});
  const [newOption, setNewOption] = useState('');
  const [relationOptions, setRelationOptions] = useState<RelationOption[]>([]);
  
  // 消息对话框状态
  const [showMessageDialog, setShowMessageDialog] = useState(false);
  const [messageType, setMessageType] = useState<'success' | 'error'>('success');
  const [messageContent, setMessageContent] = useState('');
  const [historyRecords, setHistoryRecords] = useState<any[]>([]);
  const [editingField, setEditingField] = useState<CMDBField | null>(null);
  const [editingRecord, setEditingRecord] = useState<CMDBRecord | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [functions, setFunctions] = useState<CustomFunction[]>([]);
  
  // 分组操作相关状态
  const [groups, setGroups] = useState<string[]>([]);
  const [moveGroupDialogOpen, setMoveGroupDialogOpen] = useState(false);
  const [selectedTableForMove, setSelectedTableForMove] = useState<TableSummary | null>(null);
  const [targetGroup, setTargetGroup] = useState('');
  
  // Excel导入相关状态
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importForm, setImportForm] = useState({ table_name: '', group_name: '根目录' });
  const [importing, setImporting] = useState(false);
  
  // 树形结构相关状态
  interface TreeNode {
    id: number | string;
    name: string;
    type: 'folder' | 'table';
    children?: TreeNode[];
    table?: TableSummary;
    expanded?: boolean;
  }
  const [treeData, setTreeData] = useState<TreeNode[]>([]);
  const [expandedNodes, setExpandedNodes] = useState<Set<string | number>>(new Set(['root']));

  useEffect(() => {
    fetchTables();
    fetchFunctions();
    fetchGroups();
  }, []);

  useEffect(() => {
    if (selectedTable) {
      fetchRecords(selectedTable.id);
    }
  }, [selectedTable]);

  const fetchTables = async () => {
    setLoading(true);
    try {
      const res = await cmdbApi.getTables();
      // 分离分组和数据表
      const folderTables = res.data.filter(table => 
        table.icon === 'folder' || (table.description && table.description.startsWith('分组：'))
      );
      const dataTables = res.data.filter(table => 
        table.icon !== 'folder' && (!table.description || !table.description.startsWith('分组：'))
      );
      
      // 转换为TableSummary格式
      const tableSummaries = dataTables.map(table => ({
        id: table.id,
        name: table.name,
        icon: table.icon,
        group_name: table.group_name,
        record_count: 0
      }));
      
      // 构建树形结构
      const root: TreeNode = {
        id: 'root',
        name: '根目录',
        type: 'folder',
        children: []
      };
      
      // 添加分组节点
      const folderMap: Map<string, TreeNode> = new Map();
      folderTables.forEach(folder => {
        const node: TreeNode = {
          id: folder.id,
          name: folder.name,
          type: 'folder',
          children: []
        };
        folderMap.set(folder.name, node);
      });
      
      // 将分组添加到根目录或父分组
      folderTables.forEach(folder => {
        const node = folderMap.get(folder.name);
        if (node) {
          if (folder.group_name && folderMap.has(folder.group_name)) {
            folderMap.get(folder.group_name)?.children?.push(node);
          } else {
            root.children?.push(node);
          }
        }
      });
      
      // 将数据表添加到对应分组或根目录
      tableSummaries.forEach(table => {
        const node: TreeNode = {
          id: table.id,
          name: table.name,
          type: 'table',
          table: table
        };
        
        if (table.group_name && folderMap.has(table.group_name)) {
          folderMap.get(table.group_name)?.children?.push(node);
        } else {
          root.children?.push(node);
        }
      });
      
      setTreeData([root]);
      setTables(tableSummaries);
      if (dataTables.length > 0 && !selectedTable) {
        // 自动选择第一个表
        setSelectedTable(dataTables[0]);
      }
    } catch (error) {
      console.error('获取数据表失败', error);
    } finally {
      setLoading(false);
    }
  };
  
  const toggleNode = (nodeId: string | number) => {
    const newExpanded = new Set(expandedNodes);
    if (newExpanded.has(nodeId)) {
      newExpanded.delete(nodeId);
    } else {
      newExpanded.add(nodeId);
    }
    setExpandedNodes(newExpanded);
  };
  
  const renderTreeNode = (node: TreeNode, level = 0) => {
    const isExpanded = expandedNodes.has(node.id);
    const hasChildren = node.children && node.children.length > 0;
    
    return (
      <div key={node.id}>
        <div 
          className={`flex items-center gap-2 py-2 px-3 hover:bg-muted/50 cursor-pointer ${
            node.type === 'table' && selectedTable?.id === node.table?.id ? 'bg-primary/10 border-l-2 border-primary' : ''
          }`}
          style={{ paddingLeft: `${12 + level * 20}px` }}
          onClick={async () => {
            if (node.type === 'table' && node.table) {
              const res = await cmdbApi.getTable(node.table.id);
              setSelectedTable(res.data);
            } else if (node.type === 'folder') {
              toggleNode(node.id);
            }
          }}
        >
          {node.type === 'folder' && hasChildren && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleNode(node.id);
              }}
              className="p-0.5 hover:bg-background rounded flex-shrink-0"
            >
              {isExpanded ? (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              )}
            </button>
          )}
          {node.type === 'folder' && (!hasChildren || (hasChildren && (
            <span className="w-5 flex-shrink-0"></span>
          )))}
          {node.type === 'folder' ? (
            <Folder className="h-4 w-4 text-blue-500 flex-shrink-0" />
          ) : (
            <Table2 className="h-4 w-4 flex-shrink-0" />
          )}
          <span className="flex-1 truncate">{node.name}</span>
          {node.type === 'folder' && hasChildren && (
            <Badge variant="secondary" className="text-xs flex-shrink-0">
              {node.children?.length}
            </Badge>
          )}
          {node.type === 'table' && node.table?.group_name && (
            <Badge variant="outline" className="text-xs flex-shrink-0">
              {node.table.group_name}
            </Badge>
          )}
        </div>
        {node.type === 'folder' && isExpanded && node.children?.map(child => 
          renderTreeNode(child, level + 1)
        )}
      </div>
    );
  };

  const fetchFunctions = async () => {
    try {
      const res = await functionApi.getAll();
      setFunctions(res.data);
    } catch (error) {
      console.error('获取函数列表失败', error);
    }
  };

  const fetchGroups = async () => {
    try {
      const res = await cmdbApi.getTables();
      // 获取所有分组（icon为folder 或 description以"分组："开头的数据表）
      const groupTables = res.data.filter(table => 
        table.icon === 'folder' || (table.description && table.description.startsWith('分组：'))
      );
      const groupNames = groupTables.map(table => table.name);
      setGroups(['根目录', ...groupNames]);
    } catch (error) {
      console.error('获取分组列表失败', error);
    }
  };

  const handleMoveToGroup = async () => {
    if (!selectedTableForMove || !targetGroup) return;
    
    try {
      await cmdbApi.updateTable(selectedTableForMove.id, {
        group_name: targetGroup === '根目录' ? '' : targetGroup
      });
      fetchTables();
      setMoveGroupDialogOpen(false);
      setSelectedTableForMove(null);
      setTargetGroup('');
    } catch (error) {
      console.error('移动分组失败', error);
    }
  };

  const handleImportExcel = async () => {
    if (!importFile || !importForm.table_name) return;
    
    setImporting(true);
    const formData = new FormData();
    formData.append('file', importFile);
    formData.append('table_name', importForm.table_name);
    formData.append('group_name', importForm.group_name === '根目录' ? '' : importForm.group_name);
    
    try {
      await cmdbApi.importTableFromExcel(formData);
      fetchTables();
      setImportDialogOpen(false);
      setImportFile(null);
      setImportForm({ table_name: '', group_name: '根目录' });
    } catch (error: any) {
      console.error('导入失败', error);
      const detail = error.response?.data?.detail;
      const message = typeof detail === 'string' 
        ? detail 
        : detail 
          ? JSON.stringify(detail) 
          : '导入失败';
      alert(message);
    } finally {
      setImporting(false);
    }
  };

  const fetchRecords = async (tableId: number) => {
    try {
      const res = await cmdbApi.getRecords(tableId);
      setRecords(res.data);
    } catch (error) {
      console.error('获取记录失败', error);
    }
  };

  // 数据表操作
  const handleCreateTable = async () => {
    try {
      const createData = {
        ...tableForm,
        group_name: tableForm.group_name === '根目录' ? '' : tableForm.group_name
      };
      await cmdbApi.createTable(createData);
      setTableDialogOpen(false);
      setTableForm({ name: '', icon: 'table', description: '', group_name: '根目录' });
      fetchTables();
    } catch (error) {
      console.error('创建数据表失败', error);
    }
  };

  const handleDeleteTable = async (id: number) => {
    if (!confirm('确定要删除此数据表吗？所有数据将被删除！')) return;
    try {
      await cmdbApi.deleteTable(id);
      if (selectedTable?.id === id) {
        setSelectedTable(null);
      }
      fetchTables();
    } catch (error) {
      console.error('删除失败', error);
    }
  };

  // 字段操作
  const handleCreateField = async () => {
    if (!selectedTable) return;
    try {
      if (editingField) {
        await cmdbApi.updateField(editingField.id, fieldForm);
      } else {
        await cmdbApi.createField(selectedTable.id, fieldForm);
      }
      setFieldDialogOpen(false);
      setFieldForm({ name: '', field_type: 'text', options: [], function_id: undefined });
      setEditingField(null);
      // 刷新表信息
      const tableRes = await cmdbApi.getTable(selectedTable.id);
      setSelectedTable(tableRes.data);
    } catch (error) {
      console.error('操作失败', error);
    }
  };

  const handleDeleteField = async (id: number) => {
    if (!confirm('确定要删除此字段吗？')) return;
    try {
      await cmdbApi.deleteField(id);
      if (selectedTable) {
        const tableRes = await cmdbApi.getTable(selectedTable.id);
        setSelectedTable(tableRes.data);
      }
    } catch (error) {
      console.error('删除失败', error);
    }
  };

  // 记录操作
  // 显示消息对话框
  const showMessage = (type: 'success' | 'error', content: string) => {
    setMessageType(type);
    setMessageContent(content);
    setShowMessageDialog(true);
  };

  const handleCreateRecord = async () => {
    if (!selectedTable) return;
    
    // 验证必填字段
    const missingFields = selectedTable.fields?.filter(field => 
      field.is_required && !recordForm[field.id]
    );
    
    if (missingFields && missingFields.length > 0) {
      showMessage('error', `请填写必填字段: ${missingFields.map(f => f.name).join(', ')}`);
      return;
    }
    
    try {
      if (editingRecord) {
        await cmdbApi.updateRecord(editingRecord.id, { data: recordForm });
        showMessage('success', '记录更新成功');
      } else {
        await cmdbApi.createRecord(selectedTable.id, { data: recordForm });
        showMessage('success', '记录添加成功');
      }
      setRecordDialogOpen(false);
      setRecordForm({});
      setEditingRecord(null);
      fetchRecords(selectedTable.id);
    } catch (error: any) {
      console.error('操作失败', error);
      showMessage('error', `操作失败: ${error.response?.data?.detail || '未知错误'}`);
    }
  };

  const handleDeleteRecord = async (id: number) => {
    if (!confirm('确定要删除此记录吗？')) return;
    try {
      await cmdbApi.deleteRecord(id);
      if (selectedTable) {
        fetchRecords(selectedTable.id);
      }
    } catch (error) {
      console.error('删除失败', error);
    }
  };

  const openRecordDialog = async (record?: CMDBRecord) => {
    if (record) {
      setEditingRecord(record);
      setRecordForm(record.data || {});
    } else {
      setEditingRecord(null);
      // 设置默认值
      const defaults: Record<string, any> = {};
      selectedTable?.fields?.forEach(f => {
        if (f.default_value) defaults[f.id] = f.default_value;
      });
      setRecordForm(defaults);
    }
    setRecordDialogOpen(true);
  };

  const openFieldDialog = async (field?: CMDBField) => {
    if (field) {
      setEditingField(field);
      setFieldForm({
        name: field.name,
        field_type: field.field_type,
        options: field.options || [],
        relation_table_id: field.relation_table_id,
        function_id: field.function_id,
        is_required: field.is_required,
        is_unique: field.is_unique,
      });
    } else {
      setEditingField(null);
      setFieldForm({ name: '', field_type: 'text', options: [], function_id: undefined });
    }
    setFieldDialogOpen(true);
  };

  // 加载关联选项
  const loadRelationOptions = async (field: CMDBField) => {
    if (field.relation_table_id) {
      try {
        const res = await cmdbApi.getRelationOptions(field.relation_table_id);
        setRelationOptions(res.data);
      } catch (error) {
        console.error('加载关联选项失败', error);
      }
    }
  };

  const handleViewHistory = async (recordId: number) => {
    try {
      const res = await cmdbApi.getRecordHistory(recordId);
      setHistoryRecords(res.data);
      setHistoryDialogOpen(true);
    } catch (error) {
      console.error('获取历史失败', error);
    }
  };

  // 渲染字段值
  const renderFieldValue = (field: CMDBField, value: any) => {
    if (value === null || value === undefined) return '-';
    
    switch (field.field_type) {
      case 'url':
        return <a href={value} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">{value}</a>;
      case 'email':
        return <a href={`mailto:${value}`} className="text-blue-500 hover:underline">{value}</a>;
      case 'checkbox':
        return value ? '✓' : '✗';
      case 'relation':
        // 这里需要显示关联记录的名称，暂时显示ID
        return `记录 #${value}`;
      case 'file':
        if (typeof value === 'string') {
          try {
            const fileData = JSON.parse(value);
            return (
              <div className="flex items-center gap-2">
                <File className="h-4 w-4 text-muted-foreground" />
                <a href={fileData.url} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline text-sm truncate max-w-[200px]">
                  {fileData.name}
                </a>
              </div>
            );
          } catch {
            return value;
          }
        }
        return value;
      default:
        return String(value);
    }
  };

  // 过滤记录
  const filteredRecords = records.filter(record => {
    if (!searchTerm) return true;
    return Object.values(record.data || {}).some(v => 
      String(v).toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  return (
    <MainLayout>
      <div className="flex h-[calc(100vh-8rem)] gap-4">
        {/* 左侧：数据表列表 */}
        <div className="w-64 border border-border/50 rounded-xl overflow-hidden bg-card/50 backdrop-blur-sm flex flex-col">
          <div className="p-4 border-b border-border/50 flex items-center justify-between bg-gradient-to-r from-transparent via-primary/5 to-transparent">
            <h3 className="font-semibold">数据表</h3>
            <div className="flex items-center gap-1">
              <Button size="sm" variant="outline" onClick={() => setImportDialogOpen(true)} title="导入Excel">
                <FileUp className="h-4 w-4" />
              </Button>
              <Button size="sm" onClick={() => setTableDialogOpen(true)} title="添加数据表">
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
          
          <div className="flex-1 overflow-auto p-2">
            {treeData.map(node => renderTreeNode(node))}
          </div>
        </div>

        {/* 右侧：数据表内容 */}
        <div className="flex-1 flex flex-col border border-border/50 rounded-xl bg-card/50 backdrop-blur-sm overflow-hidden">
          {selectedTable ? (
            <>
              {/* 工具栏 */}
              <div className="p-4 border-b border-border/50 flex items-center justify-between bg-gradient-to-r from-transparent via-primary/5 to-transparent">
                <div className="flex items-center gap-4">
                  <h2 className="text-lg font-semibold">{selectedTable.name}</h2>
                  <div className="relative w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="搜索..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10 border-border/50 bg-background/50"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => openFieldDialog()}>
                    <Plus className="h-4 w-4 mr-1" />
                    添加字段
                  </Button>
                  <Button size="sm" onClick={() => openRecordDialog()}>
                    <Plus className="h-4 w-4 mr-1" />
                    添加记录
                  </Button>
                </div>
              </div>

              {/* 数据表格 */}
              <div className="flex-1 overflow-auto">
                {selectedTable.fields && selectedTable.fields.length > 0 ? (
                  <table className="w-full">
                    <thead className="bg-muted/50 sticky top-0">
                      <tr>
                        {selectedTable.fields.map((field) => (
                          <th key={field.id} className="text-left p-3 text-sm font-medium border-b">
                            <div className="flex items-center gap-1">
                              {field.name}
                              {field.is_required && <span className="text-red-500">*</span>}
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-5 w-5 ml-1">
                                    <Settings className="h-3 w-3" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent>
                                  <DropdownMenuItem onClick={() => openFieldDialog(field)}>
                                    <Edit2 className="h-4 w-4 mr-2" />
                                    编辑字段
                                  </DropdownMenuItem>
                                  <DropdownMenuItem 
                                    className="text-destructive"
                                    onClick={() => handleDeleteField(field.id)}
                                  >
                                    <Trash2 className="h-4 w-4 mr-2" />
                                    删除字段
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </th>
                        ))}
                        <th className="text-left p-3 text-sm font-medium border-b w-24">操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRecords.length === 0 ? (
                        <tr>
                          <td colSpan={(selectedTable.fields?.length || 0) + 1} className="text-center py-8 text-muted-foreground">
                            暂无数据，点击"添加记录"开始
                          </td>
                        </tr>
                      ) : (
                        filteredRecords.map((record) => (
                          <tr key={record.id} className="hover:bg-muted/30 border-b">
                            {selectedTable.fields?.map((field) => (
                              <td key={field.id} className="p-3 text-sm">
                                {renderFieldValue(field, record.data?.[field.id])}
                              </td>
                            ))}
                            <td className="p-3">
                              <div className="flex items-center gap-1">
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openRecordDialog(record)}>
                                  <Edit2 className="h-3 w-3" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleViewHistory(record.id)}>
                                  <History className="h-3 w-3" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDeleteRecord(record.id)}>
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                ) : (
                  <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                    <p>请先添加字段</p>
                    <Button className="mt-2" onClick={() => openFieldDialog()}>
                      添加第一个字段
                    </Button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <Table2 className="h-12 w-12 mb-4" />
              <p>选择一个数据表或创建新表</p>
              <div className="flex gap-2 mt-4">
                <Button onClick={() => setTableDialogOpen(true)}>
                  创建数据表
                </Button>
                <Button variant="outline" onClick={() => setImportDialogOpen(true)}>
                  <FileUp className="h-4 w-4 mr-2" />
                  导入Excel
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 创建数据表对话框 */}
      <Dialog open={tableDialogOpen} onOpenChange={setTableDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>创建数据表</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>表名 *</Label>
              <Input
                value={tableForm.name}
                onChange={(e) => setTableForm({ ...tableForm, name: e.target.value })}
                placeholder="例如：服务器、应用、账号"
              />
            </div>
            <div className="space-y-2">
              <Label>所属分组 *</Label>
              <Select 
                value={tableForm.group_name} 
                onValueChange={(v) => setTableForm({ ...tableForm, group_name: v })}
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
            <div className="space-y-2">
              <Label>图标</Label>
              <Input
                value={tableForm.icon}
                onChange={(e) => setTableForm({ ...tableForm, icon: e.target.value })}
                placeholder="图标名称"
              />
            </div>
            <div className="space-y-2">
              <Label>描述</Label>
              <Textarea
                value={tableForm.description}
                onChange={(e) => setTableForm({ ...tableForm, description: e.target.value })}
                placeholder="数据表描述"
              />
            </div>

          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTableDialogOpen(false)}>取消</Button>
            <Button onClick={handleCreateTable} disabled={!tableForm.name || !tableForm.group_name}>创建</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
            <Button 
              onClick={handleImportExcel} 
              disabled={!importFile || !importForm.table_name || importing}
            >
              {importing ? '导入中...' : '导入'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 字段设置对话框 */}
      <Dialog open={fieldDialogOpen} onOpenChange={setFieldDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingField ? '编辑字段' : '添加字段'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>字段名 *</Label>
              <Input
                value={fieldForm.name}
                onChange={(e) => setFieldForm({ ...fieldForm, name: e.target.value })}
                placeholder="例如：名称、状态、IP地址"
              />
            </div>
            <div className="space-y-2">
              <Label>字段类型 *</Label>
              <Select value={fieldForm.field_type} onValueChange={(v) => setFieldForm({ ...fieldForm, field_type: v, options: [], relation_table_id: undefined, function_id: undefined })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FIELD_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {/* 下拉选项 */}
            {(fieldForm.field_type === 'select' || fieldForm.field_type === 'multi_select') && (
              <div className="space-y-2">
                <Label>选项</Label>
                <div className="flex gap-2">
                  <Input
                    value={newOption}
                    onChange={(e) => setNewOption(e.target.value)}
                    placeholder="输入选项"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newOption) {
                        setFieldForm({ ...fieldForm, options: [...(fieldForm.options || []), newOption] });
                        setNewOption('');
                      }
                    }}
                  />
                  <Button type="button" onClick={() => {
                    if (newOption) {
                      setFieldForm({ ...fieldForm, options: [...(fieldForm.options || []), newOption] });
                      setNewOption('');
                    }
                  }}>添加</Button>
                </div>
                <div className="flex flex-wrap gap-2 mt-2">
                  {fieldForm.options?.map((opt, i) => (
                    <Badge key={i} variant="secondary" className="cursor-pointer" onClick={() => {
                      setFieldForm({ ...fieldForm, options: fieldForm.options?.filter((_, idx) => idx !== i) });
                    }}>
                      {opt} <X className="h-3 w-3 ml-1" />
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            
            {/* 关联表 */}
            {fieldForm.field_type === 'relation' && (
              <div className="space-y-2">
                <Label>关联数据表 *</Label>
                <Select 
                  value={fieldForm.relation_table_id?.toString()} 
                  onValueChange={(v) => setFieldForm({ ...fieldForm, relation_table_id: parseInt(v) })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="选择关联的数据表" />
                  </SelectTrigger>
                  <SelectContent>
                    {tables.filter(t => t.id !== selectedTable?.id).map((t) => (
                      <SelectItem key={t.id} value={t.id.toString()}>{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            
            {/* 函数选择 */}
            {fieldForm.field_type === 'function' && (
              <div className="space-y-2">
                <Label>选择函数 *</Label>
                <Select 
                  value={fieldForm.function_id?.toString()} 
                  onValueChange={(v) => setFieldForm({ ...fieldForm, function_id: parseInt(v) })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="选择计算函数" />
                  </SelectTrigger>
                  <SelectContent>
                    {functions.filter(f => f.is_active === 1).map((f) => (
                      <SelectItem key={f.id} value={f.id.toString()}>
                        {f.name} {f.description ? `- ${f.description}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {functions.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    暂无可用函数，请先在"函数"页面创建函数
                  </p>
                )}
              </div>
            )}
            
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fieldForm.is_required}
                  onChange={(e) => setFieldForm({ ...fieldForm, is_required: e.target.checked })}
                />
                必填
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={fieldForm.is_unique}
                  onChange={(e) => setFieldForm({ ...fieldForm, is_unique: e.target.checked })}
                />
                唯一
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFieldDialogOpen(false)}>取消</Button>
            <Button onClick={handleCreateField} disabled={!fieldForm.name}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 记录编辑对话框 */}
      <Dialog open={recordDialogOpen} onOpenChange={setRecordDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingRecord ? '编辑记录' : '添加记录'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {selectedTable?.fields?.map((field) => (
              <div key={field.id} className="space-y-2">
                <Label>
                  {field.name}
                  {field.is_required && <span className="text-red-500 ml-1">*</span>}
                </Label>
                
                {field.field_type === 'text' || field.field_type === 'number' || field.field_type === 'email' || field.field_type === 'phone' || field.field_type === 'url' ? (
                  <Input
                    type={field.field_type === 'number' ? 'number' : 'text'}
                    value={recordForm[field.id] || ''}
                    onChange={(e) => setRecordForm({ ...recordForm, [field.id]: e.target.value })}
                    placeholder={`输入${field.name}`}
                  />
                ) : field.field_type === 'textarea' ? (
                  <Textarea
                    value={recordForm[field.id] || ''}
                    onChange={(e) => setRecordForm({ ...recordForm, [field.id]: e.target.value })}
                    placeholder={`输入${field.name}`}
                  />
                ) : field.field_type === 'date' ? (
                  <Input
                    type="date"
                    value={recordForm[field.id] || ''}
                    onChange={(e) => setRecordForm({ ...recordForm, [field.id]: e.target.value })}
                  />
                ) : field.field_type === 'datetime' ? (
                  <Input
                    type="datetime-local"
                    value={recordForm[field.id] || ''}
                    onChange={(e) => setRecordForm({ ...recordForm, [field.id]: e.target.value })}
                  />
                ) : field.field_type === 'checkbox' ? (
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={recordForm[field.id] || false}
                      onChange={(e) => setRecordForm({ ...recordForm, [field.id]: e.target.checked })}
                    />
                    是
                  </label>
                ) : field.field_type === 'select' ? (
                  <Select 
                    value={recordForm[field.id] || ''} 
                    onValueChange={(v) => setRecordForm({ ...recordForm, [field.id]: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={`选择${field.name}`} />
                    </SelectTrigger>
                    <SelectContent>
                      {field.options?.map((opt) => (
                        <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : field.field_type === 'relation' ? (
                  <RelationFieldSelect
                    field={field}
                    value={recordForm[field.id]}
                    onChange={(v) => setRecordForm({ ...recordForm, [field.id]: v })}
                  />
                ) : field.field_type === 'file' ? (
                  <FileUploadField
                    value={recordForm[field.id]}
                    onChange={(v) => setRecordForm({ ...recordForm, [field.id]: v })}
                  />
                ) : (
                  <Input
                    value={recordForm[field.id] || ''}
                    onChange={(e) => setRecordForm({ ...recordForm, [field.id]: e.target.value })}
                  />
                )}
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRecordDialogOpen(false)}>取消</Button>
            <Button onClick={handleCreateRecord}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 变更历史对话框 */}
      <Dialog open={historyDialogOpen} onOpenChange={setHistoryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>变更历史</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-4 max-h-96 overflow-auto">
            {historyRecords.length === 0 ? (
              <div className="text-center text-muted-foreground">暂无变更记录</div>
            ) : (
              historyRecords.map((log) => (
                <div key={log.id} className="p-3 bg-muted rounded-lg">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium">{log.field_name}</span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(log.changed_at).toLocaleString('zh-CN')}
                    </span>
                  </div>
                  <div className="text-sm">
                    <span className="text-red-500">{log.old_value || '空'}</span>
                    {' → '}
                    <span className="text-green-500">{log.new_value || '空'}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* 移动分组对话框 */}
      <Dialog open={moveGroupDialogOpen} onOpenChange={setMoveGroupDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>修改所属分组</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label className="block mb-2">数据表</Label>
              <p className="text-sm text-muted-foreground">{selectedTableForMove?.name}</p>
            </div>
            <div>
              <Label className="block mb-2">目标分组</Label>
              <Select value={targetGroup} onValueChange={setTargetGroup}>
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
            <Button variant="outline" onClick={() => setMoveGroupDialogOpen(false)}>取消</Button>
            <Button onClick={handleMoveToGroup}>确认移动</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 消息对话框 */}
      <Dialog open={showMessageDialog} onOpenChange={setShowMessageDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{messageType === 'success' ? '成功' : '错误'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="flex items-start gap-3">
              {messageType === 'success' ? (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-100 text-green-600">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-100 text-red-600">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
              )}
              <div className="flex-1">
                <p className="text-sm text-gray-700">{messageContent}</p>
              </div>
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={() => setShowMessageDialog(false)}>确认</Button>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}

// 关联字段选择组件
function RelationFieldSelect({ field, value, onChange }: { field: CMDBField; value: any; onChange: (v: any) => void }) {
  const [options, setOptions] = useState<RelationOption[]>([]);
  const [search, setSearch] = useState('');
  const [selectedLabel, setSelectedLabel] = useState<string>('');
  const [loading, setLoading] = useState(false);

  // 加载关联选项
  const loadOptions = useCallback(async (searchTerm?: string) => {
    if (!field.relation_table_id) return;
    setLoading(true);
    try {
      const res = await cmdbApi.getRelationOptions(field.relation_table_id, searchTerm);
      setOptions(res.data);
    } catch (error) {
      console.error('加载关联选项失败', error);
    } finally {
      setLoading(false);
    }
  }, [field.relation_table_id]);

  useEffect(() => {
    if (field.relation_table_id) {
      loadOptions();
    }
  }, [field.relation_table_id, loadOptions]);

  // 当有初始值时，查找对应的标签
  useEffect(() => {
    if (value !== null && value !== undefined) {
      const selectedOption = options.find(opt => opt.id.toString() === value?.toString());
      if (selectedOption) {
        setSelectedLabel(selectedOption.label);
      } else if (!loading && options.length === 0 && field.relation_table_id) {
        // 如果选项还没加载，先加载选项
        loadOptions();
      }
    } else {
      setSelectedLabel('');
    }
  }, [value, options, loading, field.relation_table_id, loadOptions]);

  // 处理选择变化
  const handleChange = (v: string) => {
    onChange(v);
    const opt = options.find(o => o.id.toString() === v);
    if (opt) {
      setSelectedLabel(opt.label);
    }
  };

  return (
    <Select 
      value={value?.toString() || ''} 
      onValueChange={handleChange}
    >
      <SelectTrigger>
        <SelectValue placeholder="选择关联记录">
          {selectedLabel || (value ? `记录 #${value}` : '选择关联记录')}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <div className="p-2">
          <Input
            placeholder={loading ? "加载中..." : "搜索..."}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              loadOptions(e.target.value);
            }}
            disabled={loading}
          />
        </div>
        {options.length === 0 && !loading ? (
          <div className="px-2 py-4 text-center text-muted-foreground text-sm">
            暂无可选记录
          </div>
        ) : (
          options.map((opt) => (
            <SelectItem key={opt.id} value={opt.id.toString()}>
              {opt.label}
            </SelectItem>
          ))
        )}
      </SelectContent>
    </Select>
  );
}

// 文件上传字段组件
function FileUploadField({ value, onChange }: { value: any; onChange: (v: any) => void }) {
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [currentFile, setCurrentFile] = useState<any>(null);

  useEffect(() => {
    if (value) {
      try {
        if (typeof value === 'string') {
          setCurrentFile(JSON.parse(value));
        } else {
          setCurrentFile(value);
        }
      } catch {
        setCurrentFile(null);
      }
    } else {
      setCurrentFile(null);
    }
  }, [value]);

  const handleFile = (file: File) => {
    setUploading(true);
    setUploadProgress(0);

    // 模拟上传进度
    const progressInterval = setInterval(() => {
      setUploadProgress(prev => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          return 100;
        }
        return prev + Math.random() * 30;
      });
    }, 200);

    // 使用 FileReader 读取文件并转换为 base64
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const fileData = {
        name: file.name,
        size: file.size,
        type: file.type,
        url: result,
        uploadedAt: new Date().toISOString()
      };

      setTimeout(() => {
        clearInterval(progressInterval);
        setUploadProgress(100);
        setUploading(false);
        setCurrentFile(fileData);
        onChange(JSON.stringify(fileData));
      }, 1000);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFile(file);
    }
  };

  const handleRemove = () => {
    setCurrentFile(null);
    onChange('');
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  return (
    <div className="space-y-2">
      {currentFile ? (
        <div className="border border-border/50 rounded-lg p-4 bg-background/50">
          <div className="flex items-center gap-3">
            <File className="h-8 w-8 text-primary" />
            <div className="flex-1 min-w-0">
              <p className="font-medium truncate">{currentFile.name}</p>
              <p className="text-xs text-muted-foreground">
                {formatFileSize(currentFile.size)}
              </p>
            </div>
            <div className="flex gap-2">
              <a
                href={currentFile.url}
                target="_blank"
                rel="noopener noreferrer"
                download={currentFile.name}
              >
                <Button variant="ghost" size="icon">
                  <Download className="h-4 w-4" />
                </Button>
              </a>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleRemove}
              >
                <XCircle className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <label
          className={`p-6 border-2 border-dashed rounded-lg flex flex-col items-center justify-center min-h-[120px] cursor-pointer transition-all ${
            dragOver
              ? 'border-primary bg-primary/10'
              : 'border-border/50 bg-background/30 hover:border-primary/50 hover:bg-background/50'
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
        >
          {uploading ? (
            <div className="text-center">
              <div className="w-full max-w-[200px] mb-2">
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
              <p className="text-sm text-muted-foreground">上传中... {Math.round(uploadProgress)}%</p>
            </div>
          ) : (
            <div className="text-center text-muted-foreground">
              <Upload className="h-8 w-8 mx-auto mb-2" />
              <p>点击上传或拖拽文件</p>
              <p className="text-xs mt-1">支持所有文件类型</p>
            </div>
          )}
          <input
            type="file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
            className="hidden"
            disabled={uploading}
          />
        </label>
      )}
    </div>
  );
}
