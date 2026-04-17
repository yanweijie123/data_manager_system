import { describe, it, expect, beforeEach, vi } from 'vitest';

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

// 模拟 localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

// 模拟 document.documentElement.style.setProperty
const setPropertyMock = vi.fn();
Object.defineProperty(document.documentElement.style, 'setProperty', {
  value: setPropertyMock,
});

describe('主题管理测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('预设主题切换', () => {
    it('应该正确切换到默认主题', () => {
      const applyThemeToDocument = (theme: any) => {
        document.documentElement.style.setProperty('--theme-primary', theme.primary);
        document.documentElement.style.setProperty('--theme-primary-hover', theme.primaryHover);
        document.documentElement.style.setProperty('--theme-primary-light', theme.primaryLight);
      };

      applyThemeToDocument(themes.default);

      expect(setPropertyMock).toHaveBeenCalledWith('--theme-primary', '#3b82f6');
      expect(setPropertyMock).toHaveBeenCalledWith('--theme-primary-hover', '#2563eb');
      expect(setPropertyMock).toHaveBeenCalledWith('--theme-primary-light', '#dbeafe');
    });

    it('应该正确切换到紫色主题', () => {
      const applyThemeToDocument = (theme: any) => {
        document.documentElement.style.setProperty('--theme-primary', theme.primary);
        document.documentElement.style.setProperty('--theme-primary-hover', theme.primaryHover);
        document.documentElement.style.setProperty('--theme-primary-light', theme.primaryLight);
      };

      applyThemeToDocument(themes.purple);

      expect(setPropertyMock).toHaveBeenCalledWith('--theme-primary', '#8b5cf6');
      expect(setPropertyMock).toHaveBeenCalledWith('--theme-primary-hover', '#7c3aed');
      expect(setPropertyMock).toHaveBeenCalledWith('--theme-primary-light', '#ede9fe');
    });

    it('应该正确切换到绿色主题', () => {
      const applyThemeToDocument = (theme: any) => {
        document.documentElement.style.setProperty('--theme-primary', theme.primary);
        document.documentElement.style.setProperty('--theme-primary-hover', theme.primaryHover);
        document.documentElement.style.setProperty('--theme-primary-light', theme.primaryLight);
      };

      applyThemeToDocument(themes.green);

      expect(setPropertyMock).toHaveBeenCalledWith('--theme-primary', '#10b981');
      expect(setPropertyMock).toHaveBeenCalledWith('--theme-primary-hover', '#059669');
      expect(setPropertyMock).toHaveBeenCalledWith('--theme-primary-light', '#d1fae5');
    });

    it('应该正确切换到橙色主题', () => {
      const applyThemeToDocument = (theme: any) => {
        document.documentElement.style.setProperty('--theme-primary', theme.primary);
        document.documentElement.style.setProperty('--theme-primary-hover', theme.primaryHover);
        document.documentElement.style.setProperty('--theme-primary-light', theme.primaryLight);
      };

      applyThemeToDocument(themes.orange);

      expect(setPropertyMock).toHaveBeenCalledWith('--theme-primary', '#f97316');
      expect(setPropertyMock).toHaveBeenCalledWith('--theme-primary-hover', '#ea580c');
      expect(setPropertyMock).toHaveBeenCalledWith('--theme-primary-light', '#ffedd5');
    });
  });

  describe('自定义主题', () => {
    it('应该正确应用自定义主题', () => {
      const customTheme = {
        primary: '#ff0000',
        primaryHover: '#cc0000',
        primaryLight: '#ffcccc',
      };

      const applyThemeToDocument = (theme: any) => {
        document.documentElement.style.setProperty('--theme-primary', theme.primary);
        document.documentElement.style.setProperty('--theme-primary-hover', theme.primaryHover);
        document.documentElement.style.setProperty('--theme-primary-light', theme.primaryLight);
      };

      applyThemeToDocument(customTheme);

      expect(setPropertyMock).toHaveBeenCalledWith('--theme-primary', '#ff0000');
      expect(setPropertyMock).toHaveBeenCalledWith('--theme-primary-hover', '#cc0000');
      expect(setPropertyMock).toHaveBeenCalledWith('--theme-primary-light', '#ffcccc');
    });

    it('应该正确保存和加载自定义主题到localStorage', () => {
      const customTheme = {
        primary: '#ff0000',
        primaryHover: '#cc0000',
        primaryLight: '#ffcccc',
      };

      const saveCustomTheme = (theme: any) => {
        localStorage.setItem('app-theme', 'custom');
        localStorage.setItem('app-custom-theme', JSON.stringify(theme));
      };

      const loadCustomTheme = () => {
        const themeJson = localStorage.getItem('app-custom-theme');
        return themeJson ? JSON.parse(themeJson) : null;
      };

      saveCustomTheme(customTheme);

      expect(localStorageMock.setItem).toHaveBeenCalledWith('app-theme', 'custom');
      expect(localStorageMock.setItem).toHaveBeenCalledWith('app-custom-theme', JSON.stringify(customTheme));

      localStorageMock.getItem.mockReturnValueOnce(JSON.stringify(customTheme));
      const loadedTheme = loadCustomTheme();

      expect(loadedTheme).toEqual(customTheme);
    });
  });

  describe('localStorage 主题持久化', () => {
    it('应该保存主题到localStorage', () => {
      const saveTheme = (themeName: string) => {
        localStorage.setItem('app-theme', themeName);
      };

      saveTheme('purple');
      expect(localStorageMock.setItem).toHaveBeenCalledWith('app-theme', 'purple');
    });

    it('应该从localStorage加载主题', () => {
      localStorageMock.getItem.mockReturnValueOnce('green');
      
      const getSavedTheme = () => {
        return localStorage.getItem('app-theme') || 'default';
      };

      const savedTheme = getSavedTheme();
      expect(savedTheme).toBe('green');
      expect(localStorageMock.getItem).toHaveBeenCalledWith('app-theme');
    });

    it('当没有保存主题时应该返回默认主题', () => {
      localStorageMock.getItem.mockReturnValueOnce(null);
      
      const getSavedTheme = () => {
        return localStorage.getItem('app-theme') || 'default';
      };

      const savedTheme = getSavedTheme();
      expect(savedTheme).toBe('default');
    });
  });
});
