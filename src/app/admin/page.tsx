'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import {
  Users, Key, FileText, AlertCircle, CheckCircle2, XCircle, Loader2, Palette, Image as ImageIcon, Upload, Moon, Sun,
  Database, Server, Wifi, FileCode, Layers, ArrowRight, Grid, Shield
} from 'lucide-react';
import { systemApi, aiApi, User, OperationLog, AIConfig } from '@/lib/api';
import MainLayout from '@/components/layout/main-layout';
import { isAdmin } from '@/lib/auth';

// 主题配置
const themes = {
  default: {
    primary: '#3b82f6',
    primaryHover: '#2563eb',
    primaryLight: '#dbeafe',
  },
  purple: {
    primary: '#8b5cf6',
    primaryHover: '#7c3aed',
    primaryLight: '#ede9fe',
  },
  green: {
    primary: '#10b981',
    primaryHover: '#059669',
    primaryLight: '#d1fae5',
  },
  orange: {
    primary: '#f97316',
    primaryHover: '#ea580c',
    primaryLight: '#ffedd5',
  },
};

export default function SystemPage() {
  const router = useRouter();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('datamanage');
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<OperationLog[]>([]);
  const [aiConfig, setAiConfig] = useState<AIConfig>({
    provider: 'openai',
    api_key: '',
    api_base: '',
    model: 'gpt-4',
    enabled: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; response?: string } | null>(null);
  const [currentTheme, setCurrentTheme] = useState('default');
  const [customPrimaryColor, setCustomPrimaryColor] = useState('');
  const [customPrimaryHoverColor, setCustomPrimaryHoverColor] = useState('');
  const [customPrimaryLightColor, setCustomPrimaryLightColor] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [faviconPreview, setFaviconPreview] = useState<string>('');
  const [logoDragOver, setLogoDragOver] = useState(false);
  const [faviconDragOver, setFaviconDragOver] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (activeTab === 'users') {
        const res = await systemApi.getUsers();
        setUsers(res.data);
      } else if (activeTab === 'logs') {
        const res = await systemApi.getLogs({ limit: 50 });
        setLogs(res.data.items);
      } else if (activeTab === 'ai') {
        const res = await systemApi.getAIConfig();
        setAiConfig(res.data);
      } else if (activeTab === 'theme' || activeTab === 'logo') {
        setLoading(false);
        return;
      }
    } catch (error: any) {
      console.error('获取数据失败', error);
      if (error.response?.status === 403) {
        setError('权限不足，需要管理员权限');
      } else {
        setError('获取数据失败，请稍后重试');
      }
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  // 初始化时加载已保存的预览状态
  useEffect(() => {
    const savedLogoPreview = localStorage.getItem('app-logo-preview');
    const savedFaviconPreview = localStorage.getItem('app-favicon-preview');
    if (savedLogoPreview) setLogoPreview(savedLogoPreview);
    if (savedFaviconPreview) setFaviconPreview(savedFaviconPreview);
  }, []);

  useEffect(() => {
    if (!isAdmin()) {
      router.push('/login');
      return;
    }
    fetchData();
  }, [fetchData, router]);

  const handleToggleUser = async (userId: number) => {
    try {
      await systemApi.toggleUserStatus(userId);
      fetchData();
    } catch (error) {
      console.error('操作失败', error);
    }
  };

  const handleSaveAIConfig = async () => {
    try {
      await systemApi.setAIConfig(aiConfig);
      setTestResult(null);
      toast.success('AI配置已保存');
    } catch (error) {
      console.error('保存失败', error);
      toast.error('保存失败');
    }
  };

  const handleTestAIConfig = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await aiApi.testConfig(aiConfig);
      setTestResult(res.data);
    } catch (error: any) {
      setTestResult({
        success: false,
        message: error.response?.data?.detail || '测试失败，请检查配置'
      });
    } finally {
      setTesting(false);
    }
  };

  // 主题配置相关
  useEffect(() => {
    const savedTheme = localStorage.getItem('app-theme') || 'default';
    setCurrentTheme(savedTheme);
    
    let theme;
    if (savedTheme === 'custom') {
      const customThemeJson = localStorage.getItem('app-custom-theme');
      if (customThemeJson) {
        theme = JSON.parse(customThemeJson);
        setCustomPrimaryColor(theme.primary);
        setCustomPrimaryHoverColor(theme.primaryHover);
        setCustomPrimaryLightColor(theme.primaryLight);
      } else {
        theme = themes.default;
        setCustomPrimaryColor(theme.primary);
        setCustomPrimaryHoverColor(theme.primaryHover);
        setCustomPrimaryLightColor(theme.primaryLight);
      }
    } else {
      theme = themes[savedTheme as keyof typeof themes] || themes.default;
      setCustomPrimaryColor(theme.primary);
      setCustomPrimaryHoverColor(theme.primaryHover);
      setCustomPrimaryLightColor(theme.primaryLight);
    }
    
    applyThemeToDocument(theme);
  }, []);

  useEffect(() => {
    if (resolvedTheme) {
      const savedTheme = localStorage.getItem('app-theme') || 'default';
      let theme;
      if (savedTheme === 'custom') {
        const customThemeJson = localStorage.getItem('app-custom-theme');
        if (customThemeJson) {
          theme = JSON.parse(customThemeJson);
        } else {
          theme = themes.default;
        }
      } else {
        theme = themes[savedTheme as keyof typeof themes] || themes.default;
      }
      applyThemeToDocument(theme);
    }
  }, [resolvedTheme]);

  const applyThemeToDocument = (theme: any) => {
    document.documentElement.style.setProperty('--primary', theme.primary);
    document.documentElement.style.setProperty('--primary-hover', theme.primaryHover);
    document.documentElement.style.setProperty('--primary-light', theme.primaryLight);
  };

  const applyTheme = (themeName: string) => {
    setCurrentTheme(themeName);
    localStorage.setItem('app-theme', themeName);
    const theme = themes[themeName as keyof typeof themes] || themes.default;
    
    setCustomPrimaryColor(theme.primary);
    setCustomPrimaryHoverColor(theme.primaryHover);
    setCustomPrimaryLightColor(theme.primaryLight);
    
    applyThemeToDocument(theme);
  };

  const applyCustomTheme = () => {
    const theme = {
      primary: customPrimaryColor || '#3b82f6',
      primaryHover: customPrimaryHoverColor || '#2563eb',
      primaryLight: customPrimaryLightColor || '#dbeafe',
    };
    setCurrentTheme('custom');
    localStorage.setItem('app-theme', 'custom');
    localStorage.setItem('app-custom-theme', JSON.stringify(theme));
    
    applyThemeToDocument(theme);
    toast.success('自定义主题已应用');
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLogoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleFaviconFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFaviconFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setFaviconPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const saveLogo = () => {
    if (logoPreview) {
      localStorage.setItem('app-logo', logoPreview);
      // 保存成功后清除预览状态
      localStorage.removeItem('app-logo-preview');
      toast.success('Logo保存成功！请刷新页面查看最新效果');
    }
  };

  const saveFavicon = () => {
    if (faviconPreview) {
      localStorage.setItem('app-favicon', faviconPreview);
      localStorage.removeItem('app-favicon-preview');
      toast.success('Favicon保存成功！如未生效请尝试 Ctrl+Shift+R 强制刷新');
    }
  };

  const handleFile = (file: File, type: 'logo' | 'favicon') => {
    // 检查文件大小
    const maxSize = type === 'logo' ? 500 * 1024 : 100 * 1024;
    if (file.size > maxSize) {
      toast.error(`${type === 'logo' ? 'Logo' : 'Favicon'}文件过大！请选择小于${maxSize / 1024}KB的文件`);
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      if (type === 'logo') {
        setLogoFile(file);
        setLogoPreview(result);
        // 同时保存到localStorage作为临时预览
        localStorage.setItem('app-logo-preview', result);
      } else {
        setFaviconFile(file);
        setFaviconPreview(result);
        localStorage.setItem('app-favicon-preview', result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLogoDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setLogoDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFile(file, 'logo');
    }
  };

  const handleFaviconDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setFaviconDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFile(file, 'favicon');
    }
  };

  const handleLogoDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setLogoDragOver(true);
  };

  const handleLogoDragLeave = () => {
    setLogoDragOver(false);
  };

  const handleFaviconDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setFaviconDragOver(true);
  };

  const handleFaviconDragLeave = () => {
    setFaviconDragOver(false);
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* 标题区域 - 透明渐变背景 */}
        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-primary/5 via-primary/10 to-transparent border border-primary/20 p-6">
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent" />
          <div className="relative">
            <h2 className="text-2xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
              系统管理
            </h2>
            <p className="text-muted-foreground mt-1">管理用户、配置系统参数</p>
          </div>
        </div>

        {error && (
          <Alert variant="destructive" className="border-red-200/50 bg-red-50/50 dark:bg-red-950/20">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="bg-muted/30 border border-border/50 backdrop-blur-sm">
            <TabsTrigger value="datamanage" className="data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Grid className="h-4 w-4 mr-2" />
              数据管理
            </TabsTrigger>
            <TabsTrigger value="users" className="data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Users className="h-4 w-4 mr-2" />
              用户管理
            </TabsTrigger>
            <TabsTrigger value="ai" className="data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Key className="h-4 w-4 mr-2" />
              AI配置
            </TabsTrigger>
            <TabsTrigger value="theme" className="data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <Palette className="h-4 w-4 mr-2" />
              主题配置
            </TabsTrigger>
            <TabsTrigger value="logo" className="data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <ImageIcon className="h-4 w-4 mr-2" />
              平台图标
            </TabsTrigger>
            <TabsTrigger value="logs" className="data-[state=active]:bg-primary/10 data-[state=active]:text-primary">
              <FileText className="h-4 w-4 mr-2" />
              操作日志
            </TabsTrigger>
          </TabsList>

          <TabsContent value="datamanage" className="mt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <Card className="border-border/50 bg-card/50 backdrop-blur-sm hover:border-primary/50 transition-all cursor-pointer group" onClick={() => router.push('/admin/datasource')}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-lg bg-blue-500/10 flex items-center justify-center">
                      <Database className="h-6 w-6 text-blue-500" />
                    </div>
                    <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">数据源管理</h3>
                  <p className="text-sm text-muted-foreground">管理MySQL、PostgreSQL、SQL Server等数据库连接</p>
                </CardContent>
              </Card>

              <Card className="border-border/50 bg-card/50 backdrop-blur-sm hover:border-primary/50 transition-all cursor-pointer group" onClick={() => router.push('/admin/protocol')}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-lg bg-purple-500/10 flex items-center justify-center">
                      <Server className="h-6 w-6 text-purple-500" />
                    </div>
                    <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">协议管理</h3>
                  <p className="text-sm text-muted-foreground">管理物联网设备通信协议</p>
                </CardContent>
              </Card>

              <Card className="border-border/50 bg-card/50 backdrop-blur-sm hover:border-primary/50 transition-all cursor-pointer group" onClick={() => router.push('/admin/sensor')}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-lg bg-green-500/10 flex items-center justify-center">
                      <Wifi className="h-6 w-6 text-green-500" />
                    </div>
                    <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">物联设备</h3>
                  <p className="text-sm text-muted-foreground">管理传感器和IoT设备</p>
                </CardContent>
              </Card>

              <Card className="border-border/50 bg-card/50 backdrop-blur-sm hover:border-primary/50 transition-all cursor-pointer group" onClick={() => router.push('/admin/sql')}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-lg bg-orange-500/10 flex items-center justify-center">
                      <FileCode className="h-6 w-6 text-orange-500" />
                    </div>
                    <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">SQL终端</h3>
                  <p className="text-sm text-muted-foreground">执行SQL查询，管理数据</p>
                </CardContent>
              </Card>

              <Card className="border-border/50 bg-card/50 backdrop-blur-sm hover:border-primary/50 transition-all cursor-pointer group" onClick={() => router.push('/admin/iot')}>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-lg bg-red-500/10 flex items-center justify-center">
                      <Layers className="h-6 w-6 text-red-500" />
                    </div>
                    <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">IoT设备</h3>
                  <p className="text-sm text-muted-foreground">统一管理IoT感知设备</p>
                </CardContent>
              </Card>

              <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Shield className="h-6 w-6 text-primary" />
                    </div>
                  </div>
                  <h3 className="font-semibold text-lg mb-2">API服务化</h3>
                  <p className="text-sm text-muted-foreground">查询结果接口化服务（开发中）</p>
                  <Badge variant="secondary" className="mt-2">即将推出</Badge>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="users" className="mt-4">
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg">用户列表</CardTitle>
                <CardDescription>管理系统用户账户</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8 text-muted-foreground">加载中...</div>
                ) : (
                  <div className="space-y-3">
                    {users.map((user) => (
                      <div
                        key={user.id}
                        className="flex items-center justify-between p-4 border border-border/50 rounded-lg bg-background/50 hover:bg-background/80 transition-colors"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center text-primary font-medium">
                            {user.nickname?.[0] || user.username[0].toUpperCase()}
                          </div>
                          <div>
                            <div className="font-medium">{user.nickname || user.username}</div>
                            <div className="text-sm text-muted-foreground">{user.email}</div>
                          </div>
                          <Badge variant={user.role === 'admin' ? 'default' : 'secondary'} className="text-xs">
                            {user.role === 'admin' ? '管理员' : '普通用户'}
                          </Badge>
                          <Badge variant={user.is_active === 1 ? 'default' : 'destructive'} className="text-xs">
                            {user.is_active === 1 ? '启用' : '禁用'}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={user.is_active === 1}
                            onCheckedChange={() => handleToggleUser(user.id)}
                            disabled={user.role === 'admin'}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="ai" className="mt-4">
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg">AI接口配置</CardTitle>
                <CardDescription>配置第三方AI接口以启用AI助手功能</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* 启用开关 */}
                <div className="flex items-center justify-between p-4 border border-border/50 rounded-lg bg-background/30">
                  <div>
                    <Label className="text-base">启用AI助手</Label>
                    <p className="text-sm text-muted-foreground mt-1">开启后将在页面右下角显示AI助手</p>
                  </div>
                  <Switch
                    checked={aiConfig.enabled}
                    onCheckedChange={(checked) => setAiConfig({ ...aiConfig, enabled: checked })}
                  />
                </div>

                {/* 提供商选择 */}
                <div className="space-y-2">
                  <Label>AI提供商</Label>
                  <select
                    className="w-full px-4 py-2.5 border border-border/50 rounded-lg bg-background/50 backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                    value={aiConfig.provider}
                    onChange={(e) => setAiConfig({ ...aiConfig, provider: e.target.value })}
                  >
                    <option value="openai">OpenAI (gpt-3.5-turbo, gpt-4)</option>
                    <option value="deepseek">Deepseek (deepseek-chat, deepseek-reasoner)</option>
                    <option value="glm">GLM (glm-4, glm-4v)</option>
                    <option value="kimi">Kimi (kimi-chat)</option>
                    <option value="qwen">QWen (qwen-max, qwen-plus)</option>
                    <option value="custom">自定义</option>
                  </select>
                </div>

                {/* API Key */}
                <div className="space-y-2">
                  <Label htmlFor="apiKey">API Key</Label>
                  <Input
                    id="apiKey"
                    type="password"
                    value={aiConfig.api_key}
                    onChange={(e) => setAiConfig({ ...aiConfig, api_key: e.target.value })}
                    placeholder="输入API Key"
                    className="border-border/50 bg-background/50 backdrop-blur-sm"
                  />
                </div>

                {/* API Base URL */}
                <div className="space-y-2">
                  <Label htmlFor="apiBase">API Base URL (可选)</Label>
                  <Input
                    id="apiBase"
                    value={aiConfig.api_base}
                    onChange={(e) => setAiConfig({ ...aiConfig, api_base: e.target.value })}
                    placeholder="自定义API地址，如：https://api.openai.com/v1"
                    className="border-border/50 bg-background/50 backdrop-blur-sm"
                  />
                </div>

                {/* 模型 */}
                <div className="space-y-2">
                  <Label htmlFor="model">模型</Label>
                  <Input
                    id="model"
                    value={aiConfig.model}
                    onChange={(e) => setAiConfig({ ...aiConfig, model: e.target.value })}
                    placeholder={
                      aiConfig.provider === 'openai' ? '如：gpt-3.5-turbo, gpt-4' :
                      aiConfig.provider === 'deepseek' ? '如：deepseek-chat, deepseek-reasoner' :
                      aiConfig.provider === 'glm' ? '如：glm-4, glm-4v' :
                      aiConfig.provider === 'kimi' ? '如：kimi-chat' :
                      aiConfig.provider === 'qwen' ? '如：qwen-max, qwen-plus' :
                      '请输入模型名称'
                    }
                    className="border-border/50 bg-background/50 backdrop-blur-sm"
                  />
                </div>

                {/* 配置说明 */}
                <div className="p-4 border border-border/50 rounded-lg bg-background/30 text-sm">
                  <h4 className="font-medium mb-2">配置说明：</h4>
                  {aiConfig.provider === 'deepseek' && (
                    <div className="space-y-1">
                      <p>• API地址：自动设置为 https://api.deepseek.com</p>
                      <p>• 模型：deepseek-chat 或 deepseek-reasoner</p>
                      <p>• API密钥：你的Deepseek API密钥</p>
                    </div>
                  )}
                  {aiConfig.provider === 'glm' && (
                    <div className="space-y-1">
                      <p>• API地址：自动设置为 https://open.bigmodel.cn/api/paas/v4</p>
                      <p>• 模型：glm-4 或 glm-4v</p>
                      <p>• API密钥：你的GLM API密钥</p>
                    </div>
                  )}
                  {aiConfig.provider === 'kimi' && (
                    <div className="space-y-1">
                      <p>• API地址：自动设置为 https://api.moonshot.cn/v1</p>
                      <p>• 模型：kimi-chat</p>
                      <p>• API密钥：你的Kimi API密钥</p>
                    </div>
                  )}
                  {aiConfig.provider === 'qwen' && (
                    <div className="space-y-1">
                      <p>• API地址：自动设置为 https://dashscope.aliyuncs.com/api/v1</p>
                      <p>• 模型：qwen-max 或 qwen-plus</p>
                      <p>• API密钥：你的QWen API密钥</p>
                    </div>
                  )}
                  {aiConfig.provider === 'openai' && (
                    <div className="space-y-1">
                      <p>• API地址：自动设置为 https://api.openai.com/v1</p>
                      <p>• 模型：gpt-3.5-turbo 或 gpt-4</p>
                      <p>• API密钥：你的OpenAI API密钥</p>
                    </div>
                  )}
                </div>

                {/* 测试结果 */}
                {testResult && (
                  <div className={`p-4 rounded-lg border ${testResult.success ? 'border-green-200/50 bg-green-50/50 dark:bg-green-950/20' : 'border-red-200/50 bg-red-50/50 dark:bg-red-950/20'}`}>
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
                    {testResult.response && (
                      <div className="mt-2 p-3 bg-background/50 rounded border border-border/50">
                        <p className="text-sm text-muted-foreground">AI响应：</p>
                        <p className="text-sm mt-1">{testResult.response}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* 操作按钮 */}
                <div className="flex gap-3 pt-4">
                  <Button 
                    variant="outline" 
                    onClick={handleTestAIConfig}
                    disabled={testing || !aiConfig.api_key || !aiConfig.model}
                    className="flex-1 border-border/50 bg-background/50 backdrop-blur-sm"
                  >
                    {testing ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        测试中...
                      </>
                    ) : (
                      <>
                        <Key className="h-4 w-4 mr-2" />
                        测试连接
                      </>
                    )}
                  </Button>
                  <Button 
                    onClick={handleSaveAIConfig}
                    className="flex-1 bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70"
                  >
                    保存配置
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="logs" className="mt-4">
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg">操作日志</CardTitle>
                <CardDescription>查看系统操作记录</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8 text-muted-foreground">加载中...</div>
                ) : (
                  <div className="space-y-2">
                    {logs.map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between p-3 border border-border/50 rounded-lg bg-background/30 text-sm hover:bg-background/50 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <Badge variant="outline" className="text-xs font-normal">{log.action}</Badge>
                          <span className="text-muted-foreground">{log.module}</span>
                          {log.resource_type && (
                            <span className="text-xs text-muted-foreground">{log.resource_type}#{log.resource_id}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-muted-foreground">
                          <span className="text-xs">{log.username || '系统'}</span>
                          <span className="text-xs">{new Date(log.created_at).toLocaleString('zh-CN')}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="theme" className="mt-4">
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg">主题颜色配置</CardTitle>
                <CardDescription>选择预设主题或自定义主题颜色</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 border border-border/50 rounded-lg bg-background/30">
                    <div className="flex items-center gap-3">
                      {resolvedTheme === 'dark' ? (
                        <Moon className="h-5 w-5 text-primary" />
                      ) : (
                        <Sun className="h-5 w-5 text-primary" />
                      )}
                      <div>
                        <Label className="text-base">明暗模式</Label>
                        <p className="text-sm text-muted-foreground mt-1">
                          {resolvedTheme === 'dark' ? '当前：深色模式' : '当前：浅色模式'}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant={resolvedTheme === 'light' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setTheme('light')}
                      >
                        <Sun className="h-4 w-4 mr-2" />
                        浅色
                      </Button>
                      <Button
                        variant={resolvedTheme === 'dark' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setTheme('dark')}
                      >
                        <Moon className="h-4 w-4 mr-2" />
                        深色
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <Label>预设主题</Label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {Object.entries(themes).map(([name, theme]) => (
                      <div
                        key={name}
                        className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                          currentTheme === name ? 'border-primary' : 'border-border/50 hover:border-primary/50'
                        }`}
                        onClick={() => applyTheme(name)}
                      >
                        <div 
                          className="w-full h-8 rounded mb-2" 
                          style={{ backgroundColor: theme.primary }}
                        />
                        <div className="text-sm font-medium capitalize">{name === 'default' ? '默认' : name === 'purple' ? '紫色' : name === 'green' ? '绿色' : '橙色'}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-border/50 pt-6">
                  <Label className="text-base">自定义颜色</Label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                    <div className="space-y-2">
                      <Label htmlFor="primaryColor">主色调</Label>
                      <div className="flex gap-2">
                        <Input
                          id="primaryColor"
                          type="color"
                          value={customPrimaryColor}
                          onChange={(e) => setCustomPrimaryColor(e.target.value)}
                          className="w-12 h-10 p-1"
                        />
                        <Input
                          value={customPrimaryColor}
                          onChange={(e) => setCustomPrimaryColor(e.target.value)}
                          placeholder="#3b82f6"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="primaryHoverColor">悬停色</Label>
                      <div className="flex gap-2">
                        <Input
                          id="primaryHoverColor"
                          type="color"
                          value={customPrimaryHoverColor}
                          onChange={(e) => setCustomPrimaryHoverColor(e.target.value)}
                          className="w-12 h-10 p-1"
                        />
                        <Input
                          value={customPrimaryHoverColor}
                          onChange={(e) => setCustomPrimaryHoverColor(e.target.value)}
                          placeholder="#2563eb"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="primaryLightColor">浅色</Label>
                      <div className="flex gap-2">
                        <Input
                          id="primaryLightColor"
                          type="color"
                          value={customPrimaryLightColor}
                          onChange={(e) => setCustomPrimaryLightColor(e.target.value)}
                          className="w-12 h-10 p-1"
                        />
                        <Input
                          value={customPrimaryLightColor}
                          onChange={(e) => setCustomPrimaryLightColor(e.target.value)}
                          placeholder="#dbeafe"
                        />
                      </div>
                    </div>
                  </div>
                  <Button 
                    onClick={applyCustomTheme}
                    className="mt-4"
                  >
                    应用自定义主题
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="logo" className="mt-4">
            <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
              <CardHeader>
                <CardTitle className="text-lg">平台图标配置</CardTitle>
                <CardDescription>自定义系统Logo和浏览器图标</CardDescription>
              </CardHeader>
              <CardContent className="space-y-8">
                <div className="space-y-4">
                  <Label className="text-base">系统Logo</Label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <label
                        className={`p-6 border-2 border-dashed rounded-lg flex flex-col items-center justify-center min-h-[150px] cursor-pointer transition-all ${
                          logoDragOver 
                            ? 'border-primary bg-primary/10' 
                            : 'border-border/50 bg-background/30 hover:border-primary/50 hover:bg-background/50'
                        }`}
                        onDragOver={handleLogoDragOver}
                        onDragLeave={handleLogoDragLeave}
                        onDrop={handleLogoDrop}
                      >
                        {logoPreview ? (
                          <img 
                            src={logoPreview} 
                            alt="Logo预览" 
                            className="max-h-24 max-w-full object-contain"
                          />
                        ) : (
                          <div className="text-center text-muted-foreground">
                            <Upload className="h-8 w-8 mx-auto mb-2" />
                            <p>点击上传或拖拽图片</p>
                          </div>
                        )}
                        <Input
                          type="file"
                          accept="image/png,image/jpeg,image/svg+xml"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleFile(file, 'logo');
                          }}
                          className="hidden"
                          id="logo-upload"
                        />
                      </label>
                    </div>
                    <div className="space-y-4">
                      <div className="p-4 border border-border/50 rounded-lg bg-background/30">
                        <Label className="text-sm text-muted-foreground">预览效果</Label>
                        <div className="mt-3 p-4 bg-gradient-to-r from-transparent via-primary/5 to-transparent rounded-lg flex items-center gap-3">
                          {logoPreview ? (
                            <img src={logoPreview} alt="Logo" className="h-8 w-8 object-contain" />
                          ) : (
                            <div className="h-8 w-8 bg-primary/20 rounded flex items-center justify-center">
                              <span className="text-primary font-bold text-xs">PKM</span>
                            </div>
                          )}
                          <span className="text-lg font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
                            个人知识管理系统
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button 
                          onClick={saveLogo}
                          disabled={!logoPreview}
                        >
                          保存Logo
                        </Button>
                        {logoPreview && (
                          <Button 
                            variant="outline" 
                            onClick={() => {
                              setLogoPreview('');
                              setLogoFile(null);
                            }}
                          >
                            清除
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-border/50 pt-6">
                  <Label className="text-base">浏览器图标 (Favicon)</Label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
                    <div className="space-y-4">
                      <label
                        className={`p-6 border-2 border-dashed rounded-lg flex flex-col items-center justify-center min-h-[150px] cursor-pointer transition-all ${
                          faviconDragOver 
                            ? 'border-primary bg-primary/10' 
                            : 'border-border/50 bg-background/30 hover:border-primary/50 hover:bg-background/50'
                        }`}
                        onDragOver={handleFaviconDragOver}
                        onDragLeave={handleFaviconDragLeave}
                        onDrop={handleFaviconDrop}
                      >
                        {faviconPreview ? (
                          <img 
                            src={faviconPreview} 
                            alt="Favicon预览" 
                            className="max-h-16 max-w-full object-contain"
                          />
                        ) : (
                          <div className="text-center text-muted-foreground">
                            <Upload className="h-8 w-8 mx-auto mb-2" />
                            <p>点击上传或拖拽图片</p>
                            <p className="text-xs mt-1">支持 PNG, ICO 格式</p>
                          </div>
                        )}
                        <Input
                          type="file"
                          accept="image/png,image/x-icon"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleFile(file, 'favicon');
                          }}
                          className="hidden"
                          id="favicon-upload"
                        />
                      </label>
                    </div>
                    <div className="space-y-4">
                      <div className="p-4 border border-border/50 rounded-lg bg-background/30">
                        <Label className="text-sm text-muted-foreground">预览效果</Label>
                        <div className="mt-3 p-4 bg-background rounded-lg">
                          <div className="flex items-center gap-2 text-sm text-muted-foreground border-b border-border/50 pb-2 mb-2">
                            {faviconPreview ? (
                              <img src={faviconPreview} alt="Favicon" className="h-4 w-4 object-contain" />
                            ) : (
                              <div className="h-4 w-4 bg-primary/20 rounded flex items-center justify-center">
                                <span className="text-[8px] font-bold">PKM</span>
                              </div>
                            )}
                            <span>个人知识管理系统</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button 
                          onClick={saveFavicon}
                          disabled={!faviconPreview}
                        >
                          保存Favicon
                        </Button>
                        {faviconPreview && (
                          <Button 
                            variant="outline" 
                            onClick={() => {
                              setFaviconPreview('');
                              setFaviconFile(null);
                            }}
                          >
                            清除
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
