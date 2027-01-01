import React, { Suspense, useEffect } from 'react';
import { AuthProvider } from '@/context/AuthContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { TopProgressBar } from '@/components/TopProgressBar';
import { Toaster } from '@/components/Toaster';
import { DailyInstallPrompt, PwaRegister } from '@/components/PwaManager';
import { usePathname } from '@/lib/navigation';
import { API_URL } from '@/lib/api';

function getOrCreateVisitorId(): string {
  try {
    let id = localStorage.getItem('cr_vid');
    if (!id) {
      id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem('cr_vid', id);
    }
    return id;
  } catch {
    return '';
  }
}

function SiteVisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === 'undefined' || !pathname) return;
    if (pathname === '/admin' || pathname.startsWith('/admin/')) return;
    const dedupeKey = `cr_vp::${pathname}`;
    try {
      const lastTs = Number(sessionStorage.getItem(dedupeKey) || '0');
      if (Date.now() - lastTs < 60 * 1000) return;
      sessionStorage.setItem(dedupeKey, String(Date.now()));
    } catch {
      // ignore storage errors
    }
    const visitorId = getOrCreateVisitorId();
    fetch(`${API_URL}/public/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: pathname, visitorId }),
      keepalive: true
    }).catch(() => {});
  }, [pathname]);

  return null;
}

export function AppMount({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <AuthProvider>
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        <SiteVisitTracker />
        <Toaster />
        <PwaRegister />
        <DailyInstallPrompt />
        {children}
      </AuthProvider>
    </LanguageProvider>
  );
}
