'use client';

import { Inspector } from 'react-dev-inspector';
import { Toaster } from 'sonner';
import { ThemeProvider } from 'next-themes';
import FaviconManager from '@/components/layout/favicon-manager';

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const isDev = process.env.NODE_ENV === 'development';

  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <FaviconManager />
      {isDev && <Inspector />}
      {children}
      <Toaster 
        richColors 
        position="top-right"
        toastOptions={{
          className: 'bg-gradient-to-r from-red-500 to-orange-500 text-white',
          style: {
            borderRadius: '0.5rem',
            boxShadow: '0 10px 25px -5px rgba(239, 68, 68, 0.4)',
          },
        }}
      />
    </ThemeProvider>
  );
}
