import React, { Suspense, lazy, useEffect } from 'react';
import { AppMount } from '@/components/AppMount';
import { usePathname } from '@/lib/navigation';

// Route-level code splitting: cuts initial JS payload massively on mobile and desktop
const LoginView = lazy(() => import('./LoginView'));
const RegisterView = lazy(() => import('./RegisterView'));
const ForgotPasswordView = lazy(() => import('./ForgotPasswordView'));
const DashboardView = lazy(() => import('./DashboardView'));
const MissedView = lazy(() => import('./MissedView'));
const CalendarView = lazy(() => import('./CalendarView'));
const CasesView = lazy(() => import('./CasesView'));
const CaseNewView = lazy(() => import('./CaseNewView'));
const CaseDetailView = lazy(() => import('./CaseDetailView'));
const ClientsView = lazy(() => import('./ClientsView'));
const DisposedView = lazy(() => import('./DisposedView'));
const FeesView = lazy(() => import('./FeesView'));
const HandbookView = lazy(() => import('./HandbookView'));
const HearingNewView = lazy(() => import('./HearingNewView'));
const ImportView = lazy(() => import('./ImportView'));
const ProfileView = lazy(() => import('./ProfileView'));
const SettingsView = lazy(() => import('./SettingsView'));
const AdminView = lazy(() => import('./AdminView'));
const DraftsView = lazy(() => import('./DraftsView'));

const ROUTE_TITLES: Record<string, string> = {
  '/': 'CourtRegister — Advocate Diary & Handbook',
  '/login': 'Sign In — CourtRegister',
  '/register': 'Create Account — CourtRegister',
  '/forgot-password': 'Forgot Password — CourtRegister',
  '/dashboard': 'Day Board — CourtRegister',
  '/missed': 'Missed Dates — CourtRegister',
  '/calendar': 'Calendar & Tasks — CourtRegister',
  '/cases': 'Case Register — CourtRegister',
  '/cases/new': 'Add Case — CourtRegister',
  '/clients': 'Clients — CourtRegister',
  '/disposed': 'Disposed Cases — CourtRegister',
  '/fees': 'Fee Ledger — CourtRegister',
  '/handbook': 'Handbook — CourtRegister',
  '/hearings/new': 'Log Hearing — CourtRegister',
  '/import': 'Import Old Data — CourtRegister',
  '/profile': 'My Profile — CourtRegister',
  '/settings': 'Chamber & Backup — CourtRegister',
  '/admin': 'Admin Portal — CourtRegister',
  '/drafts': 'Court Application Drafts — CourtRegister'
};

function RouteFallback() {
  return (
    <div
      className="fixed top-0 inset-x-0 z-[100] h-[3px] bg-transparent overflow-hidden pointer-events-none"
      role="progressbar"
      aria-label="Loading page"
    >
      <div
        className="h-full w-1/2 animate-nl-indeterminate"
        style={{
          background: 'linear-gradient(90deg, #1B2A4A 0%, #C9A24B 65%, #D97706 100%)',
          boxShadow: '0 0 8px rgba(201, 162, 75, 0.7)'
        }}
      />
    </div>
  );
}

function normalizePath(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  return pathname.length > 1 && pathname.endsWith('/')
    ? pathname.slice(0, -1)
    : pathname;
}

function ActiveRouteView() {
  const rawPathname = usePathname();
  const pathname = normalizePath(rawPathname);

  useEffect(() => {
    const title =
      ROUTE_TITLES[pathname] ||
      (pathname.startsWith('/cases/')
        ? 'Case Details — CourtRegister'
        : 'CourtRegister — Advocate Diary & Handbook');
    document.title = title;
  }, [pathname]);

  switch (pathname) {
    case '/login':
      return <LoginView />;
    case '/register':
      return <RegisterView />;
    case '/forgot-password':
      return <ForgotPasswordView />;
    case '/dashboard':
      return <DashboardView />;
    case '/missed':
      return <MissedView />;
    case '/calendar':
      return <CalendarView />;
    case '/cases':
      return <CasesView />;
    case '/cases/new':
      return <CaseNewView />;
    case '/clients':
      return <ClientsView />;
    case '/disposed':
      return <DisposedView />;
    case '/fees':
      return <FeesView />;
    case '/handbook':
      return <HandbookView />;
    case '/hearings/new':
      return <HearingNewView />;
    case '/import':
      return <ImportView />;
    case '/profile':
      return <ProfileView />;
    case '/settings':
      return <SettingsView />;
    case '/admin':
      return <AdminView />;
    case '/drafts':
      return <DraftsView />;
    default:
      if (/^\/cases\/[^/?#]+$/.test(pathname)) {
        return <CaseDetailView key={pathname} />;
      }
      return <DashboardView />;
  }
}

export function SpaApp() {
  return (
    <AppMount>
      <Suspense fallback={<RouteFallback />}>
        <ActiveRouteView />
      </Suspense>
    </AppMount>
  );
}

// Keep route-specific exports so all .astro routes mount the same persistent SPA shell
export const LandingPage = SpaApp;
export const LoginPage = SpaApp;
export const RegisterPage = SpaApp;
export const ForgotPasswordPage = SpaApp;
export const DashboardPage = SpaApp;
export const MissedPage = SpaApp;
export const CalendarPage = SpaApp;
export const CasesPage = SpaApp;
export const CaseNewPage = SpaApp;
export const CaseDetailPage = SpaApp;
export const ClientsPage = SpaApp;
export const DisposedPage = SpaApp;
export const FeesPage = SpaApp;
export const HandbookPage = SpaApp;
export const HearingNewPage = SpaApp;
export const ImportPage = SpaApp;
export const ProfilePage = SpaApp;
export const SettingsPage = SpaApp;
export const AdminPage = SpaApp;
export const DraftsPage = SpaApp;
