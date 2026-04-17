'use client';

import { useState, useEffect } from 'react';
import { Plus, Play, Edit2, Trash2, Code, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { functionApi, CustomFunction, FunctionTemplate } from '@/lib/api';
import MainLayout from '@/components/layout/main-layout';

export default function FunctionsPage() {
  const [functions, setFunctions] = useState<CustomFunction[]>([]);
  const [templates, setTemplates] = useState<FunctionTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingFunction, setEditingFunction] = useState<CustomFunction | null>(null);
  const [executionResult, setExecutionResult] = useState<any>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    code: '',
    trigger_type: 'manual' as const,
    is_active: 1,
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [funcsRes, templatesRes] = await Promise.all([
        functionApi.getAll(),
        functionApi.getTemplates(),
      ]);
      setFunctions(funcsRes.data);
      setTemplates(templatesRes.data);
    } catch (error) {
      console.error('获取数据失败', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingFunction(null);
    setFormData({
      name: '',
      description: '',
      code: '',
      trigger_type: 'manual',
      is_active: 1,
    });
    setDialogOpen(true);
  };

  const handleEdit = (func: CustomFunction) => {
    setEditingFunction(func);
    setFormData({
      name: func.name,
      description: func.description || '',
      code: func.code,
      trigger_type: func.trigger_type as any,
      is_active: func.is_active,
    });
    setDialogOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除这个函数吗？')) return;
    try {
      await functionApi.delete(id);
      fetchData();
    } catch (error) {
      console.error('删除失败', error);
    }
  };

  const handleExecute = async (id: number) => {
    try {
      const res = await functionApi.execute(id);
      setExecutionResult(res.data);
      fetchData();
    } catch (error) {
      console.error('执行失败', error);
      alert('执行失败');
    }
  };

  const handleSubmit = async () => {
    try {
      if (editingFunction) {
        await functionApi.update(editingFunction.id, formData);
      } else {
        await functionApi.create(formData);
      }
      setDialogOpen(false);
      fetchData();
    } catch (error: any) {
      console.error('保存失败', error);
      alert(error.response?.data?.detail || '保存失败');
    }
  };

  const handleUseTemplate = (template: FunctionTemplate) => {
    setFormData({
      name: template.name,
      description: template.description,
      code: template.code,
      trigger_type: template.trigger_type as any,
      is_active: 1,
    });
    setDialogOpen(true);
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* 顶部工具栏 */}
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">自定义函数</h2>
          <Button onClick={handleCreate}>
            <Plus className="h-4 w-4 mr-2" />
            新建函数
          </Button>
        </div>

        <Tabs defaultValue="functions">
          <TabsList>
            <TabsTrigger value="functions">函数列表</TabsTrigger>
            <TabsTrigger value="templates">函数模板</TabsTrigger>
          </TabsList>

          <TabsContent value="functions" className="mt-4">
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <div className="text-muted-foreground">加载中...</div>
              </div>
            ) : functions.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                <p>暂无函数数据</p>
                <p className="text-sm">点击"新建函数"或使用模板开始</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {functions.map((func) => (
                  <Card key={func.id} className="hover:shadow-md transition-shadow">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="text-base flex items-center gap-2">
                            <Code className="h-4 w-4" />
                            {func.name}
                          </CardTitle>
                          <CardDescription className="mt-1">
                            {func.description || '无描述'}
                          </CardDescription>
                        </div>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={func.is_active === 1}
                            onCheckedChange={async (checked) => {
                              try {
                                await functionApi.update(func.id, {
                                  is_active: checked ? 1 : 0,
                                });
                                fetchData();
                              } catch (error) {
                                console.error('更新状态失败', error);
                              }
                            }}
                          />
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Badge variant={func.is_active === 1 ? 'default' : 'secondary'}>
                            {func.is_active === 1 ? '已启用' : '已禁用'}
                          </Badge>
                          <Badge variant="outline">{func.trigger_type}</Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleExecute(func.id)}
                            disabled={func.is_active !== 1}
                          >
                            <Play className="h-4 w-4 mr-1" />
                            执行
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(func)}
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(func.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="templates" className="mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {templates.map((template, index) => (
                <Card key={index} className="hover:shadow-md transition-shadow">
                  <CardHeader>
                    <CardTitle className="text-base">{template.name}</CardTitle>
                    <CardDescription>{template.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleUseTemplate(template)}
                      >
                        <Copy className="h-4 w-4 mr-1" />
                        使用模板
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>

        {/* 执行结果 */}
        {executionResult && (
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">执行结果</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant={executionResult.success ? 'default' : 'destructive'}>
                    {executionResult.success ? '成功' : '失败'}
                  </Badge>
                </div>
                {executionResult.result && (
                  <pre className="p-4 bg-muted rounded-lg text-sm overflow-auto">
                    {JSON.stringify(executionResult.result, null, 2)}
                  </pre>
                )}
                {executionResult.error && (
                  <pre className="p-4 bg-destructive/10 rounded-lg text-sm overflow-auto text-destructive">
                    {executionResult.error}
                  </pre>
                )}
                {executionResult.alerts && executionResult.alerts.length > 0 && (
                  <div className="space-y-2">
                    <p className="font-semibold">生成的提醒：</p>
                    {executionResult.alerts.map((alert: any, index: number) => (
                      <div key={index} className="p-2 bg-muted rounded">
                        {alert.message}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* 新建/编辑对话框 */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingFunction ? '编辑函数' : '新建函数'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">函数名称 *</Label>
                <input
                  id="name"
                  type="text"
                  className="w-full px-3 py-2 border rounded-md"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="输入函数名称"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">描述</Label>
                <input
                  id="description"
                  type="text"
                  className="w-full px-3 py-2 border rounded-md"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="输入函数描述"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="trigger_type">触发类型</Label>
                <Select
                  value={formData.trigger_type}
                  onValueChange={(value) =>
                    setFormData({ ...formData, trigger_type: value as any })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual">手动执行</SelectItem>
                    <SelectItem value="scheduled">定时执行</SelectItem>
                    <SelectItem value="on_change">变更触发</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="code">Python 代码 *</Label>
                <Textarea
                  id="code"
                  className="font-mono text-sm"
                  rows={15}
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  placeholder="# 输入Python代码&#10;# 可用变量: records, create_alert(record_id, message, severity)"
                />
              </div>

              <div className="text-sm text-muted-foreground">
                <p className="font-semibold mb-1">可用变量和函数：</p>
                <ul className="list-disc list-inside space-y-1">
                  <li>
                    <code>records</code> - 记录列表
                  </li>
                  <li>
                    <code>create_alert(record_id, message, severity)</code> - 创建提醒
                  </li>
                  <li>
                    <code>datetime</code> - 日期时间模块
                  </li>
                </ul>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                取消
              </Button>
              <Button onClick={handleSubmit} disabled={!formData.name || !formData.code}>
                保存
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
