import { useEffect, useState, useCallback, Suspense } from 'react';
import Link from '@/lib/link';
import { useSearchParams } from '@/lib/navigation';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { apiFetch, formatDate, formatINR, getCachedData, toInputDate } from '@/lib/api';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import {
  Printer,
  ChevronLeft,
  ChevronRight,
  Plus,
  Briefcase,
  CalendarCheck,
  Bell,
  IndianRupee,
  Phone,
  ArrowRight,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  MessageCircle
} from 'lucide-react';

interface Stats {
  totalCases: number;
  activeCases: number;
  todaysHearings: number;
  tomorrowsHearings: number;
  missedDates: number;
  upcomingWeek: number;
  totalClients: number;
  pendingReminders: number;
  hasSampleData?: boolean;
  fees: { agreed: number; collected: number; pending: number };
}

interface CauseItem {
  _id: string;
  caseNumber: string;
  title: string;
  partyNames: string;
  oppositeParty: string;
  court: string;
  bench: string;
  judge: string;
  stage: string;
  status: string;
  priority: string;
  clientPhone: string;
  client?: { _id: string; name: string; phone: string } | null;
  nextHearingDate: string;
  previousHearingDate?: string | null;
  hearingHistory?: { date: string }[];
  notes: string;
  dueFee?: number;
  hearingDueFee?: number;
}

const PRIORITY_BADGE: Record<string, string> = {
  Urgent: 'bg-[#B91C1C]/10 text-[#B91C1C] border-[#B91C1C]/30',
  High: 'bg-[#D97706]/10 text-[#D97706] border-[#D97706]/30',
  Normal: 'bg-[#2563EB]/10 text-[#2563EB] border-[#2563EB]/30'
};

function getPreviousHearingDate(item: CauseItem): string | null {
  if (item.previousHearingDate) return item.previousHearingDate;
  const dates = (item.hearingHistory || [])
    .map((h) => (h?.date ? new Date(h.date) : null))
    .filter((d): d is Date => Boolean(d && !Number.isNaN(d.getTime())))
    .sort((a, b) => b.getTime() - a.getTime());
  return dates[0] ? dates[0].toISOString() : null;
}

function shortDayMonth(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

function courtInitials(name: string): string {
  const words = (name || 'CT').trim().split(/\s+/);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

function daysOverdue(dateStr: string): number {
  const d = new Date(dateStr);
  d.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.max(1, Math.round((today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24)));
}

function DashboardContent() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'missed' ? 'missed' : 'day';
  const [viewTab, setViewTab] = useState<'day' | 'missed'>(initialTab);
  const [dateStr, setDateStr] = useState<string>(() => toInputDate(new Date().toISOString()));
  const [stats, setStats] = useState<Stats | null>(null);
  const [hearings, setHearings] = useState<CauseItem[]>([]);
  const [missedCases, setMissedCases] = useState<CauseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [missedLoading, setMissedLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (searchParams.get('tab') === 'missed') {
      setViewTab('missed');
    }
  }, [searchParams]);

  const todayIso = toInputDate(new Date().toISOString());
  const tomorrowIso = (() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toInputDate(d.toISOString());
  })();

  const loadData = useCallback(async (selectedDate: string) => {
    const cachedStats = getCachedData<Stats>('/cases/stats');
    const cachedCause = getCachedData<{ date: string; cases: CauseItem[] }>(
      `/cases/cause-list?date=${selectedDate}`
    );
    if (cachedStats) setStats(cachedStats);
    if (cachedCause) setHearings(cachedCause.cases);
    if (!cachedStats || !cachedCause) setLoading(true);
    setError('');
    try {
      const [statsData, causeData] = await Promise.all([
        apiFetch<Stats>('/cases/stats'),
        apiFetch<{ date: string; cases: CauseItem[] }>(`/cases/cause-list?date=${selectedDate}`)
      ]);
      setStats(statsData);
      setHearings(causeData.cases);
    } catch (err: any) {
      setError(err.message || 'Could not load day board');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMissed = useCallback(async () => {
    const cached = getCachedData<{ cases: CauseItem[] }>('/cases/missed');
    if (cached) {
      setMissedCases(cached.cases);
      setMissedLoading(false);
    } else {
      setMissedLoading(true);
    }
    setError('');
    try {
      const data = await apiFetch<{ cases: CauseItem[] }>('/cases/missed');
      setMissedCases(data.cases);
    } catch (err: any) {
      setError(err.message || 'Could not load missed dates');
    } finally {
      setMissedLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(dateStr);
  }, [dateStr, loadData]);

  useEffect(() => {
    if (viewTab === 'missed') {
      loadMissed();
    }
  }, [viewTab, loadMissed]);

  const shiftDate = (delta: number) => {
    const d = new Date(dateStr + 'T00:00:00');
    d.setDate(d.getDate() + delta);
    setDateStr(toInputDate(d.toISOString()));
    setViewTab('day');
  };

  const displayDate = new Date(dateStr + 'T00:00:00').toLocaleDateString('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });

  const groupedByCourt = hearings.reduce<Record<string, CauseItem[]>>((acc, item) => {
    const key = item.court || 'Other Court';
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  return (
    <AppShell>
      {/* Clean Non-Redundant Top Bar */}
      <div className="no-print mb-3">
        {/* Desktop Header */}
        <div className="hidden sm:flex items-center justify-between gap-2 mb-3">
          <h1 className="nl-page-title truncate">{t('dayboard_title')}</h1>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={() => window.print()} className="nl-btn-outline">
              <Printer className="w-4 h-4 text-[#1B2A4A]" />
              {t('print_cause_list')}
            </button>
            <Link href="/cases/new" className="nl-btn-primary">
              <Plus className="w-4 h-4 text-[#C9A24B]" />
              {t('add_case')}
            </Link>
          </div>
        </div>

        {/* Single Neat Pill Date Row (mobile + desktop) */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-1 sm:flex-none">
            <button
              onClick={() => shiftDate(-1)}
              className="min-w-[44px] min-h-[44px] rounded-full bg-white border border-[#DCE1EA] text-[#1B2A4A] flex items-center justify-center shadow-sm active:scale-95 transition"
              aria-label="Previous day"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={dateStr}
              onChange={(e) => {
                setDateStr(e.target.value);
                setViewTab('day');
              }}
              className="flex-1 sm:w-auto sm:flex-none min-h-[44px] rounded-full border border-[#DCE1EA] bg-white px-3 text-[var(--text-control)] tabular-nums font-semibold text-[#1B2A4A] text-center shadow-sm focus:border-[#1B2A4A] focus:outline-none"
            />
            <button
              onClick={() => shiftDate(1)}
              className="min-w-[44px] min-h-[44px] rounded-full bg-white border border-[#DCE1EA] text-[#1B2A4A] flex items-center justify-center shadow-sm active:scale-95 transition"
              aria-label="Next day"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => window.print()}
            className="sm:hidden min-w-[44px] min-h-[44px] rounded-full bg-white border border-[#DCE1EA] text-[#1B2A4A] flex items-center justify-center shadow-sm active:scale-95 transition shrink-0"
            title={t('print_cause_list')}
            aria-label={t('print_cause_list')}
          >
            <Printer className="w-4 h-4" />
          </button>

          {/* Desktop quick jump pills */}
          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setViewTab('day');
                setDateStr(todayIso);
              }}
              className={`px-3 py-1.5 rounded-[8px] text-[var(--text-small)] font-semibold border transition tabular-nums ${
                viewTab === 'day' && dateStr === todayIso
                  ? 'bg-[#1B2A4A] text-[#C9A24B] border-[#1B2A4A]'
                  : 'bg-white text-[#D97706] border-[#D97706]/40 hover:bg-[#D97706]/5'
              }`}
            >
              {t('today')} ({stats?.todaysHearings ?? 0})
            </button>
            <button
              type="button"
              onClick={() => {
                setViewTab('day');
                setDateStr(tomorrowIso);
              }}
              className={`px-3 py-1.5 rounded-[8px] text-[var(--text-small)] font-semibold border transition tabular-nums ${
                viewTab === 'day' && dateStr === tomorrowIso
                  ? 'bg-[#1B2A4A] text-[#C9A24B] border-[#1B2A4A]'
                  : 'bg-white text-[#2563EB] border-[#2563EB]/40 hover:bg-[#2563EB]/5'
              }`}
            >
              {t('tomorrow')} ({stats?.tomorrowsHearings ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setViewTab('missed')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] text-[var(--text-small)] font-semibold border transition tabular-nums ${
                viewTab === 'missed'
                  ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                  : 'bg-[#B91C1C]/10 text-[#B91C1C] border-[#B91C1C]/30 hover:bg-[#B91C1C]/15'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              {t('missed_dates')} ({stats?.missedDates ?? 0})
            </button>
          </div>
        </div>
      </div>

      {/* Print-only Letterhead */}
      <div className="hidden print-only border-b-2 border-black pb-3 mb-4">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="nl-page-title">{user?.name} — Daily Cause List</h1>
            <p className="text-[var(--text-small)] text-stone-700">
              {user?.barCouncilNo && `Bar Council: ${user.barCouncilNo} · `}
              {user?.chamberAddress}
            </p>
          </div>
          <div className="text-right text-[var(--text-small)]">
            <div className="font-semibold">
              {viewTab === 'missed' ? 'Missed Hearing Dates' : displayDate}
            </div>
            <div>
              Total Listed: {viewTab === 'missed' ? missedCases.length : hearings.length}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile: Sleek Rounded 3-Column Metric Pills (Today | Tomorrow | Missed — all inside Day Board!) */}
      {stats && (
        <div className="no-print grid grid-cols-3 gap-2.5 mb-4 sm:hidden">
          <button
            type="button"
            onClick={() => {
              setViewTab('day');
              setDateStr(todayIso);
            }}
            className={`rounded-[18px] px-2.5 py-2.5 text-center border transition shadow-sm ${
              viewTab === 'day' && dateStr === todayIso
                ? 'bg-[#D97706] border-[#D97706] text-white shadow-md'
                : 'bg-white border-[#E5E8EF] text-[#1F2937]'
            }`}
          >
            <div
              className={`text-[var(--text-small)] font-semibold ${
                viewTab === 'day' && dateStr === todayIso ? 'text-white/95' : 'text-[#D97706]'
              }`}
            >
              {t('today')}
            </div>
            <div className="text-[var(--text-title)] font-semibold leading-tight tabular-nums mt-0.5">
              {stats.todaysHearings}
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setViewTab('day');
              setDateStr(tomorrowIso);
            }}
            className={`rounded-[18px] px-2.5 py-2.5 text-center border transition shadow-sm ${
              viewTab === 'day' && dateStr === tomorrowIso
                ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-md'
                : 'bg-white border-[#E5E8EF] text-[#1F2937]'
            }`}
          >
            <div
              className={`text-[var(--text-small)] font-semibold ${
                viewTab === 'day' && dateStr === tomorrowIso ? 'text-white/95' : 'text-[#2563EB]'
              }`}
            >
              {t('tomorrow')}
            </div>
            <div className="text-[var(--text-title)] font-semibold leading-tight tabular-nums mt-0.5">
              {stats.tomorrowsHearings}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setViewTab('missed')}
            className={`rounded-[18px] px-2.5 py-2.5 text-center border transition shadow-sm ${
              viewTab === 'missed'
                ? 'bg-[#B91C1C] border-[#B91C1C] text-white shadow-md'
                : 'bg-[#B91C1C]/[0.06] border-[#B91C1C]/25 text-[#B91C1C]'
            }`}
          >
            <div
              className={`text-[var(--text-small)] font-semibold ${
                viewTab === 'missed' ? 'text-white/95' : 'text-[#B91C1C]'
              }`}
            >
              Missed
            </div>
            <div
              className={`text-[var(--text-title)] font-semibold leading-tight tabular-nums mt-0.5 ${
                viewTab === 'missed' ? 'text-white' : 'text-[#B91C1C]'
              }`}
            >
              {stats.missedDates}
            </div>
          </button>
        </div>
      )}

      {/* Desktop: Full 6-card Quick Summary Grid */}
      {stats && (
        <div className="no-print hidden sm:grid sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mb-3.5">
          <button
            type="button"
            onClick={() => {
              setViewTab('day');
              setDateStr(todayIso);
            }}
            className={`shrink-0 min-w-[120px] lg:min-w-0 bg-white border rounded-[8px] px-3 py-2 text-left shadow-sm transition hover:shadow active:scale-[0.98] ${
              viewTab === 'day' && dateStr === todayIso
                ? 'border-[#D97706] border-t-[3px] border-t-[#D97706] ring-1 ring-[#D97706]/30'
                : 'border-[#E5E7EB] border-t-[3px] border-t-[#D97706]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[var(--text-small)] font-normal text-[#D97706]">{t('today')}</div>
                <div className="text-[var(--text-title)] font-semibold text-[#1F2937] leading-tight tabular-nums">
                  {stats.todaysHearings}
                </div>
              </div>
              <CalendarCheck className="w-5 h-5 text-[#D97706] shrink-0" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setViewTab('day');
              setDateStr(tomorrowIso);
            }}
            className={`shrink-0 min-w-[120px] lg:min-w-0 bg-white border rounded-[8px] px-3 py-2 text-left shadow-sm transition hover:shadow active:scale-[0.98] ${
              viewTab === 'day' && dateStr === tomorrowIso
                ? 'border-[#2563EB] border-t-[3px] border-t-[#2563EB] ring-1 ring-[#2563EB]/30'
                : 'border-[#E5E7EB] border-t-[3px] border-t-[#2563EB]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[var(--text-small)] font-normal text-[#2563EB]">{t('tomorrow')}</div>
                <div className="text-[var(--text-title)] font-semibold text-[#1F2937] leading-tight tabular-nums">
                  {stats.tomorrowsHearings}
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#2563EB] shrink-0" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => setViewTab('missed')}
            className={`shrink-0 min-w-[120px] lg:min-w-0 bg-white border rounded-[8px] px-3 py-2 text-left shadow-sm transition hover:shadow active:scale-[0.98] ${
              viewTab === 'missed'
                ? 'border-[#B91C1C] border-t-[3px] border-t-[#B91C1C] ring-1 ring-[#B91C1C]/30'
                : 'border-[#E5E7EB] border-t-[3px] border-t-[#B91C1C]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[var(--text-small)] font-normal text-[#B91C1C]">Missed</div>
                <div className="text-[var(--text-title)] font-semibold text-[#B91C1C] leading-tight tabular-nums">
                  {stats.missedDates}
                </div>
              </div>
              <AlertTriangle className="w-5 h-5 text-[#B91C1C] shrink-0" />
            </div>
          </button>

          <Link
            href="/cases"
            className="shrink-0 min-w-[120px] lg:min-w-0 bg-white border border-[#E5E7EB] border-t-[3px] border-t-[#15803D] rounded-[8px] px-3 py-2 text-left shadow-sm transition hover:shadow active:scale-[0.98]"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[var(--text-small)] font-normal text-[#4B5563]">Active</div>
                <div className="text-[var(--text-title)] font-semibold text-[#1F2937] leading-tight tabular-nums">
                  {stats.activeCases}
                  <span className="text-[var(--text-small)] font-normal text-[#4B5563]">/{stats.totalCases}</span>
                </div>
              </div>
              <Briefcase className="w-5 h-5 text-[#15803D] shrink-0" />
            </div>
          </Link>

          <Link
            href="/fees"
            className="shrink-0 min-w-[145px] lg:min-w-0 bg-white border border-[#E5E7EB] border-t-[3px] border-t-[#1B2A4A] rounded-[8px] px-3 py-2 text-left shadow-sm transition hover:shadow active:scale-[0.98]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[var(--text-small)] font-normal text-[#4B5563]">Pending Fee</div>
                <div className="text-[var(--text-heading)] font-semibold text-[#1F2937] leading-tight truncate tabular-nums">
                  {formatINR(stats.fees.pending)}
                </div>
              </div>
              <IndianRupee className="w-5 h-5 text-[#1B2A4A] shrink-0" />
            </div>
          </Link>

          <Link
            href="/calendar"
            className="shrink-0 min-w-[110px] lg:min-w-0 bg-white border border-[#E5E7EB] border-t-[3px] border-t-[#2563EB] rounded-[8px] px-3 py-2 text-left shadow-sm transition hover:shadow active:scale-[0.98]"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[var(--text-small)] font-normal text-[#4B5563]">Tasks</div>
                <div className="text-[var(--text-title)] font-semibold text-[#1F2937] leading-tight tabular-nums">
                  {stats.pendingReminders}
                </div>
              </div>
              <Bell className="w-5 h-5 text-[#2563EB] shrink-0" />
            </div>
          </Link>
        </div>
      )}

      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-[8px] border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3 py-2.5 text-[var(--text-table)] text-[#B91C1C]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Selected Date / Missed Label (Desktop only) */}
      <div className="no-print hidden sm:flex items-center justify-between text-[var(--text-small)] text-[#4B5563] mb-2 px-0.5">
        {viewTab === 'missed' ? (
          <>
            <span>
              <strong className="text-[#B91C1C]">{t('missed_title')}</strong> — {t('missed_subtitle')}
            </span>
            <span className="font-semibold text-[#B91C1C] tabular-nums">
              {missedCases.length} overdue
            </span>
          </>
        ) : (
          <>
            <span>
              Cause list: <strong className="text-[#1F2937]">{displayDate}</strong>
            </span>
            <span className="font-semibold tabular-nums">
              {hearings.length} matter{hearings.length === 1 ? '' : 's'}
            </span>
          </>
        )}
      </div>

      {/* Inline Missed Dates View (No separate page/tab!) */}
      {viewTab === 'missed' ? (
        missedLoading ? (
          <div className="nl-card p-8 text-center text-[var(--text-table)] text-[#4B5563]">
            Checking missed dates…
          </div>
        ) : missedCases.length === 0 ? (
          <div className="nl-card p-10 text-center">
            <CheckCircle2 className="w-10 h-10 text-[#15803D] mx-auto mb-3" />
            <h3 className="nl-card-title">All caught up!</h3>
            <p className="text-[var(--text-table)] text-[#4B5563] mt-1">
              No pending cases have an overdue hearing date.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile: Clean Floating Overdue Cards */}
            <div className="md:hidden print:hidden space-y-3">
              {missedCases.map((c) => {
                const phone = c.clientPhone || c.client?.phone || '';
                const pending = c.dueFee || 0;
                const overdue = daysOverdue(c.nextHearingDate);
                const waUrl = buildWhatsAppUrl({
                  phone,
                  clientName: c.client?.name || c.partyNames,
                  caseNumber: c.caseNumber,
                  title: c.title,
                  court: c.court,
                  stage: c.stage,
                  nextHearingDate: c.nextHearingDate,
                  pendingFee: pending,
                  advocateName: user?.name,
                  lang
                });
                return (
                  <div
                    key={c._id}
                    className="rounded-[24px] bg-white border border-[#B91C1C]/25 shadow-[0_4px_16px_rgba(27,42,74,0.06)] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[var(--text-body)] text-[#1B2A4A] leading-snug">
                          {c.title}
                        </div>
                        <div className="text-[var(--text-small)] text-[#4B5563] mt-0.5 truncate tabular-nums">
                          {c.caseNumber} · {c.court}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#B91C1C]/10 border border-[#B91C1C]/30 text-[#B91C1C] px-2.5 py-1 text-[var(--text-small)] font-semibold tabular-nums whitespace-nowrap">
                        {overdue}d overdue
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-[var(--text-small)] text-[#4B5563]">
                      <span>
                        Missed:{' '}
                        <span className="font-semibold text-[#B91C1C] tabular-nums">
                          {formatDate(c.nextHearingDate)}
                        </span>
                      </span>
                      {pending > 0 ? (
                        <span className="rounded-full bg-[#B91C1C]/10 border border-[#B91C1C]/25 text-[#B91C1C] px-2.5 py-0.5 text-[var(--text-small)] font-semibold tabular-nums">
                          Pending {formatINR(pending)}
                        </span>
                      ) : (
                        <span className="text-[#4B5563] truncate">{c.stage}</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-0.5">
                      <Link
                        href={`/cases/${c._id}`}
                        className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full bg-[#1B2A4A] hover:bg-[#24375E] text-white px-4 py-2 text-[var(--text-table)] font-semibold shadow-sm active:scale-[0.98] transition"
                      >
                        <span className="text-white">{t('open_update')}</span>
                        <ArrowRight className="w-4 h-4 text-[#C9A24B]" />
                      </Link>
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Send WhatsApp"
                          className="w-11 h-11 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0 active:scale-95 transition"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                      )}
                      {phone && (
                        <a
                          href={`tel:${phone}`}
                          aria-label="Call client"
                          className="w-11 h-11 rounded-full bg-[#F3F5FA] border border-[#DCE1EA] text-[#1B2A4A] flex items-center justify-center shrink-0"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop / Print: Missed Dates Navy Header Table */}
            <div className="hidden md:block print:block nl-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="nl-table text-left">
                  <thead>
                    <tr>
                      <th className="px-4 py-2.5 border-r">Case</th>
                      <th className="px-4 py-2.5 border-r">Court & Stage</th>
                      <th className="px-4 py-2.5 border-r">Client / Phone</th>
                      <th className="px-4 py-2.5 border-r">Missed Date</th>
                      <th className="px-4 py-2.5 border-r">Overdue</th>
                      <th className="px-4 py-2.5 no-print text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {missedCases.map((c) => {
                      const overdue = daysOverdue(c.nextHearingDate);
                      const pending = c.dueFee || 0;
                      const phone = c.clientPhone || c.client?.phone || '';
                      const waUrl = buildWhatsAppUrl({
                        phone,
                        clientName: c.client?.name || c.partyNames,
                        caseNumber: c.caseNumber,
                        title: c.title,
                        court: c.court,
                        stage: c.stage,
                        nextHearingDate: c.nextHearingDate,
                        pendingFee: pending,
                        advocateName: user?.name,
                        lang
                      });
                      return (
                        <tr
                          key={c._id}
                          className="border-l-[3px] border-l-[#B91C1C] bg-[#B91C1C]/[0.025] hover:bg-[#B91C1C]/[0.06] transition"
                        >
                          <td className="px-4 py-3 border-r border-[#E5E7EB]">
                            <div className="tabular-nums text-[var(--text-small)] font-semibold text-[#1B2A4A]">
                              {c.caseNumber}
                            </div>
                            <div className="font-semibold text-[#1F2937] mt-0.5">{c.title}</div>
                          </td>
                          <td className="px-4 py-3 text-[var(--text-table)] border-r border-[#E5E7EB]">
                            <div className="text-[#1F2937]">{c.court}</div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span className="inline-block rounded-[6px] bg-[#2563EB]/10 border border-[#2563EB]/25 px-2 py-0.5 text-[var(--text-small)] font-semibold text-[#2563EB]">
                                {c.stage}
                              </span>
                              {pending > 0 && (
                                <span className="inline-block rounded-[6px] bg-[#B91C1C]/10 border border-[#B91C1C]/25 px-2 py-0.5 text-[var(--text-small)] font-semibold text-[#B91C1C] tabular-nums">
                                  Pending {formatINR(pending)}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[var(--text-table)] border-r border-[#E5E7EB]">
                            <div className="text-[#1F2937]">{c.client?.name || c.partyNames || '—'}</div>
                            {phone && (
                              <a
                                href={`tel:${phone}`}
                                className="inline-flex items-center gap-1 text-[var(--text-small)] text-[#1B2A4A] tabular-nums hover:underline mt-0.5"
                              >
                                <Phone className="w-3 h-3" />
                                {phone}
                              </a>
                            )}
                          </td>
                          <td className="px-4 py-3 text-[var(--text-table)] font-semibold text-[#B91C1C] tabular-nums whitespace-nowrap border-r border-[#E5E7EB]">
                            {formatDate(c.nextHearingDate)}
                          </td>
                          <td className="px-4 py-3 border-r border-[#E5E7EB]">
                            <span className="inline-flex items-center rounded-full bg-[#B91C1C]/10 border border-[#B91C1C]/30 text-[#B91C1C] px-2.5 py-0.5 text-[var(--text-small)] font-semibold tabular-nums whitespace-nowrap">
                              {overdue}d overdue
                            </span>
                          </td>
                          <td className="px-4 py-3 no-print text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-[8px] bg-[#15803D] hover:bg-[#166534] px-2.5 py-1.5 text-[var(--text-small)] font-semibold text-white transition"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  Msg
                                </a>
                              )}
                              <Link
                                href={`/cases/${c._id}`}
                                className="inline-flex items-center gap-1 rounded-[8px] bg-[#1B2A4A] hover:bg-[#24375E] px-3 py-1.5 text-[var(--text-small)] font-semibold text-white transition"
                              >
                                <span className="text-white">Open</span>
                                <ArrowRight className="w-3 h-3 text-[#C9A24B]" />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )
      ) : (
      /* Cause List Body */
      loading ? (
        <div className="nl-card p-8 text-center text-[var(--text-table)] text-[#4B5563]">
          Loading hearings for {formatDate(dateStr)}…
        </div>
      ) : hearings.length === 0 ? (
        <div className="nl-card p-8 sm:p-10 text-center">
          <CalendarCheck className="w-9 h-9 text-[#4B5563]/40 mx-auto mb-2" />
          <h3 className="nl-card-title mb-4">No hearings for {formatDate(dateStr)}</h3>
          <Link href="/cases/new" className="nl-btn-primary">
            <Plus className="w-4 h-4 text-[#C9A24B]" /> {t('add_case')}
          </Link>
        </div>
      ) : (
        <>
          {/* Mobile: Flat Serene Floating Hearing Cards (Zero outer court boxes or redundant headers!) */}
          <div className="md:hidden print:hidden space-y-3">
            {hearings.map((item) => {
              const phone = item.clientPhone || item.client?.phone || '';
              const pending = item.dueFee || 0;
              const waUrl = buildWhatsAppUrl({
                phone,
                clientName: item.client?.name || item.partyNames,
                caseNumber: item.caseNumber,
                title: item.title,
                court: item.court,
                stage: item.stage,
                nextHearingDate: item.nextHearingDate,
                pendingFee: pending,
                advocateName: user?.name,
                lang
              });
              const ringColor =
                item.priority === 'Urgent'
                  ? '#B91C1C'
                  : item.priority === 'High'
                  ? '#D97706'
                  : '#2563EB';
              return (
                <div
                  key={item._id}
                  className="rounded-[24px] bg-white border border-[#E5E8EF] shadow-[0_4px_16px_rgba(27,42,74,0.06)] p-4 space-y-3 active:scale-[0.99] transition"
                >
                  <Link href={`/cases/${item._id}`} className="flex items-start gap-3">
                    <span
                      className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--text-small)] font-semibold shrink-0 bg-[#F3F5FA] text-[#1B2A4A] mt-0.5"
                      style={{ border: `2px solid ${ringColor}` }}
                    >
                      {courtInitials(item.bench || item.court)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-[var(--text-body)] text-[#1B2A4A] leading-snug line-clamp-2">
                        {item.title}
                      </div>
                      <div className="text-[var(--text-small)] text-[#4B5563] mt-0.5 truncate tabular-nums">
                        {item.caseNumber} · {item.court}
                      </div>
                    </div>
                    <div className="shrink-0 text-right space-y-1 pl-2 border-l border-[#E5E8EF]">
                      <div className="leading-tight">
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-[#6B7280]">
                          Prev
                        </div>
                        <div className="text-[12px] font-semibold text-[#374151] tabular-nums whitespace-nowrap">
                          {shortDayMonth(getPreviousHearingDate(item))}
                        </div>
                      </div>
                      <div className="leading-tight">
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-[#2563EB]">
                          Next
                        </div>
                        <div className="text-[12px] font-semibold text-[#1B2A4A] tabular-nums whitespace-nowrap">
                          {shortDayMonth(item.nextHearingDate)}
                        </div>
                      </div>
                    </div>
                  </Link>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB]/10 border border-[#2563EB]/25 px-2.5 py-1 text-[var(--text-small)] font-semibold text-[#2563EB]">
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: ringColor }}
                        />
                        <span className="truncate">{item.stage}</span>
                      </span>
                      {pending > 0 && (
                        <span className="inline-flex items-center rounded-full bg-[#B91C1C]/10 border border-[#B91C1C]/25 px-2.5 py-1 text-[var(--text-small)] font-semibold text-[#B91C1C] tabular-nums">
                          {formatINR(pending)}
                        </span>
                      )}
                    </div>

                    {phone && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Send WhatsApp update"
                            title="Send WhatsApp update"
                            className="w-11 h-11 rounded-full bg-[#15803D] text-white flex items-center justify-center shadow-sm active:scale-95 transition"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        )}
                        <a
                          href={`tel:${phone}`}
                          aria-label={`Call ${item.client?.name || 'client'}`}
                          className="w-11 h-11 rounded-full bg-[#F3F5FA] border border-[#DCE1EA] text-[#1B2A4A] flex items-center justify-center active:bg-[#1B2A4A] active:text-white transition"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop / Print: Court-Grouped Navy Header Tables */}
          <div className="hidden md:block print:block space-y-3.5">
            {Object.entries(groupedByCourt).map(([courtName, items]) => (
              <section key={courtName} className="nl-card overflow-hidden">
                <div className="bg-[#F3F5FA] border-b border-[#E5E7EB] border-l-[4px] border-l-[#1B2A4A] px-4 py-2.5 flex items-center justify-between">
                  <h2 className="nl-section-heading truncate">{courtName}</h2>
                  <span className="rounded-full bg-[#2563EB]/10 border border-[#2563EB]/25 px-2.5 py-0.5 text-[var(--text-small)] font-semibold text-[#2563EB] shrink-0 ml-2 tabular-nums">
                    {items.length} matter{items.length > 1 ? 's' : ''}
                  </span>
                </div>
                <div className="overflow-x-auto">
                <table className="nl-table text-left">
                  <thead>
                    <tr>
                      <th className="px-3 py-2.5 w-10 border-r text-center">#</th>
                      <th className="px-3 py-2.5 border-r">Case & Parties</th>
                      <th className="px-3 py-2.5 border-r">Bench / Judge</th>
                      <th className="px-3 py-2.5 border-r">Stage / Fee</th>
                      <th className="px-3 py-2.5 border-r">Client / Phone</th>
                      <th className="px-3 py-2.5 no-print text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {items.map((item, idx) => {
                      const phone = item.clientPhone || item.client?.phone || '';
                      const pending = item.dueFee || 0;
                      const waUrl = buildWhatsAppUrl({
                        phone,
                        clientName: item.client?.name || item.partyNames,
                        caseNumber: item.caseNumber,
                        title: item.title,
                        court: item.court,
                        stage: item.stage,
                        nextHearingDate: item.nextHearingDate,
                        pendingFee: pending,
                        advocateName: user?.name,
                        lang
                      });
                      const rowAccent =
                        item.priority === 'Urgent'
                          ? 'border-l-[3px] border-l-[#B91C1C] bg-[#B91C1C]/[0.03] hover:bg-[#B91C1C]/[0.06]'
                          : item.priority === 'High'
                          ? 'border-l-[3px] border-l-[#D97706] bg-[#D97706]/[0.025] hover:bg-[#D97706]/[0.06]'
                          : 'border-l-[3px] border-l-[#2563EB] even:bg-[#F8F7F4]/60 hover:bg-[#F3F5FA]';
                      return (
                        <tr
                          key={item._id}
                          className={`transition ${rowAccent}`}
                        >
                          <td className="px-3 py-2.5 tabular-nums text-[var(--text-table)] text-[#4B5563] text-center border-r border-[#E5E7EB]">
                            {idx + 1}
                          </td>
                          <td className="px-3 py-2.5 border-r border-[#E5E7EB]">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="tabular-nums text-[var(--text-table)] font-semibold text-[#1B2A4A]">
                                {item.caseNumber}
                              </span>
                              <span
                                className={`text-[var(--text-small)] font-semibold px-2 py-0.5 rounded-[8px] border ${
                                  PRIORITY_BADGE[item.priority] || PRIORITY_BADGE.Normal
                                }`}
                              >
                                {item.priority}
                              </span>
                            </div>
                            <div className="font-semibold text-[#1F2937] text-[var(--text-table)] leading-snug mt-0.5">
                              {item.title}
                            </div>
                            {item.notes && (
                              <div className="text-[var(--text-small)] text-[#4B5563] line-clamp-1 max-w-md mt-0.5">
                                {item.notes}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-[var(--text-table)] text-[#1F2937] whitespace-nowrap border-r border-[#E5E7EB]">
                            <div className="font-normal">{item.bench || '—'}</div>
                            <div className="text-[var(--text-small)] text-[#4B5563]">{item.judge || ''}</div>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap border-r border-[#E5E7EB]">
                            <div className="flex flex-col items-start gap-1">
                              <span className="inline-block rounded-[8px] bg-[#2563EB]/10 border border-[#2563EB]/30 px-2.5 py-0.5 text-[var(--text-small)] font-semibold text-[#2563EB]">
                                {item.stage}
                              </span>
                              {pending > 0 ? (
                                <span className="inline-block rounded-[6px] bg-[#B91C1C]/10 border border-[#B91C1C]/25 px-2 py-0.5 text-[var(--text-small)] font-semibold text-[#B91C1C] tabular-nums">
                                  Pending {formatINR(pending)}
                                </span>
                              ) : (
                                <span className="text-[var(--text-small)] font-semibold text-[#15803D]">
                                  Fee Clear
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-[var(--text-table)] whitespace-nowrap border-r border-[#E5E7EB]">
                            <div className="font-normal text-[#1F2937]">
                              {item.client?.name || item.partyNames || '—'}
                            </div>
                            {phone && (
                              <a
                                href={`tel:${phone}`}
                                className="inline-flex items-center gap-1 text-[var(--text-small)] text-[#1B2A4A] tabular-nums hover:underline"
                              >
                                <Phone className="w-3 h-3" />
                                {phone}
                              </a>
                            )}
                          </td>
                          <td className="px-3 py-2.5 no-print text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-[8px] bg-[#15803D] hover:bg-[#166534] px-2.5 py-1.5 text-[var(--text-small)] font-semibold text-white transition"
                                  title="Send WhatsApp update"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  Msg
                                </a>
                              )}
                              <Link
                                href={`/cases/${item._id}`}
                                className="inline-flex items-center gap-1 rounded-[8px] bg-[#1B2A4A] hover:bg-[#24375E] px-3 py-1.5 text-[var(--text-small)] font-semibold text-white transition"
                              >
                                Open
                                <ArrowRight className="w-3 h-3 text-[#C9A24B]" />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </section>
            ))}
          </div>
        </>
      ))}

      {/* WhatsApp-style Floating Action Button (Mobile Only) */}
      <Link href="/cases?new=1" className="nl-fab" aria-label={t('add_case')}>
        <Plus className="w-6 h-6" strokeWidth={2.4} />
      </Link>
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={null}>
      <DashboardContent />
    </Suspense>
  );
}
