'use client';

import { useEffect } from 'react';

export default function FaviconManager() {
  useEffect(() => {
    const updateFavicon = () => {
      const savedFavicon = localStorage.getItem('app-favicon');

      // 移除旧的favicon link元素以清除浏览器缓存
      const existingLink = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
      if (existingLink) {
        existingLink.remove();
      }

      // 创建新的link元素
      const link = document.createElement('link');
      link.rel = 'icon';
      link.type = 'image/x-icon';

      if (savedFavicon) {
        // 添加时间戳参数强制浏览器重新加载favicon
        link.href = savedFavicon + '?t=' + new Date().getTime();
      } else {
        link.href = '/favicon.ico';
      }

      document.getElementsByTagName('head')[0].appendChild(link);
    };

    updateFavicon();

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'app-favicon') {
        updateFavicon();
      }
    };

    window.addEventListener('storage', handleStorageChange);

    // 使用 MutationObserver 监听DOM变化，确保页面更新时favicon也能更新
    const observer = new MutationObserver(() => {
      updateFavicon();
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    });

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      observer.disconnect();
    };
  }, []);

  return null;
}
