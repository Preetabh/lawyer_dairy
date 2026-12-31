import React, { useEffect } from 'react';
import { AppMount } from '@/components/AppMount';
import { usePathname } from '@/lib/navigation';
import LoginView from './LoginView';
import RegisterView from './RegisterView';
import ForgotPasswordView from './ForgotPasswordView';
import DashboardView from './DashboardView';
import MissedView from './MissedView';
import CalendarView from './CalendarView';
import CasesView from './CasesView';
import CaseNewView from './CaseNewView';
import CaseDetailView from './CaseDetailView';
import ClientsView from './ClientsView';
import DisposedView from './DisposedView';
import FeesView from './FeesView';
import HandbookView from './HandbookView';
import HearingNewView from './HearingNewView';
import ImportView from './ImportView';
import ProfileView from './ProfileView';
import SettingsView from './SettingsView';
import AdminView from './AdminView';
import DraftsView from './DraftsView';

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
      <ActiveRouteView />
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
