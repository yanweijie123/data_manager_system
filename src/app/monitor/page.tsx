'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { 
  MapPin, Video, AlertTriangle, Wifi, WifiOff, Search, Filter, 
  Layers, Plus, Settings, RefreshCw, X, Play, Square, ChevronDown,
  Camera, Server, Activity, Bell, BellOff
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import MainLayout from '@/components/layout/main-layout';

interface MonitorPoint {
  id: number;
  name: string;
  code: string;
  category: string;
  latitude: string;
  longitude: string;
  address: string;
  status: string;
  is_online: boolean;
  stream_url: string;
  snapshot_url: string;
  parameters: Record<string, any>;
  description: string;
  icon: string;
  group_name: string;
  created_at: string;
  updated_at: string;
}

interface MonitorStatistics {
  total_points: number;
  online_points: number;
  offline_points: number;
  alert_count: number;
  categories: Record<string, number>;
  groups: Record<string, number>;
}

interface MonitorAlert {
  id: number;
  point_id: number;
  alert_type: string;
  severity: string;
  message: string;
  parameters: Record<string, any>;
  is_read: boolean;
  is_resolved: boolean;
  resolved_at: string | null;
  resolved_by: string | null;
  created_at: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://backend:8000';

export default function MonitorPage() {
  const [points, setPoints] = useState<MonitorPoint[]>([]);
  const [statistics, setStatistics] = useState<MonitorStatistics | null>(null);
  const [alerts, setAlerts] = useState<MonitorAlert[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [groups, setGroups] = useState<string[]>([]);
  const [selectedPoint, setSelectedPoint] = useState<MonitorPoint | null>(null);
  const [showVideoDialog, setShowVideoDialog] = useState(false);
  const [showPointDialog, setShowPointDialog] = useState(false);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterGroup, setFilterGroup] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [mapCenter, setMapCenter] = useState({ lat: 39.9042, lng: 116.4074 });
  const [mapZoom, setMapZoom] = useState(12);
  const [mapLayer, setMapLayer] = useState<'standard' | 'satellite' | 'terrain'>('standard');
  const mapRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  
  // 添加点位表单状态
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    category: '',
    group_name: '',
    latitude: '',
    longitude: '',
    address: '',
    stream_url: '',
    description: ''
  });
  
  // 测试连接状态
  const [testConnectionStatus, setTestConnectionStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [testConnectionMessage, setTestConnectionMessage] = useState('');
  
  // 消息对话框状态
  const [showMessageDialog, setShowMessageDialog] = useState(false);
  const [messageType, setMessageType] = useState<'success' | 'error'>('success');
  const [messageContent, setMessageContent] = useState('');

  const fetchData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filterCategory !== 'all') params.append('category', filterCategory);
      if (filterGroup !== 'all') params.append('group_name', filterGroup);
      if (filterStatus !== 'all') params.append('is_online', filterStatus);
      if (searchQuery) params.append('search', searchQuery);

      const [pointsRes, statsRes, alertsRes, categoriesRes, groupsRes] = await Promise.all([
        fetch(`${API_BASE}/api/monitor/points?${params}`),
        fetch(`${API_BASE}/api/monitor/statistics`),
        fetch(`${API_BASE}/api/monitor/alerts?limit=20`),
        fetch(`${API_BASE}/api/monitor/categories`),
        fetch(`${API_BASE}/api/monitor/groups`)
      ]);

      if (pointsRes.ok) setPoints(await pointsRes.json());
      if (statsRes.ok) setStatistics(await statsRes.json());
      if (alertsRes.ok) setAlerts(await alertsRes.json());
      if (categoriesRes.ok) setCategories(await categoriesRes.json());
      if (groupsRes.ok) setGroups(await groupsRes.json());
    } catch (error) {
      console.error('Failed to fetch data:', error);
    }
  }, [filterCategory, filterGroup, filterStatus, searchQuery]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

  useEffect(() => {
    const wsUrl = API_BASE.replace('http', 'ws') + '/api/monitor/ws';
    wsRef.current = new WebSocket(wsUrl);
    
    wsRef.current.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'status_update') {
        setPoints(prev => prev.map(p => 
          p.id === data.point_id ? { ...p, ...data.data } : p
        ));
      } else if (data.type === 'alert') {
        setAlerts(prev => [data.data, ...prev].slice(0, 20));
      }
    };

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  const handlePointClick = (point: MonitorPoint) => {
    setSelectedPoint(point);
    setShowPointDialog(true);
  };

  const handleVideoClick = (point: MonitorPoint) => {
    setSelectedPoint(point);
    setShowVideoDialog(true);
  };

  const getStatusColor = (isOnline: boolean, status: string) => {
    if (!isOnline) return 'bg-gray-500';
    switch (status) {
      case 'normal': return 'bg-green-500';
      case 'warning': return 'bg-yellow-500';
      case 'error': return 'bg-red-500';
      default: return 'bg-blue-500';
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-500';
      case 'error': return 'bg-orange-500';
      case 'warning': return 'bg-yellow-500';
      default: return 'bg-blue-500';
    }
  };

  const getMapTileUrl = () => {
    switch (mapLayer) {
      case 'satellite':
        return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      case 'terrain':
        return 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';
      default:
        return 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    }
  };
  
  // 显示消息对话框
  const showMessage = (type: 'success' | 'error', content: string) => {
    setMessageType(type);
    setMessageContent(content);
    setShowMessageDialog(true);
  };
  
  // 测试连接函数
  const handleTestConnection = async () => {
    if (!formData.stream_url) {
      showMessage('error', '请输入视频流地址');
      setTestConnectionStatus('error');
      return;
    }
    
    setTestConnectionStatus('testing');
    setTestConnectionMessage('正在测试连接...');
    
    try {
      const response = await fetch(`${API_BASE}/api/monitor/test-connection`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          stream_url: formData.stream_url
        })
      });
      
      if (response.ok) {
        const data = await response.json();
        setTestConnectionMessage(data.message || '连接测试成功');
        setTestConnectionStatus('success');
      } else {
        const errorData = await response.json();
        setTestConnectionMessage(errorData.detail || '连接测试失败');
        setTestConnectionStatus('error');
      }
    } catch (error) {
      setTestConnectionMessage('连接测试失败，请检查网络连接');
      setTestConnectionStatus('error');
    }
  };
  
  // 保存点位函数
  const handleSavePoint = async () => {
    // 验证必填字段
    if (!formData.name || !formData.code || !formData.latitude || !formData.longitude) {
      showMessage('error', '请填写必填字段');
      return;
    }
    
    try {
      const response = await fetch(`${API_BASE}/api/monitor/points`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...formData,
          latitude: parseFloat(formData.latitude),
          longitude: parseFloat(formData.longitude)
        })
      });
      
      if (response.ok) {
        showMessage('success', '点位添加成功');
        setShowAddDialog(false);
        fetchData();
        // 重置表单
        setFormData({
          name: '',
          code: '',
          category: '',
          group_name: '',
          latitude: '',
          longitude: '',
          address: '',
          stream_url: '',
          description: ''
        });
        setTestConnectionStatus('idle');
        setTestConnectionMessage('');
      } else {
        const errorData = await response.json();
        showMessage('error', `添加失败: ${errorData.detail || '未知错误'}`);
      }
    } catch (error) {
      showMessage('error', '添加失败，请检查网络连接');
    }
  };

  return (
    <MainLayout>
      <div className="h-screen flex flex-col">
        <div className="border-b bg-background p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <h1 className="text-2xl font-bold">GIS 监控可视化系统</h1>
              <div className="flex items-center gap-2">
                {statistics && (
                  <>
                    <Badge variant="outline">总计: {statistics.total_points}</Badge>
                    <Badge variant="outline" className="bg-green-500/10 text-green-600">
                      <Wifi className="h-3 w-3 mr-1" />
                      在线: {statistics.online_points}
                    </Badge>
                    <Badge variant="outline" className="bg-gray-500/10 text-gray-600">
                      <WifiOff className="h-3 w-3 mr-1" />
                      离线: {statistics.offline_points}
                    </Badge>
                    {statistics.alert_count > 0 && (
                      <Badge variant="outline" className="bg-red-500/10 text-red-600">
                        <AlertTriangle className="h-3 w-3 mr-1" />
                        报警: {statistics.alert_count}
                      </Badge>
                    )}
                  </>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={fetchData}>
                <RefreshCw className="h-4 w-4 mr-2" />
                刷新
              </Button>
              <Button size="sm" onClick={() => setShowAddDialog(true)}>
                <Plus className="h-4 w-4 mr-2" />
                添加点位
              </Button>
            </div>
          </div>
        </div>

        <div className="flex-1 flex overflow-hidden">
          <div className="w-80 border-r bg-background flex flex-col">
            <div className="p-4 border-b">
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="搜索监控点位..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8"
                  />
                </div>
                <div className="flex gap-2">
                  <Select value={filterCategory} onValueChange={setFilterCategory}>
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="分类" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">全部分类</SelectItem>
                      {categories.map(cat => (
                        <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={filterGroup} onValueChange={setFilterGroup}>
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="分组" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">全部分组</SelectItem>
                      {groups.map(group => (
                        <SelectItem key={group} value={group}>{group}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger>
                    <SelectValue placeholder="状态" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">全部状态</SelectItem>
                    <SelectItem value="true">在线</SelectItem>
                    <SelectItem value="false">离线</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <ScrollArea className="flex-1">
              <div className="p-2 space-y-1">
                {points.map(point => (
                  <div
                    key={point.id}
                    className="p-3 rounded-lg border hover:bg-accent cursor-pointer transition-colors"
                    onClick={() => handlePointClick(point)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-2">
                        <div className={`w-2 h-2 rounded-full mt-2 ${getStatusColor(point.is_online, point.status)}`} />
                        <div>
                          <div className="font-medium text-sm">{point.name}</div>
                          <div className="text-xs text-muted-foreground">{point.code}</div>
                          <div className="text-xs text-muted-foreground mt-1">{point.address}</div>
                        </div>
                      </div>
                      <div className="flex gap-1">
                        {point.stream_url && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleVideoClick(point);
                            }}
                          >
                            <Video className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>

          <div className="flex-1 relative">
            <div className="absolute top-4 right-4 z-10 flex gap-2">
              <Select value={mapLayer} onValueChange={(v) => setMapLayer(v as any)}>
                <SelectTrigger className="w-40 bg-background/95 backdrop-blur">
                  <Layers className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="standard">标准地图</SelectItem>
                  <SelectItem value="satellite">卫星地图</SelectItem>
                  <SelectItem value="terrain">地形地图</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="w-full h-full bg-muted relative overflow-hidden">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <MapPin className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">地图加载中...</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    请安装 Leaflet 库以启用地图功能
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    npm install leaflet react-leaflet
                  </p>
                </div>
              </div>
              
              <div className="absolute inset-0 overflow-auto">
                <div className="relative" style={{ width: '2000px', height: '2000px' }}>
                  {points.map(point => (
                    <div
                      key={point.id}
                      className="absolute cursor-pointer transform -translate-x-1/2 -translate-y-full group"
                      style={{
                        left: `${(parseFloat(point.longitude) - 116) * 100 + 1000}px`,
                        top: `${(40 - parseFloat(point.latitude)) * 100 + 1000}px`
                      }}
                      onClick={() => handlePointClick(point)}
                    >
                      <div className={`relative ${point.is_online ? 'text-green-500' : 'text-gray-400'}`}>
                        <MapPin className="h-8 w-8" />
                        <div className={`absolute -top-1 -right-1 w-3 h-3 rounded-full border-2 border-white ${getStatusColor(point.is_online, point.status)}`} />
                      </div>
                      <div className="absolute left-1/2 transform -translate-x-1/2 mt-1 px-2 py-1 bg-background rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap text-xs z-10">
                        {point.name}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="w-80 border-l bg-background flex flex-col">
            <div className="p-4 border-b">
              <h2 className="font-semibold flex items-center gap-2">
                <Bell className="h-4 w-4" />
                实时报警
              </h2>
            </div>
            <ScrollArea className="flex-1">
              <div className="p-2 space-y-2">
                {alerts.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground text-sm">
                    暂无报警
                  </div>
                ) : (
                  alerts.map(alert => (
                    <div key={alert.id} className="p-3 rounded-lg border">
                      <div className="flex items-start gap-2">
                        <div className={`w-2 h-2 rounded-full mt-2 ${getSeverityColor(alert.severity)}`} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium">{alert.alert_type}</span>
                            <Badge variant="outline" className="text-xs">
                              {alert.severity}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">{alert.message}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(alert.created_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </div>
        </div>
      </div>

      <Dialog open={showPointDialog} onOpenChange={setShowPointDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>监控点位详情</DialogTitle>
          </DialogHeader>
          {selectedPoint && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">名称</Label>
                  <p className="font-medium">{selectedPoint.name}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">编码</Label>
                  <p className="font-medium">{selectedPoint.code}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">分类</Label>
                  <p className="font-medium">{selectedPoint.category}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">分组</Label>
                  <p className="font-medium">{selectedPoint.group_name}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">坐标</Label>
                  <p className="font-medium">{selectedPoint.latitude}, {selectedPoint.longitude}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">地址</Label>
                  <p className="font-medium">{selectedPoint.address}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">状态</Label>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${getStatusColor(selectedPoint.is_online, selectedPoint.status)}`} />
                    <span>{selectedPoint.is_online ? '在线' : '离线'}</span>
                  </div>
                </div>
                <div>
                  <Label className="text-muted-foreground">创建时间</Label>
                  <p className="font-medium">{new Date(selectedPoint.created_at).toLocaleString()}</p>
                </div>
              </div>
              
              {selectedPoint.description && (
                <div>
                  <Label className="text-muted-foreground">描述</Label>
                  <p className="text-sm">{selectedPoint.description}</p>
                </div>
              )}

              {selectedPoint.stream_url && (
                <div className="flex gap-2">
                  <Button onClick={() => handleVideoClick(selectedPoint)}>
                    <Video className="h-4 w-4 mr-2" />
                    查看视频
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showVideoDialog} onOpenChange={setShowVideoDialog}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>实时监控 - {selectedPoint?.name}</DialogTitle>
          </DialogHeader>
          {selectedPoint && (
            <div className="space-y-4">
              <div className="aspect-video bg-black rounded-lg flex items-center justify-center">
                {selectedPoint.stream_url ? (
                  <div className="text-center text-white">
                    <Video className="h-16 w-16 mx-auto mb-4 opacity-50" />
                    <p className="text-sm opacity-75">视频流地址：</p>
                    <p className="text-xs opacity-50 mt-1">{selectedPoint.stream_url}</p>
                    <p className="text-xs opacity-50 mt-2">
                      请安装视频播放器库以启用视频功能
                    </p>
                  </div>
                ) : (
                  <div className="text-center text-white">
                    <Video className="h-16 w-16 mx-auto mb-4 opacity-50" />
                    <p className="text-sm opacity-75">暂无视频流</p>
                  </div>
                )}
              </div>
              <div className="flex justify-between items-center">
                <div className="flex gap-2">
                  <Button variant="outline" size="sm">
                    <Play className="h-4 w-4 mr-2" />
                    播放
                  </Button>
                  <Button variant="outline" size="sm">
                    <Square className="h-4 w-4 mr-2" />
                    停止
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${getStatusColor(selectedPoint.is_online, selectedPoint.status)}`} />
                  <span className="text-sm">{selectedPoint.is_online ? '在线' : '离线'}</span>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>添加监控点位</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>名称 *</Label>
                <Input 
                  placeholder="监控点位名称" 
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                />
              </div>
              <div>
                <Label>编码 *</Label>
                <Input 
                  placeholder="唯一编码" 
                  value={formData.code}
                  onChange={(e) => setFormData({...formData, code: e.target.value})}
                />
              </div>
              <div>
                <Label>分类</Label>
                <Input 
                  placeholder="如：摄像头、传感器等" 
                  value={formData.category}
                  onChange={(e) => setFormData({...formData, category: e.target.value})}
                />
              </div>
              <div>
                <Label>分组</Label>
                <Input 
                  placeholder="分组名称" 
                  value={formData.group_name}
                  onChange={(e) => setFormData({...formData, group_name: e.target.value})}
                />
              </div>
              <div>
                <Label>纬度 *</Label>
                <Input 
                  placeholder="如：39.9042" 
                  value={formData.latitude}
                  onChange={(e) => setFormData({...formData, latitude: e.target.value})}
                />
              </div>
              <div>
                <Label>经度 *</Label>
                <Input 
                  placeholder="如：116.4074" 
                  value={formData.longitude}
                  onChange={(e) => setFormData({...formData, longitude: e.target.value})}
                />
              </div>
              <div className="col-span-2">
                <Label>地址</Label>
                <Input 
                  placeholder="详细地址" 
                  value={formData.address}
                  onChange={(e) => setFormData({...formData, address: e.target.value})}
                />
              </div>
              <div className="col-span-2">
                <Label>视频流地址</Label>
                <Input 
                  placeholder="RTSP或其他视频流地址" 
                  value={formData.stream_url}
                  onChange={(e) => setFormData({...formData, stream_url: e.target.value})}
                />
                <div className="flex items-center gap-2 mt-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleTestConnection}
                    disabled={testConnectionStatus === 'testing'}
                  >
                    测试连接
                  </Button>
                  {testConnectionStatus === 'testing' && (
                    <span className="text-sm text-blue-600">测试中...</span>
                  )}
                  {testConnectionStatus === 'success' && (
                    <span className="text-sm text-green-600">✓ 连接成功</span>
                  )}
                  {testConnectionStatus === 'error' && (
                    <span className="text-sm text-red-600">✗ {testConnectionMessage}</span>
                  )}
                </div>
              </div>
              <div className="col-span-2">
                <Label>描述</Label>
                <Textarea 
                  placeholder="详细描述" 
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                取消
              </Button>
              <Button onClick={handleSavePoint}>保存</Button>
            </div>
          </div>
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
