'use client';

import { useState, useEffect } from 'react';
import { Bell, Check, Trash2, AlertTriangle, Info, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { alertApi, Alert } from '@/lib/api';
import MainLayout from '@/components/layout/main-layout';

const severityConfig = {
  info: {
    icon: Info,
    color: 'text-blue-500',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200',
  },
  warning: {
    icon: AlertTriangle,
    color: 'text-yellow-500',
    bgColor: 'bg-yellow-50',
    borderColor: 'border-yellow-200',
  },
  error: {
    icon: XCircle,
    color: 'text-red-500',
    bgColor: 'bg-red-50',
    borderColor: 'border-red-200',
  },
};

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    fetchAlerts();
  }, [filter]);

  const fetchAlerts = async () => {
    setLoading(true);
    try {
      const res = await alertApi.getAll(filter === 'unread' ? 0 : undefined);
      setAlerts(res.data);
    } catch (error) {
      console.error('获取提醒失败', error);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsRead = async (id: number) => {
    try {
      await alertApi.markAsRead(id);
      fetchAlerts();
    } catch (error) {
      console.error('标记失败', error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await alertApi.markAllAsRead();
      fetchAlerts();
    } catch (error) {
      console.error('标记失败', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除这个提醒吗？')) return;
    try {
      await alertApi.delete(id);
      fetchAlerts();
    } catch (error) {
      console.error('删除失败', error);
    }
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* 顶部工具栏 */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold">提醒中心</h2>
            <div className="flex gap-2">
              <Button
                variant={filter === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter('all')}
              >
                全部
              </Button>
              <Button
                variant={filter === 'unread' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter('unread')}
              >
                未读
              </Button>
            </div>
          </div>
          {alerts.some((a) => a.is_read === 0) && (
            <Button variant="outline" onClick={handleMarkAllAsRead}>
              <Check className="h-4 w-4 mr-2" />
              全部标记已读
            </Button>
          )}
        </div>

        {/* 提醒列表 */}
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-muted-foreground">加载中...</div>
          </div>
        ) : alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
            <Bell className="h-12 w-12 mb-4" />
            <p>暂无提醒</p>
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.map((alert) => {
              const config = severityConfig[alert.severity] || severityConfig.info;
              const Icon = config.icon;
              return (
                <Card
                  key={alert.id}
                  className={`${config.bgColor} ${config.borderColor} border ${
                    alert.is_read === 0 ? 'shadow-md' : 'opacity-60'
                  }`}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        <Icon className={`h-5 w-5 mt-0.5 ${config.color}`} />
                        <div>
                          <p className="font-medium">{alert.message}</p>
                          <p className="text-sm text-muted-foreground mt-1">
                            {new Date(alert.created_at).toLocaleString('zh-CN')}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {alert.is_read === 0 && (
                          <Badge variant="secondary">未读</Badge>
                        )}
                        {alert.is_read === 0 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleMarkAsRead(alert.id)}
                          >
                            <Check className="h-4 w-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(alert.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </MainLayout>
  );
}
