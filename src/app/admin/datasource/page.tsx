'use client';

import { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, TestTube, RefreshCw, Database, Globe, Server, CheckCircle2, XCircle, Loader2, Activity, BarChart3, PieChart, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import MainLayout from '@/components/layout/main-layout';
import { datasourceApi, DataSource, DataSourceCreate, DataSourceUpdate } from '@/lib/api';

const defaultFormData: DataSourceCreate = {
  name: '',
  type: 'mysql',
  host: '',
  port: 3306,
  database_name: '',
  username: '',
  password: '',
  api_url: '',
  api_key: '',
  connection_timeout: 30,
  query_timeout: 60,
  pool_size: 10,
  max_overflow: 20,
};

const typeDefaults = {
  mysql: { port: 3306 },
  postgresql: { port: 5432 },
  sqlserver: { port: 1433 },
  http_api: { port: 443 },
};

interface DataSourceStats {
  total: number;
  byType: Record<string, number>;
  byStatus: Record<string, number>;
  recentTests: Array<{
    id: number;
    name: string;
    success: boolean;
    tested_at: string;
  }>;
}

export default function DataSourcePage() {
  const [sources, setSources] = useState<DataSource[]>([]);
  const [stats, setStats] = useState<DataSourceStats>({ total: 0, byType: {}, byStatus: {}, recentTests: [] });
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editingSource, setEditingSource] = useState<DataSource | null>(null);
  const [formData, setFormData] = useState<DataSourceCreate>(defaultFormData);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; server_version?: string } | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);

  const loadSources = async () => {
    try {
      setLoading(true);
      const data = await datasourceApi.list();
      setSources(data);
      
      const byType: Record<string, number> = {};
      const byStatus: Record<string, number> = {};
      data.forEach((source: DataSource) => {
        byType[source.type] = (byType[source.type] || 0) + 1;
        byStatus[source.status] = (byStatus[source.status] || 0) + 1;
      });
      
      setStats({
        total: data.length,
        byType,
        byStatus,
        recentTests: data
          .filter((s: DataSource) => s.last_test_at)
          .map((s: DataSource) => ({
            id: s.id,
            name: s.name,
            success: s.status === 'active',
            tested_at: s.last_test_at!,
          }))
          .sort((a: any, b: any) => new Date(b.tested_at).getTime() - new Date(a.tested_at).getTime())
          .slice(0, 5),
      });
    } catch (error) {
      toast.error('加载数据源失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSources();
  }, []);

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    
    if (!formData.name.trim()) {
      errors.name = '请输入数据源名称';
    }
    
    if (!formData.type) {
      errors.type = '请选择数据源类型';
    }
    
    if (formData.type !== 'http_api') {
      if (!formData.host?.trim()) {
        errors.host = '请输入主机地址';
      }
      if (!formData.port || formData.port <= 0 || formData.port > 65535) {
        errors.port = '请输入有效的端口号';
      }
      if (!formData.database_name?.trim()) {
        errors.database_name = '请输入数据库名称';
      }
      if (!formData.username?.trim()) {
        errors.username = '请输入用户名';
      }
    } else {
      if (!formData.api_url?.trim()) {
        errors.api_url = '请输入API地址';
      }
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const openCreateDialog = () => {
    setEditingSource(null);
    setFormData(defaultFormData);
    setTestResult(null);
    setFormErrors({});
    setShowDialog(true);
  };

  const openEditDialog = (source: DataSource) => {
    setEditingSource(source);
    setFormData({
      name: source.name,
      type: source.type,
      host: source.host || '',
      port: source.port || typeDefaults[source.type as keyof typeof typeDefaults]?.port || 3306,
      database_name: source.database_name || '',
      username: source.username || '',
      password: '',
      api_url: source.api_url || '',
      api_key: source.api_key || '',
      connection_timeout: source.connection_timeout,
      query_timeout: source.query_timeout,
      pool_size: source.pool_size,
      max_overflow: source.max_overflow,
    });
    setTestResult(null);
    setFormErrors({});
    setShowDialog(true);
  };

  const handleSave = async () => {
    if (!validateForm()) return;
    
    try {
      if (editingSource) {
        const updateData: DataSourceUpdate = { ...formData };
        if (!updateData.password) {
          delete updateData.password;
        }
        await datasourceApi.update(editingSource.id, updateData);
        toast.success('数据源更新成功');
      } else {
        await datasourceApi.create(formData);
        toast.success('数据源创建成功');
      }
      setShowDialog(false);
      loadSources();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || '保存失败');
    }
  };

  const handleTest = async () => {
    if (!validateForm()) return;
    
    try {
      setTesting(true);
      setTestResult(null);
      
      let sourceId = editingSource?.id;
      if (!sourceId) {
        const newSource = await datasourceApi.create(formData);
        sourceId = newSource.id;
        setEditingSource(newSource);
      } else {
        const updateData: DataSourceUpdate = { ...formData };
        if (!updateData.password) {
          delete updateData.password;
        }
        await datasourceApi.update(sourceId, updateData);
      }
      
      const result = await datasourceApi.test(sourceId!);
      setTestResult(result);
      if (result.success) {
        toast.success('连接成功');
        loadSources();
      } else {
        toast.error('连接失败');
      }
    } catch (error: any) {
      const errorMsg = error.response?.data?.detail || '测试失败';
      setTestResult({
        success: false,
        message: errorMsg
      });
      toast.error(errorMsg);
    } finally {
      setTesting(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingId) return;
    try {
      await datasourceApi.delete(deletingId);
      toast.success('数据源已删除');
      setShowDeleteDialog(false);
      loadSources();
    } catch (error) {
      toast.error('删除失败');
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'mysql':
        return <Database className="h-4 w-4" />;
      case 'postgresql':
        return <Database className="h-4 w-4" />;
      case 'sqlserver':
        return <Server className="h-4 w-4" />;
      case 'http_api':
        return <Globe className="h-4 w-4" />;
      default:
        return <Server className="h-4 w-4" />;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'mysql':
        return 'MySQL';
      case 'postgresql':
        return 'PostgreSQL';
      case 'sqlserver':
        return 'SQL Server';
      case 'http_api':
        return 'HTTP API';
      default:
        return type;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge variant="default" className="bg-green-500">正常</Badge>;
      case 'inactive':
        return <Badge variant="secondary">未激活</Badge>;
      case 'error':
        return <Badge variant="destructive">错误</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const handleTypeChange = (type: string) => {
    setFormData({
      ...formData,
      type: type as DataSourceCreate['type'],
      port: typeDefaults[type as keyof typeof typeDefaults]?.port || 3306,
    });
  };

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleString('zh-CN');
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">数据源管理</h1>
            <p className="text-muted-foreground mt-1">管理外部数据库和API数据源</p>
          </div>
          <Button onClick={openCreateDialog}>
            <Plus className="h-4 w-4 mr-2" />
            添加数据源
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">数据源总数</p>
                  <p className="text-2xl font-bold">{stats.total}</p>
                </div>
                <Database className="h-10 w-10 text-primary opacity-80" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">正常</p>
                  <p className="text-2xl font-bold text-green-500">{stats.byStatus.active || 0}</p>
                </div>
                <CheckCircle2 className="h-10 w-10 text-green-500 opacity-80" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">异常</p>
                  <p className="text-2xl font-bold text-red-500">{stats.byStatus.error || 0}</p>
                </div>
                <XCircle className="h-10 w-10 text-red-500 opacity-80" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">未激活</p>
                  <p className="text-2xl font-bold text-yellow-500">{stats.byStatus.inactive || 0}</p>
                </div>
                <Activity className="h-10 w-10 text-yellow-500 opacity-80" />
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="list" className="space-y-4">
          <TabsList>
            <TabsTrigger value="list">
              <Database className="h-4 w-4 mr-2" />
              列表视图
            </TabsTrigger>
            <TabsTrigger value="chart">
              <PieChart className="h-4 w-4 mr-2" />
              分布统计
            </TabsTrigger>
            <TabsTrigger value="activity">
              <Activity className="h-4 w-4 mr-2" />
              连接状态
            </TabsTrigger>
          </TabsList>

          <TabsContent value="list">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">数据源列表</CardTitle>
                  <Button variant="outline" size="sm" onClick={loadSources}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    刷新
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : sources.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    暂无数据源，点击上方按钮添加
                  </div>
                ) : (
                  <div className="space-y-4">
                    {sources.map((source) => (
                      <div
                        key={source.id}
                        className="flex items-center justify-between p-4 border border-border/50 rounded-lg bg-background/50 hover:bg-background/80 transition-colors"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                            {getTypeIcon(source.type)}
                          </div>
                          <div>
                            <div className="font-medium">{source.name}</div>
                            <div className="text-sm text-muted-foreground flex items-center gap-2">
                              <Badge variant="outline" className="text-xs">
                                {getTypeLabel(source.type)}
                              </Badge>
                              {source.host && (
                                <span>{source.host}:{source.port}</span>
                              )}
                              {source.api_url && (
                                <span className="truncate max-w-[200px]">{source.api_url}</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <div className="text-sm">{getStatusBadge(source.status)}</div>
                            <div className="text-xs text-muted-foreground mt-1">
                              最后测试: {formatDateTime(source.last_test_at)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => openEditDialog(source)}
                              title="编辑"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={async () => {
                                try {
                                  const result = await datasourceApi.test(source.id);
                                  setTestResult(result);
                                  if (result.success) {
                                    toast.success('连接成功');
                                  } else {
                                    toast.error('连接失败');
                                  }
                                  loadSources();
                                } catch (error: any) {
                                  toast.error(error.response?.data?.detail || '测试失败');
                                }
                              }}
                              title="测试连接"
                            >
                              <TestTube className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => {
                                setDeletingId(source.id);
                                setShowDeleteDialog(true);
                              }}
                              title="删除"
                              className="text-red-500 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="chart">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center">
                    <PieChart className="h-5 w-5 mr-2" />
                    数据源类型分布
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {Object.entries(stats.byType).map(([type, count]) => (
                      <div key={type} className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-3 h-3 rounded-full bg-primary"></div>
                          <span className="text-sm">{getTypeLabel(type)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary"
                              style={{ width: `${(count / Math.max(stats.total, 1)) * 100}%` }}
                            ></div>
                          </div>
                          <span className="text-sm font-medium w-8">{count}</span>
                        </div>
                      </div>
                    ))}
                    {Object.keys(stats.byType).length === 0 && (
                      <div className="text-center py-8 text-muted-foreground">
                        暂无数据
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center">
                    <BarChart3 className="h-5 w-5 mr-2" />
                    数据源状态分布
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {[
                      { status: 'active', label: '正常', color: 'bg-green-500' },
                      { status: 'inactive', label: '未激活', color: 'bg-yellow-500' },
                      { status: 'error', label: '异常', color: 'bg-red-500' },
                    ].map(({ status, label, color }) => (
                      <div key={status} className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`w-3 h-3 rounded-full ${color}`}></div>
                          <span className="text-sm">{label}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className={`h-full ${color}`}
                              style={{ width: `${((stats.byStatus[status] || 0) / Math.max(stats.total, 1)) * 100}%` }}
                            ></div>
                          </div>
                          <span className="text-sm font-medium w-8">{stats.byStatus[status] || 0}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="activity">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center">
                  <Activity className="h-5 w-5 mr-2" />
                  最近连接测试记录
                </CardTitle>
              </CardHeader>
              <CardContent>
                {stats.recentTests.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    暂无测试记录
                  </div>
                ) : (
                  <div className="space-y-3">
                    {stats.recentTests.map((test) => (
                      <div
                        key={test.id}
                        className="flex items-center justify-between p-3 border border-border/50 rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          {test.success ? (
                            <CheckCircle2 className="h-5 w-5 text-green-500" />
                          ) : (
                            <XCircle className="h-5 w-5 text-red-500" />
                          )}
                          <span className="font-medium">{test.name}</span>
                        </div>
                        <div className="flex items-center gap-4">
                          <Badge variant={test.success ? 'default' : 'destructive'}>
                            {test.success ? '成功' : '失败'}
                          </Badge>
                          <span className="text-sm text-muted-foreground">
                            {formatDateTime(test.tested_at)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingSource ? '编辑数据源' : '添加数据源'}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">数据源名称 *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="输入数据源名称"
                />
                {formErrors.name && (
                  <p className="text-xs text-red-500">{formErrors.name}</p>
                )}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="type">数据源类型 *</Label>
                <Select value={formData.type} onValueChange={handleTypeChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="选择类型" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mysql">MySQL</SelectItem>
                    <SelectItem value="postgresql">PostgreSQL</SelectItem>
                    <SelectItem value="sqlserver">SQL Server</SelectItem>
                    <SelectItem value="http_api">HTTP API</SelectItem>
                  </SelectContent>
                </Select>
                {formErrors.type && (
                  <p className="text-xs text-red-500">{formErrors.type}</p>
                )}
              </div>
            </div>

            {formData.type === 'http_api' ? (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="api_url">API地址 *</Label>
                  <Input
                    id="api_url"
                    value={formData.api_url}
                    onChange={(e) => setFormData({ ...formData, api_url: e.target.value })}
                    placeholder="https://api.example.com"
                  />
                  {formErrors.api_url && (
                    <p className="text-xs text-red-500">{formErrors.api_url}</p>
                  )}
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="api_key">API密钥</Label>
                  <div className="relative">
                    <Input
                      id="api_key"
                      type={showApiKey ? 'text' : 'password'}
                      value={formData.api_key}
                      onChange={(e) => setFormData({ ...formData, api_key: e.target.value })}
                      placeholder="输入API密钥（可选）"
                      className="pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="absolute right-0 top-0 h-full px-3"
                      onClick={() => setShowApiKey(!showApiKey)}
                    >
                      {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="host">主机地址 *</Label>
                    <Input
                      id="host"
                      value={formData.host}
                      onChange={(e) => setFormData({ ...formData, host: e.target.value })}
                      placeholder="localhost 或 IP地址"
                    />
                    {formErrors.host && (
                      <p className="text-xs text-red-500">{formErrors.host}</p>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="port">端口号 *</Label>
                    <Input
                      id="port"
                      type="number"
                      value={formData.port}
                      onChange={(e) => setFormData({ ...formData, port: parseInt(e.target.value) || 0 })}
                      placeholder="3306"
                    />
                    {formErrors.port && (
                      <p className="text-xs text-red-500">{formErrors.port}</p>
                    )}
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="database_name">数据库名称 *</Label>
                  <Input
                    id="database_name"
                    value={formData.database_name}
                    onChange={(e) => setFormData({ ...formData, database_name: e.target.value })}
                    placeholder="输入数据库名称"
                  />
                  {formErrors.database_name && (
                    <p className="text-xs text-red-500">{formErrors.database_name}</p>
                  )}
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="username">用户名 *</Label>
                    <Input
                      id="username"
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      placeholder="输入用户名"
                    />
                    {formErrors.username && (
                      <p className="text-xs text-red-500">{formErrors.username}</p>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="password">
                      密码 {editingSource ? '（留空则保持不变）' : ''}
                    </Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        placeholder={editingSource ? '输入新密码（可选）' : '输入密码'}
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="absolute right-0 top-0 h-full px-3"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </div>
              </>
            )}

            <div className="border-t border-border/50 pt-4">
              <h4 className="text-sm font-medium mb-4">高级配置</h4>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="connection_timeout">连接超时（秒）</Label>
                  <Input
                    id="connection_timeout"
                    type="number"
                    value={formData.connection_timeout}
                    onChange={(e) => setFormData({ ...formData, connection_timeout: parseInt(e.target.value) || 30 })}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="query_timeout">查询超时（秒）</Label>
                  <Input
                    id="query_timeout"
                    type="number"
                    value={formData.query_timeout}
                    onChange={(e) => setFormData({ ...formData, query_timeout: parseInt(e.target.value) || 60 })}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="pool_size">连接池大小</Label>
                  <Input
                    id="pool_size"
                    type="number"
                    value={formData.pool_size}
                    onChange={(e) => setFormData({ ...formData, pool_size: parseInt(e.target.value) || 10 })}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="max_overflow">最大溢出</Label>
                  <Input
                    id="max_overflow"
                    type="number"
                    value={formData.max_overflow}
                    onChange={(e) => setFormData({ ...formData, max_overflow: parseInt(e.target.value) || 20 })}
                  />
                </div>
              </div>
            </div>

            {testResult && (
              <div className={`p-4 rounded-lg border ${
                testResult.success 
                  ? 'border-green-200/50 bg-green-50/50 dark:bg-green-950/20' 
                  : 'border-red-200/50 bg-red-50/50 dark:bg-red-950/20'
              }`}>
                <div className="flex items-center gap-2">
                  {testResult.success ? (
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-600" />
                  )}
                  <span className={testResult.success ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}>
                    {testResult.message}
                  </span>
                </div>
                {testResult.server_version && (
                  <div className="mt-2 text-sm text-muted-foreground">
                    服务器版本: {testResult.server_version}
                  </div>
                )}
              </div>
            )}
          </div>
          
          <DialogFooter className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleTest}
              disabled={testing}
            >
              {testing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  测试中...
                </>
              ) : (
                <>
                  <TestTube className="h-4 w-4 mr-2" />
                  测试连接
                </>
              )}
            </Button>
            <Button onClick={handleSave}>
              {editingSource ? '保存修改' : '创建数据源'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-muted-foreground">
              确定要删除这个数据源吗？此操作不可恢复。
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
              取消
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}