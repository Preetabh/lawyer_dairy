import React, { Suspense } from 'react';
import { AuthProvider } from '@/context/AuthContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { TopProgressBar } from '@/components/TopProgressBar';
import { Toaster } from '@/components/Toaster';
import { DailyInstallPrompt, PwaRegister } from '@/components/PwaManager';

export function AppMount({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <AuthProvider>
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        <Toaster />
        <PwaRegister />
        <DailyInstallPrompt />
        {children}
      </AuthProvider>
    </LanguageProvider>
  );
}

