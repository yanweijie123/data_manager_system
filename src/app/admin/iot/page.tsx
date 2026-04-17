'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Cpu, Plus, Edit, Trash2, RefreshCw, Search, Filter,
  Camera, Radio, Activity, ToggleLeft, Check, AlertCircle,
  Database, Eye, Clock, Wifi, WifiOff, XCircle, AlertTriangle,
  CheckCircle2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from '@/components/ui/alert-dialog';
import MainLayout from '@/components/layout/main-layout';
import { iotDeviceApi, datasourceApi, IoTDevice, IoTDeviceCreate, DataSource } from '@/lib/api';

const DEVICE_TYPE_OPTIONS = [
  { value: 'camera', label: '摄像头', icon: Camera },
  { value: 'sensor', label: '传感器', icon: Radio },
  { value: 'gateway', label: '网关', icon: Activity },
  { value: 'actuator', label: '执行器', icon: ToggleLeft },
] as const;

const STATUS_COLORS = {
  online: 'bg-green-500',
  offline: 'bg-gray-500',
  warning: 'bg-yellow-500',
  error: 'bg-red-500',
} as const;

export default function IoTDevicePage() {
  const [devices, setDevices] = useState<IoTDevice[]>([]);
  const [dataSources, setDataSources] = useState<DataSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const [showDeviceDialog, setShowDeviceDialog] = useState(false);
  const [showDataPreviewDialog, setShowDataPreviewDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showMessageDialog, setShowMessageDialog] = useState(false);
  const [editingDevice, setEditingDevice] = useState<IoTDevice | null>(null);
  const [selectedDevice, setSelectedDevice] = useState<IoTDevice | null>(null);
  const [deviceData, setDeviceData] = useState<any[]>([]);

  const [formData, setFormData] = useState<IoTDeviceCreate>({
    name: '',
    code: '',
    device_type: 'sensor',
    data_source_id: undefined,
    parameters: {},
    metadata: {},
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [messageType, setMessageType] = useState<'success' | 'error'>('success');
  const [messageContent, setMessageContent] = useState('');

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadingData, setLoadingData] = useState(false);

  const fetchDevices = useCallback(async () => {
    try {
      setLoading(true);
      const params: any = {};
      if (filterType !== 'all') params.device_type = filterType;
      if (filterStatus !== 'all') params.status = filterStatus;

      const data = await iotDeviceApi.list(params);
      setDevices(data);
    } catch (error) {
      console.error('Failed to fetch devices:', error);
      showMessage('error', '获取设备列表失败');
    } finally {
      setLoading(false);
    }
  }, [filterType, filterStatus]);

  const fetchDataSources = useCallback(async () => {
    try {
      const data = await datasourceApi.list();
      setDataSources(data.filter(ds => ds.status === 'active'));
    } catch (error: any) {
      console.error('Failed to fetch data sources:', error);
      // Don't show error toast for this - it's non-critical
    }
  }, []);

  useEffect(() => {
    fetchDevices();
    fetchDataSources();
  }, [fetchDevices, fetchDataSources]);

  const showMessage = (type: 'success' | 'error', content: string) => {
    setMessageType(type);
    setMessageContent(content);
    setShowMessageDialog(true);
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData.name.trim()) {
      errors.name = '名称不能为空';
    }
    if (!formData.code.trim()) {
      errors.code = '编码不能为空';
    }
    if (!formData.device_type) {
      errors.device_type = '请选择设备类型';
    }

    const existingDevice = devices.find(
      d => d.code === formData.code && d.id !== editingDevice?.id
    );
    if (existingDevice) {
      errors.code = '编码已存在';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleOpenCreateDialog = () => {
    setEditingDevice(null);
    setFormData({
      name: '',
      code: '',
      device_type: 'sensor',
      data_source_id: undefined,
      parameters: {},
      metadata: {},
    });
    setFormErrors({});
    setShowDeviceDialog(true);
  };

  const handleOpenEditDialog = (device: IoTDevice) => {
    setEditingDevice(device);
    setFormData({
      name: device.name,
      code: device.code,
      device_type: device.device_type,
      data_source_id: device.data_source_id,
      parameters: device.parameters || {},
      metadata: device.metadata || {},
    });
    setFormErrors({});
    setShowDeviceDialog(true);
  };

  const handleSaveDevice = async () => {
    if (!validateForm()) return;

    setSaving(true);
    try {
      if (editingDevice) {
        await iotDeviceApi.update(editingDevice.id, formData);
        showMessage('success', '设备更新成功');
      } else {
        await iotDeviceApi.create(formData);
        showMessage('success', '设备创建成功');
      }
      setShowDeviceDialog(false);
      fetchDevices();
    } catch (error: any) {
      showMessage('error', error?.response?.data?.detail || '保存设备失败');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenDeleteDialog = (device: IoTDevice) => {
    setSelectedDevice(device);
    setShowDeleteDialog(true);
  };

  const handleDeleteDevice = async () => {
    if (!selectedDevice) return;

    setDeleting(true);
    try {
      await iotDeviceApi.delete(selectedDevice.id);
      showMessage('success', '设备删除成功');
      setShowDeleteDialog(false);
      setSelectedDevice(null);
      fetchDevices();
    } catch (error: any) {
      showMessage('error', error?.response?.data?.detail || '删除设备失败');
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenDataPreview = async (device: IoTDevice) => {
    setSelectedDevice(device);
    setShowDataPreviewDialog(true);
    setLoadingData(true);

    try {
      const data = await iotDeviceApi.getData(device.id, { limit: 50 });
      setDeviceData(data);
    } catch (error) {
      console.error('Failed to fetch device data:', error);
      setDeviceData([]);
    } finally {
      setLoadingData(false);
    }
  };

  const getDeviceTypeIcon = (type: string) => {
    const option = DEVICE_TYPE_OPTIONS.find(opt => opt.value === type);
    const Icon = option?.icon || Cpu;
    return <Icon className="h-4 w-4" />;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'online':
        return <Wifi className="h-4 w-4 text-green-500" />;
      case 'offline':
        return <WifiOff className="h-4 w-4 text-gray-500" />;
      case 'warning':
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
      case 'error':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <WifiOff className="h-4 w-4" />;
    }
  };

  const filteredDevices = devices.filter(device => {
    const matchesSearch =
      device.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      device.code.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  const statistics = {
    total: devices.length,
    online: devices.filter(d => d.status === 'online').length,
    offline: devices.filter(d => d.status === 'offline').length,
    warning: devices.filter(d => d.status === 'warning').length,
    error: devices.filter(d => d.status === 'error').length,
  };

  return (
    <MainLayout>
      <div className="h-screen flex flex-col">
        <div className="border-b bg-background p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <h1 className="text-2xl font-bold">IoT 设备管理</h1>
              <div className="flex items-center gap-2">
                <Badge variant="outline">总计: {statistics.total}</Badge>
                <Badge variant="outline" className="bg-green-500/10 text-green-600">
                  <Wifi className="h-3 w-3 mr-1" />
                  在线: {statistics.online}
                </Badge>
                <Badge variant="outline" className="bg-gray-500/10 text-gray-600">
                  <WifiOff className="h-3 w-3 mr-1" />
                  离线: {statistics.offline}
                </Badge>
                {statistics.warning > 0 && (
                  <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600">
                    <AlertTriangle className="h-3 w-3 mr-1" />
                    警告: {statistics.warning}
                  </Badge>
                )}
                {statistics.error > 0 && (
                  <Badge variant="outline" className="bg-red-500/10 text-red-600">
                    <XCircle className="h-3 w-3 mr-1" />
                    错误: {statistics.error}
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={fetchDevices}>
                <RefreshCw className="h-4 w-4 mr-2" />
                刷新
              </Button>
              <Button size="sm" onClick={handleOpenCreateDialog}>
                <Plus className="h-4 w-4 mr-2" />
                添加设备
              </Button>
            </div>
          </div>
        </div>

        <div className="flex-1 flex overflow-hidden">
          <div className="flex-1 flex flex-col">
            <div className="p-4 border-b">
              <div className="flex items-center gap-4">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="搜索设备名称或编码..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Select value={filterType} onValueChange={setFilterType}>
                  <SelectTrigger className="w-36">
                    <SelectValue placeholder="设备类型" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部类型</SelectItem>
                    {DEVICE_TYPE_OPTIONS.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="w-36">
                    <SelectValue placeholder="状态" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部状态</SelectItem>
                    <SelectItem value="online">在线</SelectItem>
                    <SelectItem value="offline">离线</SelectItem>
                    <SelectItem value="warning">警告</SelectItem>
                    <SelectItem value="error">错误</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <ScrollArea className="flex-1">
              <div className="p-4">
                {loading ? (
                  <div className="flex items-center justify-center h-64">
                    <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredDevices.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                    <Cpu className="h-12 w-12 mb-4 opacity-50" />
                    <p>暂无设备</p>
                    <Button
                      variant="link"
                      className="mt-2"
                      onClick={handleOpenCreateDialog}
                    >
                      添加第一个设备
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {filteredDevices.map(device => (
                      <Card
                        key={device.id}
                        className="hover:shadow-md transition-shadow cursor-pointer"
                        onClick={() => handleOpenEditDialog(device)}
                      >
                        <CardHeader className="pb-2">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-2">
                              <div className={`p-2 rounded-lg ${
                                device.device_type === 'camera' ? 'bg-blue-500/10 text-blue-600' :
                                device.device_type === 'sensor' ? 'bg-green-500/10 text-green-600' :
                                device.device_type === 'gateway' ? 'bg-purple-500/10 text-purple-600' :
                                'bg-orange-500/10 text-orange-600'
                              }`}>
                                {getDeviceTypeIcon(device.device_type)}
                              </div>
                              <div>
                                <CardTitle className="text-base">{device.name}</CardTitle>
                                <p className="text-xs text-muted-foreground font-mono">{device.code}</p>
                              </div>
                            </div>
                            {getStatusIcon(device.status)}
                          </div>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-muted-foreground">类型</span>
                              <Badge variant="outline">
                                {DEVICE_TYPE_OPTIONS.find(t => t.value === device.device_type)?.label || device.device_type}
                              </Badge>
                            </div>
                            {device.data_source_id && (
                              <div className="flex items-center gap-1 text-sm">
                                <Database className="h-3 w-3 text-muted-foreground" />
                                <span className="text-muted-foreground">数据源</span>
                                <span className="ml-auto">
                                  {dataSources.find(ds => ds.id === device.data_source_id)?.name || `#${device.data_source_id}`}
                                </span>
                              </div>
                            )}
                            {device.last_data_at && (
                              <div className="flex items-center gap-1 text-sm">
                                <Clock className="h-3 w-3 text-muted-foreground" />
                                <span className="text-muted-foreground">最后数据</span>
                                <span className="ml-auto text-xs">
                                  {new Date(device.last_data_at).toLocaleString()}
                                </span>
                              </div>
                            )}
                          </div>
                          <Separator className="my-3" />
                          <div className="flex items-center justify-between">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenDataPreview(device);
                              }}
                            >
                              <Eye className="h-3 w-3 mr-1" />
                              预览
                            </Button>
                            <div className="flex gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenEditDialog(device);
                                }}
                              >
                                <Edit className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-red-500 hover:text-red-600"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenDeleteDialog(device);
                                }}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>
      </div>

      <Dialog open={showDeviceDialog} onOpenChange={setShowDeviceDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingDevice ? '编辑设备' : '添加设备'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>名称 *</Label>
                <Input
                  placeholder="设备名称"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
                {formErrors.name && (
                  <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    {formErrors.name}
                  </p>
                )}
              </div>
              <div>
                <Label>编码 *</Label>
                <Input
                  placeholder="唯一编码"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                />
                {formErrors.code && (
                  <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    {formErrors.code}
                  </p>
                )}
              </div>
              <div>
                <Label>设备类型 *</Label>
                <Select
                  value={formData.device_type}
                  onValueChange={(v) => setFormData({ ...formData, device_type: v as any })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="选择设备类型" />
                  </SelectTrigger>
                  <SelectContent>
                    {DEVICE_TYPE_OPTIONS.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>
                        <div className="flex items-center gap-2">
                          {getDeviceTypeIcon(opt.value)}
                          <span>{opt.label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.device_type && (
                  <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    {formErrors.device_type}
                  </p>
                )}
              </div>
              <div>
                <Label>关联数据源</Label>
                <Select
                  value={formData.data_source_id?.toString() || 'none'}
                  onValueChange={(v) => setFormData({
                    ...formData,
                    data_source_id: v === 'none' ? undefined : parseInt(v)
                  })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="选择数据源（可选）" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">无</SelectItem>
                    {dataSources.map(ds => (
                      <SelectItem key={ds.id} value={ds.id.toString()}>
                        <div className="flex items-center gap-2">
                          <Database className="h-3 w-3" />
                          <span>{ds.name}</span>
                          <Badge variant="outline" className="ml-2 text-xs">
                            {ds.type}
                          </Badge>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label>参数配置 (JSON)</Label>
              <Textarea
                placeholder='{"key": "value"}'
                value={formData.parameters ? JSON.stringify(formData.parameters, null, 2) : ''}
                onChange={(e) => {
                  try {
                    const value = e.target.value.trim() ? JSON.parse(e.target.value) : {};
                    setFormData({ ...formData, parameters: value });
                    setFormErrors({ ...formErrors, parameters: '' });
                  } catch {
                    setFormErrors({ ...formErrors, parameters: 'JSON格式错误' });
                  }
                }}
                className="font-mono text-sm h-24"
              />
              {formErrors.parameters && (
                <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  {formErrors.parameters}
                </p>
              )}
            </div>

            <div>
              <Label>元数据 (JSON)</Label>
              <Textarea
                placeholder='{"location": "indoor", "version": "1.0"}'
                value={formData.metadata ? JSON.stringify(formData.metadata, null, 2) : ''}
                onChange={(e) => {
                  try {
                    const value = e.target.value.trim() ? JSON.parse(e.target.value) : {};
                    setFormData({ ...formData, metadata: value });
                    setFormErrors({ ...formErrors, metadata: '' });
                  } catch {
                    setFormErrors({ ...formErrors, metadata: 'JSON格式错误' });
                  }
                }}
                className="font-mono text-sm h-24"
              />
              {formErrors.metadata && (
                <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  {formErrors.metadata}
                </p>
              )}
            </div>
          </div>
          <DialogFooter className="mt-6">
            <Button variant="outline" onClick={() => setShowDeviceDialog(false)}>
              取消
            </Button>
            <Button onClick={handleSaveDevice} disabled={saving}>
              {saving ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  保存中...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  保存
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showDataPreviewDialog} onOpenChange={setShowDataPreviewDialog}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>
              设备数据预览 - {selectedDevice?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            {selectedDevice && (
              <div className="flex items-center gap-4 p-3 bg-muted rounded-lg">
                <div className="flex items-center gap-2">
                  {getDeviceTypeIcon(selectedDevice.device_type)}
                  <span className="font-medium">{selectedDevice.name}</span>
                </div>
                <Badge variant="outline">{selectedDevice.code}</Badge>
                <div className="ml-auto flex items-center gap-1">
                  {getStatusIcon(selectedDevice.status)}
                  <span className="text-sm capitalize">{selectedDevice.status}</span>
                </div>
              </div>
            )}

            {loadingData ? (
              <div className="flex items-center justify-center h-64">
                <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : deviceData.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
                <Activity className="h-12 w-12 mb-4 opacity-50" />
                <p>暂无数据</p>
              </div>
            ) : (
              <ScrollArea className="h-96">
                <div className="space-y-2">
                  {deviceData.map((item, index) => (
                    <div
                      key={item.id || index}
                      className="p-3 bg-muted rounded-lg"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <Badge variant="outline" className="text-xs">
                          #{index + 1}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {new Date(item.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <pre className="text-xs font-mono bg-background p-2 rounded overflow-x-auto">
                        {JSON.stringify(item.data, null, 2)}
                      </pre>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDataPreviewDialog(false)}>
              关闭
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除设备 "{selectedDevice?.name}" 吗？此操作不可撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteDevice}
              className="bg-red-500 hover:bg-red-600"
              disabled={deleting}
            >
              {deleting ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  删除中...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4 mr-2" />
                  删除
                </>
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={showMessageDialog} onOpenChange={setShowMessageDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {messageType === 'success' ? '成功' : '错误'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="flex items-start gap-3">
              {messageType === 'success' ? (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 text-green-600">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 text-red-600">
                  <XCircle className="h-5 w-5" />
                </div>
              )}
              <div className="flex-1 pt-1">
                <p className="text-sm">{messageContent}</p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setShowMessageDialog(false)}>确认</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
