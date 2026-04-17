'use client';

import { ReactNode, useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Box,
  GitBranch,
  Code2,
  BookOpen,
  Bell,
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  Settings,
  LogOut,
  User,
  Folder,
  Plus,
  MapPin,
  Database,
  Server,
  Wifi,
  FileCode,
  Layers,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { alertApi, authApi, cmdbApi, TableSummary, User as UserType } from '@/lib/api';
import { getToken, getUser, logout, isAdmin } from '@/lib/auth';
import AIAssistant from '@/components/ai-assistant';

interface MainLayoutProps {
  children: ReactNode;
}

const navItems = [
  { href: '/', label: '资产', icon: Box },
  { href: '/projects', label: '分组管理', icon: Folder },
  { href: '/monitor', label: 'GIS监控', icon: MapPin },
  { href: '/relations', label: '关系图', icon: GitBranch },
  { href: '/functions', label: '函数', icon: Code2 },
  { href: '/knowledge', label: '知识库', icon: BookOpen },
];

const dataManagementItems = [
  { href: '/admin/datasource', label: '数据源管理', icon: Database },
  { href: '/admin/sql', label: 'SQL终端', icon: FileCode },
];

const iotManagementItems = [
  { href: '/admin/protocol', label: '协议管理', icon: Server },
  { href: '/admin/sensor', label: '物联设备', icon: Wifi },
  { href: '/admin/iot', label: 'IoT设备', icon: Layers },
];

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

export default function MainLayout({ children }: MainLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [dataMenuOpen, setDataMenuOpen] = useState(true);
  const [iotMenuOpen, setIotMenuOpen] = useState(true);
  const [alertCount, setAlertCount] = useState(0);
  const [user, setUser] = useState<UserType | null>(null);
  const [admin, setIsAdmin] = useState(false);
  const [currentTheme, setCurrentTheme] = useState('default');
  const [customLogo, setCustomLogo] = useState<string | null>(null);

  const isDataManagementPage = pathname.startsWith('/admin/');
  const isDataMenuActive = dataManagementItems.some(item => pathname === item.href);
  const isIotMenuActive = iotManagementItems.some(item => pathname === item.href);

  // 登录页面不需要检查
  const isLoginPage = pathname === '/login';

  // 应用主题
  useEffect(() => {
    const applySavedTheme = () => {
      const savedTheme = localStorage.getItem('app-theme') || 'default';
      setCurrentTheme(savedTheme);
      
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
      
      document.documentElement.style.setProperty('--primary', theme.primary);
      document.documentElement.style.setProperty('--primary-hover', theme.primaryHover);
      document.documentElement.style.setProperty('--primary-light', theme.primaryLight);
    };
    
    applySavedTheme();
    
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'app-theme' || e.key === 'app-custom-theme') {
        applySavedTheme();
      }
    };
    
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // 加载自定义Logo
  useEffect(() => {
    const updateLogo = () => {
      const savedLogo = localStorage.getItem('app-logo');
      if (savedLogo) {
        setCustomLogo(savedLogo);
      } else {
        setCustomLogo(null);
      }
    };
    
    updateLogo();
    
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'app-logo') {
        updateLogo();
      }
    };
    
    window.addEventListener('storage', handleStorageChange);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const checkAuth = () => {
    const token = getToken();
    const userData = getUser();
    if (!token && !isLoginPage) {
      router.push('/login');
      return;
    }
    setUser(userData);
    setIsAdmin(isAdmin());
  };

  const fetchAlertCount = async () => {
    try {
      const res = await alertApi.getUnreadCount();
      setAlertCount(res.data.count);
    } catch (error) {
      console.error('获取提醒数量失败', error);
    }
  };

  useEffect(() => {
    if (!isLoginPage) {
      checkAuth();
      fetchAlertCount();
      const interval = setInterval(fetchAlertCount, 30000);
      return () => clearInterval(interval);
    }
  }, [isLoginPage]);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {}
    logout();
    router.push('/login');
  };

  // 登录页面直接返回children
  if (isLoginPage) {
    return <>{children}</>;
  }

  return (
    <div className="flex h-screen bg-background">
      {/* 侧边栏 */}
      <aside
        className={`${
          sidebarOpen ? 'w-64' : 'w-16'
        } transition-all duration-300 border-r border-border/50 bg-card/50 backdrop-blur-sm flex flex-col`}
      >
        {/* Logo */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-border/50 bg-gradient-to-r from-transparent via-primary/5 to-transparent">
          {sidebarOpen && (
            <div className="flex items-center gap-3">
              {customLogo ? (
                <img 
                  src={customLogo} 
                  alt="Logo" 
                  className="h-8 w-8 object-contain" 
                />
              ) : (
                <div className="h-8 w-8 bg-primary/20 rounded flex items-center justify-center">
                  <span className="text-primary font-bold text-xs">PKM</span>
                </div>
              )}
              <h1 className="text-lg font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">个人知识管理系统</h1>
            </div>
          )}
          {!sidebarOpen && customLogo && (
            <img 
              src={customLogo} 
              alt="Logo" 
              className="h-8 w-8 object-contain" 
            />
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </Button>
        </div>



        {/* 导航菜单 */}
        <nav className="flex-1 py-4 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-3 mx-2 rounded-lg transition-all ${
                  isActive
                    ? 'bg-primary/10 text-primary border border-primary/20'
                    : 'text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground'
                }`}
              >
                <Icon size={20} />
                {sidebarOpen && <span>{item.label}</span>}
              </Link>
            );
          })}

          {admin && <div className="mt-2" />}

          {/* 数据管理子菜单 */}
          {admin && (
            <div className="mx-2">
              {sidebarOpen ? (
                <button
                  onClick={() => setDataMenuOpen(!dataMenuOpen)}
                  className={`flex items-center justify-between w-full px-4 py-3 rounded-lg transition-all ${
                    isDataMenuActive
                      ? 'bg-primary/10 text-primary border border-primary/20'
                      : 'text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Database size={20} />
                    <span>数据管理</span>
                  </div>
                  {dataMenuOpen ? (
                    <ChevronDown size={16} />
                  ) : (
                    <ChevronRight size={16} />
                  )}
                </button>
              ) : (
                <Link
                  href="/admin/datasource"
                  className={`flex items-center justify-center px-4 py-3 rounded-lg transition-all ${
                    isDataMenuActive
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground'
                  }`}
                >
                  <Database size={20} />
                </Link>
              )}
              
              {sidebarOpen && dataMenuOpen && (
                <div className="ml-4 mt-2 space-y-1 border-l border-border/50 pl-3">
                  {dataManagementItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all text-sm ${
                          isActive
                            ? 'bg-primary/10 text-primary'
                            : 'text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground'
                        }`}
                      >
                        <Icon size={16} />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 物联管理子菜单 */}
          {admin && (
            <div className="mt-2 mx-2">
              {sidebarOpen ? (
                <button
                  onClick={() => setIotMenuOpen(!iotMenuOpen)}
                  className={`flex items-center justify-between w-full px-4 py-3 rounded-lg transition-all ${
                    isIotMenuActive
                      ? 'bg-primary/10 text-primary border border-primary/20'
                      : 'text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Wifi size={20} />
                    <span>物联管理</span>
                  </div>
                  {iotMenuOpen ? (
                    <ChevronDown size={16} />
                  ) : (
                    <ChevronRight size={16} />
                  )}
                </button>
              ) : (
                <Link
                  href="/admin/protocol"
                  className={`flex items-center justify-center px-4 py-3 rounded-lg transition-all ${
                    isIotMenuActive
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground'
                  }`}
                >
                  <Wifi size={20} />
                </Link>
              )}
              
              {sidebarOpen && iotMenuOpen && (
                <div className="ml-4 mt-2 space-y-1 border-l border-border/50 pl-3">
                  {iotManagementItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all text-sm ${
                          isActive
                            ? 'bg-primary/10 text-primary'
                            : 'text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground'
                        }`}
                      >
                        <Icon size={16} />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          
          {/* 管理员菜单 */}
          {admin && sidebarOpen && (
            <Link
              href="/admin"
              className={`flex items-center gap-3 px-4 py-3 mx-2 rounded-lg transition-colors mt-2 ${
                pathname === '/admin' && !isDataMenuActive
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              }`}
            >
              <Settings size={20} />
              <span>系统管理</span>
            </Link>
          )}
        </nav>
      </aside>

      {/* 主内容区 */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* 顶部栏 */}
        <header className="h-16 border-b border-border/50 flex items-center justify-between px-6 bg-card/50 backdrop-blur-sm">
          <h2 className="text-lg font-semibold">
            {navItems.find((item) => item.href === pathname)?.label || 
             (pathname === '/admin' ? '系统管理' : 
              pathname.startsWith('/admin/') ? '数据管理' : '个人知识管理系统')}
          </h2>

          <div className="flex items-center gap-4">
            {/* 提醒按钮 */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="relative">
                  <Bell size={20} />
                  {alertCount > 0 && (
                    <Badge
                      variant="destructive"
                      className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-xs"
                    >
                      {alertCount}
                    </Badge>
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80">
                <DropdownMenuItem asChild>
                  <Link href="/alerts" className="w-full">
                    查看所有提醒 ({alertCount})
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* 用户菜单 */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                    {user?.nickname?.[0] || user?.username?.[0]?.toUpperCase() || 'U'}
                  </div>
                  <span className="hidden md:inline">{user?.nickname || user?.username}</span>
                  <ChevronDown size={16} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <Link href="/profile" className="flex items-center gap-2">
                    <User size={16} />
                    个人设置
                  </Link>
                </DropdownMenuItem>
                {admin && (
                  <DropdownMenuItem asChild>
                    <Link href="/admin" className="flex items-center gap-2">
                      <Settings size={16} />
                      系统管理
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-red-500">
                  <LogOut size={16} className="mr-2" />
                  退出登录
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* 内容区 */}
        <main className="flex-1 overflow-auto p-6">{children}</main>
      </div>

      {/* AI助手 */}
      <AIAssistant />


    </div>
  );
}
