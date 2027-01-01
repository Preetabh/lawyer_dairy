import { useEffect, useState, useCallback, useRef } from 'react';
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
  LogOut,
  TrendingUp,
  Activity,
  MessageCircle,
  CalendarClock,
  Copy,
  Check,
  Sparkles,
  Globe
} from 'lucide-react';

interface AdminStats {
  totalUsers: number;
  adminCount: number;
  activeAccounts: number;
  suspendedAccounts: number;
  activeSubscriptions: number;
  expiresToday: number;
  expiring3Days: number;
  expiringSoon: number;
  expiredSubscriptions: number;
  lifetimeUsers: number;
  loginsToday: number;
  loginsLast7Days: number;
  loginsThisMonth: number;
  inactive7Days?: number;
  totalCases: number;
  activeCases: number;
  disposedCases: number;
  totalClients: number;
  totalDocuments: number;
  totalReminders: number;
  totalAgreedFees: number;
  totalCollectedFees: number;
}

interface TrafficDay {
  dateKey: string;
  label: string;
  unique: number;
  views: number;
}

interface TrafficStats {
  todayUnique: number;
  todayViews: number;
  yesterdayUnique: number;
  yesterdayViews: number;
  last7DaysViews: number;
  last7DaysUniqueSum: number;
  last30DaysViews: number;
  dailyTrend: TrafficDay[];
  topPagesToday: Array<{ path: string; views: number }>;
}

interface MonthlyPoint {
  key: string;
  label: string;
  signups: number;
  activeLogins: number;
  casesAdded: number;
  feesCollected: number;
}

interface PlanBreakdown {
  trial: number;
  monthly: number;
  bimonthly: number;
  quarterly: number;
  halfyearly: number;
  yearly: number;
  lifetime: number;
  custom: number;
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
  lastOpenAt?: string | null;
  subscription: {
    plan:
      | 'trial'
      | 'monthly'
      | 'bimonthly'
      | 'quarterly'
      | 'halfyearly'
      | 'yearly'
      | 'lifetime'
      | 'custom';
    planLabel?: string;
    amountPaid?: number;
    startDate: string | null;
    endDate: string | null;
    notes: string;
    totalDays?: number | null;
  };
  subscriptionState:
    | 'lifetime'
    | 'active'
    | 'expires_today'
    | 'expiring_3d'
    | 'expiring_soon'
    | 'expired';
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
  trial: 'Free Trial',
  monthly: '1 Month',
  bimonthly: '2 Months',
  quarterly: '3 Months',
  halfyearly: '6 Months',
  yearly: '1 Year',
  lifetime: 'Lifetime',
  custom: 'Custom'
};

const PLAN_DEFAULT_PRICES: Record<string, number> = {
  trial: 0,
  monthly: 79,
  bimonthly: 149,
  quarterly: 219,
  halfyearly: 399,
  yearly: 699,
  lifetime: 0,
  custom: 0
};

const PLAN_COLORS: Record<string, string> = {
  trial: '#D97706',
  monthly: '#2563EB',
  bimonthly: '#1D4ED8',
  quarterly: '#1B2A4A',
  halfyearly: '#0F766E',
  yearly: '#15803D',
  lifetime: '#15803D',
  custom: '#4B5563'
};

function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function compactINR(n: number): string {
  if (!n) return '₹0';
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(1)}Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(1)}K`;
  return `₹${n}`;
}

function relativeTime(iso?: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const diffMin = Math.round((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 30) return `${diffDay}d ago`;
  return formatDate(iso);
}

function addDaysIso(baseIso: string, days: number): string {
  const base = baseIso ? new Date(`${baseIso}T00:00:00`) : new Date();
  const safeBase = Number.isNaN(base.getTime()) || base < new Date() ? new Date() : base;
  safeBase.setDate(safeBase.getDate() + days);
  return toInputDate(safeBase.toISOString());
}

function isOnlineRecently(iso?: string | null): boolean {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return !Number.isNaN(t) && Date.now() - t < 24 * 60 * 60 * 1000;
}

function buildCuteTemplates(u: AdminUserRow): Array<{ id: string; label: string; text: string }> {
  const firstName = (u.name || 'Advocate').trim();
  const expText = u.subscription.endDate ? formatDate(u.subscription.endDate) : 'soon';
  return [
    {
      id: 'miss',
      label: 'We Miss You',
      text: `Namaste ${firstName} ji! 😊\n\nKaafi dino se aap CourtRegister par nahi aaye — sab theek hai na? Aapki digital diary aur saare cases aapka wait kar rahe hain.\n\nKoi bhi help chahiye to bas yahin reply kar dijiye. Warm regards!\n— CourtRegister by DigentTech`
    },
    {
      id: 'welcome',
      label: 'Welcome',
      text: `Namaste ${firstName} ji! 🙏✨\n\nCourtRegister par aapka swagat hai! Aapki smart digital diary tayar hai — daily cause list, hearing dates, fees & WhatsApp client updates sab ek jagah.\n\nKoi bhi sawaal ho to kabhi bhi message karein. Happy practicing!\n— CourtRegister by DigentTech`
    },
    {
      id: 'wishes',
      label: 'Best Wishes',
      text: `Good morning ${firstName} ji! ☀️⚖️\n\nAaj ki sabhi hearings ke liye dher saari shubhkamnayein! CourtRegister aapke saath hai.\n\nAapka din shubh ho!\n— CourtRegister by DigentTech`
    },
    {
      id: 'renew',
      label: 'Renewal',
      text: `Namaste ${firstName} ji! 🙂\n\nChhota sa friendly reminder — aapka CourtRegister ${PLAN_LABELS[u.subscription.plan] || ''} plan ${expText} tak valid hai. Continuous access ke liye jab chahein renew kar sakte hain.\n\nDhanyavaad!\n— CourtRegister by DigentTech`
    }
  ];
}

function whatsappDirectUrl(phone: string, text: string): string | null {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  const fullPhone = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(text)}`;
}

function renewalWhatsAppUrl(u: AdminUserRow): string | null {
  const digits = (u.phone || '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  const fullPhone = digits.length === 10 ? `91${digits}` : digits;
  const expText = u.subscription.endDate ? formatDate(u.subscription.endDate) : 'soon';
  const statusLine =
    u.subscriptionState === 'expires_today'
      ? `expires TODAY (${expText})`
      : u.subscriptionState === 'expired'
      ? `expired on ${expText}`
      : `is expiring in ${u.daysRemaining ?? 0} day(s) on ${expText}`;
  const msg = `Namaste ${u.name},\n\nThis is a friendly reminder from CourtRegister by DigentTech. Your ${PLAN_LABELS[u.subscription.plan] || ''} subscription ${statusLine}.\n\nPlease reply here to renew and keep uninterrupted access to your cases, cause list & documents.\n\n— CourtRegister by DigentTech`;
  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`;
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
  if (u.subscriptionState === 'expires_today') {
    return {
      label: 'Expires Today',
      cls: 'bg-[#B91C1C]/10 border-[#B91C1C]/35 text-[#B91C1C]',
      dot: '#B91C1C',
      ring: '#B91C1C'
    };
  }
  if (u.subscriptionState === 'expiring_3d') {
    return {
      label: `${u.daysRemaining ?? 1}d left`,
      cls: 'bg-[#D97706]/10 border-[#D97706]/35 text-[#D97706]',
      dot: '#D97706',
      ring: '#D97706'
    };
  }
  if (u.subscriptionState === 'expiring_soon') {
    return {
      label: `${u.daysRemaining ?? 0}d left`,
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

function userInitials(name: string): string {
  return (name || 'A')
    .replace(/^Adv\.?\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');
}

function DailyVisitorsChart({ data }: { data: TrafficDay[] }) {
  const maxVal = Math.max(1, ...data.flatMap((d) => [d.unique, d.views]));
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[13.5px] font-semibold text-[#1B2A4A] leading-tight">
            Site Visitors (Last 7 Days)
          </h3>
          <p className="text-[11.5px] text-[#4B5563]">Unique visitors vs page views (IST)</p>
        </div>
        <div className="flex items-center gap-2.5 text-[11.5px] text-[#4B5563] shrink-0">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#15803D]" /> Unique
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#2563EB]" /> Views
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 items-end h-[112px] pt-4 pb-1 px-1 border-b border-[#E5E8EF]">
        {data.map((d) => {
          const uPct = d.unique > 0 ? Math.max(12, Math.round((d.unique / maxVal) * 100)) : 5;
          const vPct = d.views > 0 ? Math.max(12, Math.round((d.views / maxVal) * 100)) : 5;
          return (
            <div key={d.dateKey} className="flex flex-col items-center justify-end h-full min-w-0">
              <div className="w-full flex items-end justify-center gap-0.5 h-full">
                <div className="flex flex-col items-center justify-end h-full flex-1 max-w-[14px]">
                  <span className="text-[11px] font-semibold text-[#15803D] tabular-nums mb-0.5 leading-none">
                    {d.unique > 0 ? d.unique : ''}
                  </span>
                  <div
                    title={`${d.label}: ${d.unique} unique visitor(s)`}
                    className={`w-full rounded-t-[4px] transition-all duration-300 ${
                      d.unique > 0 ? 'bg-[#15803D]' : 'bg-[#E5E8EF]'
                    }`}
                    style={{ height: `${uPct}%` }}
                  />
                </div>
                <div className="flex flex-col items-center justify-end h-full flex-1 max-w-[14px]">
                  <span className="text-[11px] font-semibold text-[#2563EB] tabular-nums mb-0.5 leading-none">
                    {d.views > 0 ? d.views : ''}
                  </span>
                  <div
                    title={`${d.label}: ${d.views} view(s)`}
                    className={`w-full rounded-t-[4px] transition-all duration-300 ${
                      d.views > 0 ? 'bg-[#2563EB]' : 'bg-[#E5E8EF]'
                    }`}
                    style={{ height: `${vPct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {data.map((d) => (
          <div key={d.dateKey} className="text-[11px] font-semibold text-[#4B5563] tabular-nums truncate">
            {d.label}
          </div>
        ))}
      </div>
    </div>
  );
}

function MonthlyGroupedChart({ data }: { data: MonthlyPoint[] }) {
  const maxVal = Math.max(1, ...data.flatMap((d) => [d.signups, d.casesAdded]));
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[13.5px] font-semibold text-[#1B2A4A] leading-tight">
            Monthly Growth (6M)
          </h3>
          <p className="text-[11.5px] text-[#4B5563]">Signups vs cases</p>
        </div>
        <div className="flex items-center gap-2.5 text-[11.5px] text-[#4B5563] shrink-0">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#1B2A4A]" /> Signups
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#2563EB]" /> Cases
          </span>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-2 items-end h-[112px] pt-4 pb-1 px-1 border-b border-[#E5E8EF]">
        {data.map((m) => {
          const sPct = m.signups > 0 ? Math.max(12, Math.round((m.signups / maxVal) * 100)) : 5;
          const cPct =
            m.casesAdded > 0 ? Math.max(12, Math.round((m.casesAdded / maxVal) * 100)) : 5;
          return (
            <div key={m.key} className="flex flex-col items-center justify-end h-full gap-0.5 min-w-0">
              <div className="w-full flex items-end justify-center gap-1 h-full">
                <div className="flex flex-col items-center justify-end h-full flex-1 max-w-[16px]">
                  <span className="text-[11px] font-semibold text-[#1B2A4A] tabular-nums mb-0.5 leading-none">
                    {m.signups > 0 ? m.signups : ''}
                  </span>
                  <div
                    title={`${m.label}: ${m.signups} signup(s)`}
                    className={`w-full rounded-t-[4px] transition-all duration-300 ${
                      m.signups > 0 ? 'bg-[#1B2A4A]' : 'bg-[#E5E8EF]'
                    }`}
                    style={{ height: `${sPct}%` }}
                  />
                </div>
                <div className="flex flex-col items-center justify-end h-full flex-1 max-w-[16px]">
                  <span className="text-[11px] font-semibold text-[#2563EB] tabular-nums mb-0.5 leading-none">
                    {m.casesAdded > 0 ? m.casesAdded : ''}
                  </span>
                  <div
                    title={`${m.label}: ${m.casesAdded} case(s)`}
                    className={`w-full rounded-t-[4px] transition-all duration-300 ${
                      m.casesAdded > 0 ? 'bg-[#2563EB]' : 'bg-[#E5E8EF]'
                    }`}
                    style={{ height: `${cPct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-6 gap-2 text-center">
        {data.map((m) => (
          <div key={m.key} className="text-[11.5px] font-semibold text-[#4B5563] tabular-nums">
            {m.label}
          </div>
        ))}
      </div>
    </div>
  );
}

function MonthlyLoginsAndFeesChart({ data }: { data: MonthlyPoint[] }) {
  const maxFee = Math.max(1, ...data.map((d) => d.feesCollected));
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-[13.5px] font-semibold text-[#1B2A4A] leading-tight">
            Revenue &amp; Logins
          </h3>
          <p className="text-[11.5px] text-[#4B5563]">Monthly fees &amp; active users</p>
        </div>
        <div className="flex items-center gap-2.5 text-[11.5px] text-[#4B5563] shrink-0">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#15803D]" /> Fees
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#D97706]" /> Logins
          </span>
        </div>
      </div>

      <div className="space-y-1.5 pt-0.5">
        {data.map((m) => {
          const pct = m.feesCollected > 0 ? Math.max(6, Math.round((m.feesCollected / maxFee) * 100)) : 2;
          return (
            <div key={m.key} className="grid grid-cols-[2.2rem_1fr_auto] items-center gap-2">
              <span className="text-[11.5px] font-semibold text-[#4B5563]">{m.label}</span>
              <div className="h-2 rounded-full bg-[#F3F5FA] overflow-hidden border border-[#E5E8EF]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    m.feesCollected > 0 ? 'bg-gradient-to-r from-[#15803D] to-[#22C55E]' : 'bg-[#E5E8EF]'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex items-center gap-1.5 text-[11.5px] tabular-nums whitespace-nowrap">
                <span className="font-semibold text-[#15803D]">{compactINR(m.feesCollected)}</span>
                <span className="rounded-full bg-[#D97706]/10 border border-[#D97706]/25 text-[#D97706] px-1.5 py-0.5 font-semibold leading-none">
                  {m.activeLogins}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function AdminView() {
  const { user, loading: authLoading, login, logout } = useAuth();
  const isAdmin = user?.role === 'admin';
  const directoryRef = useRef<HTMLDivElement>(null);

  // Inline Admin login state (so /admin never bounces away to /login)
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [loginErr, setLoginErr] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [traffic, setTraffic] = useState<TrafficStats | null>(null);
  const [monthlyTrends, setMonthlyTrends] = useState<MonthlyPoint[]>([]);
  const [planBreakdown, setPlanBreakdown] = useState<PlanBreakdown>({
    trial: 0,
    monthly: 0,
    bimonthly: 0,
    quarterly: 0,
    halfyearly: 0,
    yearly: 0,
    lifetime: 0,
    custom: 0
  });
  const [expiringTodayList, setExpiringTodayList] = useState<AdminUserRow[]>([]);
  const [expiring3DaysList, setExpiring3DaysList] = useState<AdminUserRow[]>([]);
  const [recentLogins, setRecentLogins] = useState<AdminUserRow[]>([]);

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
    planLabel: '',
    amountPaid: '79',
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

  // Cute friendly message modal state
  const [msgTarget, setMsgTarget] = useState<AdminUserRow | null>(null);
  const [msgTemplateId, setMsgTemplateId] = useState('miss');
  const [msgText, setMsgText] = useState('');
  const [msgCopied, setMsgCopied] = useState(false);

  const openCuteMessage = (row: AdminUserRow, defaultId?: string) => {
    const templates = buildCuteTemplates(row);
    const inactive = !row.lastOpenAt && !row.lastLoginAt
      ? true
      : Date.now() - new Date(row.lastOpenAt || row.lastLoginAt || 0).getTime() > 5 * 86400000;
    const pickId = defaultId || (inactive ? 'miss' : 'wishes');
    const chosen = templates.find((t) => t.id === pickId) || templates[0];
    setMsgTarget(row);
    setMsgTemplateId(chosen.id);
    setMsgText(chosen.text);
    setMsgCopied(false);
  };

  const handleCopyCuteMsg = async () => {
    try {
      await navigator.clipboard.writeText(msgText);
      setMsgCopied(true);
      setTimeout(() => setMsgCopied(false), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  const loadOverview = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const ov = await apiFetch<{
        stats: AdminStats;
        traffic?: TrafficStats;
        monthlyTrends: MonthlyPoint[];
        planBreakdown: PlanBreakdown;
        expiringTodayList: AdminUserRow[];
        expiring3DaysList: AdminUserRow[];
        recentLogins: AdminUserRow[];
      }>('/admin/overview', { cache: 'no-store' });
      setStats(ov.stats);
      setTraffic(ov.traffic || null);
      setMonthlyTrends(ov.monthlyTrends || []);
      setPlanBreakdown(
        ov.planBreakdown || {
          trial: 0,
          monthly: 0,
          bimonthly: 0,
          quarterly: 0,
          halfyearly: 0,
          yearly: 0,
          lifetime: 0,
          custom: 0
        }
      );
      setExpiringTodayList(ov.expiringTodayList || []);
      setExpiring3DaysList(ov.expiring3DaysList || []);
      setRecentLogins(ov.recentLogins || []);
    } catch (err: any) {
      setError(err.message || 'Could not load admin overview');
    }
  }, [isAdmin]);

  const loadUsers = useCallback(async () => {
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
      const us = await apiFetch<{ users: AdminUserRow[] }>(`/admin/users?${params.toString()}`, {
        cache: 'no-store'
      });
      setUsers(us.users);
    } catch (err: any) {
      setError(err.message || 'Could not load admin portal');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, query, filterKey]);

  const loadAdmin = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    await Promise.all([loadOverview(), loadUsers()]);
  }, [isAdmin, loadOverview, loadUsers]);

  useEffect(() => {
    if (isAdmin) loadOverview();
  }, [isAdmin, loadOverview]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadUsers();
    }, 150);
    return () => clearTimeout(t);
  }, [loadAdmin]);

  const jumpToFilter = (key: string) => {
    setFilterKey(key);
    directoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openManage = async (row: AdminUserRow, tab: 'validity' | 'usage' | 'account' = 'validity') => {
    setSelected(row);
    setModalTab(tab);
    setRecentCases([]);
    setTempPassword('');
    setSubForm({
      plan: row.subscription.plan || 'trial',
      planLabel: row.subscription.planLabel || '',
      amountPaid:
        row.subscription.amountPaid !== undefined && row.subscription.amountPaid !== null
          ? String(row.subscription.amountPaid)
          : String(PLAN_DEFAULT_PRICES[row.subscription.plan] ?? 0),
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
            planLabel: subForm.planLabel.trim(),
            amountPaid: subForm.amountPaid === '' ? 0 : Math.max(0, Number(subForm.amountPaid) || 0),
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
            Admin Console
          </h1>
          <p className="text-[var(--text-small)] text-[#C9A24B] tabular-nums truncate leading-tight">
            {stats ? `${stats.totalUsers} advocates · ${stats.loginsToday} active today` : 'Command Center'}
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

  if (authLoading && !user) {
    return (
      <div className="min-h-[100dvh] bg-[#F2F4F8] flex flex-col items-center justify-center p-6">
        <div className="fixed top-0 inset-x-0 h-[3px] overflow-hidden bg-[#E5E7EB]">
          <div className="h-full w-1/2 bg-gradient-to-r from-[#1B2A4A] via-[#C9A24B] to-[#D97706] animate-nl-indeterminate" />
        </div>
        <div className="rounded-[12px] border border-[#E5E7EB] bg-white p-1 shadow-sm mb-3">
          <BrandLogo size={40} />
        </div>
        <div className="text-[var(--text-table)] text-[#4B5563]">Opening Admin Console…</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[100dvh] bg-[#F2F4F8] flex items-start justify-center p-4 pt-8 sm:pt-14">
        <div className="w-full max-w-[390px] animate-nl-page-enter">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="rounded-[12px] border border-[#E5E7EB] shadow-sm bg-white p-0.5 shrink-0">
              <BrandLogo size={36} />
            </div>
            <div className="text-left leading-tight">
              <h1 className="nl-brand-title text-[#1B2A4A]">CourtRegister</h1>
              <p className="text-[var(--text-small)] text-[#4B5563]">
                Admin Console · by DigentTech
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E5E8EF] rounded-[20px] shadow-[0_8px_28px_rgba(27,42,74,0.08)] p-5">
            <div className="flex items-center gap-2.5 mb-4">
              <span className="w-9 h-9 rounded-full bg-[#1B2A4A] text-[#C9A24B] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <div>
                <h2 className="nl-section-heading leading-tight">Admin Sign In</h2>
                <p className="text-[var(--text-small)] text-[#4B5563]">
                  Analytics, renewals &amp; account control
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

            <form onSubmit={handleAdminLogin} noValidate className="space-y-3">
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
                  <span>Sign in to Admin Console</span>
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
            <button type="button" onClick={() => logout()} className="nl-btn-primary w-full sm:w-auto">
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

  const totalPlanUsers = Math.max(
    1,
    Object.values(planBreakdown).reduce((a, b) => a + b, 0)
  );

  return (
    <AppShell topBarContent={adminTopBar}>
      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-[14px] border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3.5 py-2.5 text-[var(--text-table)] text-[#B91C1C]">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Sleek Compact Command Header Strip */}
      {stats && (
        <section className="nl-hero-card !rounded-[14px] px-3.5 py-2.5 mb-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[15px] font-semibold text-white leading-tight">
                  Command Center
                </h2>
                <span className="text-[11px] font-semibold text-[#C9A24B] bg-white/10 border border-white/15 px-2 py-0.5 rounded-full">
                  by DigentTech
                </span>
              </div>
              <p className="text-[12px] text-white/80 mt-0.5 tabular-nums truncate">
                {stats.totalUsers} advocates · {stats.totalClients} clients · {stats.totalCases}{' '}
                cases ({stats.activeCases} active) · {compactINR(stats.totalCollectedFees)} fees
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => jumpToFilter('today')}
                className={`inline-flex items-center gap-1.5 !min-h-[34px] px-3 rounded-full border text-[11.5px] font-semibold transition tabular-nums ${
                  stats.expiresToday > 0
                    ? 'bg-[#B91C1C] border-[#F87171]/60 text-white hover:bg-[#991B1B]'
                    : 'bg-white/10 border-white/20 text-white/90 hover:bg-white/15'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Today: {stats.expiresToday}</span>
              </button>

              <button
                type="button"
                onClick={() => jumpToFilter('3days')}
                className={`inline-flex items-center gap-1.5 !min-h-[34px] px-3 rounded-full border text-[11.5px] font-semibold transition tabular-nums ${
                  stats.expiring3Days > 0
                    ? 'bg-[#D97706] border-[#FBBF24]/60 text-white hover:bg-[#B45309]'
                    : 'bg-white/10 border-white/20 text-white/90 hover:bg-white/15'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                <span>3 Days: {stats.expiring3Days}</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Compact 6-KPI Grid */}
      {stats && (
        <section className="grid grid-cols-3 lg:grid-cols-6 gap-2 mb-2.5">
          {[
            {
              label: 'Advocates',
              val: stats.totalUsers,
              sub: `${stats.adminCount} admin`,
              accent: 'border-t-[#1B2A4A]',
              color: 'text-[#1B2A4A]',
              key: 'all'
            },
            {
              label: 'Active Plans',
              val: stats.activeSubscriptions,
              sub: `${stats.lifetimeUsers} lifetime`,
              accent: 'border-t-[#15803D]',
              color: 'text-[#15803D]',
              key: 'active'
            },
            {
              label: 'Today',
              val: stats.expiresToday,
              sub: 'Expiring',
              accent: 'border-t-[#B91C1C]',
              color: 'text-[#B91C1C]',
              key: 'today'
            },
            {
              label: 'Next 3 Days',
              val: stats.expiring3Days,
              sub: 'Follow up',
              accent: 'border-t-[#D97706]',
              color: 'text-[#D97706]',
              key: '3days'
            },
            {
              label: 'Expired',
              val: stats.expiredSubscriptions,
              sub: 'Locked',
              accent: 'border-t-[#B91C1C]',
              color: 'text-[#B91C1C]',
              key: 'expired'
            },
            {
              label: 'Suspended',
              val: stats.suspendedAccounts,
              sub: 'Blocked',
              accent: 'border-t-[#4B5563]',
              color: 'text-[#4B5563]',
              key: 'suspended'
            }
          ].map((tile) => (
            <button
              key={tile.label}
              type="button"
              onClick={() => jumpToFilter(tile.key)}
              className={`!min-h-0 bg-white border border-[#E5E8EF] border-t-[2.5px] ${tile.accent} rounded-[10px] px-2.5 py-2 text-left shadow-sm hover:shadow transition ${
                filterKey === tile.key && tile.key !== 'all' ? 'ring-2 ring-[#1B2A4A]/25' : ''
              }`}
            >
              <div className="flex items-baseline justify-between gap-1">
                <span className={`text-[11px] font-semibold truncate ${tile.color}`}>
                  {tile.label}
                </span>
                <span className="text-[11px] text-[#6B7280] hidden sm:inline truncate">
                  {tile.sub}
                </span>
              </div>
              <div className="text-[19px] font-semibold text-[#1F2937] leading-tight tabular-nums mt-0.5">
                {tile.val}
              </div>
            </button>
          ))}
        </section>
      )}

      {/* Compact Renewal Watchlist: Today & Next 3 Days */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 mb-2.5">
        <div className="nl-card !rounded-[12px] px-3 py-2.5 border-l-[3px] border-l-[#B91C1C] min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0" />
              <h2 className="text-[13px] font-semibold text-[#B91C1C] truncate">
                Expiring Today ({expiringTodayList.length})
              </h2>
              {expiringTodayList.length === 0 && (
                <span className="text-[11.5px] text-[#15803D] truncate">— None due today</span>
              )}
            </div>
            {expiringTodayList.length > 0 && (
              <button
                type="button"
                onClick={() => jumpToFilter('today')}
                className="!min-h-[28px] text-[11.5px] font-semibold text-[#B91C1C] hover:underline shrink-0"
              >
                View all
              </button>
            )}
          </div>

          {expiringTodayList.length > 0 && (
            <div className="space-y-1.5 mt-2">
              {expiringTodayList.slice(0, 5).map((u) => {
                const wa = renewalWhatsAppUrl(u);
                return (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-2 rounded-[10px] bg-[#B91C1C]/[0.04] border border-[#B91C1C]/20 px-2.5 py-1.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-[12.5px] text-[#1B2A4A] truncate">
                        {u.name}
                      </div>
                      <div className="text-[11px] text-[#4B5563] truncate tabular-nums">
                        {PLAN_LABELS[u.subscription.plan]} · {u.counts.clients} clients ·{' '}
                        {u.counts.casesTotal} cases
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {wa && (
                        <a
                          href={wa}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Send WhatsApp renewal reminder"
                          className="w-8 h-8 rounded-full bg-[#15803D] text-white flex items-center justify-center"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {u.phone && (
                        <a
                          href={`tel:${u.phone}`}
                          aria-label="Call advocate"
                          className="w-8 h-8 rounded-full bg-white border border-[#DCE1EA] text-[#1B2A4A] flex items-center justify-center"
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => openManage(u, 'validity')}
                        className="!min-h-[30px] px-2.5 rounded-full bg-[#1B2A4A] text-white text-[11.5px] font-semibold"
                      >
                        Extend
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="nl-card !rounded-[12px] px-3 py-2.5 border-l-[3px] border-l-[#D97706] min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <CalendarClock className="w-4 h-4 text-[#D97706] shrink-0" />
              <h2 className="text-[13px] font-semibold text-[#D97706] truncate">
                Next 3 Days ({expiring3DaysList.length})
              </h2>
              {expiring3DaysList.length === 0 && (
                <span className="text-[11.5px] text-[#4B5563] truncate">— None ending soon</span>
              )}
            </div>
            {expiring3DaysList.length > 0 && (
              <button
                type="button"
                onClick={() => jumpToFilter('3days')}
                className="!min-h-[28px] text-[11.5px] font-semibold text-[#D97706] hover:underline shrink-0"
              >
                View all
              </button>
            )}
          </div>

          {expiring3DaysList.length > 0 && (
            <div className="space-y-1.5 mt-2">
              {expiring3DaysList.slice(0, 5).map((u) => {
                const wa = renewalWhatsAppUrl(u);
                return (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-2 rounded-[10px] bg-[#D97706]/[0.05] border border-[#D97706]/25 px-2.5 py-1.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-[12.5px] text-[#1B2A4A] truncate">
                          {u.name}
                        </span>
                        <span className="shrink-0 rounded-full bg-[#D97706]/15 text-[#D97706] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none">
                          {u.daysRemaining}d
                        </span>
                      </div>
                      <div className="text-[11px] text-[#4B5563] truncate tabular-nums">
                        Ends {formatDate(u.subscription.endDate)} · {u.counts.clients} clients
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {wa && (
                        <a
                          href={wa}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Send WhatsApp renewal reminder"
                          className="w-8 h-8 rounded-full bg-[#15803D] text-white flex items-center justify-center"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {u.phone && (
                        <a
                          href={`tel:${u.phone}`}
                          aria-label="Call advocate"
                          className="w-8 h-8 rounded-full bg-white border border-[#DCE1EA] text-[#1B2A4A] flex items-center justify-center"
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => openManage(u, 'validity')}
                        className="!min-h-[30px] px-2.5 rounded-full bg-[#1B2A4A] text-white text-[11.5px] font-semibold"
                      >
                        Extend
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Compact Live Site Traffic & Login Activity Strip */}
      {stats && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-2.5">
          {[
            {
              label: 'Visitors Today',
              val: traffic?.todayUnique ?? 0,
              sub: `${traffic?.todayViews ?? 0} views · Yest: ${traffic?.yesterdayUnique ?? 0}`,
              tone: 'bg-[#1B2A4A]/10 text-[#1B2A4A]',
              Icon: Globe
            },
            {
              label: 'Active Today',
              val: stats.loginsToday,
              sub: 'Advocates opened app',
              tone: 'bg-[#15803D]/10 text-[#15803D]',
              Icon: Activity
            },
            {
              label: 'Active (7d)',
              val: stats.loginsLast7Days,
              sub: `${traffic?.last7DaysViews ?? 0} site views`,
              tone: 'bg-[#2563EB]/10 text-[#2563EB]',
              Icon: TrendingUp
            },
            {
              label: 'Active (Month)',
              val: stats.loginsThisMonth,
              sub: `${traffic?.last30DaysViews ?? 0} views (30d)`,
              tone: 'bg-[#D97706]/10 text-[#D97706]',
              Icon: Users
            }
          ].map(({ label, val, sub, tone, Icon }) => (
            <div
              key={label}
              className="nl-card !rounded-[10px] px-2.5 py-2 flex items-center gap-2.5 min-w-0"
            >
              <span
                className={`w-8 h-8 rounded-[8px] flex items-center justify-center shrink-0 ${tone}`}
              >
                <Icon className="w-4 h-4" />
              </span>
              <div className="min-w-0 leading-tight">
                <div className="text-[11px] font-semibold text-[#4B5563] truncate">{label}</div>
                <div className="text-[17px] font-semibold text-[#1B2A4A] tabular-nums leading-tight">
                  {val}
                </div>
                <div className="text-[11px] text-[#6B7280] tabular-nums truncate">{sub}</div>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* 7-Day Site Visitors Chart & Top Pages Today */}
      {traffic && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 mb-2.5">
          <div className="lg:col-span-7 nl-card !rounded-[12px] p-3.5 min-w-0">
            <DailyVisitorsChart data={traffic.dailyTrend || []} />
          </div>
          <div className="lg:col-span-5 nl-card !rounded-[12px] p-3.5 space-y-2 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13.5px] font-semibold text-[#1B2A4A]">Top Pages Today</h3>
              <span className="text-[11.5px] font-semibold text-[#15803D] tabular-nums">
                {traffic.todayViews} views
              </span>
            </div>
            {(traffic.topPagesToday || []).length === 0 ? (
              <p className="text-[12px] text-[#4B5563] py-3">
                No public visits recorded yet today. New visits appear here automatically.
              </p>
            ) : (
              <div className="space-y-1.5">
                {traffic.topPagesToday.map((p) => {
                  const maxViews = Math.max(1, traffic.topPagesToday[0]?.views || 1);
                  const pct = Math.max(6, Math.round((p.views / maxViews) * 100));
                  return (
                    <div key={p.path} className="grid grid-cols-[minmax(4rem,1fr)_1fr_auto] items-center gap-2">
                      <span className="text-[12px] font-semibold text-[#1B2A4A] truncate tabular-nums">
                        {p.path === '/' ? '/ (Home)' : p.path}
                      </span>
                      <div className="h-2 rounded-full bg-[#F3F5FA] overflow-hidden border border-[#E5E8EF]">
                        <div
                          className="h-full rounded-full bg-[#1B2A4A] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11.5px] font-semibold text-[#4B5563] tabular-nums w-8 text-right">
                        {p.views}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Compact Monthly Charts Row */}
      {monthlyTrends.length > 0 && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 mb-2.5">
          <div className="lg:col-span-7 nl-card !rounded-[12px] p-3.5 min-w-0">
            <MonthlyGroupedChart data={monthlyTrends} />
          </div>
          <div className="lg:col-span-5 nl-card !rounded-[12px] p-3.5 min-w-0">
            <MonthlyLoginsAndFeesChart data={monthlyTrends} />
          </div>
        </section>
      )}

      {/* Plan Distribution + Recent Logins Feed */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 mb-3">
        <div className="lg:col-span-5 nl-card !rounded-[12px] p-3.5 space-y-2 min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[13.5px] font-semibold text-[#1B2A4A]">Plan Mix</h3>
            <span className="text-[11.5px] text-[#4B5563] tabular-nums">
              {stats?.totalUsers ?? 0} total
            </span>
          </div>
          <div className="space-y-1.5">
            {(Object.keys(PLAN_LABELS) as Array<keyof PlanBreakdown>).map((plan) => {
              const count = planBreakdown[plan] || 0;
              const pct = Math.round((count / totalPlanUsers) * 100);
              return (
                <div key={plan} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-2">
                  <span className="text-[11.5px] font-semibold text-[#1F2937]">
                    {PLAN_LABELS[plan]}
                  </span>
                  <div className="h-1.5 rounded-full bg-[#F3F5FA] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${count > 0 ? Math.max(4, pct) : 0}%`,
                        backgroundColor: PLAN_COLORS[plan]
                      }}
                    />
                  </div>
                  <span className="text-[11.5px] text-[#4B5563] tabular-nums w-14 text-right">
                    <strong className="text-[#1B2A4A]">{count}</strong> ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 nl-card !rounded-[12px] p-3.5 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13.5px] font-semibold text-[#1B2A4A]">Recent Activity (Open &amp; Login)</h3>
            <Activity className="w-3.5 h-3.5 text-[#1B2A4A] shrink-0" />
          </div>

          {recentLogins.length === 0 ? (
            <p className="text-[12px] text-[#4B5563] py-2">No activity recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#E5E8EF]">
              {recentLogins.map((u) => {
                const badge = subBadgeStyle(u);
                const openActive = isOnlineRecently(u.lastOpenAt || u.lastLoginAt);
                return (
                  <div
                    key={u.id}
                    className="py-1.5 flex items-center justify-between gap-2 min-w-0"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className="relative w-7 h-7 rounded-full bg-[#F3F5FA] text-[#1B2A4A] text-[11px] font-semibold flex items-center justify-center shrink-0"
                        style={{ border: `1.5px solid ${badge.ring}` }}
                      >
                        {userInitials(u.name)}
                        {openActive && (
                          <span
                            title="Active within 24h"
                            className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#15803D] border-[1.5px] border-white"
                          />
                        )}
                      </span>
                      <div className="min-w-0 leading-tight">
                        <div className="text-[12.5px] font-semibold text-[#1B2A4A] truncate">
                          {u.name}
                        </div>
                        <div className="text-[11px] text-[#4B5563] truncate tabular-nums">
                          Open: <strong className="text-[#15803D]">{relativeTime(u.lastOpenAt || u.lastLoginAt)}</strong> · Login: {relativeTime(u.lastLoginAt)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openCuteMessage(u)}
                        title="Send friendly message"
                        aria-label={`Send message to ${u.name}`}
                        className="!min-h-[28px] w-8 rounded-full bg-[#15803D]/10 hover:bg-[#15803D] text-[#15803D] hover:text-white border border-[#15803D]/25 flex items-center justify-center transition"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openManage(u)}
                        className="!min-h-[28px] px-2.5 rounded-full bg-[#F3F5FA] hover:bg-[#1B2A4A] text-[#1B2A4A] hover:text-white border border-[#DCE1EA] text-[11.5px] font-semibold transition"
                      >
                        View
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Advocate Accounts Directory */}
      <div ref={directoryRef} className="scroll-mt-16 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[15px] font-semibold text-[#1B2A4A]">Advocate Directory</h2>
            <span className="text-[12px] text-[#4B5563] tabular-nums">({users.length})</span>
          </div>
          {(query.trim() || filterKey !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setFilterKey('all');
              }}
              className="!min-h-[30px] px-2.5 rounded-full bg-white border border-[#DCE1EA] text-[11.5px] font-semibold text-[#B91C1C]"
            >
              Reset Filter
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'today', label: 'Today' },
              { key: '3days', label: 'Next 3 Days' },
              { key: 'expiring', label: 'Next 7 Days' },
              { key: 'expired', label: 'Expired' },
              { key: 'active', label: 'Active' },
              { key: 'lifetime', label: 'Lifetime' },
              { key: 'inactive', label: `Inactive 7d+${stats?.inactive7Days ? ` (${stats.inactive7Days})` : ''}` },
              { key: 'suspended', label: 'Suspended' },
              { key: 'admin', label: 'Admins' }
            ] as const
          ).map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setFilterKey(c.key)}
              className={`!min-h-[32px] px-2.5 rounded-full border text-[12px] font-semibold whitespace-nowrap shrink-0 transition ${
                filterKey === c.key
                  ? 'bg-[#1B2A4A] border-[#1B2A4A] text-[#C9A24B]'
                  : 'bg-white border-[#DCE1EA] text-[#4B5563] hover:text-[#1B2A4A]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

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
                            {userInitials(row.name) || 'AV'}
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
                          <div className="text-[var(--text-small)] text-[#4B5563] tabular-nums flex flex-wrap gap-x-2.5">
                            <span>
                              Open: <strong className={isOnlineRecently(row.lastOpenAt) ? 'text-[#15803D]' : 'text-[#1B2A4A]'}>{relativeTime(row.lastOpenAt || row.lastLoginAt)}</strong>
                            </span>
                            <span>
                              Login: <strong className="text-[#1B2A4A]">{relativeTime(row.lastLoginAt)}</strong>
                            </span>
                          </div>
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
                            {row.subscription.amountPaid ? ` · ${formatINR(row.subscription.amountPaid)}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openCuteMessage(row)}
                            aria-label={`Send message to ${row.name}`}
                            title="Send cute message"
                            className="w-11 h-11 rounded-full bg-[#15803D] hover:bg-[#166534] text-white flex items-center justify-center shrink-0 transition"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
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
                    </div>
                  );
                })}
              </div>

              {/* Desktop Navy-Header Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="nl-table text-left">
                  <thead>
                    <tr>
                      <th className="px-4 py-2.5 border-r">Advocate &amp; Contact</th>
                      <th className="px-4 py-2.5 border-r">Last Open / Login</th>
                      <th className="px-4 py-2.5 border-r">Plan &amp; Validity</th>
                      <th className="px-4 py-2.5 border-r text-center">Clients</th>
                      <th className="px-4 py-2.5 border-r text-center">Cases</th>
                      <th className="px-4 py-2.5 border-r text-center">Docs</th>
                      <th className="px-4 py-2.5 border-r">Fees</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {users.map((row) => {
                      const badge = subBadgeStyle(row);
                      return (
                        <tr key={row.id} className="hover:bg-[#F3F5FA] transition">
                          <td className="px-4 py-3 border-r border-[#E5E7EB]">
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
                          </td>
                          <td className="px-4 py-3 border-r border-[#E5E7EB] whitespace-nowrap tabular-nums">
                            <div className="flex items-center gap-1.5 text-[var(--text-small)]">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  isOnlineRecently(row.lastOpenAt) ? 'bg-[#15803D]' : 'bg-[#9CA3AF]'
                                }`}
                              />
                              <span className="text-[#4B5563]">Open:</span>
                              <strong className="text-[#1F2937]">{relativeTime(row.lastOpenAt || row.lastLoginAt)}</strong>
                            </div>
                            <div className="text-[var(--text-small)] text-[#4B5563] mt-0.5 pl-3.5">
                              Login: <strong className="text-[#1B2A4A]">{relativeTime(row.lastLoginAt)}</strong>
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
                              {row.subscription.amountPaid ? ` · ${formatINR(row.subscription.amountPaid)}` : ''}
                            </div>
                          </td>
                          <td className="px-4 py-3 border-r border-[#E5E7EB] text-center font-semibold text-[#1B2A4A] tabular-nums">
                            {row.counts.clients}
                          </td>
                          <td className="px-4 py-3 border-r border-[#E5E7EB] text-center tabular-nums">
                            <div className="font-semibold text-[#1B2A4A]">
                              {row.counts.casesTotal}
                            </div>
                            <div className="text-[var(--text-small)] text-[#4B5563]">
                              {row.counts.casesActive} act · {row.counts.casesDisposed} disp
                            </div>
                          </td>
                          <td className="px-4 py-3 border-r border-[#E5E7EB] text-center tabular-nums">
                            <div className="font-semibold text-[#1B2A4A]">
                              {row.counts.documents}
                            </div>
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
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openCuteMessage(row)}
                                title="Send friendly message"
                                aria-label={`Send message to ${row.name}`}
                                className="min-w-[40px] min-h-[40px] rounded-full bg-[#15803D]/10 hover:bg-[#15803D] text-[#15803D] hover:text-white border border-[#15803D]/25 flex items-center justify-center transition"
                              >
                                <MessageCircle className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openManage(row)}
                                className="nl-btn-primary px-4"
                              >
                                <Settings2 className="w-4 h-4 text-[#C9A24B]" />
                                <span>Manage</span>
                              </button>
                            </div>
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
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[var(--text-small)] font-semibold ${
                          subBadgeStyle(selected).cls
                        }`}
                      >
                        {PLAN_LABELS[selected.subscription.plan]} · {subBadgeStyle(selected).label}
                      </span>
                      {renewalWhatsAppUrl(selected) && (
                        <a
                          href={renewalWhatsAppUrl(selected)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-full bg-[#15803D] text-white text-[var(--text-small)] font-semibold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> Remind
                        </a>
                      )}
                    </div>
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
                          amountPaid: String(PLAN_DEFAULT_PRICES[val] ?? prev.amountPaid),
                          endDate: val === 'lifetime' ? '' : prev.endDate
                        }))
                      }
                      options={[
                        { value: 'trial', label: 'Free Trial (₹0)' },
                        { value: 'monthly', label: '1 Month Plan (₹79)' },
                        { value: 'bimonthly', label: '2 Months Plan (₹149)' },
                        { value: 'quarterly', label: '3 Months Plan (Quarterly)' },
                        { value: 'halfyearly', label: '6 Months Plan (₹399)' },
                        { value: 'yearly', label: '1 Year Plan (₹699)' },
                        { value: 'lifetime', label: 'Lifetime (No Expiry)' },
                        { value: 'custom', label: 'Custom Validity' }
                      ]}
                    />
                  </div>

                  <div>
                    <div className="nl-label">Quick assign / extend validity</div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: '+3d', days: 3, plan: 'trial', price: '0' },
                        { label: '+7d', days: 7, plan: 'trial', price: '0' },
                        { label: '+30d Trial', days: 30, plan: 'trial', price: '0' },
                        { label: '+1 Mo · ₹79', days: 30, plan: 'monthly', price: '79' },
                        { label: '+2 Mo · ₹149', days: 60, plan: 'bimonthly', price: '149' },
                        { label: '+6 Mo · ₹399', days: 180, plan: 'halfyearly', price: '399' },
                        { label: '+1 Yr · ₹699', days: 365, plan: 'yearly', price: '699' }
                      ].map((q) => (
                        <button
                          key={q.label}
                          type="button"
                          onClick={() =>
                            setSubForm((prev) => ({
                              ...prev,
                              plan: q.plan,
                              amountPaid: q.price,
                              startDate: prev.startDate || toInputDate(new Date().toISOString()),
                              endDate: addDaysIso(prev.endDate, q.days)
                            }))
                          }
                          className="!min-h-[38px] px-3 rounded-full bg-white border border-[#DCE1EA] hover:border-[#1B2A4A] text-[var(--text-small)] font-semibold text-[#1B2A4A] transition tabular-nums"
                        >
                          {q.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          setSubForm((prev) => ({ ...prev, plan: 'lifetime', amountPaid: '0', endDate: '' }))
                        }
                        className="!min-h-[38px] px-3 rounded-full bg-[#15803D]/10 border border-[#15803D]/30 text-[var(--text-small)] font-semibold text-[#15803D] transition"
                      >
                        Lifetime
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="nl-label">Custom Plan Title (optional)</label>
                      <input
                        type="text"
                        maxLength={80}
                        value={subForm.planLabel}
                        onChange={(e) => setSubForm({ ...subForm, planLabel: e.target.value })}
                        placeholder="e.g. Launch Offer — 2 Months"
                        className="nl-input"
                      />
                    </div>
                    <div>
                      <label className="nl-label">Amount Paid (₹)</label>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        inputMode="numeric"
                        value={subForm.amountPaid}
                        onChange={(e) => setSubForm({ ...subForm, amountPaid: e.target.value })}
                        placeholder="0"
                        className="nl-input tabular-nums"
                      />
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
                    <label className="nl-label">Plan Remarks / Payment Ref (shown on Profile)</label>
                    <textarea
                      rows={2}
                      value={subForm.notes}
                      onChange={(e) => setSubForm({ ...subForm, notes: e.target.value })}
                      placeholder="e.g. Paid ₹149 via UPI on 31 Dec 2026"
                      className="nl-input"
                    />
                    <p className="text-[var(--text-small)] text-[#4B5563] mt-1">
                      Changes appear immediately in the advocate&apos;s My Profile page.
                    </p>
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
                      { label: 'Active Cases', val: selected.counts.casesActive, Icon: Briefcase },
                      { label: 'Disposed Cases', val: selected.counts.casesDisposed, Icon: CheckCircle2 },
                      { label: 'Pending Tasks', val: selected.counts.remindersPending, Icon: Clock },
                      {
                        label: 'Documents',
                        val: `${selected.counts.documents} (${formatBytes(selected.counts.documentsBytes)})`,
                        Icon: FileText
                      },
                      { label: 'Handbook Notes', val: selected.counts.handbookNotes, Icon: FileText },
                      { label: 'Agreed Fee', val: formatINR(selected.counts.agreedFee), Icon: IndianRupee },
                      { label: 'Collected Fee', val: formatINR(selected.counts.collectedFee), Icon: IndianRupee }
                    ].map(({ label, val, Icon }) => (
                      <div key={label} className="rounded-[14px] bg-[#F8F9FC] border border-[#E5E8EF] p-3">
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
                      <strong>{relativeTime(selected.lastLoginAt)} ({formatDate(selected.lastLoginAt)})</strong> · Last Open:{' '}
                      <strong className={isOnlineRecently(selected.lastOpenAt) ? 'text-[#15803D]' : 'text-[#1B2A4A]'}>
                        {relativeTime(selected.lastOpenAt || selected.lastLoginAt)}
                      </strong>
                    </div>
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => openCuteMessage(selected)}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-[var(--text-small)] font-semibold transition"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Send Cute Message</span>
                      </button>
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
                        onChange={(e) => setEditForm({ ...editForm, barCouncilNo: e.target.value })}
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

                  <form onSubmit={handleResetPassword} className="space-y-2.5 pt-4 border-t border-[#E5E8EF]">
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

      {/* Cute Friendly Message Modal / Sheet */}
      {msgTarget && (
        <div
          className="fixed inset-0 z-[95] flex items-end md:items-center justify-center bg-black/55 backdrop-blur-[1px] animate-nl-backdrop"
          onClick={() => setMsgTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Send message to ${msgTarget.name}`}
            className="w-full md:max-w-lg bg-white rounded-t-[26px] md:rounded-[22px] shadow-2xl overflow-hidden animate-nl-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#1B2A4A] text-white px-5 py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-full bg-[#24375E] border border-[#C9A24B]/60 text-[#C9A24B] flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-[var(--text-body)] font-semibold text-white truncate">
                    Send Friendly Message
                  </h2>
                  <p className="text-[var(--text-small)] text-[#C9A24B] truncate tabular-nums">
                    {msgTarget.name} {msgTarget.phone ? `· ${msgTarget.phone}` : '· No phone saved'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMsgTarget(null)}
                aria-label="Close message dialog"
                className="min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap gap-1.5">
                {buildCuteTemplates(msgTarget).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setMsgTemplateId(tpl.id);
                      setMsgText(tpl.text);
                      setMsgCopied(false);
                    }}
                    className={`!min-h-[36px] px-3 rounded-full border text-[var(--text-small)] font-semibold transition ${
                      msgTemplateId === tpl.id
                        ? 'bg-[#1B2A4A] border-[#1B2A4A] text-[#C9A24B]'
                        : 'bg-[#F3F5FA] border-[#DCE1EA] text-[#1B2A4A] hover:border-[#1B2A4A]/40'
                    }`}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>

              <textarea
                rows={6}
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                className="nl-input leading-relaxed"
              />

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {whatsappDirectUrl(msgTarget.phone, msgText) ? (
                  <a
                    href={whatsappDirectUrl(msgTarget.phone, msgText)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-[var(--text-table)] font-semibold shadow-sm transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Send on WhatsApp</span>
                  </a>
                ) : (
                  <div className="flex-1 text-[var(--text-small)] text-[#D97706] bg-[#D97706]/10 border border-[#D97706]/25 rounded-[12px] px-3 py-2">
                    No phone number — copy and send via Email/Instagram.
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleCopyCuteMsg}
                  className="nl-btn-outline shrink-0"
                >
                  {msgCopied ? (
                    <>
                      <Check className="w-4 h-4 text-[#15803D]" />
                      <span className="text-[#15803D]">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
