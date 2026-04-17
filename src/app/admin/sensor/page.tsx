'use client';

import { useState, useEffect } from 'react';
import {
  Plus, Edit, Trash2, RefreshCw, Search, Filter,
  Thermometer, Droplets, Gauge, Activity, Wifi, WifiOff,
  AlertTriangle, XCircle, Eye, MapPin, Clock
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
import { sensorApi, protocolApi } from '@/lib/api';
import type { Sensor, Protocol } from '@/lib/api';

const SENSOR_TYPES = [
  { value: 'temperature', label: '温度', icon: Thermometer },
  { value: 'humidity', label: '湿度', icon: Droplets },
  { value: 'pressure', label: '压力', icon: Gauge },
  { value: 'flow', label: '流量', icon: Activity },
  { value: 'level', label: '液位', icon: Gauge },
  { value: 'vibration', label: '振动', icon: Activity },
  { value: 'gas', label: '气体', icon: AlertTriangle },
  { value: 'smoke', label: '烟雾', icon: AlertTriangle },
  { value: 'fire', label: '火灾', icon: AlertTriangle },
  { value: 'intrusion', label: '入侵', icon: AlertTriangle },
  { value: 'other', label: '其他', icon: Activity },
];

export default function SensorPage() {
  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [protocols, setProtocols] = useState<Protocol[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editingSensor, setEditingSensor] = useState<Sensor | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [showDataDialog, setShowDataDialog] = useState(false);
  const [viewingSensor, setViewingSensor] = useState<Sensor | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    sensor_type: 'temperature',
    manufacturer: '',
    model: '',
    serial_number: '',
    protocol_id: '',
    data_source_id: '',
    latitude: '',
    longitude: '',
    location: '',
    parameters: '{}',
    metadata: '{}',
  });

  const loadSensors = async () => {
    try {
      setLoading(true);
      const data = await sensorApi.list();
      setSensors(data);
    } catch (error) {
      toast.error('加载传感器列表失败');
    } finally {
      setLoading(false);
    }
  };

  const loadProtocols = async () => {
    try {
      const data = await protocolApi.list({ is_active: 1 });
      setProtocols(data);
    } catch (error) {
      console.error('Failed to load protocols', error);
    }
  };

  useEffect(() => {
    loadSensors();
    loadProtocols();
  }, []);

  const openCreateDialog = () => {
    setEditingSensor(null);
    setFormData({
      name: '',
      code: '',
      sensor_type: 'temperature',
      manufacturer: '',
      model: '',
      serial_number: '',
      protocol_id: '',
      data_source_id: '',
      latitude: '',
      longitude: '',
      location: '',
      parameters: '{}',
      metadata: '{}',
    });
    setShowDialog(true);
  };

  const openEditDialog = (sensor: Sensor) => {
    setEditingSensor(sensor);
    setFormData({
      name: sensor.name,
      code: sensor.code,
      sensor_type: sensor.sensor_type,
      manufacturer: sensor.manufacturer || '',
      model: sensor.model || '',
      serial_number: sensor.serial_number || '',
      protocol_id: sensor.protocol_id?.toString() || '',
      data_source_id: sensor.data_source_id?.toString() || '',
      latitude: sensor.latitude || '',
      longitude: sensor.longitude || '',
      location: sensor.location || '',
      parameters: sensor.parameters ? JSON.stringify(sensor.parameters) : '{}',
      metadata: sensor.metadata ? JSON.stringify(sensor.metadata) : '{}',
    });
    setShowDialog(true);
  };

  const handleSave = async () => {
    try {
      const payload = {
        ...formData,
        protocol_id: formData.protocol_id ? parseInt(formData.protocol_id) : undefined,
        data_source_id: formData.data_source_id ? parseInt(formData.data_source_id) : undefined,
        latitude: formData.latitude || undefined,
        longitude: formData.longitude || undefined,
        parameters: JSON.parse(formData.parameters || '{}'),
        metadata: JSON.parse(formData.metadata || '{}'),
      };

      if (editingSensor) {
        await sensorApi.update(editingSensor.id, payload);
        toast.success('传感器更新成功');
      } else {
        await sensorApi.create(payload);
        toast.success('传感器创建成功');
      }
      setShowDialog(false);
      loadSensors();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || '保存失败');
    }
  };

  const handleDelete = async () => {
    if (!deletingId) return;
    try {
      await sensorApi.delete(deletingId);
      toast.success('传感器已删除');
      setShowDeleteDialog(false);
      loadSensors();
    } catch (error) {
      toast.error('删除失败');
    }
  };

  const filteredSensors = sensors.filter(s => {
    const matchesSearch = s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         s.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (s.location && s.location.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesType = filterType === 'all' || s.sensor_type === filterType;
    const matchesStatus = filterStatus === 'all' || s.status === filterStatus;
    return matchesSearch && matchesType && matchesStatus;
  });

  const getSensorIcon = (type: string) => {
    const sensorType = SENSOR_TYPES.find(t => t.value === type);
    const Icon = sensorType?.icon || Activity;
    return <Icon className="h-5 w-5" />;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'online':
        return <Wifi className="h-4 w-4 text-green-500" />;
      case 'offline':
        return <WifiOff className="h-4 w-4 text-gray-400" />;
      case 'warning':
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
      case 'error':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <WifiOff className="h-4 w-4" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'online':
        return 'bg-green-100 text-green-800';
      case 'offline':
        return 'bg-gray-100 text-gray-800';
      case 'warning':
        return 'bg-yellow-100 text-yellow-800';
      case 'error':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const statistics = {
    total: sensors.length,
    online: sensors.filter(s => s.status === 'online').length,
    offline: sensors.filter(s => s.status === 'offline').length,
    warning: sensors.filter(s => s.status === 'warning').length,
    error: sensors.filter(s => s.status === 'error').length,
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">物联传感器管理</h1>
            <p className="text-muted-foreground mt-1">管理物联网传感器设备</p>
          </div>
          <Button onClick={openCreateDialog}>
            <Plus className="h-4 w-4 mr-2" />
            新建传感器
          </Button>
        </div>

        <div className="grid grid-cols-5 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <div className="text-2xl font-bold">{statistics.total}</div>
                <div className="text-sm text-muted-foreground">传感器总数</div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{statistics.online}</div>
                <div className="text-sm text-muted-foreground">在线</div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-600">{statistics.offline}</div>
                <div className="text-sm text-muted-foreground">离线</div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <div className="text-2xl font-bold text-yellow-600">{statistics.warning}</div>
                <div className="text-sm text-muted-foreground">警告</div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">{statistics.error}</div>
                <div className="text-sm text-muted-foreground">错误</div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex gap-4 items-center">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="搜索传感器名称、编码或位置..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10" />
          </div>
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-[150px]">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue placeholder="传感器类型" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部类型</SelectItem>
              {SENSOR_TYPES.map(type => (
                <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-[120px]">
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
          <Button variant="outline" onClick={loadSensors}>
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredSensors.map(sensor => (
              <Card key={sensor.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-primary/10 rounded-lg">
                        {getSensorIcon(sensor.sensor_type)}
                      </div>
                      <div>
                        <CardTitle className="text-base">{sensor.name}</CardTitle>
                        <code className="text-xs text-muted-foreground">{sensor.code}</code>
                      </div>
                    </div>
                    <Badge className={getStatusColor(sensor.status)}>
                      {getStatusIcon(sensor.status)}
                      <span className="ml-1">{sensor.status}</span>
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">类型:</span>
                    <Badge variant="outline">{sensor.sensor_type}</Badge>
                  </div>
                  {sensor.location && (
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <MapPin className="h-3 w-3" />
                      <span className="truncate">{sensor.location}</span>
                    </div>
                  )}
                  {sensor.last_data_at && (
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      <span>{new Date(sensor.last_data_at).toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex gap-2 pt-2 border-t">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        setViewingSensor(sensor);
                        setShowDataDialog(true);
                      }}
                    >
                      <Eye className="h-3 w-3 mr-1" />
                      详情
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditDialog(sensor)}
                    >
                      <Edit className="h-3 w-3" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setDeletingId(sensor.id);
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

        {filteredSensors.length === 0 && !loading && (
          <div className="text-center py-12 text-muted-foreground">
            <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>暂无传感器数据</p>
            <Button variant="link" onClick={openCreateDialog}>创建第一个传感器</Button>
          </div>
        )}
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingSensor ? '编辑传感器' : '新建传感器'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>传感器名称 *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="输入传感器名称" />
              </div>
              <div className="space-y-2">
                <Label>传感器编码 *</Label>
                <Input
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  placeholder="唯一编码" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>传感器类型 *</Label>
                <Select value={formData.sensor_type} onValueChange={(v) => setFormData({ ...formData, sensor_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SENSOR_TYPES.map(type => (
                      <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>关联协议</Label>
                <Select value={formData.protocol_id} onValueChange={(v) => setFormData({ ...formData, protocol_id: v })}>
                  <SelectTrigger><SelectValue placeholder="选择协议" /></SelectTrigger>
                  <SelectContent>
                    {protocols.map(p => (
                      <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>制造商</Label>
                <Input
                  value={formData.manufacturer}
                  onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                  placeholder="制造商" />
              </div>
              <div className="space-y-2">
                <Label>型号</Label>
                <Input
                  value={formData.model}
                  onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                  placeholder="型号" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>经度</Label>
                <Input
                  value={formData.latitude}
                  onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                  placeholder="如: 116.4074" />
              </div>
              <div className="space-y-2">
                <Label>纬度</Label>
                <Input
                  value={formData.longitude}
                  onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                  placeholder="如: 39.9042" />
              </div>
            </div>

            <div className="space-y-2">
              <Label>安装位置</Label>
              <Input
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="详细安装位置" />
            </div>

            <div className="space-y-2">
              <Label>序列号</Label>
              <Input
                value={formData.serial_number}
                onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                placeholder="设备序列号" />
            </div>

            <div className="space-y-2">
              <Label>参数配置 (JSON)</Label>
              <Textarea
                value={formData.parameters}
                onChange={(e) => setFormData({ ...formData, parameters: e.target.value })}
                placeholder='{"interval": 60, "unit": "celsius"}'
                className="font-mono text-sm"
                rows={3} />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>取消</Button>
            <Button onClick={handleSave}>
              {editingSensor ? '保存修改' : '创建'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showDataDialog} onOpenChange={setShowDataDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>传感器详情</DialogTitle>
          </DialogHeader>
          {viewingSensor && (
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm text-muted-foreground">名称</div>
                  <div className="font-medium">{viewingSensor.name}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">编码</div>
                  <div className="font-medium">{viewingSensor.code}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">类型</div>
                  <div className="font-medium">{viewingSensor.sensor_type}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">状态</div>
                  <Badge className={getStatusColor(viewingSensor.status)}>
                    {getStatusIcon(viewingSensor.status)}
                    <span className="ml-1">{viewingSensor.status}</span>
                  </Badge>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">制造商</div>
                  <div className="font-medium">{viewingSensor.manufacturer || '-'}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">型号</div>
                  <div className="font-medium">{viewingSensor.model || '-'}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">位置</div>
                  <div className="font-medium">{viewingSensor.location || '-'}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">最后数据时间</div>
                  <div className="font-medium">
                    {viewingSensor.last_data_at ? new Date(viewingSensor.last_data_at).toLocaleString() : '-'}
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setShowDataDialog(false)}>关闭</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
          </DialogHeader>
          <p className="py-4">确定要删除这个传感器吗？此操作不可撤销。</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>取消</Button>
            <Button variant="destructive" onClick={handleDelete}>删除</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
