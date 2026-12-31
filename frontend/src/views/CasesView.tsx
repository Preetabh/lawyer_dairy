import { useEffect, useState, useCallback, Suspense } from 'react';
import Link from '@/lib/link';
import { useSearchParams } from '@/lib/navigation';
import { AppShell } from '@/components/AppShell';
import { CustomSelect } from '@/components/CustomSelect';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { apiFetch, formatDate, formatINR, getCachedData } from '@/lib/api';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import {
  Plus,
  Search,
  Phone,
  ArrowRight,
  ArrowLeft,
  X,
  AlertCircle,
  Briefcase,
  Download,
  SlidersHorizontal,
  Check,
  CheckCircle2,
  Trash2,
  FileEdit,
  MessageCircle,
  LayoutList,
  Table2,
  ArrowUpRight,
  Calendar as CalendarIcon
} from 'lucide-react';

interface ClientOption {
  _id: string;
  name: string;
  phone: string;
}

interface CaseRow {
  _id: string;
  caseNumber: string;
  cnr?: string;
  title: string;
  partyNames: string;
  oppositeParty: string;
  court: string;
  bench: string;
  judge: string;
  caseType: string;
  stage: string;
  status: string;
  priority: string;
  clientPhone: string;
  client?: ClientOption | null;
  nextHearingDate: string | null;
  agreedFee: number;
  paidFee: number;
}

const STATUS_BADGE: Record<string, string> = {
  Active: 'bg-[#2563EB]/10 text-[#2563EB] border-[#2563EB]/30',
  Adjourned: 'bg-[#D97706]/10 text-[#D97706] border-[#D97706]/30',
  Stay: 'bg-[#B91C1C]/10 text-[#B91C1C] border-[#B91C1C]/30',
  Disposed: 'bg-[#15803D]/10 text-[#15803D] border-[#15803D]/30'
};

function caseColorState(c: CaseRow): {
  label: 'Disposed' | 'Missed' | 'Today' | 'Stay' | 'Adjourned' | 'Active';
  border: string;
  rowBg: string;
  avatar: string;
} {
  if (c.status === 'Disposed') {
    return {
      label: 'Disposed',
      border: 'border-l-[3px] border-l-[#15803D]',
      rowBg: 'bg-[#15803D]/[0.025] hover:bg-[#15803D]/[0.06]',
      avatar: 'bg-[#15803D]/15 text-[#15803D]'
    };
  }
  if (c.status === 'Stay') {
    return {
      label: 'Stay',
      border: 'border-l-[3px] border-l-[#B91C1C]',
      rowBg: 'bg-[#B91C1C]/[0.03] hover:bg-[#B91C1C]/[0.06]',
      avatar: 'bg-[#B91C1C] text-white'
    };
  }
  if (c.nextHearingDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const next = new Date(c.nextHearingDate);
    next.setHours(0, 0, 0, 0);
    if (next < today) {
      return {
        label: 'Missed',
        border: 'border-l-[3px] border-l-[#B91C1C]',
        rowBg: 'bg-[#B91C1C]/[0.03] hover:bg-[#B91C1C]/[0.06]',
        avatar: 'bg-[#B91C1C] text-white'
      };
    }
    if (next.getTime() === today.getTime()) {
      return {
        label: 'Today',
        border: 'border-l-[3px] border-l-[#D97706]',
        rowBg: 'bg-[#D97706]/[0.03] hover:bg-[#D97706]/[0.06]',
        avatar: 'bg-[#D97706] text-white'
      };
    }
  }
  if (c.status === 'Adjourned') {
    return {
      label: 'Adjourned',
      border: 'border-l-[3px] border-l-[#D97706]',
      rowBg: 'bg-[#D97706]/[0.02] hover:bg-[#D97706]/[0.05]',
      avatar: 'bg-[#D97706]/15 text-[#D97706]'
    };
  }
  return {
    label: 'Active',
    border: 'border-l-[3px] border-l-[#2563EB]',
    rowBg: 'even:bg-[#F8F7F4]/60 hover:bg-[#F3F5FA]',
    avatar: 'bg-[#1B2A4A] text-[#C9A24B]'
  };
}

const STANDARD_COURTS = [
  'ASJ',
  'Family Court',
  'Magistrate',
  'DM',
  'SDM',
  'Tehsildar',
  'CO'
];

const CUSTOM_COURT_VALUE = '__CUSTOM__';

function courtAvatar(court: string): string {
  const clean = (court || 'CT').trim();
  if (clean.length <= 3) return clean.toUpperCase();
  const words = clean.split(/\s+/);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function CasesContent() {
  const { user, refreshUser } = useAuth();
  const { lang } = useLanguage();
  const searchParams = useSearchParams();
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'simple' | 'excel'>('simple');

  const courtOptions = Array.from(new Set([...STANDARD_COURTS, ...(user?.courts || [])]));
  const currentYear = String(new Date().getFullYear());

  // Filters
  const [query, setQuery] = useState('');
  const [courtFilter, setCourtFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const activeFilterCount = (courtFilter ? 1 : 0) + (statusFilter ? 1 : 0);

  // New Case 3-Step Wizard Modal + Auto Draft Save
  const draftKey = `cr_new_case_draft_${user?.id || 'guest'}`;
  const defaultForm = {
    caseNumber: '',
    caseYear: currentYear,
    cnr: '',
    title: '',
    partyNames: '',
    oppositeParty: '',
    oppositeCounsel: '',
    client: '',
    clientPhone: '',
    court: STANDARD_COURTS[0],
    bench: '',
    judge: '',
    caseType: user?.caseTypes?.[0] || 'Civil Suit',
    stage: user?.stages?.[0] || 'Admission',
    status: 'Active',
    priority: 'Normal',
    nextHearingDate: '',
    agreedFee: '',
    notes: ''
  };

  const [showModal, setShowModal] = useState(searchParams.get('new') === '1');
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [draftSavedTime, setDraftSavedTime] = useState<string>('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [customCourtMode, setCustomCourtMode] = useState(false);
  const [customCourtName, setCustomCourtName] = useState('');
  const [form, setForm] = useState(defaultForm);

  // Restore saved draft from localStorage once on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.form) {
          setForm({ ...defaultForm, ...parsed.form });
          setCustomCourtMode(Boolean(parsed.customCourtMode));
          setCustomCourtName(parsed.customCourtName || '');
          setWizardStep(
            parsed.wizardStep === 2 || parsed.wizardStep === 3 ? parsed.wizardStep : 1
          );
          setHasDraft(true);
          if (parsed.savedAt) {
            setDraftSavedTime(
              new Date(parsed.savedAt).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit'
              })
            );
          }
        }
      }
    } catch {
      // ignore corrupted draft
    } finally {
      setDraftLoaded(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  // Check whether form has any user-entered data worth saving as a draft
  const isFormDirty = Boolean(
    form.caseNumber.trim() ||
      form.cnr.trim() ||
      form.title.trim() ||
      form.partyNames.trim() ||
      form.oppositeParty.trim() ||
      form.client ||
      form.clientPhone.trim() ||
      form.bench.trim() ||
      form.judge.trim() ||
      form.nextHearingDate ||
      form.agreedFee ||
      form.notes.trim() ||
      customCourtName.trim()
  );

  // Auto-save draft continuously whenever form or step changes
  useEffect(() => {
    if (!draftLoaded) return;
    if (!isFormDirty) {
      return;
    }
    const timer = setTimeout(() => {
      try {
        const savedAt = new Date().toISOString();
        localStorage.setItem(
          draftKey,
          JSON.stringify({
            form,
            wizardStep,
            customCourtMode,
            customCourtName,
            savedAt
          })
        );
        setHasDraft(true);
        setDraftSavedTime(
          new Date(savedAt).toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit'
          })
        );
      } catch {
        // ignore quota errors
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [draftLoaded, draftKey, form, wizardStep, customCourtMode, customCourtName, isFormDirty]);

  const discardDraft = (askConfirm = true) => {
    if (askConfirm && hasDraft && !confirm('Discard saved case draft?')) return;
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
    setForm(defaultForm);
    setCustomCourtMode(false);
    setCustomCourtName('');
    setWizardStep(1);
    setHasDraft(false);
    setDraftSavedTime('');
    setFormError('');
  };

  // Validate current step before moving forward
  const handleNextStep = () => {
    setFormError('');
    if (wizardStep === 1) {
      const rawNum = form.caseNumber.trim();
      const rawYear = form.caseYear.trim();
      if (!rawNum) {
        setFormError('Please enter the Case Number.');
        return;
      }
      if (rawYear && !/^\d{4}$/.test(rawYear)) {
        setFormError('Year must be a 4-digit number (e.g. 2026).');
        return;
      }
      if (form.cnr.trim() && !/^[A-Za-z0-9]{16}$/.test(form.cnr.trim())) {
        setFormError('CNR must be exactly 16 letters/digits (or leave blank).');
        return;
      }
      if (!form.title.trim()) {
        setFormError('Please enter the Case Title.');
        return;
      }
      setWizardStep(2);
    } else if (wizardStep === 2) {
      setWizardStep(3);
    }
  };

  // Load clients once on mount (instead of re-fetching on every search keystroke!)
  useEffect(() => {
    const cachedClients = getCachedData<{ clients: ClientOption[] }>('/clients');
    if (cachedClients) setClients(cachedClients.clients);
    apiFetch<{ clients: ClientOption[] }>('/clients')
      .then((clData) => setClients(clData.clients))
      .catch(() => {});
  }, []);

  const loadCases = useCallback(async () => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (courtFilter) params.set('court', courtFilter);
    if (statusFilter) {
      params.set('status', statusFilter);
    } else {
      // Keep Disposed records strictly separate on /disposed
      params.set('excludeDisposed', '1');
    }

    const casesPath = `/cases?${params.toString()}`;
    const cachedCases = getCachedData<{ cases: CaseRow[] }>(casesPath);
    if (cachedCases) setCases(cachedCases.cases);
    if (!cachedCases) setLoading(true);
    setError('');
    try {
      const cData = await apiFetch<{ cases: CaseRow[] }>(casesPath);
      setCases(cData.cases);
    } catch (err: any) {
      setError(err.message || 'Could not load cases');
    } finally {
      setLoading(false);
    }
  }, [query, courtFilter, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadCases();
    }, 180);
    return () => clearTimeout(t);
  }, [loadCases]);

  const handleClientPick = (clientId: string) => {
    const found = clients.find((c) => c._id === clientId);
    setForm((prev) => ({
      ...prev,
      client: clientId,
      clientPhone: found?.phone || prev.clientPhone,
      partyNames: prev.partyNames || found?.name || ''
    }));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const finalCourt = customCourtMode ? customCourtName.trim() : form.court.trim();
    const rawNum = form.caseNumber.trim();
    const rawYear = form.caseYear.trim();

    if (!rawNum || !form.title.trim() || !finalCourt) {
      setFormError('Case number, title, and court are required.');
      return;
    }
    if (rawYear && !/^\d{4}$/.test(rawYear)) {
      setFormError('Year must be a 4-digit number (e.g. 2026).');
      return;
    }

    const formattedCaseNumber =
      rawYear && !rawNum.includes('/') ? `${rawNum}/${rawYear}` : rawNum;

    setSaving(true);
    try {
      await apiFetch('/cases', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          caseNumber: formattedCaseNumber,
          court: finalCourt,
          agreedFee: Number(form.agreedFee) || 0,
          client: form.client || null,
          nextHearingDate: form.nextHearingDate || null
        })
      });

      if (customCourtMode && finalCourt && !courtOptions.includes(finalCourt)) {
        try {
          await apiFetch('/auth/profile', {
            method: 'PUT',
            body: JSON.stringify({
              courts: [...(user?.courts || []), finalCourt]
            })
          });
          await refreshUser();
        } catch {
          // Non-fatal
        }
      }

      setShowModal(false);
      discardDraft(false);
      loadCases();
    } catch (err: any) {
      setFormError(err.message || 'Could not create case');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'S.No',
      'Case No.',
      'CNR',
      'Title',
      'Our Party',
      'Opposite Party',
      'Court',
      'Stage',
      'Client',
      'Phone',
      'Next Date',
      'Status',
      'Paid Fee',
      'Total Fee',
      'Due Fee'
    ];
    const escape = (v: unknown) => {
      const str = String(v ?? '');
      // Prevent CSV/Excel formula injection
      const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const rows = cases.map((c, i) => [
      i + 1,
      c.caseNumber,
      c.cnr || '',
      c.title,
      c.partyNames || '',
      c.oppositeParty || '',
      c.court,
      c.stage,
      c.client?.name || '',
      c.clientPhone || c.client?.phone || '',
      formatDate(c.nextHearingDate),
      c.status,
      c.paidFee || 0,
      c.agreedFee || 0,
      Math.max(0, (c.agreedFee || 0) - (c.paidFee || 0))
    ]);
    const csv = [headers, ...rows].map((r) => r.map(escape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `case-register-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const casesTopBar = searchOpen ? (
    <div className="flex items-center gap-1.5 w-full min-w-0 animate-nl-expand">
      <button
        type="button"
        onClick={() => setSearchOpen(false)}
        aria-label="Close search"
        className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white hover:bg-white/10 active:bg-white/15 shrink-0 transition"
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
          placeholder="Search case, party, court, phone…"
          className="flex-1 min-w-0 bg-transparent text-[var(--text-control)] text-[#1F2937] placeholder:text-[#4B5563]/65 focus:outline-none py-2"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#4B5563] hover:text-[#1B2A4A] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  ) : (
    <div className="flex items-center justify-between gap-2 w-full min-w-0">
      <div className="flex items-center gap-2 min-w-0">
        <Link
          href="/dashboard"
          aria-label="Back to Dashboard"
          className="w-10 h-10 !min-h-0 !min-w-0 rounded-full bg-[#24375E] hover:bg-[#2F4674] border border-white/15 text-white flex items-center justify-center shrink-0 transition"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="min-w-0 leading-tight">
          <h1 className="text-[var(--text-heading)] font-semibold text-white truncate leading-tight">
            Cases
          </h1>
          <p className="text-[var(--text-small)] text-[#C9A24B] tabular-nums truncate leading-tight">
            {cases.length} active record{cases.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="Search cases"
          title="Search cases"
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
          onClick={() => setFilterOpen((prev) => !prev)}
          aria-label="Filter cases"
          title="Filter cases"
          className={`relative min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition ${
            filterOpen || activeFilterCount > 0
              ? 'bg-[#C9A24B] text-[#1B2A4A]'
              : 'bg-[#24375E] hover:bg-[#2F4674] text-white border border-white/15'
          }`}
        >
          <SlidersHorizontal className="w-[18px] h-[18px]" />
          {activeFilterCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[1.2rem] h-[1.2rem] px-1 rounded-full bg-[#B91C1C] text-white text-[var(--text-small)] font-semibold leading-none flex items-center justify-center tabular-nums">
              {activeFilterCount}
            </span>
          )}
        </button>

        {/* Desktop View Toggle: Simple vs Excel */}
        <div className="hidden md:flex items-center gap-0.5 rounded-full bg-[#24375E] border border-white/15 p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('simple')}
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full text-[var(--text-small)] font-semibold transition ${
              viewMode === 'simple'
                ? 'bg-[#C9A24B] text-[#1B2A4A]'
                : 'text-white/85 hover:text-white'
            }`}
          >
            <LayoutList className="w-4 h-4" /> Simple
          </button>
          <button
            type="button"
            onClick={() => setViewMode('excel')}
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full text-[var(--text-small)] font-semibold transition ${
              viewMode === 'excel'
                ? 'bg-[#C9A24B] text-[#1B2A4A]'
                : 'text-white/85 hover:text-white'
            }`}
          >
            <Table2 className="w-4 h-4" /> Excel
          </button>
        </div>

        {cases.length > 0 && (
          <button
            type="button"
            onClick={handleExportCsv}
            aria-label="Export CSV"
            title="Export CSV"
            className="hidden md:inline-flex items-center gap-1.5 min-h-[44px] min-w-[44px] px-3 rounded-full bg-[#24375E] hover:bg-[#2F4674] border border-white/15 text-white text-[var(--text-small)] font-semibold transition"
          >
            <Download className="w-4 h-4" />
            <span className="hidden lg:inline">CSV</span>
          </button>
        )}

        <Link
          href="/cases/new"
          className="hidden md:inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full bg-[#C9A24B] hover:bg-[#D4B365] text-[#1B2A4A] text-[var(--text-small)] font-semibold transition"
        >
          <Plus className="w-4 h-4" />
          New Case
        </Link>
      </div>
    </div>
  );

  return (
    <AppShell topBarContent={casesTopBar}>
      {/* Filter Popup Modal (Mobile & Desktop — toggled from top bar) */}
      {filterOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
          onClick={() => setFilterOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Filter Cases"
        >
          <div
            className="w-full max-w-[26rem] rounded-[20px] bg-white border border-[#DCE1EA] shadow-[0_20px_56px_rgba(27,42,74,0.28)] p-4 space-y-3.5 animate-nl-expand"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E8EF]">
              <h2 className="text-[var(--text-heading)] font-semibold text-[#1B2A4A]">
                {lang === 'hi' ? 'केस फ़िल्टर करें' : 'Filter Cases'}
              </h2>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                aria-label="Close filter popup"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#4B5563] hover:bg-[#F3F5FA] hover:text-[#1B2A4A] transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="nl-label">Court</label>
                <CustomSelect
                  label="Filter by Court"
                  value={courtFilter}
                  onChange={setCourtFilter}
                  options={[{ value: '', label: 'All Courts' }, ...courtOptions]}
                />
              </div>
              <div>
                <label className="nl-label">Status</label>
                <CustomSelect
                  label="Filter by Status"
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={[
                    { value: '', label: 'All Running' },
                    'Active',
                    'Adjourned',
                    'Stay'
                  ]}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E8EF]">
              <button
                type="button"
                onClick={() => {
                  setCourtFilter('');
                  setStatusFilter('');
                  setQuery('');
                }}
                className="min-h-[44px] px-2 text-[var(--text-small)] font-semibold text-[#B91C1C] hover:underline"
              >
                Clear All
              </button>
              <div className="flex items-center gap-2">
                {cases.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="md:hidden nl-btn-outline px-3"
                  >
                    <Download className="w-4 h-4 text-[#1B2A4A]" /> CSV
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  className="nl-btn-primary px-5"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active search / court pill indicator (only shown when set & drawer closed) */}
      {!filterOpen && (query.trim() || courtFilter) && (
        <div className="flex flex-wrap items-center gap-2 mb-2">
          {query.trim() && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="inline-flex items-center gap-1.5 min-h-[44px] rounded-full bg-[#1B2A4A] text-white px-3.5 text-[var(--text-small)] font-semibold"
            >
              <Search className="w-3.5 h-3.5 text-[#C9A24B]" />
              <span className="max-w-[160px] truncate">{query.trim()}</span>
              <X className="w-3.5 h-3.5 text-white/80" />
            </button>
          )}
          {courtFilter && (
            <button
              type="button"
              onClick={() => setCourtFilter('')}
              className="inline-flex items-center gap-1.5 min-h-[44px] rounded-full bg-white border border-[#DCE1EA] text-[#1B2A4A] px-3.5 text-[var(--text-small)] font-semibold"
            >
              <span>Court: {courtFilter}</span>
              <X className="w-3.5 h-3.5 text-[#4B5563]" />
            </button>
          )}
        </div>
      )}

      {/* Compact Horizontal Status Filter Chips (Maximum Vertical Space for Cards) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 mb-2.5">
        {(
          [
            { value: '', label: 'All' },
            { value: 'Active', label: 'Active' },
            { value: 'Adjourned', label: 'Adjourned' },
            { value: 'Stay', label: 'Stay' }
          ] as const
        ).map((chip) => {
          const active = statusFilter === chip.value;
          return (
            <button
              key={chip.label}
              type="button"
              onClick={() => setStatusFilter(chip.value)}
              className={`nl-chip !px-3 whitespace-nowrap shrink-0 ${active ? 'nl-chip-active' : ''}`}
            >
              {chip.label}
            </button>
          );
        })}
        <span className="h-6 w-px bg-[#DCE1EA] shrink-0 mx-0.5" aria-hidden="true" />
        <Link
          href="/disposed"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full border border-[#15803D]/35 bg-[#15803D]/10 text-[#15803D] text-[var(--text-small)] font-semibold whitespace-nowrap shrink-0 hover:bg-[#15803D]/15 transition"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          Disposed
        </Link>
      </div>

      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-[8px] border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3 py-2.5 text-[var(--text-table)] text-[#B91C1C]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Saved Draft Resume Banner */}
      {hasDraft && !showModal && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#D97706]/35 bg-[#D97706]/10 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-[var(--text-table)] text-[#1F2937] min-w-0">
            <FileEdit className="w-4 h-4 text-[#D97706] shrink-0" />
            <span className="truncate">
              <strong>Draft saved</strong>
              {form.caseNumber ? ` (${form.caseNumber}${form.caseYear ? `/${form.caseYear}` : ''})` : ''}
              {` · Step ${wizardStep}/3`}
              {draftSavedTime ? ` · ${draftSavedTime}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => discardDraft(true)}
              className="text-[var(--text-small)] font-semibold text-[#B91C1C] hover:underline px-1"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="rounded-[8px] bg-[#1B2A4A] text-[#C9A24B] px-3 py-1 text-[var(--text-small)] font-semibold hover:bg-[#24375E] transition"
            >
              Resume Draft
            </button>
          </div>
        </div>
      )}

      {/* Case List (Mobile: Clean Floating Cards directly on canvas | Desktop: Card Table / Excel Grid) */}
      <div className="md:bg-white md:border md:border-[#E5E8EF] md:rounded-[18px] md:shadow-sm md:overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-[var(--text-table)] text-[#4B5563] bg-white rounded-[20px] md:rounded-none border border-[#E5E8EF] md:border-0">
            Loading case register…
          </div>
        ) : cases.length === 0 ? (
          <div className="p-8 sm:p-10 text-center bg-white rounded-[24px] md:rounded-none border border-[#E5E8EF] md:border-0">
            <Briefcase className="w-9 h-9 text-[#4B5563]/40 mx-auto mb-2" />
            <h3 className="nl-card-title">No matching cases</h3>
            <p className="text-[var(--text-table)] text-[#4B5563] mt-1 mb-4">
              Try clearing your filters or add your first case.
            </p>
            <Link href="/cases/new" className="nl-btn-primary">
              <Plus className="w-4 h-4 text-[#C9A24B]" /> Add Case
            </Link>
          </div>
        ) : (
          <>
            {/* Color Legend — Instant Scan (Desktop tables) */}
            <div className="hidden md:flex px-3.5 py-2 bg-[#F8F7F4] border-b border-[#E5E7EB] flex-wrap items-center gap-x-4 gap-y-1 text-[var(--text-small)] text-[#4B5563]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#B91C1C]" /> Missed / Stay
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D97706]" /> Today / Adjourned
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB]" /> Active / Upcoming
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#15803D]" /> Disposed
              </span>
            </div>

        {/* Mobile: Clean Floating Rounded Case Cards matching reference */}
        <div className="md:hidden space-y-3">
          {cases.map((c) => {
            const paid = c.paidFee || 0;
            const total = c.agreedFee || 0;
            const due = Math.max(0, total - paid);
            const tone = caseColorState(c);
            const ringColor =
              tone.label === 'Missed' || tone.label === 'Stay'
                ? '#B91C1C'
                : tone.label === 'Today' || tone.label === 'Adjourned'
                ? '#D97706'
                : tone.label === 'Disposed'
                ? '#15803D'
                : '#2563EB';
            const priorityDot =
              c.priority === 'Urgent'
                ? '#B91C1C'
                : c.priority === 'High'
                ? '#D97706'
                : '#2563EB';
            return (
              <Link
                key={c._id}
                href={`/cases/${c._id}`}
                className="block rounded-[24px] bg-white border border-[#E5E8EF] shadow-[0_4px_16px_rgba(27,42,74,0.06)] p-4 space-y-3.5 active:scale-[0.99] transition"
              >
                <div className="flex items-center gap-3.5">
                  <span
                    className="w-12 h-12 rounded-full flex items-center justify-center text-[var(--text-body)] font-semibold shrink-0 bg-[#F3F5FA] text-[#1B2A4A]"
                    style={{ border: `2px solid ${ringColor}` }}
                  >
                    {(c.title || 'C').trim()[0].toUpperCase()}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-[var(--text-heading)] text-[#1B2A4A] leading-snug truncate">
                      {c.title}
                    </div>
                    <div className="text-[var(--text-small)] text-[#4B5563] mt-0.5 truncate tabular-nums">
                      {(c.client?.name || c.court)} · {c.caseNumber}
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className="w-11 h-11 rounded-full border border-[#DCE1EA] bg-[#F8F9FC] text-[#1B2A4A] flex items-center justify-center shrink-0"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </span>
                </div>

                {due > 0 ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[var(--text-small)] font-semibold px-3 py-1 rounded-full border ${
                          tone.label === 'Missed'
                            ? 'bg-[#B91C1C]/10 text-[#B91C1C] border-[#B91C1C]/25'
                            : tone.label === 'Today'
                            ? 'bg-[#D97706]/10 text-[#D97706] border-[#D97706]/25'
                            : STATUS_BADGE[c.status] || STATUS_BADGE.Active
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: ringColor }}
                        />
                        {tone.label === 'Missed'
                          ? 'Missed'
                          : tone.label === 'Today'
                          ? 'Today'
                          : c.status}
                      </span>

                      <span className="inline-flex items-center gap-1.5 text-[var(--text-small)] font-semibold px-3 py-1 rounded-full border bg-[#F3F5FA] border-[#DCE1EA] text-[#1B2A4A]">
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: priorityDot }}
                        />
                        {c.priority || 'Normal'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E8EF]">
                      <span className="inline-flex items-center rounded-full bg-[#B91C1C]/10 border border-[#B91C1C]/25 text-[#B91C1C] px-2.5 py-1 text-[var(--text-small)] font-semibold tabular-nums">
                        Due {formatINR(due)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 text-[var(--text-small)] tabular-nums shrink-0 ${
                          tone.label === 'Missed'
                            ? 'text-[#B91C1C] font-semibold'
                            : tone.label === 'Today'
                            ? 'text-[#D97706] font-semibold'
                            : 'text-[#4B5563]'
                        }`}
                      >
                        <CalendarIcon className="w-4 h-4" />
                        {c.nextHearingDate
                          ? new Date(c.nextHearingDate).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short'
                            })
                          : 'no date set'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[var(--text-small)] font-semibold px-3 py-1 rounded-full border ${
                          tone.label === 'Missed'
                            ? 'bg-[#B91C1C]/10 text-[#B91C1C] border-[#B91C1C]/25'
                            : tone.label === 'Today'
                            ? 'bg-[#D97706]/10 text-[#D97706] border-[#D97706]/25'
                            : STATUS_BADGE[c.status] || STATUS_BADGE.Active
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: ringColor }}
                        />
                        {tone.label === 'Missed'
                          ? 'Missed'
                          : tone.label === 'Today'
                          ? 'Today'
                          : c.status}
                      </span>

                      <span className="inline-flex items-center gap-1.5 text-[var(--text-small)] font-semibold px-3 py-1 rounded-full border bg-[#F3F5FA] border-[#DCE1EA] text-[#1B2A4A]">
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: priorityDot }}
                        />
                        {c.priority || 'Normal'}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 text-[var(--text-small)] tabular-nums shrink-0 ${
                        tone.label === 'Missed'
                          ? 'text-[#B91C1C] font-semibold'
                          : tone.label === 'Today'
                          ? 'text-[#D97706] font-semibold'
                          : 'text-[#4B5563]'
                      }`}
                    >
                      <CalendarIcon className="w-4 h-4" />
                      {c.nextHearingDate
                        ? new Date(c.nextHearingDate).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short'
                          })
                        : 'no date set'}
                    </span>
                  </div>
                )}
              </Link>
            );
          })}
        </div>

            {/* Desktop: Clean Default 7-Column Simple View (Zero Horizontal Scroll!) */}
            {viewMode === 'simple' && (
              <div className="hidden md:block overflow-x-auto">
                <table className="nl-table text-left">
                  <thead>
                    <tr>
                      <th className="px-4 py-2.5 border-r">Case</th>
                      <th className="px-3 py-2.5 border-r">Stage</th>
                      <th className="px-3 py-2.5 border-r">Client / Phone</th>
                      <th className="px-3 py-2.5 border-r">Next Date</th>
                      <th className="px-3 py-2.5 border-r">Status</th>
                      <th className="px-3 py-2.5 border-r text-right">Fee Due</th>
                      <th className="px-3 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {cases.map((c) => {
                      const due = Math.max(0, (c.agreedFee || 0) - (c.paidFee || 0));
                      const phone = c.clientPhone || c.client?.phone || '';
                      const waUrl = buildWhatsAppUrl({
                        phone,
                        clientName: c.client?.name || c.partyNames,
                        caseNumber: c.caseNumber,
                        title: c.title,
                        court: c.court,
                        stage: c.stage,
                        nextHearingDate: c.nextHearingDate,
                        pendingFee: due,
                        advocateName: user?.name,
                        lang
                      });
                      const tone = caseColorState(c);
                      return (
                        <tr
                          key={c._id}
                          className={`transition ${tone.border} ${tone.rowBg}`}
                        >
                          <td className="px-4 py-3 border-r border-[#E5E7EB]">
                            <Link
                              href={`/cases/${c._id}`}
                              className="font-semibold text-[#1F2937] hover:text-[#1B2A4A] hover:underline leading-snug block"
                            >
                              {c.title}
                            </Link>
                            <div className="text-[var(--text-small)] text-[#4B5563] mt-0.5">
                              <span className="tabular-nums font-semibold text-[#1B2A4A]">
                                {c.caseNumber}
                              </span>
                              {' · '}
                              {c.court}
                            </div>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap border-r border-[#E5E7EB]">
                            <span className="inline-block rounded-[6px] bg-[#2563EB]/10 border border-[#2563EB]/25 px-2 py-0.5 text-[var(--text-small)] font-semibold text-[#2563EB]">
                              {c.stage}
                            </span>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap border-r border-[#E5E7EB]">
                            <div className="font-normal text-[#1F2937]">
                              {c.client?.name || c.partyNames || '—'}
                            </div>
                            {phone && (
                              <a
                                href={`tel:${phone}`}
                                className="inline-flex items-center gap-1 text-[var(--text-small)] text-[#1B2A4A] tabular-nums hover:underline"
                              >
                                <Phone className="w-3 h-3" /> {phone}
                              </a>
                            )}
                          </td>
                          <td
                            className={`px-3 py-3 tabular-nums font-semibold whitespace-nowrap border-r border-[#E5E7EB] ${
                              tone.label === 'Missed'
                                ? 'text-[#B91C1C]'
                                : tone.label === 'Today'
                                ? 'text-[#D97706]'
                                : 'text-[#1F2937]'
                            }`}
                          >
                            {formatDate(c.nextHearingDate)}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap border-r border-[#E5E7EB]">
                            <span
                              className={`inline-block text-[var(--text-small)] font-semibold px-2.5 py-0.5 rounded-[8px] border ${
                                tone.label === 'Missed'
                                  ? 'bg-[#B91C1C]/10 text-[#B91C1C] border-[#B91C1C]/30'
                                  : tone.label === 'Today'
                                  ? 'bg-[#D97706]/10 text-[#D97706] border-[#D97706]/30'
                                  : STATUS_BADGE[c.status] || STATUS_BADGE.Active
                              }`}
                            >
                              {tone.label === 'Missed'
                                ? 'Missed'
                                : tone.label === 'Today'
                                ? 'Today'
                                : c.status}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums whitespace-nowrap border-r border-[#E5E7EB]">
                            {due > 0 ? (
                              <span className="font-semibold text-[#B91C1C]">
                                {formatINR(due)}
                              </span>
                            ) : (
                              <span className="text-[var(--text-small)] font-semibold text-[#15803D]">
                                Settled
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-[8px] bg-[#15803D] hover:bg-[#166534] px-2.5 py-1.5 text-[var(--text-small)] font-semibold text-white transition"
                                  title="Send WhatsApp update"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" /> Msg
                                </a>
                              )}
                              <Link
                                href={`/cases/${c._id}`}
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
            )}

            {/* Desktop: Full 13-Column Excel Spreadsheet Grid (toggle via "Excel") */}
            <div
              className={
                viewMode === 'excel' ? 'hidden md:block overflow-x-auto max-h-[72vh]' : 'hidden'
              }
            >
              <table className="nl-table text-left whitespace-nowrap">
                <thead className="sticky top-0 z-10">
                  <tr>
                    <th className="w-10 px-2 py-2.5 text-center border-r border-b">#</th>
                    <th className="px-3 py-2.5 border-r border-b">Case No.</th>
                    <th className="px-3 py-2.5 border-r border-b">Title</th>
                    <th className="px-3 py-2.5 border-r border-b">Court</th>
                    <th className="px-3 py-2.5 border-r border-b">Stage</th>
                    <th className="px-3 py-2.5 border-r border-b">Client</th>
                    <th className="px-3 py-2.5 border-r border-b">Phone</th>
                    <th className="px-3 py-2.5 border-r border-b">Next Date</th>
                    <th className="px-3 py-2.5 border-r border-b">Status</th>
                    <th className="px-3 py-2.5 border-r border-b text-right">Paid</th>
                    <th className="px-3 py-2.5 border-r border-b text-right">Total</th>
                    <th className="px-3 py-2.5 border-r border-b text-right">Due</th>
                    <th className="px-3 py-2.5 border-b text-center">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {cases.map((c, idx) => {
                    const paid = c.paidFee || 0;
                    const total = c.agreedFee || 0;
                    const due = Math.max(0, total - paid);
                    const phone = c.clientPhone || c.client?.phone || '';
                    return (
                      <tr
                        key={c._id}
                        className="even:bg-[#F8F7F4]/70 hover:bg-[#F3F5FA] transition-colors"
                      >
                        <td className="px-2 py-2 text-center tabular-nums text-[var(--text-small)] font-semibold text-[#4B5563] bg-[#F8F7F4] border-r border-b border-[#E5E7EB]">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2 tabular-nums font-semibold text-[#1B2A4A] border-r border-b border-[#E5E7EB]">
                          {c.caseNumber}
                        </td>
                        <td
                          className="px-3 py-2 font-semibold text-[#1F2937] border-r border-b border-[#E5E7EB] max-w-[260px] truncate"
                          title={c.title}
                        >
                          {c.title}
                        </td>
                        <td className="px-3 py-2 text-[#1F2937] border-r border-b border-[#E5E7EB]">
                          {c.court}
                        </td>
                        <td className="px-3 py-2 text-[#4B5563] border-r border-b border-[#E5E7EB]">
                          {c.stage}
                        </td>
                        <td className="px-3 py-2 text-[#1F2937] border-r border-b border-[#E5E7EB]">
                          {c.client?.name || c.partyNames || '—'}
                        </td>
                        <td className="px-3 py-2 tabular-nums text-[#4B5563] border-r border-b border-[#E5E7EB]">
                          {phone ? (
                            <a href={`tel:${phone}`} className="text-[#1B2A4A] hover:underline">
                              {phone}
                            </a>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-3 py-2 tabular-nums font-semibold text-[#1F2937] border-r border-b border-[#E5E7EB]">
                          {formatDate(c.nextHearingDate)}
                        </td>
                        <td className="px-2.5 py-1.5 border-r border-b border-[#E5E7EB]">
                          <span
                            className={`inline-block text-[var(--text-small)] font-semibold px-2 py-0.5 rounded-[8px] border ${
                              STATUS_BADGE[c.status] || STATUS_BADGE.Active
                            }`}
                          >
                            {c.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold text-[#15803D] border-r border-b border-[#E5E7EB]">
                          {formatINR(paid)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-[#4B5563] border-r border-b border-[#E5E7EB]">
                          {formatINR(total)}
                        </td>
                        <td
                          className={`px-3 py-2 text-right tabular-nums font-semibold border-r border-b border-[#E5E7EB] ${
                            due > 0 ? 'text-[#B91C1C]' : 'text-[#4B5563]'
                          }`}
                        >
                          {formatINR(due)}
                        </td>
                        <td className="px-2.5 py-1.5 text-center border-b border-[#E5E7EB]">
                          <Link
                            href={`/cases/${c._id}`}
                            className="inline-flex items-center gap-1 rounded-[8px] bg-[#1B2A4A] hover:bg-[#24375E] px-2.5 py-1 text-[var(--text-small)] font-semibold text-white transition"
                          >
                            Open
                            <ArrowRight className="w-3 h-3 text-[#C9A24B]" />
                          </Link>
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

      {/* WhatsApp-style Floating Action Button (Mobile Only) */}
      <button
        type="button"
        onClick={() => setShowModal(true)}
        className="nl-fab"
        aria-label="Add New Case"
      >
        <Plus className="w-6 h-6" strokeWidth={2.4} />
      </button>

      {/* Register New Case — 3-Step Wizard Modal with Auto Draft Save */}
      {showModal && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[1px] sm:p-4 animate-nl-backdrop">
          <div className="bg-white rounded-t-2xl sm:rounded-[8px] shadow-2xl w-full max-w-xl max-h-[92dvh] flex flex-col animate-nl-sheet">
            {/* Navy Header + Auto-Draft Badge */}
            <div className="bg-[#1B2A4A] text-white rounded-t-2xl sm:rounded-t-[8px] shrink-0">
              <div className="sm:hidden flex justify-center pt-2">
                <span className="w-10 h-1 rounded-full bg-white/35" />
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <div className="min-w-0">
                  <h2 className="nl-modal-title leading-tight">
                    Register New Case
                  </h2>
                  <div className="flex items-center gap-1.5 text-[var(--text-small)] mt-0.5">
                    {hasDraft ? (
                      <span className="inline-flex items-center gap-1 text-[#C9A24B] font-normal">
                        <CheckCircle2 className="w-3 h-3" />
                        Draft auto-saved{draftSavedTime ? ` · ${draftSavedTime}` : ''}
                      </span>
                    ) : (
                      <span className="text-white/65">Auto-saves as draft while you type</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {hasDraft && (
                    <button
                      type="button"
                      onClick={() => discardDraft(true)}
                      className="p-1.5 rounded-[8px] hover:bg-[#24375E] text-white/75 hover:text-[#C9A24B]"
                      title="Discard draft"
                      aria-label="Discard draft"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="p-1.5 rounded-[8px] hover:bg-[#24375E] text-white/90"
                    aria-label="Close (keeps draft)"
                    title="Close (draft is saved)"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* 3-Step Visual Stepper */}
              <div className="grid grid-cols-3 border-t border-white/10 px-2 py-2 gap-1.5">
                {(
                  [
                    { num: 1, label: 'Case Info' },
                    { num: 2, label: 'Parties' },
                    { num: 3, label: 'Court & Fee' }
                  ] as const
                ).map(({ num, label }) => {
                  const isActive = wizardStep === num;
                  const isDone = wizardStep > num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        if (num < wizardStep) {
                          setFormError('');
                          setWizardStep(num);
                        } else if (num === 2 && wizardStep === 1) {
                          handleNextStep();
                        } else if (num === 3 && wizardStep === 2) {
                          handleNextStep();
                        }
                      }}
                      className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-[8px] text-[var(--text-small)] font-semibold transition ${
                        isActive
                          ? 'bg-[#24375E] text-[#C9A24B] ring-1 ring-[#C9A24B]/50'
                          : isDone
                          ? 'bg-[#15803D]/25 text-white hover:bg-[#15803D]/35'
                          : 'text-white/55'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full text-[var(--text-small)] font-semibold flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'bg-[#C9A24B] text-[#1B2A4A]'
                            : isDone
                            ? 'bg-[#15803D] text-white'
                            : 'bg-white/15 text-white/75'
                        }`}
                      >
                        {isDone ? <Check className="w-3 h-3" strokeWidth={3} /> : num}
                      </span>
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step Body */}
            <form
              id="create-case-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (wizardStep < 3) {
                  handleNextStep();
                  return;
                }
                handleCreate(e);
              }}
              className="p-4 sm:p-5 space-y-4 overflow-y-auto overscroll-contain min-h-0 flex-1"
            >
              {formError && (
                <div className="flex items-center gap-2 rounded-[8px] border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3 py-2 text-[var(--text-table)] text-[#B91C1C]">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* STEP 1 — Case Info */}
              {wizardStep === 1 && (
                <div className="space-y-3.5 animate-nl-step">
                  <div>
                    <label className="nl-label">Case Number | Year *</label>
                    <div className="flex items-center rounded-[8px] border border-[#E5E7EB] bg-white focus-within:border-[#1B2A4A] focus-within:ring-2 focus-within:ring-[#1B2A4A]/15 transition overflow-hidden">
                      <input
                        autoFocus
                        value={form.caseNumber}
                        onChange={(e) => setForm({ ...form, caseNumber: e.target.value })}
                        placeholder="e.g. CS 412"
                        className="w-full px-3 py-2.5 sm:py-2 text-[var(--text-heading)] sm:text-[var(--text-table)] text-[#1F2937] placeholder:text-[#4B5563]/60 focus:outline-none min-w-0 tabular-nums"
                      />
                      <span className="text-[#E5E7EB] font-normal select-none">|</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={form.caseYear}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            caseYear: e.target.value.replace(/\D/g, '').slice(0, 4)
                          })
                        }
                        placeholder="Year"
                        aria-label="Case Year"
                        className="w-24 px-2 py-2.5 sm:py-2 text-[var(--text-heading)] sm:text-[var(--text-table)] text-[#1F2937] text-center placeholder:text-[#4B5563]/60 focus:outline-none shrink-0 tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="nl-label">Case Title *</label>
                    <input
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder="e.g. Sharma Builders vs. Skyline Infra Corp."
                      className="nl-input"
                    />
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="nl-label">Case Type (tap to select)</label>
                      <div className="flex flex-wrap gap-2">
                        {(user?.caseTypes || ['Civil Suit', 'Criminal Trial', 'Family / Matrimonial']).map((ct) => (
                          <button
                            key={ct}
                            type="button"
                            onClick={() => setForm({ ...form, caseType: ct })}
                            className={`nl-chip ${form.caseType === ct ? 'nl-chip-active' : ''}`}
                          >
                            {ct}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="nl-label">CNR (16-char, optional)</label>
                      <input
                        maxLength={16}
                        value={form.cnr}
                        onChange={(e) => setForm({ ...form, cnr: e.target.value.toUpperCase() })}
                        placeholder="DLHC010041202025"
                        className="nl-input tabular-nums uppercase"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2 — Parties & Client */}
              {wizardStep === 2 && (
                <div className="space-y-3.5 animate-nl-step">
                  <div>
                    <label className="nl-label">Link Existing Client (optional)</label>
                    <CustomSelect
                      label="Link Client"
                      searchable
                      value={form.client}
                      onChange={handleClientPick}
                      options={[
                        { value: '', label: '— Select saved client —' },
                        ...clients.map((cl) => ({
                          value: cl._id,
                          label: cl.phone ? `${cl.name} (${cl.phone})` : cl.name
                        }))
                      ]}
                    />
                  </div>

                  <div>
                    <label className="nl-label">Client Phone</label>
                    <input
                      type="tel"
                      value={form.clientPhone}
                      onChange={(e) => setForm({ ...form, clientPhone: e.target.value })}
                      placeholder="+91 98110 00000"
                      className="nl-input tabular-nums"
                    />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="nl-label">Petitioner / Our Party</label>
                      <input
                        value={form.partyNames}
                        onChange={(e) => setForm({ ...form, partyNames: e.target.value })}
                        placeholder="Client / Party name"
                        className="nl-input"
                      />
                    </div>
                    <div>
                      <label className="nl-label">Opposite Party</label>
                      <input
                        value={form.oppositeParty}
                        onChange={(e) => setForm({ ...form, oppositeParty: e.target.value })}
                        placeholder="Respondent / Accused"
                        className="nl-input"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3 — Court, Date & Fee */}
              {wizardStep === 3 && (
                <div className="space-y-3.5 animate-nl-step">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="nl-label">Court *</label>
                      <CustomSelect
                        label="Select Court"
                        searchable
                        value={customCourtMode ? CUSTOM_COURT_VALUE : form.court}
                        onChange={(val) => {
                          if (val === CUSTOM_COURT_VALUE) {
                            setCustomCourtMode(true);
                            setCustomCourtName('');
                          } else {
                            setCustomCourtMode(false);
                            setForm({ ...form, court: val });
                          }
                        }}
                        options={[
                          ...courtOptions,
                          { value: CUSTOM_COURT_VALUE, label: '+ Custom Court...' }
                        ]}
                      />
                      {customCourtMode && (
                        <input
                          autoFocus
                          value={customCourtName}
                          onChange={(e) => setCustomCourtName(e.target.value)}
                          placeholder="Enter custom court name"
                          className="nl-input mt-2"
                        />
                      )}
                    </div>
                    <div>
                      <label className="nl-label">Court Room / Bench</label>
                      <input
                        value={form.bench}
                        onChange={(e) => setForm({ ...form, bench: e.target.value })}
                        placeholder="e.g. Court No. 14"
                        className="nl-input"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="nl-label">Judge</label>
                    <input
                      value={form.judge}
                      onChange={(e) => setForm({ ...form, judge: e.target.value })}
                      placeholder="Hon'ble Justice..."
                      className="nl-input"
                    />
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="nl-label">Stage</label>
                      <CustomSelect
                        label="Stage"
                        value={form.stage}
                        onChange={(val) => setForm({ ...form, stage: val })}
                        options={user?.stages || ['Admission']}
                      />
                    </div>
                    <div>
                      <label className="nl-label">Status (tap to select)</label>
                      <div className="flex flex-wrap gap-2">
                        {['Active', 'Adjourned', 'Stay', 'Disposed'].map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setForm({ ...form, status: st })}
                            className={`nl-chip ${form.status === st ? 'nl-chip-active' : ''}`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="nl-label">Priority (tap to select)</label>
                      <div className="flex flex-wrap gap-2">
                        {['Normal', 'High', 'Urgent'].map((pr) => (
                          <button
                            key={pr}
                            type="button"
                            onClick={() => setForm({ ...form, priority: pr })}
                            className={`nl-chip ${form.priority === pr ? 'nl-chip-active' : ''}`}
                          >
                            {pr}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="nl-label">Next Hearing Date</label>
                      <input
                        type="date"
                        value={form.nextHearingDate}
                        onChange={(e) => setForm({ ...form, nextHearingDate: e.target.value })}
                        className="nl-input tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="nl-label">Agreed Fee (INR)</label>
                      <input
                        type="number"
                        min="0"
                        inputMode="numeric"
                        value={form.agreedFee}
                        onChange={(e) => setForm({ ...form, agreedFee: e.target.value })}
                        placeholder="e.g. 50000"
                        className="nl-input tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="nl-label">Notes / Instructions</label>
                    <textarea
                      rows={2}
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                      placeholder="Key brief reminders, documents to carry…"
                      className="nl-input"
                    />
                  </div>
                </div>
              )}
            </form>

            {/* Sticky Footer Navigation */}
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-[#E5E7EB] bg-[#F8F7F4] rounded-b-none sm:rounded-b-[8px] pb-safe shrink-0">
              {wizardStep > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setFormError('');
                    setWizardStep((s) => (s === 3 ? 2 : 1));
                  }}
                  className="nl-btn-outline flex-1 sm:flex-none"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="nl-btn-outline flex-1 sm:flex-none"
                >
                  Save Draft & Close
                </button>
              )}

              {wizardStep < 3 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="nl-btn-primary flex-1 sm:flex-none"
                >
                  Next
                  <ArrowRight className="w-4 h-4 text-[#C9A24B]" />
                </button>
              ) : (
                <button
                  type="submit"
                  form="create-case-form"
                  disabled={saving}
                  className="nl-btn-primary flex-1 sm:flex-none"
                >
                  {saving ? 'Saving…' : 'Save Case'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function CasesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-[var(--text-table)] text-[#4B5563]">Loading…</div>}>
      <CasesContent />
    </Suspense>
  );
}
