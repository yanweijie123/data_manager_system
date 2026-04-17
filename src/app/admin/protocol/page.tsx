'use client';

import { useState, useEffect } from 'react';
import {
  Plus, Edit, Trash2, TestTube, RefreshCw, Server,
  CheckCircle2, XCircle, Loader2, Search, Filter, FileText
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import MainLayout from '@/components/layout/main-layout';
import { protocolApi, Protocol } from '@/lib/api';

const PROTOCOL_TYPES = [
  { value: 'mqtt', label: 'MQTT' },
  { value: 'http', label: 'HTTP' },
  { value: 'modbus', label: 'Modbus' },
  { value: 'tcp', label: 'TCP' },
  { value: 'udp', label: 'UDP' },
  { value: 'coap', label: 'CoAP' },
  { value: 'opcua', label: 'OPC UA' },
  { value: 'websocket', label: 'WebSocket' },
  { value: 'custom', label: '自定义' },
];

const TRANSPORT_LAYERS = [
  { value: 'tcp', label: 'TCP' },
  { value: 'udp', label: 'UDP' },
  { value: 'websocket', label: 'WebSocket' },
];

const AUTH_TYPES = [
  { value: 'none', label: '无' },
  { value: 'basic', label: 'Basic Auth' },
  { value: 'bearer', label: 'Bearer Token' },
  { value: 'api_key', label: 'API Key' },
  { value: 'tls', label: 'TLS' },
];

export default function ProtocolPage() {
  const [protocols, setProtocols] = useState<Protocol[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editingProtocol, setEditingProtocol] = useState<Protocol | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{success: boolean; message: string} | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('all');

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    version: '1.0',
    description: '',
    protocol_type: 'mqtt',
    transport_layer: 'tcp',
    port: '',
    host: '',
    auth_type: 'none',
    config: '{}',
    spec_document: '{}',
  });

  const loadProtocols = async () => {
    try {
      setLoading(true);
      const data = await protocolApi.list();
      setProtocols(data);
    } catch (error) {
      toast.error('加载协议列表失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProtocols();
  }, []);

  const openCreateDialog = () => {
    setEditingProtocol(null);
    setFormData({
      name: '',
      code: '',
      version: '1.0',
      description: '',
      protocol_type: 'mqtt',
      transport_layer: 'tcp',
      port: '',
      host: '',
      auth_type: 'none',
      config: '{}',
      spec_document: '{}',
    });
    setTestResult(null);
    setShowDialog(true);
  };

  const openEditDialog = (protocol: Protocol) => {
    setEditingProtocol(protocol);
    setFormData({
      name: protocol.name,
      code: protocol.code,
      version: protocol.version,
      description: protocol.description || '',
      protocol_type: protocol.protocol_type,
      transport_layer: protocol.transport_layer,
      port: protocol.port?.toString() || '',
      host: protocol.host || '',
      auth_type: protocol.auth_type,
      config: protocol.config ? JSON.stringify(protocol.config) : '{}',
      spec_document: protocol.spec_document ? JSON.stringify(protocol.spec_document) : '{}',
    });
    setTestResult(null);
    setShowDialog(true);
  };

  const handleSave = async () => {
    try {
      const payload = {
        ...formData,
        port: formData.port ? parseInt(formData.port) : undefined,
        config: JSON.parse(formData.config || '{}'),
        spec_document: JSON.parse(formData.spec_document || '{}'),
      };

      if (editingProtocol) {
        await protocolApi.update(editingProtocol.id, payload);
        toast.success('协议更新成功');
      } else {
        await protocolApi.create(payload);
        toast.success('协议创建成功');
      }
      setShowDialog(false);
      loadProtocols();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || '保存失败');
    }
  };

  const handleDelete = async () => {
    if (!deletingId) return;
    try {
      await protocolApi.delete(deletingId);
      toast.success('协议已删除');
      setShowDeleteDialog(false);
      loadProtocols();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || '删除失败');
    }
  };

  const handleTest = async () => {
    try {
      setTesting(true);
      setTestResult(null);

      const payload = {
        protocol_type: formData.protocol_type,
        host: formData.host || undefined,
        port: formData.port ? parseInt(formData.port) : undefined,
        config: JSON.parse(formData.config || '{}'),
      };

      const result = await protocolApi.test(payload);
      setTestResult(result);

      if (result.success) {
        toast.success('连接测试成功');
      } else {
        toast.error('连接测试失败');
      }
    } catch (error) {
      setTestResult({ success: false, message: '测试请求失败' });
      toast.error('测试请求失败');
    } finally {
      setTesting(false);
    }
  };

  const filteredProtocols = protocols.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         p.code.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterType === 'all' || p.protocol_type === filterType;
    return matchesSearch && matchesFilter;
  });

  const getTypeIcon = (type: string) => {
    return <Server className="h-4 w-4" />;
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">协议管理</h1>
            <p className="text-muted-foreground mt-1">管理物联网设备通信协议</p>
          </div>
          <Button onClick={openCreateDialog}>
            <Plus className="h-4 w-4 mr-2" />
            新建协议
          </Button>
        </div>

        <div className="flex gap-4 items-center">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="搜索协议名称或代码..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-[180px]">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue placeholder="协议类型" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部类型</SelectItem>
              {PROTOCOL_TYPES.map(type => (
                <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={loadProtocols}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProtocols.map(protocol => (
              <Card key={protocol.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      {getTypeIcon(protocol.protocol_type)}
                      <CardTitle className="text-lg">{protocol.name}</CardTitle>
                    </div>
                    <Badge variant={protocol.is_active ? "default" : "secondary"}>
                      {protocol.is_active ? '启用' : '禁用'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">代码:</span>
                    <code className="text-xs bg-muted px-2 py-1 rounded">{protocol.code}</code>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">类型:</span>
                    <Badge variant="outline">{protocol.protocol_type.toUpperCase()}</Badge>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">版本:</span>
                    <span>{protocol.version}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">传输层:</span>
                    <span>{protocol.transport_layer.toUpperCase()}</span>
                  </div>
                  {protocol.port && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">端口:</span>
                      <span>{protocol.port}</span>
                    </div>
                  )}
                  <div className="flex gap-2 pt-3 border-t">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => openEditDialog(protocol)}
                    >
                      <Edit className="h-3 w-3 mr-1" />
                      编辑
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setDeletingId(protocol.id);
                        setShowDeleteDialog(true);
                      }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {filteredProtocols.length === 0 && !loading && (
          <div className="text-center py-12 text-muted-foreground">
            <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>暂无协议数据</p>
            <Button variant="link" onClick={openCreateDialog}>创建第一个协议</Button>
          </div>
        )}
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingProtocol ? '编辑协议' : '新建协议'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>协议名称 *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="输入协议名称" />
              </div>
              <div className="space-y-2">
                <Label>协议代码 *</Label>
                <Input
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  placeholder="如: mqtt, modbus" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>协议类型 *</Label>
                <Select value={formData.protocol_type} onValueChange={(v) => setFormData({ ...formData, protocol_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PROTOCOL_TYPES.map(type => (
                      <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>传输层</Label>
                <Select value={formData.transport_layer} onValueChange={(v) => setFormData({ ...formData, transport_layer: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TRANSPORT_LAYERS.map(type => (
                      <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>认证方式</Label>
                <Select value={formData.auth_type} onValueChange={(v) => setFormData({ ...formData, auth_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {AUTH_TYPES.map(type => (
                      <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>版本</Label>
                <Input
                  value={formData.version}
                  onChange={(e) => setFormData({ ...formData, version: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>主机</Label>
                <Input
                  value={formData.host}
                  onChange={(e) => setFormData({ ...formData, host: e.target.value })}
                  placeholder="如: localhost" />
              </div>
              <div className="space-y-2">
                <Label>端口</Label>
                <Input
                  type="number"
                  value={formData.port}
                  onChange={(e) => setFormData({ ...formData, port: e.target.value })}
                  placeholder="如: 1883" />
              </div>
            </div>

            <div className="space-y-2">
              <Label>描述</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="协议描述信息" />
            </div>

            <div className="space-y-2">
              <Label>配置 (JSON)</Label>
              <Textarea
                value={formData.config}
                onChange={(e) => setFormData({ ...formData, config: e.target.value })}
                placeholder='{"key": "value"}'
                className="font-mono text-sm"
                rows={4} />
            </div>

            {testResult && (
              <div className={`p-4 rounded-lg ${testResult.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                <div className="flex items-center gap-2">
                  {testResult.success ? (
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-500" />
                  )}
                  <span className={testResult.success ? 'text-green-700' : 'text-red-700'}>
                    {testResult.message}
                  </span>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={handleTest} disabled={testing}>
              {testing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <TestTube className="h-4 w-4 mr-2" />}
              测试连接
            </Button>
            <Button onClick={handleSave}>
              {editingProtocol ? '保存修改' : '创建'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
          </DialogHeader>
          <p className="py-4">确定要删除这个协议吗？此操作不可撤销。</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>取消</Button>
            <Button variant="destructive" onClick={handleDelete}>删除</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
