import { useEffect, useState, useCallback } from 'react';
import Link from '@/lib/link';
import { AppShell } from '@/components/AppShell';
import { BrandLogo } from '@/components/BrandLogo';
import { CustomSelect } from '@/components/CustomSelect';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, formatDate, formatINR, toInputDate } from '@/lib/api';
import {
  ArrowLeft,
  Users,
  Briefcase,
  ShieldCheck,
  ShieldAlert,
  Search,
  X,
  RefreshCw,
  CalendarDays,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Ban,
  Trash2,
  KeyRound,
  FileText,
  IndianRupee,
  Phone,
  Mail,
  Settings2,
  Eye,
  EyeOff,
  Loader2,
  LogOut
} from 'lucide-react';

interface AdminStats {
  totalUsers: number;
  adminCount: number;
  activeAccounts: number;
  suspendedAccounts: number;
  activeSubscriptions: number;
  expiringSoon: number;
  expiredSubscriptions: number;
  lifetimeUsers: number;
  totalCases: number;
  activeCases: number;
  disposedCases: number;
  totalClients: number;
  totalDocuments: number;
  totalReminders: number;
  totalAgreedFees: number;
  totalCollectedFees: number;
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  phone: string;
  barCouncilNo: string;
  chamberAddress: string;
  avatarUrl: string;
  emailVerified: boolean;
  role: 'user' | 'admin';
  accountStatus: 'active' | 'suspended';
  createdAt: string | null;
  lastLoginAt: string | null;
  subscription: {
    plan: 'trial' | 'monthly' | 'quarterly' | 'yearly' | 'lifetime' | 'custom';
    startDate: string | null;
    endDate: string | null;
    notes: string;
  };
  subscriptionState: 'lifetime' | 'active' | 'expiring_soon' | 'expired';
  daysRemaining: number | null;
  counts: {
    casesTotal: number;
    casesActive: number;
    casesDisposed: number;
    clients: number;
    reminders: number;
    remindersPending: number;
    documents: number;
    documentsBytes: number;
    feeTxns: number;
    handbookNotes: number;
    agreedFee: number;
    collectedFee: number;
  };
}

interface RecentCaseMeta {
  _id: string;
  caseNumber: string;
  title: string;
  court: string;
  status: string;
  nextHearingDate: string | null;
}

const PLAN_LABELS: Record<string, string> = {
  trial: 'Trial',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
  lifetime: 'Lifetime',
  custom: 'Custom'
};

function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function addDaysIso(baseIso: string, days: number): string {
  const base = baseIso ? new Date(`${baseIso}T00:00:00`) : new Date();
  const safeBase = Number.isNaN(base.getTime()) || base < new Date() ? new Date() : base;
  safeBase.setDate(safeBase.getDate() + days);
  return toInputDate(safeBase.toISOString());
}

function subBadgeStyle(u: AdminUserRow): { label: string; cls: string; dot: string; ring: string } {
  if (u.accountStatus === 'suspended') {
    return {
      label: 'Suspended',
      cls: 'bg-[#B91C1C]/10 border-[#B91C1C]/30 text-[#B91C1C]',
      dot: '#B91C1C',
      ring: '#B91C1C'
    };
  }
  if (u.subscriptionState === 'expired') {
    return {
      label: 'Expired',
      cls: 'bg-[#B91C1C]/10 border-[#B91C1C]/30 text-[#B91C1C]',
      dot: '#B91C1C',
      ring: '#B91C1C'
    };
  }
  if (u.subscriptionState === 'expiring_soon') {
    const left = u.daysRemaining ?? 0;
    return {
      label: left <= 0 ? 'Expires today' : `${left}d left`,
      cls: 'bg-[#D97706]/10 border-[#D97706]/30 text-[#D97706]',
      dot: '#D97706',
      ring: '#D97706'
    };
  }
  if (u.subscriptionState === 'lifetime') {
    return {
      label: 'Lifetime',
      cls: 'bg-[#15803D]/10 border-[#15803D]/30 text-[#15803D]',
      dot: '#15803D',
      ring: '#15803D'
    };
  }
  return {
    label: `${u.daysRemaining ?? 0}d left`,
    cls: 'bg-[#2563EB]/10 border-[#2563EB]/30 text-[#2563EB]',
    dot: '#2563EB',
    ring: '#2563EB'
  };
}

export default function AdminView() {
  const { user, loading: authLoading, login, logout } = useAuth();
  const isAdmin = user?.role === 'admin';

  // Inline Admin login state (so /admin never bounces away to /login)
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [loginErr, setLoginErr] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterKey, setFilterKey] = useState('all');

  // Selected user modal state
  const [selected, setSelected] = useState<AdminUserRow | null>(null);
  const [recentCases, setRecentCases] = useState<RecentCaseMeta[]>([]);
  const [modalTab, setModalTab] = useState<'validity' | 'usage' | 'account'>('validity');
  const [subForm, setSubForm] = useState({
    plan: 'monthly',
    startDate: '',
    endDate: '',
    notes: ''
  });
  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    barCouncilNo: '',
    chamberAddress: ''
  });
  const [tempPassword, setTempPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAdmin = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (filterKey && filterKey !== 'all') params.set('filter', filterKey);
      const [ov, us] = await Promise.all([
        apiFetch<{ stats: AdminStats }>('/admin/overview', { cache: 'no-store' }),
        apiFetch<{ users: AdminUserRow[] }>(`/admin/users?${params.toString()}`, {
          cache: 'no-store'
        })
      ]);
      setStats(ov.stats);
      setUsers(us.users);
    } catch (err: any) {
      setError(err.message || 'Could not load admin portal');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, query, filterKey]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadAdmin();
    }, 180);
    return () => clearTimeout(t);
  }, [loadAdmin]);

  const openManage = async (row: AdminUserRow) => {
    setSelected(row);
    setModalTab('validity');
    setRecentCases([]);
    setTempPassword('');
    setSubForm({
      plan: row.subscription.plan || 'trial',
      startDate: row.subscription.startDate
        ? toInputDate(row.subscription.startDate)
        : toInputDate(new Date().toISOString()),
      endDate: row.subscription.endDate ? toInputDate(row.subscription.endDate) : '',
      notes: row.subscription.notes || ''
    });
    setEditForm({
      name: row.name,
      phone: row.phone,
      barCouncilNo: row.barCouncilNo,
      chamberAddress: row.chamberAddress
    });
    try {
      const detail = await apiFetch<{ user: AdminUserRow; recentCases: RecentCaseMeta[] }>(
        `/admin/users/${row.id}`,
        { cache: 'no-store' }
      );
      setSelected(detail.user);
      setRecentCases(detail.recentCases || []);
    } catch {
      // keep row info visible even if detail fetch fails
    }
  };

  const syncUpdatedUser = (updated: AdminUserRow) => {
    setSelected(updated);
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    loadAdmin();
  };

  const handleSaveSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ user: AdminUserRow }>(
        `/admin/users/${selected.id}/subscription`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            plan: subForm.plan,
            startDate: subForm.startDate || null,
            endDate: subForm.plan === 'lifetime' ? null : subForm.endDate || null,
            notes: subForm.notes
          })
        }
      );
      syncUpdatedUser(res.user);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ user: AdminUserRow }>(`/admin/users/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify(editForm)
      });
      syncUpdatedUser(res.user);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!selected) return;
    const next = selected.accountStatus === 'suspended' ? 'active' : 'suspended';
    if (
      next === 'suspended' &&
      !confirm(`Suspend ${selected.name}? They will be blocked from accessing their diary.`)
    ) {
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ user: AdminUserRow }>(`/admin/users/${selected.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ accountStatus: next })
      });
      syncUpdatedUser(res.user);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleRole = async () => {
    if (!selected) return;
    const nextRole = selected.role === 'admin' ? 'user' : 'admin';
    if (
      !confirm(
        nextRole === 'admin'
          ? `Grant Admin access to ${selected.name}?`
          : `Remove Admin access from ${selected.name}?`
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ user: AdminUserRow }>(`/admin/users/${selected.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole })
      });
      syncUpdatedUser(res.user);
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || tempPassword.length < 6) return;
    setSaving(true);
    try {
      await apiFetch(`/admin/users/${selected.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword: tempPassword })
      });
      setTempPassword('');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!selected) return;
    if (
      !confirm(
        `PERMANENTLY delete ${selected.name} (${selected.email}) and ALL their cases, clients, fees, and documents? This cannot be undone.`
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      await apiFetch(`/admin/users/${selected.id}`, { method: 'DELETE' });
      setSelected(null);
      loadAdmin();
    } finally {
      setSaving(false);
    }
  };

  const adminTopBar = searchOpen ? (
    <div className="flex items-center gap-1.5 w-full min-w-0 animate-nl-expand">
      <button
        type="button"
        onClick={() => setSearchOpen(false)}
        aria-label="Close search"
        className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white hover:bg-white/10 shrink-0 transition"
      >
        <ArrowLeft className="w-5 h-5" />
      </button>
      <div className="flex-1 min-w-0 flex items-center rounded-full bg-white text-[#1F2937] shadow-sm pl-3.5 pr-0.5 min-h-[44px]">
        <Search className="w-4 h-4 text-[#4B5563] shrink-0 mr-2" />
        <input
          type="text"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setSearchOpen(false);
          }}
          placeholder="Search name, email, phone, bar no…"
          className="flex-1 min-w-0 bg-transparent text-[var(--text-control)] text-[#1F2937] placeholder:text-[#4B5563]/65 focus:outline-none py-2"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#4B5563] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  ) : (
    <div className="flex items-center justify-between gap-2 w-full min-w-0">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <Link
          href="/dashboard"
          aria-label="Back to Day Board"
          className="min-w-[44px] min-h-[44px] rounded-full bg-[#24375E] hover:bg-[#2F4674] border border-white/15 text-white flex items-center justify-center shrink-0 transition"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="min-w-0 leading-tight">
          <h1 className="text-[var(--text-heading)] font-semibold text-white truncate leading-tight">
            Admin Portal
          </h1>
          <p className="text-[var(--text-small)] text-[#C9A24B] tabular-nums truncate leading-tight">
            {stats ? `${stats.totalUsers} account${stats.totalUsers === 1 ? '' : 's'}` : 'Management'}
          </p>
        </div>
      </div>

      {isAdmin && (
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search accounts"
            className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition ${
              query.trim()
                ? 'bg-[#C9A24B] text-[#1B2A4A]'
                : 'bg-[#24375E] hover:bg-[#2F4674] text-white border border-white/15'
            }`}
          >
            <Search className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            onClick={loadAdmin}
            aria-label="Refresh admin data"
            className="min-w-[44px] min-h-[44px] rounded-full bg-[#24375E] hover:bg-[#2F4674] border border-white/15 text-white flex items-center justify-center transition"
          >
            <RefreshCw className={`w-[18px] h-[18px] ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      )}
    </div>
  );

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErr('');
    if (!adminEmail.trim() || !adminPassword) {
      setLoginErr('Please enter admin email and password.');
      return;
    }
    setLoginBusy(true);
    try {
      const signedIn = await login(adminEmail.trim(), adminPassword);
      setAdminPassword('');
      if (signedIn?.role !== 'admin') {
        setLoginErr('This account does not have Admin permissions.');
      }
    } catch (err: any) {
      setLoginErr(err.message || 'Sign in failed.');
    } finally {
      setLoginBusy(false);
    }
  };

  if (authLoading && !user) {
    return (
      <div className="min-h-[100dvh] bg-[#F2F4F8] flex flex-col items-center justify-center p-6">
        <div className="fixed top-0 inset-x-0 h-[3px] overflow-hidden bg-[#E5E7EB]">
          <div className="h-full w-1/2 bg-gradient-to-r from-[#1B2A4A] via-[#C9A24B] to-[#D97706] animate-nl-indeterminate" />
        </div>
        <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-1 shadow-sm mb-3">
          <BrandLogo size={40} />
        </div>
        <div className="text-[var(--text-table)] text-[#4B5563]">Opening Admin Portal…</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[100dvh] bg-[#F2F4F8] flex items-start justify-center p-4 pt-8 sm:pt-14">
        <div className="w-full max-w-[400px] animate-nl-page-enter">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="rounded-[12px] border border-[#E5E7EB] shadow-sm bg-white p-0.5 shrink-0">
              <BrandLogo size={38} />
            </div>
            <div className="text-left leading-tight">
              <h1 className="nl-brand-title text-[#1B2A4A]">CourtRegister</h1>
              <p className="text-[var(--text-small)] text-[#4B5563]">
                Admin Portal · by DigentTech
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E5E8EF] rounded-[20px] shadow-[0_8px_28px_rgba(27,42,74,0.08)] p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <span className="w-9 h-9 rounded-full bg-[#1B2A4A] text-[#C9A24B] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <div>
                <h2 className="nl-section-heading leading-tight">Admin Sign In</h2>
                <p className="text-[var(--text-small)] text-[#4B5563]">
                  Manage advocate accounts & validity
                </p>
              </div>
            </div>

            {loginErr && (
              <div
                role="alert"
                className="mb-3 flex items-start gap-2 rounded-[10px] border border-[#B91C1C]/25 bg-[#B91C1C]/[0.06] px-3 py-2.5 text-[var(--text-table)] text-[#B91C1C]"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{loginErr}</span>
              </div>
            )}

            <form onSubmit={handleAdminLogin} noValidate className="space-y-3.5">
              <div>
                <label className="nl-label" htmlFor="admin-email">
                  Admin Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="official.digenttech@gmail.com"
                  className="nl-input"
                />
              </div>

              <div>
                <label className="nl-label" htmlFor="admin-password">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showAdminPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Enter admin password"
                    className="nl-input pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPass((v) => !v)}
                    aria-label={showAdminPass ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[8px] text-[#4B5563] hover:text-[#1B2A4A]"
                  >
                    {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={loginBusy} className="nl-btn-primary w-full">
                {loginBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#C9A24B]" />
                    <span>Signing in…</span>
                  </>
                ) : (
                  <span>Sign in to Admin Portal</span>
                )}
              </button>
            </form>
          </div>

          <p className="mt-3 text-center text-[var(--text-small)] text-[#4B5563]">
            <Link href="/login" className="font-semibold text-[#1B2A4A] hover:underline">
              ← Go to Advocate Login
            </Link>
          </p>
        </div>
      </div>
    );
  }

  if (user && !isAdmin) {
    return (
      <AppShell topBarContent={adminTopBar}>
        <div className="max-w-lg mx-auto mt-10 nl-card p-6 sm:p-8 text-center space-y-4">
          <span className="w-14 h-14 rounded-full bg-[#B91C1C]/10 border border-[#B91C1C]/25 text-[#B91C1C] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </span>
          <h2 className="nl-section-heading">Admin Access Required</h2>
          <p className="text-[var(--text-table)] text-[#4B5563]">
            Currently signed in as <strong>{user.email}</strong> (Advocate account). Switch to your
            Admin account to manage users &amp; subscriptions.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => logout()}
              className="nl-btn-primary w-full sm:w-auto"
            >
              <LogOut className="w-4 h-4 text-[#C9A24B]" />
              <span>Sign out &amp; use Admin login</span>
            </button>
            <Link href="/dashboard" className="nl-btn-outline w-full sm:w-auto">
              <ArrowLeft className="w-4 h-4" /> Back to Day Board
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell topBarContent={adminTopBar}>
      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-[14px] border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3.5 py-2.5 text-[var(--text-table)] text-[#B91C1C]">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary KPI Grid */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mb-3.5">
          {[
            {
              label: 'Accounts',
              val: stats.totalUsers,
              accent: 'border-t-[#1B2A4A]',
              color: 'text-[#1B2A4A]',
              key: 'all'
            },
            {
              label: 'Active',
              val: stats.activeSubscriptions,
              accent: 'border-t-[#15803D]',
              color: 'text-[#15803D]',
              key: 'active'
            },
            {
              label: 'Expiring ≤7d',
              val: stats.expiringSoon,
              accent: 'border-t-[#D97706]',
              color: 'text-[#D97706]',
              key: 'expiring'
            },
            {
              label: 'Expired',
              val: stats.expiredSubscriptions,
              accent: 'border-t-[#B91C1C]',
              color: 'text-[#B91C1C]',
              key: 'expired'
            },
            {
              label: 'Suspended',
              val: stats.suspendedAccounts,
              accent: 'border-t-[#B91C1C]',
              color: 'text-[#B91C1C]',
              key: 'suspended'
            },
            {
              label: 'All Clients',
              val: stats.totalClients,
              accent: 'border-t-[#2563EB]',
              color: 'text-[#2563EB]',
              key: 'all'
            }
          ].map((tile) => (
            <button
              key={tile.label}
              type="button"
              onClick={() => setFilterKey(tile.key)}
              className={`bg-white border border-[#E5E8EF] border-t-[3px] ${tile.accent} rounded-[14px] px-3 py-2.5 text-left shadow-sm hover:shadow transition ${
                filterKey === tile.key && tile.key !== 'all' ? 'ring-1 ring-[#1B2A4A]/25' : ''
              }`}
            >
              <div className={`text-[var(--text-small)] font-semibold ${tile.color}`}>
                {tile.label}
              </div>
              <div className="text-[var(--text-title)] font-semibold text-[#1F2937] leading-tight tabular-nums mt-0.5">
                {tile.val}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Platform Totals Strip */}
      {stats && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[var(--text-small)] text-[#4B5563] bg-white border border-[#E5E8EF] rounded-[14px] px-3.5 py-2 mb-3 tabular-nums">
          <span>
            Cases: <strong className="text-[#1B2A4A]">{stats.totalCases}</strong> (
            {stats.activeCases} active · {stats.disposedCases} disposed)
          </span>
          <span>
            Docs: <strong className="text-[#1B2A4A]">{stats.totalDocuments}</strong>
          </span>
          <span>
            Reminders: <strong className="text-[#1B2A4A]">{stats.totalReminders}</strong>
          </span>
          <span>
            Collected: <strong className="text-[#15803D]">{formatINR(stats.totalCollectedFees)}</strong>
          </span>
        </div>
      )}

      {/* Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 mb-3">
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'active', label: 'Active' },
            { key: 'expiring', label: 'Expiring Soon' },
            { key: 'expired', label: 'Expired' },
            { key: 'lifetime', label: 'Lifetime' },
            { key: 'suspended', label: 'Suspended' },
            { key: 'admin', label: 'Admins' }
          ] as const
        ).map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setFilterKey(c.key)}
            className={`nl-chip !px-3 whitespace-nowrap shrink-0 ${
              filterKey === c.key ? 'nl-chip-active' : ''
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Advocate Accounts List */}
      <div className="md:bg-white md:border md:border-[#E5E8EF] md:rounded-[18px] md:shadow-sm md:overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-[var(--text-table)] text-[#4B5563] bg-white rounded-[24px] md:rounded-none border border-[#E5E8EF] md:border-0">
            Loading advocate accounts…
          </div>
        ) : users.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-[24px] md:rounded-none border border-[#E5E8EF] md:border-0">
            <Users className="w-9 h-9 text-[#4B5563]/40 mx-auto mb-2" />
            <div className="nl-card-title">No matching accounts</div>
          </div>
        ) : (
          <>
            {/* Mobile Floating Account Cards */}
            <div className="md:hidden space-y-3">
              {users.map((row) => {
                const badge = subBadgeStyle(row);
                const initials = (row.name || 'A')
                  .replace(/^Adv\.?\s*/i, '')
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((s) => s[0]?.toUpperCase() || '')
                  .join('');
                return (
                  <div
                    key={row.id}
                    className="rounded-[24px] bg-white border border-[#E5E8EF] shadow-[0_4px_16px_rgba(27,42,74,0.06)] p-4 space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      {row.avatarUrl ? (
                        <img
                          src={row.avatarUrl}
                          alt={row.name}
                          className="w-11 h-11 rounded-full object-cover shrink-0"
                          style={{ border: `2px solid ${badge.ring}` }}
                        />
                      ) : (
                        <span
                          className="w-11 h-11 rounded-full flex items-center justify-center bg-[#F3F5FA] text-[#1B2A4A] font-semibold text-[var(--text-small)] shrink-0"
                          style={{ border: `2px solid ${badge.ring}` }}
                        >
                          {initials || 'AV'}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-[var(--text-body)] text-[#1B2A4A] truncate">
                            {row.name}
                          </span>
                          {row.role === 'admin' && (
                            <span className="shrink-0 rounded-full bg-[#1B2A4A] text-[#C9A24B] px-2 py-0.5 text-[var(--text-small)] font-semibold">
                              Admin
                            </span>
                          )}
                        </div>
                        <div className="text-[var(--text-small)] text-[#4B5563] truncate">
                          {row.email}
                        </div>
                        {row.phone && (
                          <div className="text-[var(--text-small)] text-[#1B2A4A] tabular-nums">
                            {row.phone}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center bg-[#F8F9FC] border border-[#E5E8EF] rounded-[14px] py-2 tabular-nums">
                      <div>
                        <div className="text-[var(--text-small)] text-[#4B5563]">Clients</div>
                        <div className="font-semibold text-[#1B2A4A]">{row.counts.clients}</div>
                      </div>
                      <div className="border-x border-[#E5E8EF]">
                        <div className="text-[var(--text-small)] text-[#4B5563]">Cases</div>
                        <div className="font-semibold text-[#1B2A4A]">
                          {row.counts.casesActive}/{row.counts.casesTotal}
                        </div>
                      </div>
                      <div>
                        <div className="text-[var(--text-small)] text-[#4B5563]">Docs</div>
                        <div className="font-semibold text-[#1B2A4A]">{row.counts.documents}</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E5E8EF]">
                      <div className="min-w-0">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[var(--text-small)] font-semibold ${badge.cls}`}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: badge.dot }}
                          />
                          {PLAN_LABELS[row.subscription.plan]} · {badge.label}
                        </span>
                        <div className="text-[var(--text-small)] text-[#4B5563] tabular-nums mt-0.5">
                          {row.subscription.endDate
                            ? `Valid till ${formatDate(row.subscription.endDate)}`
                            : 'No expiry date'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openManage(row)}
                        className="nl-btn-primary px-4 shrink-0"
                      >
                        <Settings2 className="w-4 h-4 text-[#C9A24B]" />
                        <span>Manage</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Navy-Header Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="nl-table text-left">
                <thead>
                  <tr>
                    <th className="px-4 py-2.5 border-r">Advocate & Contact</th>
                    <th className="px-4 py-2.5 border-r">Plan & Validity</th>
                    <th className="px-4 py-2.5 border-r text-center">Clients</th>
                    <th className="px-4 py-2.5 border-r text-center">Cases</th>
                    <th className="px-4 py-2.5 border-r text-center">Docs</th>
                    <th className="px-4 py-2.5 border-r">Fees Logged</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {users.map((row) => {
                    const badge = subBadgeStyle(row);
                    return (
                      <tr key={row.id} className="hover:bg-[#F3F5FA] transition">
                        <td className="px-4 py-3 border-r border-[#E5E7EB]">
                          <div className="flex items-center gap-2.5">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-[#1B2A4A]">{row.name}</span>
                                {row.role === 'admin' && (
                                  <span className="rounded-full bg-[#1B2A4A] text-[#C9A24B] px-2 py-0.5 text-[var(--text-small)] font-semibold">
                                    Admin
                                  </span>
                                )}
                              </div>
                              <div className="text-[var(--text-small)] text-[#4B5563]">
                                {row.email}
                              </div>
                              <div className="text-[var(--text-small)] text-[#4B5563] tabular-nums">
                                {row.phone || '—'}
                                {row.barCouncilNo ? ` · ${row.barCouncilNo}` : ''}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 border-r border-[#E5E7EB] whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[var(--text-small)] font-semibold ${badge.cls}`}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full"
                              style={{ backgroundColor: badge.dot }}
                            />
                            {PLAN_LABELS[row.subscription.plan]} · {badge.label}
                          </span>
                          <div className="text-[var(--text-small)] text-[#4B5563] tabular-nums mt-1">
                            {row.subscription.startDate
                              ? formatDate(row.subscription.startDate)
                              : '—'}{' '}
                            →{' '}
                            {row.subscription.endDate
                              ? formatDate(row.subscription.endDate)
                              : 'Lifetime'}
                          </div>
                        </td>
                        <td className="px-4 py-3 border-r border-[#E5E7EB] text-center font-semibold text-[#1B2A4A] tabular-nums">
                          {row.counts.clients}
                        </td>
                        <td className="px-4 py-3 border-r border-[#E5E7EB] text-center tabular-nums">
                          <div className="font-semibold text-[#1B2A4A]">{row.counts.casesTotal}</div>
                          <div className="text-[var(--text-small)] text-[#4B5563]">
                            {row.counts.casesActive} act · {row.counts.casesDisposed} disp
                          </div>
                        </td>
                        <td className="px-4 py-3 border-r border-[#E5E7EB] text-center tabular-nums">
                          <div className="font-semibold text-[#1B2A4A]">{row.counts.documents}</div>
                          <div className="text-[var(--text-small)] text-[#4B5563]">
                            {formatBytes(row.counts.documentsBytes)}
                          </div>
                        </td>
                        <td className="px-4 py-3 border-r border-[#E5E7EB] tabular-nums whitespace-nowrap">
                          <div className="font-semibold text-[#15803D]">
                            {formatINR(row.counts.collectedFee)}
                          </div>
                          <div className="text-[var(--text-small)] text-[#4B5563]">
                            of {formatINR(row.counts.agreedFee)}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openManage(row)}
                            className="nl-btn-primary px-4"
                          >
                            <Settings2 className="w-4 h-4 text-[#C9A24B]" />
                            <span>Manage</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Manage Account Modal / Bottom Sheet */}
      {selected && (
        <div
          className="fixed inset-0 z-[90] flex items-end md:items-center justify-center bg-black/55 backdrop-blur-[1px] animate-nl-backdrop"
          onClick={() => setSelected(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Manage ${selected.name}`}
            className="w-full md:max-w-2xl max-h-[92dvh] flex flex-col bg-white rounded-t-[26px] md:rounded-[22px] shadow-2xl overflow-hidden animate-nl-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-[#1B2A4A] text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-[var(--text-heading)] font-semibold text-white truncate">
                    {selected.name}
                  </h2>
                  {selected.role === 'admin' && (
                    <span className="rounded-full bg-[#24375E] border border-[#C9A24B]/50 text-[#C9A24B] px-2 py-0.5 text-[var(--text-small)] font-semibold">
                      Admin
                    </span>
                  )}
                </div>
                <div className="text-[var(--text-small)] text-[#C9A24B] truncate">
                  {selected.email}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close modal"
                className="min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="px-4 pt-3 pb-2 bg-[#F8F9FC] border-b border-[#E5E8EF] shrink-0">
              <div className="grid grid-cols-3 gap-1 bg-white border border-[#DCE1EA] rounded-full p-1">
                {(
                  [
                    { key: 'validity', label: 'Validity' },
                    { key: 'usage', label: 'Usage & Info' },
                    { key: 'account', label: 'Account' }
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setModalTab(t.key)}
                    className={`min-h-[44px] rounded-full text-[var(--text-small)] font-semibold transition ${
                      modalTab === t.key
                        ? 'bg-[#1B2A4A] text-white shadow-sm'
                        : 'text-[#4B5563] hover:text-[#1B2A4A]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {modalTab === 'validity' && (
                <form onSubmit={handleSaveSubscription} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-[#F3F5FA] border border-[#DCE1EA] px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 text-[#1B2A4A]" />
                      <span className="text-[var(--text-small)] font-semibold text-[#1B2A4A]">
                        Current status:
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[var(--text-small)] font-semibold ${
                        subBadgeStyle(selected).cls
                      }`}
                    >
                      {PLAN_LABELS[selected.subscription.plan]} · {subBadgeStyle(selected).label}
                    </span>
                  </div>

                  <div>
                    <label className="nl-label">Plan</label>
                    <CustomSelect
                      label="Subscription Plan"
                      value={subForm.plan}
                      onChange={(val) =>
                        setSubForm((prev) => ({
                          ...prev,
                          plan: val,
                          endDate: val === 'lifetime' ? '' : prev.endDate
                        }))
                      }
                      options={[
                        { value: 'trial', label: 'Trial' },
                        { value: 'monthly', label: 'Monthly' },
                        { value: 'quarterly', label: 'Quarterly (3 Months)' },
                        { value: 'yearly', label: 'Yearly (12 Months)' },
                        { value: 'lifetime', label: 'Lifetime (No Expiry)' },
                        { value: 'custom', label: 'Custom Validity' }
                      ]}
                    />
                  </div>

                  {/* Quick Extend Pills */}
                  <div>
                    <div className="nl-label">Quick extend validity</div>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { label: '+7 Days', days: 7, plan: 'trial' },
                        { label: '+1 Month', days: 30, plan: 'monthly' },
                        { label: '+3 Months', days: 90, plan: 'quarterly' },
                        { label: '+1 Year', days: 365, plan: 'yearly' }
                      ].map((q) => (
                        <button
                          key={q.label}
                          type="button"
                          onClick={() =>
                            setSubForm((prev) => ({
                              ...prev,
                              plan: q.plan,
                              startDate: prev.startDate || toInputDate(new Date().toISOString()),
                              endDate: addDaysIso(prev.endDate, q.days)
                            }))
                          }
                          className="min-h-[44px] px-3 rounded-full bg-white border border-[#DCE1EA] hover:border-[#1B2A4A] text-[var(--text-small)] font-semibold text-[#1B2A4A] transition"
                        >
                          {q.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          setSubForm((prev) => ({ ...prev, plan: 'lifetime', endDate: '' }))
                        }
                        className="min-h-[44px] px-3 rounded-full bg-[#15803D]/10 border border-[#15803D]/30 text-[var(--text-small)] font-semibold text-[#15803D] transition"
                      >
                        Lifetime
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="nl-label">Valid From</label>
                      <input
                        type="date"
                        value={subForm.startDate}
                        onChange={(e) => setSubForm({ ...subForm, startDate: e.target.value })}
                        className="nl-input tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="nl-label">Valid Until (Expiry)</label>
                      <input
                        type="date"
                        disabled={subForm.plan === 'lifetime'}
                        value={subForm.plan === 'lifetime' ? '' : subForm.endDate}
                        onChange={(e) => setSubForm({ ...subForm, endDate: e.target.value })}
                        className="nl-input tabular-nums disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="nl-label">Admin Notes (payment ref, remarks, etc.)</label>
                    <textarea
                      rows={2}
                      value={subForm.notes}
                      onChange={(e) => setSubForm({ ...subForm, notes: e.target.value })}
                      placeholder="e.g. Paid ₹2,999 via UPI on 30 Dec 2026"
                      className="nl-input"
                    />
                  </div>

                  <button type="submit" disabled={saving} className="nl-btn-primary w-full">
                    <CheckCircle2 className="w-4 h-4 text-[#C9A24B]" />
                    <span>{saving ? 'Saving…' : 'Save Validity & Plan'}</span>
                  </button>
                </form>
              )}

              {modalTab === 'usage' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
                    {[
                      { label: 'Clients', val: selected.counts.clients, Icon: Users },
                      {
                        label: 'Active Cases',
                        val: selected.counts.casesActive,
                        Icon: Briefcase
                      },
                      {
                        label: 'Disposed Cases',
                        val: selected.counts.casesDisposed,
                        Icon: CheckCircle2
                      },
                      {
                        label: 'Pending Tasks',
                        val: selected.counts.remindersPending,
                        Icon: Clock
                      },
                      {
                        label: 'Documents',
                        val: `${selected.counts.documents} (${formatBytes(
                          selected.counts.documentsBytes
                        )})`,
                        Icon: FileText
                      },
                      {
                        label: 'Handbook Notes',
                        val: selected.counts.handbookNotes,
                        Icon: FileText
                      },
                      {
                        label: 'Agreed Fee',
                        val: formatINR(selected.counts.agreedFee),
                        Icon: IndianRupee
                      },
                      {
                        label: 'Collected Fee',
                        val: formatINR(selected.counts.collectedFee),
                        Icon: IndianRupee
                      }
                    ].map(({ label, val, Icon }) => (
                      <div
                        key={label}
                        className="rounded-[14px] bg-[#F8F9FC] border border-[#E5E8EF] p-3"
                      >
                        <div className="flex items-center gap-1.5 text-[var(--text-small)] text-[#4B5563]">
                          <Icon className="w-3.5 h-3.5 text-[#1B2A4A] shrink-0" />
                          <span className="truncate">{label}</span>
                        </div>
                        <div className="text-[var(--text-body)] font-semibold text-[#1B2A4A] mt-1 truncate">
                          {val}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-[16px] border border-[#E5E8EF] p-4 space-y-2 text-[var(--text-table)]">
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-[#1B2A4A]" />
                      <span className="tabular-nums">{selected.phone || 'Not provided'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-[#1B2A4A]" />
                      <span>{selected.email}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[var(--text-small)] font-semibold ${
                          selected.emailVerified
                            ? 'bg-[#15803D]/10 text-[#15803D]'
                            : 'bg-[#D97706]/10 text-[#D97706]'
                        }`}
                      >
                        {selected.emailVerified ? 'Verified' : 'Unverified'}
                      </span>
                    </div>
                    <div className="text-[var(--text-small)] text-[#4B5563] tabular-nums">
                      Bar Council No.: <strong>{selected.barCouncilNo || '—'}</strong> · Chamber:{' '}
                      <strong>{selected.chamberAddress || '—'}</strong>
                    </div>
                    <div className="text-[var(--text-small)] text-[#4B5563] tabular-nums">
                      Joined: <strong>{formatDate(selected.createdAt)}</strong> · Last Login:{' '}
                      <strong>{formatDate(selected.lastLoginAt)}</strong>
                    </div>
                  </div>

                  {recentCases.length > 0 && (
                    <div className="space-y-2">
                      <div className="nl-subheading">Recent Cases (metadata only)</div>
                      {recentCases.map((rc) => (
                        <div
                          key={rc._id}
                          className="flex items-center justify-between gap-2 rounded-[12px] bg-[#F8F9FC] border border-[#E5E8EF] px-3 py-2 text-[var(--text-small)]"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[#1B2A4A] truncate">{rc.title}</div>
                            <div className="text-[#4B5563] tabular-nums truncate">
                              {rc.caseNumber} · {rc.court}
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-white border border-[#DCE1EA] px-2 py-0.5 font-semibold text-[#1B2A4A]">
                            {rc.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {modalTab === 'account' && (
                <div className="space-y-5">
                  <form onSubmit={handleSaveProfile} className="space-y-3">
                    <div className="nl-subheading">Edit Advocate Details</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        placeholder="Full name"
                        className="nl-input"
                      />
                      <input
                        value={editForm.phone}
                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                        placeholder="Mobile number"
                        className="nl-input tabular-nums"
                      />
                      <input
                        value={editForm.barCouncilNo}
                        onChange={(e) =>
                          setEditForm({ ...editForm, barCouncilNo: e.target.value })
                        }
                        placeholder="Bar Council No."
                        className="nl-input tabular-nums"
                      />
                      <input
                        value={editForm.chamberAddress}
                        onChange={(e) =>
                          setEditForm({ ...editForm, chamberAddress: e.target.value })
                        }
                        placeholder="Chamber address"
                        className="nl-input"
                      />
                    </div>
                    <button type="submit" disabled={saving} className="nl-btn-outline">
                      Save Details
                    </button>
                  </form>

                  <form
                    onSubmit={handleResetPassword}
                    className="space-y-2.5 pt-4 border-t border-[#E5E8EF]"
                  >
                    <div className="nl-subheading flex items-center gap-1.5">
                      <KeyRound className="w-4 h-4 text-[#1B2A4A]" /> Set Temporary Password
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        minLength={6}
                        value={tempPassword}
                        onChange={(e) => setTempPassword(e.target.value)}
                        placeholder="New password (min 6 chars)"
                        className="nl-input flex-1"
                      />
                      <button
                        type="submit"
                        disabled={saving || tempPassword.length < 6}
                        className="nl-btn-primary shrink-0"
                      >
                        Update Password
                      </button>
                    </div>
                  </form>

                  <div className="pt-4 border-t border-[#E5E8EF] flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={saving || selected.id === user?.id}
                      onClick={handleToggleStatus}
                      className={`inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full text-[var(--text-small)] font-semibold border transition disabled:opacity-45 ${
                        selected.accountStatus === 'suspended'
                          ? 'bg-[#15803D]/10 border-[#15803D]/30 text-[#15803D]'
                          : 'bg-[#D97706]/10 border-[#D97706]/30 text-[#D97706]'
                      }`}
                    >
                      {selected.accountStatus === 'suspended' ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" /> Reactivate Account
                        </>
                      ) : (
                        <>
                          <Ban className="w-4 h-4" /> Suspend Account
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={saving || selected.id === user?.id}
                      onClick={handleToggleRole}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full text-[var(--text-small)] font-semibold border bg-[#F3F5FA] border-[#DCE1EA] text-[#1B2A4A] disabled:opacity-45 transition"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      {selected.role === 'admin' ? 'Demote to Advocate' : 'Promote to Admin'}
                    </button>

                    <button
                      type="button"
                      disabled={saving || selected.id === user?.id}
                      onClick={handleDeleteUser}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full text-[var(--text-small)] font-semibold border bg-[#B91C1C]/10 border-[#B91C1C]/30 text-[#B91C1C] disabled:opacity-45 transition"
                    >
                      <Trash2 className="w-4 h-4" /> Delete Account
                    </button>
                  </div>

                  {selected.id === user?.id && (
                    <div className="flex items-center gap-1.5 text-[var(--text-small)] text-[#4B5563]">
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>You cannot suspend, demote, or delete your own admin account.</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
