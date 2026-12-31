import React, { useState, useEffect, useRef } from 'react';
import Link from '@/lib/link';
import { usePathname, useRouter } from '@/lib/navigation';
import {
  Users,
  IndianRupee,
  CalendarDays,
  BookOpen,
  Settings,
  LogOut,
  X,
  AlertTriangle,
  FileSpreadsheet,
  MoreVertical,
  UserCircle,
  Home,
  Plus,
  FolderOpen,
  Gavel,
  ArrowUpRight,
  CheckCircle2,
  Printer,
  ChevronRight,
  ShieldCheck,
  MessageCircle,
  Phone,
  FileText,
  ArrowLeft,
  type LucideIcon
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { InstallAppButton } from '@/components/PwaManager';

interface QuickTile {
  href?: string;
  action?: 'print';
  labelEn: string;
  labelHi: string;
  icon: LucideIcon;
  tone: 'alert' | 'green' | 'gold' | 'navy';
}

const DESKTOP_PRIMARY_NAV = [
  { href: '/dashboard', labelKey: 'nav_dayboard', icon: Home },
  { href: '/cases', labelKey: 'nav_cases', icon: FolderOpen },
  { href: '/calendar', labelKey: 'nav_calendar', icon: CalendarDays },
  { href: '/fees', labelKey: 'nav_fees', icon: IndianRupee }
];

// Clean 4-tab floating dock on mobile (no redundant '...' button!)
const MOBILE_TABS = [
  { href: '/dashboard', labelEn: 'Home', labelHi: 'होम', icon: Home },
  { href: '/cases', labelEn: 'Cases', labelHi: 'केस', icon: FolderOpen },
  { href: '/calendar', labelEn: 'Calendar', labelHi: 'कैलेंडर', icon: CalendarDays },
  { href: '/fees', labelEn: 'Fees', labelHi: 'फीस', icon: IndianRupee }
];

// Compact 2×3 grid inside the top-right three-dot menu
const MENU_TILES: QuickTile[] = [
  { href: '/clients', labelEn: 'Clients', labelHi: 'मुवक्किल', icon: Users, tone: 'green' },
  { href: '/fees', labelEn: 'Fee Ledger', labelHi: 'फीस बहीखाता', icon: IndianRupee, tone: 'green' },
  { href: '/disposed', labelEn: 'Disposed', labelHi: 'निस्तारित केस', icon: CheckCircle2, tone: 'green' },
  { action: 'print', labelEn: 'Print List', labelHi: 'प्रिंट लिस्ट', icon: Printer, tone: 'navy' },
  { href: '/import', labelEn: 'Import Data', labelHi: 'डेटा इम्पोर्ट', icon: FileSpreadsheet, tone: 'gold' },
  { href: '/drafts', labelEn: 'Court Drafts', labelHi: 'कोर्ट ड्राफ़्ट', icon: FileText, tone: 'navy' },
  { href: '/handbook', labelEn: 'Handbook', labelHi: 'हैंडबुक', icon: BookOpen, tone: 'gold' }
];

export function AppShell({
  children,
  topBarContent
}: {
  children: React.ReactNode;
  topBarContent?: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const { lang, t } = useLanguage();
  const isHi = lang === 'hi';

  const [menuOpen, setMenuOpen] = useState(false);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedSize = localStorage.getItem('cr_font_size');
    if (savedSize === 'xxs' || savedSize === 'xs' || savedSize === 'sm' || savedSize === 'md' || savedSize === 'lg') {
      document.documentElement.dataset.fontSize = savedSize;
    } else {
      document.documentElement.dataset.fontSize = 'xs';
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  useEffect(() => {
    setMenuOpen(false);
    setAddSheetOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Close three-dot menu on Escape or outside click
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [menuOpen]);

  const initials = (user?.name || 'A')
    .replace(/^Adv\.?\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  const todayLabel = new Date().toLocaleDateString(isHi ? 'hi-IN' : 'en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    router.replace('/login');
  };

  const tileTone = (tone: QuickTile['tone']) => {
    if (tone === 'alert') return { box: 'bg-[#B91C1C]/[0.06] border-[#B91C1C]/20', icon: 'bg-[#B91C1C]/15 text-[#B91C1C]' };
    if (tone === 'green') return { box: 'bg-[#15803D]/[0.06] border-[#15803D]/20', icon: 'bg-[#15803D]/15 text-[#15803D]' };
    if (tone === 'gold') return { box: 'bg-[#D97706]/[0.06] border-[#D97706]/25', icon: 'bg-[#D97706]/15 text-[#D97706]' };
    return { box: 'bg-[#F3F5FA] border-[#DCE1EA]', icon: 'bg-[#1B2A4A]/10 text-[#1B2A4A]' };
  };

  return (
    <div data-lang={lang} className="min-h-[100dvh] flex flex-col bg-transparent text-[#1F2937]">
      {/* YouTube-style thin top progress bar while auth/session verifies (never hides top bar/nav) */}
      {(loading || !user) && (
        <div
          className="no-print fixed top-0 inset-x-0 z-[100] h-[3px] bg-transparent overflow-hidden pointer-events-none"
          role="progressbar"
          aria-label="Loading"
        >
          <div
            className="h-full w-1/2 animate-nl-indeterminate"
            style={{
              background: 'linear-gradient(90deg, #1B2A4A 0%, #C9A24B 65%, #D97706 100%)',
              boxShadow: '0 0 8px rgba(201, 162, 75, 0.7)'
            }}
          />
        </div>
      )}

      {/* Ultra-Minimal Top Bar — Date (or Page Controls via topBarContent) & Three-Dot Menu */}
      <header className="no-print sticky top-0 z-50 min-h-[3.5rem] bg-[#1B2A4A] text-white border-b border-[#111B30] shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-full flex items-center justify-between gap-2 py-1.5">
          {/* Left: Page-specific controls OR Back button (non-dashboard) + Date */}
          {topBarContent ? (
            <div className="flex-1 min-w-0 flex items-center gap-2">{topBarContent}</div>
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              {pathname !== '/dashboard' && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.history.length > 1) router.back();
                    else router.push('/dashboard');
                  }}
                  aria-label={isHi ? 'वापस जाएँ' : 'Back'}
                  className="w-10 h-10 !min-h-0 !min-w-0 rounded-full bg-[#24375E] hover:bg-[#2F4674] border border-white/15 text-white flex items-center justify-center shrink-0 transition"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              <Link href="/dashboard" className="flex items-center min-w-0 hover:opacity-90 transition">
                <span className="text-[var(--text-body)] font-semibold text-white tabular-nums truncate">
                  {todayLabel}
                </span>
              </Link>
            </div>
          )}

          {/* Right: Three-Dot Menu Only */}
          <div className="flex items-center shrink-0">
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={isHi ? 'अधिक विकल्प' : 'More options'}
                className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition ${menuOpen
                    ? 'bg-[#C9A24B] text-[#1B2A4A]'
                    : 'bg-[#24375E] hover:bg-[#2F4674] text-white border border-white/15'
                  }`}
              >
                <MoreVertical className="w-5 h-5" />
              </button>

              {menuOpen && (
                <>
                  {/* Dim backdrop sits cleanly behind menu (z-[55]) */}
                  <div
                    className="fixed inset-0 z-[55] bg-black/30 backdrop-blur-[1px]"
                    onClick={() => setMenuOpen(false)}
                  />
                  {/* Compact 2-Column Floating Menu — ALWAYS above bottom dock (z-[60]), zero clipping */}
                  <div
                    role="menu"
                    className="fixed sm:absolute right-3 sm:right-0 top-[4.35rem] sm:top-[calc(100%+10px)] z-[60] w-[min(21rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-5rem)] overflow-y-auto no-scrollbar overscroll-contain rounded-[22px] bg-white border border-[#DCE1EA] shadow-[0_20px_56px_rgba(27,42,74,0.28)] text-[#1F2937] p-2.5 space-y-2 animate-nl-expand"
                  >
                    {/* Profile Card Header */}
                    <Link
                      href="/profile"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-3 rounded-[16px] bg-gradient-to-r from-[#1B2A4A] to-[#273E6E] text-white p-2.5 shadow-sm hover:opacity-95 transition"
                    >
                      {user?.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.name}
                          className="w-11 h-11 rounded-full object-cover border-2 border-[#C9A24B] shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-[#24375E] border border-[#C9A24B]/70 text-[#C9A24B] flex items-center justify-center text-[var(--text-small)] font-semibold shrink-0">
                          {initials || 'AV'}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-[var(--text-table)] font-semibold text-white truncate">
                          {user?.name || (isHi ? 'अधिवक्ता' : 'Advocate')}
                        </div>
                        <div className="text-[var(--text-small)] text-[#C9A24B] truncate tabular-nums">
                          {user?.barCouncilNo || user?.email || 'CourtRegister'}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-white/75 shrink-0" />
                    </Link>

                    {/* Compact Desktop Primary Links inside Menu (since top bar has zero nav/branding) */}
                    <div className="hidden lg:grid grid-cols-3 gap-1.5 pb-2 border-b border-[#E5E8EF]">
                      {DESKTOP_PRIMARY_NAV.slice(0, 3).map(({ href, labelKey, icon: Icon }) => {
                        const active =
                          pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
                        return (
                          <Link
                            key={href}
                            href={href}
                            role="menuitem"
                            onClick={() => setMenuOpen(false)}
                            className={`flex flex-col items-center justify-center gap-1 rounded-[12px] border p-1.5 min-h-[50px] text-[var(--text-small)] transition ${
                              active
                                ? 'bg-[#1B2A4A] border-[#1B2A4A] font-semibold'
                                : 'bg-[#F3F5FA] border-[#DCE1EA] text-[#1B2A4A] hover:bg-[#E8ECF4]'
                            }`}
                          >
                            <Icon
                              className="w-4 h-4"
                              style={active ? { color: '#C9A24B' } : undefined}
                            />
                            <span
                              className="truncate"
                              style={active ? { color: '#FFFFFF' } : undefined}
                            >
                              {t(labelKey).split(' ')[0]}
                            </span>
                          </Link>
                        );
                      })}
                    </div>

                    {/* Compact 2-Column Quick Grid (6 tiles — super crisp & zero scrolling!) */}
                    <div className="grid grid-cols-2 gap-2">
                      {MENU_TILES.map((item) => {
                        const Icon = item.icon;
                        const label = isHi ? item.labelHi : item.labelEn;
                        const styles = tileTone(item.tone);
                        const active =
                          item.href &&
                          (pathname === item.href ||
                            (item.href !== '/dashboard' && pathname.startsWith(item.href)));

                        if (item.action === 'print') {
                          return (
                            <button
                              key="print"
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setMenuOpen(false);
                                setTimeout(() => window.print(), 120);
                              }}
                              className={`flex flex-col items-start gap-1.5 rounded-[14px] border p-2.5 text-left min-h-[60px] transition active:scale-[0.97] ${styles.box}`}
                            >
                              <span
                                className={`w-8 h-8 rounded-[10px] flex items-center justify-center ${styles.icon}`}
                              >
                                <Icon className="w-4 h-4" />
                              </span>
                              <span className="text-[var(--text-small)] font-semibold text-[#1F2937] leading-tight">
                                {label}
                              </span>
                            </button>
                          );
                        }

                        return (
                          <Link
                            key={item.href}
                            href={item.href!}
                            role="menuitem"
                            onClick={() => setMenuOpen(false)}
                            className={`flex flex-col items-start gap-1.5 rounded-[14px] border p-2.5 min-h-[60px] transition active:scale-[0.97] ${active ? 'ring-2 ring-[#1B2A4A]/40' : ''
                              } ${styles.box}`}
                          >
                            <span
                              className={`w-8 h-8 rounded-[10px] flex items-center justify-center ${styles.icon}`}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <span className="text-[var(--text-small)] font-semibold text-[#1F2937] leading-tight">
                              {label}
                            </span>
                          </Link>
                        );
                      })}
                    </div>

                    {/* Clean Footer Rows: Install App · Admin (admins only) · Profile · Settings · Sign Out */}
                    <div className="pt-2 border-t border-[#E5E8EF] space-y-1">
                      <InstallAppButton />
                      {user?.role === 'admin' && (
                        <Link
                          href="/admin"
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-3 rounded-[14px] px-2.5 min-h-[44px] text-[var(--text-table)] font-semibold text-[#1B2A4A] bg-[#F3F5FA] hover:bg-[#E8ECF4] border border-[#DCE1EA] transition"
                        >
                          <ShieldCheck className="w-5 h-5 text-[#1B2A4A] shrink-0" />
                          <span className="flex-1">{isHi ? 'एडमिन पैनल' : 'Admin Portal'}</span>
                          <ChevronRight className="w-4 h-4 text-[#4B5563]/60" />
                        </Link>
                      )}
                      <Link
                        href="/profile"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-3 rounded-[14px] px-2.5 min-h-[44px] text-[var(--text-table)] text-[#1F2937] hover:bg-[#F3F5FA] transition"
                      >
                        <UserCircle className="w-5 h-5 text-[#1B2A4A] shrink-0" />
                        <span className="flex-1">{t('nav_profile')}</span>
                        <ChevronRight className="w-4 h-4 text-[#4B5563]/60" />
                      </Link>
                      <Link
                        href="/settings"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-3 rounded-[14px] px-2.5 min-h-[44px] text-[var(--text-table)] text-[#1F2937] hover:bg-[#F3F5FA] transition"
                      >
                        <Settings className="w-5 h-5 text-[#1B2A4A] shrink-0" />
                        <span className="flex-1">{t('nav_settings')}</span>
                        <ChevronRight className="w-4 h-4 text-[#4B5563]/60" />
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-3 rounded-[14px] px-2.5 min-h-[44px] text-left text-[var(--text-table)] font-semibold text-[#B91C1C] bg-[#B91C1C]/[0.05] hover:bg-[#B91C1C]/10 transition"
                      >
                        <LogOut className="w-5 h-5 shrink-0" />
                        <span className="flex-1">{t('sign_out')}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content — Full Clean Width */}
      <main
        key={pathname}
        className="flex-1 w-full max-w-7xl mx-auto px-3 py-3 sm:p-5 pb-32 lg:pb-8 overflow-x-clip print-full animate-nl-page-enter"
      >
        {!user && loading ? (
          <div className="space-y-3 py-2" aria-busy="true">
            <div className="h-8 w-48 rounded-[8px] bg-[#E5E8EF]/80 animate-pulse" />
            <div className="h-24 w-full rounded-[12px] bg-[#E5E8EF]/65 animate-pulse" />
            <div className="h-24 w-full rounded-[12px] bg-[#E5E8EF]/55 animate-pulse" />
          </div>
        ) : user &&
          user.role !== 'admin' &&
          (user.accountStatus === 'suspended' || user.subscriptionState === 'expired') ? (
          <div className="max-w-md mx-auto mt-10 nl-card p-6 sm:p-8 text-center space-y-4">
            <span className="w-14 h-14 rounded-full bg-[#B91C1C]/10 border border-[#B91C1C]/30 text-[#B91C1C] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </span>
            <h1 className="nl-section-heading text-[#B91C1C]">
              {user.accountStatus === 'suspended'
                ? isHi
                  ? 'खाता निलंबित है'
                  : 'Account Suspended'
                : isHi
                ? 'सब्सक्रिप्शन समाप्त हो गया'
                : 'Subscription Expired'}
            </h1>
            <p className="text-[var(--text-table)] text-[#4B5563]">
              {user.accountStatus === 'suspended'
                ? isHi
                  ? 'आपका खाता अस्थायी रूप से बंद किया गया है। कृपया CourtRegister सपोर्ट से संपर्क करें।'
                  : 'Your account has been suspended by the administrator. Please contact CourtRegister support.'
                : user.subscription?.endDate
                ? isHi
                  ? `आपकी वैधता ${new Date(user.subscription.endDate).toLocaleDateString('en-IN')} को समाप्त हो गई है। नवीनीकरण के लिए सपोर्ट से संपर्क करें।`
                  : `Your plan expired on ${new Date(user.subscription.endDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}. Please contact CourtRegister support to renew.`
                : isHi
                ? 'आपका सब्सक्रिप्शन समाप्त हो गया है। नवीनीकरण के लिए सपोर्ट से संपर्क करें।'
                : 'Your subscription has expired. Please contact CourtRegister support to renew.'}
            </p>
            <div className="text-[var(--text-small)] text-[#4B5563] bg-[#F3F5FA] rounded-[12px] px-3 py-2">
              {user.email}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <a
                href={`https://wa.me/919194134646?text=${encodeURIComponent(
                  `Namaste DigentTech, please help me reactivate/renew my CourtRegister account (${user.email}).`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-[var(--text-table)] font-semibold transition"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
              <a
                href="tel:+919194134646"
                className="nl-btn-outline tabular-nums"
              >
                <Phone className="w-4 h-4 text-[#1B2A4A]" />
                <span>Call</span>
              </a>
            </div>
            <div className="text-[var(--text-small)] text-[#4B5563] tabular-nums">
              +91-9194134646 ·{' '}
              <a
                href="https://instagram.com/digenttech"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#1B2A4A] hover:underline"
              >
                @digenttech
              </a>
            </div>
            <button type="button" onClick={handleLogout} className="nl-btn-primary w-full">
              <LogOut className="w-4 h-4 text-[#C9A24B]" />
              <span>{t('sign_out')}</span>
            </button>
          </div>
        ) : (
          children
        )}
      </main>

      {/* Clean 4-Tab Floating Glass Pill Bottom Dock + Detached Gold '+' Button (No '...' icon!) */}
      <div
        aria-label="Mobile navigation"
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] pointer-events-none flex items-center justify-center gap-2.5"
      >
        <nav className="pointer-events-auto flex-1 max-w-[290px] flex items-center justify-between gap-1 rounded-full bg-[#1B2A4A]/95 backdrop-blur-md border border-white/15 px-2 py-1.5 shadow-[0_14px_32px_rgba(27,42,74,0.34)]">
          {MOBILE_TABS.map(({ href, labelEn, labelHi, icon: Icon }) => {
            const active =
              pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                aria-label={isHi ? labelHi : labelEn}
                title={isHi ? labelHi : labelEn}
                className={`flex-1 flex items-center justify-center min-h-[44px] min-w-[44px] rounded-full transition-all duration-200 ${active
                    ? 'bg-white text-[#1B2A4A] shadow-sm'
                    : 'text-white/80 hover:text-white active:bg-white/10'
                  }`}
              >
                <Icon className="w-[20px] h-[20px]" strokeWidth={active ? 2.2 : 1.8} />
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => setAddSheetOpen(true)}
          aria-label={isHi ? 'नया जोड़ें' : 'Add new'}
          title={isHi ? 'नया जोड़ें' : 'Add new'}
          className="pointer-events-auto w-[56px] h-[56px] rounded-full bg-[#C9A24B] hover:bg-[#D4B365] text-[#1B2A4A] flex items-center justify-center shadow-[0_12px_28px_rgba(27,42,74,0.34)] border-2 border-white active:scale-95 transition shrink-0"
        >
          <Plus className="w-6 h-6" strokeWidth={2.5} />
        </button>
      </div>

      {/* Add New Bottom Sheet */}
      {addSheetOpen && (
        <div
          className="no-print fixed inset-0 z-[80] flex items-end md:items-center justify-center bg-black/55 backdrop-blur-[1px] animate-nl-backdrop"
          onClick={() => setAddSheetOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isHi ? 'नया जोड़ें' : 'Add new'}
            className="w-full md:max-w-md bg-white rounded-t-[28px] md:rounded-[24px] shadow-2xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] space-y-3 animate-nl-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center md:hidden">
              <span className="w-10 h-1 rounded-full bg-[#DCE1EA]" />
            </div>
            <div className="flex items-center justify-between px-1">
              <h2 className="nl-section-heading">{isHi ? 'नया जोड़ें' : 'Add new'}</h2>
              <button
                type="button"
                onClick={() => setAddSheetOpen(false)}
                aria-label="Close"
                className="min-w-[44px] min-h-[44px] rounded-full hover:bg-[#F3F5FA] flex items-center justify-center text-[#4B5563]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              <Link
                href="/cases/new"
                onClick={() => setAddSheetOpen(false)}
                className="flex items-center gap-3.5 rounded-[22px] bg-[#F3F5FA] border border-[#DCE1EA] p-3.5 hover:border-[#1B2A4A]/40 active:scale-[0.99] transition"
              >
                <span className="w-12 h-12 rounded-full bg-[#2563EB]/15 border border-[#2563EB]/30 text-[#2563EB] flex items-center justify-center shrink-0">
                  <FolderOpen className="w-5 h-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-[var(--text-body)] text-[#1B2A4A]">
                    {isHi ? 'नया केस' : 'New case'}
                  </div>
                  <div className="text-[var(--text-small)] text-[#4B5563]">
                    {isHi ? 'क्लाइंट, कोर्ट, फीस और विवरण' : 'Client, court, fees and details'}
                  </div>
                </div>
                <span className="w-10 h-10 rounded-full bg-white border border-[#DCE1EA] text-[#1B2A4A] flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </Link>

              <Link
                href="/hearings/new"
                onClick={() => setAddSheetOpen(false)}
                className="flex items-center gap-3.5 rounded-[22px] bg-[#F3F5FA] border border-[#DCE1EA] p-3.5 hover:border-[#1B2A4A]/40 active:scale-[0.99] transition"
              >
                <span className="w-12 h-12 rounded-full bg-[#15803D]/15 border border-[#15803D]/30 text-[#15803D] flex items-center justify-center shrink-0">
                  <Gavel className="w-5 h-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-[var(--text-body)] text-[#1B2A4A]">
                    {isHi ? 'नई सुनवाई' : 'New hearing'}
                  </div>
                  <div className="text-[var(--text-small)] text-[#4B5563]">
                    {isHi ? 'तारीख, स्टेज, फीस और रिमाइंडर' : 'Date, stage, fee and reminder'}
                  </div>
                </div>
                <span className="w-10 h-10 rounded-full bg-white border border-[#DCE1EA] text-[#1B2A4A] flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </Link>

              <Link
                href="/calendar"
                onClick={() => setAddSheetOpen(false)}
                className="flex items-center gap-3.5 rounded-[22px] bg-[#F3F5FA] border border-[#DCE1EA] p-3.5 hover:border-[#1B2A4A]/40 active:scale-[0.99] transition"
              >
                <span className="w-12 h-12 rounded-full bg-[#D97706]/15 border border-[#D97706]/30 text-[#D97706] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-[var(--text-body)] text-[#1B2A4A]">
                    {isHi ? 'नया कार्य / रिमाइंडर' : 'New task or reminder'}
                  </div>
                  <div className="text-[var(--text-small)] text-[#4B5563]">
                    {isHi ? 'तारीख और समय के साथ' : 'A to-do with due date and time'}
                  </div>
                </div>
                <span className="w-10 h-10 rounded-full bg-white border border-[#DCE1EA] text-[#1B2A4A] flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </Link>
            </div>
          </div>
        </div>
      )}
      {/* Global Print Footer — Advocate Name + CourtRegister branding at bottom of every printed page */}
      <footer className="hidden print-footer">
        <span>
          <strong>{user?.name || 'Advocate'}</strong>
          {user?.barCouncilNo ? ` · Bar Council: ${user.barCouncilNo}` : ''}
        </span>
        <span>
          <strong>CourtRegister</strong> by DigentTech
        </span>
      </footer>
    </div>
  );
}
