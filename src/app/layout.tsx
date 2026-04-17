import type { Metadata } from 'next';
import './globals.css';
import ClientLayout from './client-layout';

export const metadata: Metadata = {
  title: {
    default: '个人知识管理系统',
    template: '%s | 个人知识管理系统',
  },
  description: '个人知识管理系统，支持数据表管理、关系可视化、自定义函数等功能',
  keywords: [
    '知识管理',
    '个人知识',
    '数据表',
    '关系图',
    'Notion',
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className={`antialiased`}>
        <ClientLayout>{children}</ClientLayout>
      </body>
    </html>
  );
}
