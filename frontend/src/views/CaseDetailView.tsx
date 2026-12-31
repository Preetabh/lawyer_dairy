import { useEffect, useState, useCallback } from 'react';
import Link from '@/lib/link';
import { useParams, useRouter } from '@/lib/navigation';
import { AppShell } from '@/components/AppShell';
import { CustomSelect } from '@/components/CustomSelect';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import {
  API_URL,
  apiFetch,
  formatDate,
  formatINR,
  getCachedData,
  getToken,
  toInputDate
} from '@/lib/api';
import {
  buildWhatsAppUrl,
  buildFeeReceiptWhatsAppUrl,
  buildFeeReminderWhatsAppUrl
} from '@/lib/whatsapp';
import { CourtApplicationGenerator } from '@/components/CourtApplicationGenerator';
import {
  ArrowLeft,
  CalendarPlus,
  FileUp,
  Download,
  Trash2,
  IndianRupee,
  Phone,
  Clock,
  FileText,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  Landmark,
  User,
  Users,
  Paperclip,
  Plus,
  StickyNote,
  Pencil,
  Send,
  X
} from 'lucide-react';

interface HearingEntry {
  _id: string;
  date: string;
  stage: string;
  proceedings: string;
  judgeRemarks?: string;
  pendingWork?: string;
  nextDate?: string | null;
  feeCharged?: number;
  feePaid?: number;
  feeMode?: string;
  feeReceiptNo?: string;
}

interface CaseDetail {
  _id: string;
  caseNumber: string;
  cnr?: string;
  title: string;
  partyNames: string;
  oppositeParty: string;
  oppositeCounsel: string;
  clientPhone: string;
  client?: { _id: string; name: string; phone: string; email: string } | null;
  court: string;
  bench: string;
  judge: string;
  caseType: string;
  stage: string;
  status: string;
  priority: string;
  nextHearingDate: string | null;
  agreedFee: number;
  paidFee: number;
  notes: string;
  hearingHistory: HearingEntry[];
}

interface FeeTxn {
  _id: string;
  amount: number;
  date: string;
  paymentType?: 'Advance' | 'Appearance Fee' | 'Clerk/Typing Expense' | 'Final';
  mode: string;
  receiptNo: string;
  remarks: string;
}

interface CaseDoc {
  _id: string;
  title: string;
  category: string;
  originalName: string;
  size: number;
  createdAt: string;
}

export default function CaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { lang } = useLanguage();

  const [item, setItem] = useState<CaseDetail | null>(null);
  const [fees, setFees] = useState<FeeTxn[]>([]);
  const [docs, setDocs] = useState<CaseDoc[]>([]);
  const [draftModalOpen, setDraftModalOpen] = useState(false);
  const [editingTotalFee, setEditingTotalFee] = useState(false);
  const [totalFeeInput, setTotalFeeInput] = useState('');
  const [savingTotalFee, setSavingTotalFee] = useState(false);
  const [quickUpi, setQuickUpi] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'hearings' | 'fees' | 'docs'>('overview');
  const [showFeeForm, setShowFeeForm] = useState(false);
  const [showDocForm, setShowDocForm] = useState(false);

  // Rollover Hearing form (now includes optional hearing-wise fee!)
  const [rollForm, setRollForm] = useState({
    hearingDate: toInputDate(new Date().toISOString()),
    nextDate: '',
    stage: '',
    status: 'Active',
    proceedings: '',
    judgeRemarks: '',
    pendingWork: '',
    historicalOnly: false,
    feeCharged: '',
    feePaid: '',
    feeMode: 'UPI'
  });
  const [savingRoll, setSavingRoll] = useState(false);

  // Fee form (supports payment types & notes)
  const [feeForm, setFeeForm] = useState({
    amount: '',
    paymentType: 'Advance',
    mode: 'UPI',
    date: toInputDate(new Date().toISOString()),
    remarks: ''
  });
  const [savingFee, setSavingFee] = useState(false);

  // Document upload state
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('Pleading');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadDetail = useCallback(async () => {
    const cached = getCachedData<{
      case: CaseDetail;
      fees: FeeTxn[];
      documents: CaseDoc[];
    }>(`/cases/${id}`);
    if (cached) {
      setItem(cached.case);
      setFees(cached.fees);
      setDocs(cached.documents);
      setRollForm((prev) => ({
        ...prev,
        stage: cached.case.stage || '',
        status: cached.case.status || 'Active'
      }));
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const data = await apiFetch<{
        case: CaseDetail;
        fees: FeeTxn[];
        documents: CaseDoc[];
      }>(`/cases/${id}`);
      setItem(data.case);
      setFees(data.fees);
      setDocs(data.documents);
      setRollForm((prev) => ({
        ...prev,
        stage: data.case.stage || '',
        status: data.case.status || 'Active'
      }));
    } catch (err: any) {
      setError(err.message || 'Could not load case details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) loadDetail();
  }, [id, loadDetail]);

  const handleRollover = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!rollForm.proceedings.trim()) {
      setError('Please describe what happened at the hearing.');
      return;
    }
    setSavingRoll(true);
    try {
      const res = await apiFetch<{ receiptNo?: string | null }>(`/cases/${id}/rollover`, {
        method: 'POST',
        body: JSON.stringify({
          ...rollForm,
          feeCharged: rollForm.feeCharged !== '' ? Number(rollForm.feeCharged) : 0,
          feePaid: rollForm.feePaid !== '' ? Number(rollForm.feePaid) : 0
        })
      });
      setRollForm((p) => ({
        ...p,
        proceedings: '',
        judgeRemarks: '',
        pendingWork: '',
        nextDate: '',
        historicalOnly: false,
        feeCharged: '',
        feePaid: '',
        feeMode: 'UPI'
      }));
      const receiptNote = res?.receiptNo ? ` Fee receipt ${res.receiptNo} added to ledger.` : '';
      setNotice(
        (rollForm.historicalOnly
          ? 'Past hearing added to history.'
          : 'Hearing recorded and next date updated.') + receiptNote
      );
      loadDetail();
    } catch (err: any) {
      setError(err.message || 'Could not update hearing');
    } finally {
      setSavingRoll(false);
    }
  };

  const handleAddFee = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!feeForm.amount || Number(feeForm.amount) <= 0) {
      setError('Enter a valid positive fee amount.');
      return;
    }
    setSavingFee(true);
    try {
      await apiFetch('/fees', {
        method: 'POST',
        body: JSON.stringify({
          caseId: id,
          clientId: item?.client?._id || null,
          totalDecidedFee: item?.agreedFee || 0,
          amount: Number(feeForm.amount),
          paymentType: feeForm.paymentType,
          mode: feeForm.mode,
          date: feeForm.date,
          remarks: feeForm.remarks
        })
      });
      setFeeForm({
        amount: '',
        paymentType: 'Advance',
        mode: 'UPI',
        date: toInputDate(new Date().toISOString()),
        remarks: ''
      });
      setShowFeeForm(false);
      setNotice('Payment / expense recorded in ledger.');
      loadDetail();
    } catch (err: any) {
      setError(err.message || 'Failed to record payment');
    } finally {
      setSavingFee(false);
    }
  };

  const handleSaveTotalFee = async () => {
    const val = Number(totalFeeInput);
    if (Number.isNaN(val) || val < 0) {
      setError('Enter a valid non-negative Total Decided Fee.');
      return;
    }
    setSavingTotalFee(true);
    try {
      await apiFetch(`/cases/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ agreedFee: val })
      });
      setEditingTotalFee(false);
      setNotice('Total Decided Fee updated.');
      loadDetail();
    } catch (err: any) {
      setError(err.message || 'Could not update Total Fee');
    } finally {
      setSavingTotalFee(false);
    }
  };

  const handleDeleteFee = async (feeId: string) => {
    if (!confirm('Delete this fee entry?')) return;
    try {
      await apiFetch(`/fees/${feeId}`, { method: 'DELETE' });
      loadDetail();
    } catch (err: any) {
      setError(err.message || 'Could not delete fee entry');
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!selectedFile) {
      setError('Please choose a file to upload.');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('caseId', id);
      fd.append('title', uploadTitle.trim() || selectedFile.name);
      fd.append('category', uploadCategory);
      await apiFetch('/documents/upload', { method: 'POST', body: fd });
      setSelectedFile(null);
      setUploadTitle('');
      setNotice('Document uploaded securely.');
      loadDetail();
    } catch (err: any) {
      setError(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc: CaseDoc) => {
    try {
      const token = getToken();
      const res = await fetch(`${API_URL}/documents/${doc._id}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.originalName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || 'Could not download document');
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    if (!confirm('Delete this document permanently?')) return;
    try {
      await apiFetch(`/documents/${docId}`, { method: 'DELETE' });
      loadDetail();
    } catch (err: any) {
      setError(err.message || 'Could not delete document');
    }
  };

  const handleDeleteCase = async () => {
    if (!confirm('Delete this case and its linked documents and reminders?')) return;
    try {
      await apiFetch(`/cases/${id}`, { method: 'DELETE' });
      router.replace('/cases');
    } catch (err: any) {
      setError(err.message || 'Could not delete case');
    }
  };

  const handleDisposeCase = async () => {
    const remarks = prompt(
      'Enter disposal remarks / judgment summary:',
      'Disposed / Decreed'
    );
    if (remarks === null) return;
    try {
      await apiFetch(`/cases/${id}/dispose`, {
        method: 'POST',
        body: JSON.stringify({
          disposalDate: new Date().toISOString(),
          disposalRemarks: remarks
        })
      });
      setNotice('Case marked as Disposed.');
      loadDetail();
    } catch (err: any) {
      setError(err.message || 'Could not dispose case');
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="p-10 text-center text-[var(--text-table)] text-stone-500">Loading case brief…</div>
      </AppShell>
    );
  }

  if (!item) {
    return (
      <AppShell>
        <div className="nl-card p-8 text-center">
          <p className="text-[var(--text-table)] text-red-700 mb-4">{error || 'Case not found.'}</p>
          <Link href="/cases" className="nl-btn-outline">
            Back to Case Register
          </Link>
        </div>
      </AppShell>
    );
  }

  const paid = item.paidFee || 0;
  const caseDue = Math.max(0, (item.agreedFee || 0) - paid);
  const hearingFeeChargedTotal = (item.hearingHistory || []).reduce(
    (s, h) => s + (h.feeCharged || 0),
    0
  );
  const hearingFeePaidTotal = (item.hearingHistory || []).reduce(
    (s, h) => s + (h.feePaid || 0),
    0
  );
  const hearingFeePendingTotal = (item.hearingHistory || []).reduce(
    (s, h) => s + Math.max(0, (h.feeCharged || 0) - (h.feePaid || 0)),
    0
  );
  const due = caseDue > 0 ? caseDue : hearingFeePendingTotal;
  const phone = item.clientPhone || item.client?.phone || '';

  const latestHearing = item.hearingHistory?.[0];
  const caseWhatsAppUrl = buildWhatsAppUrl({
    phone,
    clientName: item.client?.name || item.partyNames,
    caseNumber: item.caseNumber,
    title: item.title,
    court: item.court,
    stage: item.stage,
    nextHearingDate: item.nextHearingDate,
    proceedings: latestHearing?.proceedings,
    pendingFee: due,
    pendingWork: latestHearing?.pendingWork,
    advocateName: user?.name,
    lang
  });

  const rollChargedNum = Number(rollForm.feeCharged) || 0;
  const rollPaidNum = Number(rollForm.feePaid) || 0;
  const rollPendingNow = Math.max(0, rollChargedNum - rollPaidNum);

  const caseTopBar = (
    <div className="flex items-center justify-between gap-1.5 w-full min-w-0">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <Link
          href="/cases"
          aria-label="Back to Cases"
          className="min-w-[44px] min-h-[44px] rounded-full bg-[#24375E] hover:bg-[#2F4674] border border-white/15 text-white flex items-center justify-center shrink-0 transition"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="min-w-0 leading-tight">
          <div className="text-[var(--text-table)] font-semibold text-white truncate tabular-nums leading-tight">
            {item.caseNumber}
          </div>
          {item.court && (
            <div className="text-[var(--text-small)] text-[#C9A24B] truncate leading-tight">
              {item.court}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <AppShell topBarContent={caseTopBar}>
      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-[8px] border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3 py-2 text-[var(--text-table)] text-[#B91C1C]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="mb-3 flex items-center gap-2 rounded-[8px] border border-[#15803D]/30 bg-[#15803D]/10 px-3 py-2 text-[var(--text-table)] text-[#15803D]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Compact Gradient Hero Card */}
      <div className="nl-hero-card p-3 sm:p-4 mb-2.5">
        <h1 className="text-[var(--text-heading)] sm:text-[var(--text-title)] font-semibold text-white leading-snug line-clamp-2">
          {item.title}
        </h1>

        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 border border-white/25 px-2 py-0.5 text-xs font-semibold text-white whitespace-nowrap">
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{
                backgroundColor:
                  item.status === 'Disposed'
                    ? '#4ADE80'
                    : item.status === 'Stay'
                    ? '#F87171'
                    : item.status === 'Adjourned'
                    ? '#FBBF24'
                    : '#60A5FA'
              }}
            />
            {item.status}
          </span>
          <span className="inline-flex items-center rounded-full bg-white/15 border border-white/20 px-2 py-0.5 text-xs text-white whitespace-nowrap">
            {item.stage}
          </span>
          <span className="inline-flex items-center rounded-full bg-white/15 border border-white/20 px-2 py-0.5 text-xs text-white tabular-nums whitespace-nowrap">
            {item.nextHearingDate
              ? `${item.status === 'Disposed' ? 'Last' : 'Next'}: ${new Date(
                  item.nextHearingDate
                ).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: '2-digit'
                })}`
              : 'No date'}
          </span>
        </div>

        <div className="mt-2 pt-2 border-t border-white/15 flex items-center justify-between gap-2 text-xs text-white/90">
          <span className="truncate min-w-0">
            <strong className="font-semibold text-white">
              {item.client?.name || item.partyNames || '—'}
            </strong>
            {' · '}
            <span className="font-semibold tabular-nums" style={{ color: '#C9A24B' }}>
              {due > 0 ? `Due ${formatINR(due)}` : 'Settled'}
            </span>
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDraftModalOpen(true)}
              aria-label="Draft application"
              className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-full bg-[#C9A24B] hover:bg-[#D4B365] text-[#1B2A4A] text-xs font-semibold shadow-sm transition active:scale-95 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{lang === 'hi' ? 'ड्राफ़्ट' : 'Draft'}</span>
            </button>
            {item.status !== 'Disposed' && (
              <button
                type="button"
                onClick={handleDisposeCase}
                aria-label="Mark Disposed"
                className="inline-flex items-center gap-1 min-h-[34px] px-3 rounded-full bg-[#15803D] hover:bg-[#166534] border border-white/20 text-white text-xs font-semibold shadow-sm transition active:scale-95 whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Dispose</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4 Big Circular Quick-Action Buttons */}
      <div className="grid grid-cols-4 gap-2 mb-3 px-1">
        {phone ? (
          <a href={`tel:${phone}`} className="flex flex-col items-center gap-1.5 group">
            <span className="nl-circle-action group-hover:bg-[#1B2A4A] group-hover:text-white">
              <Phone className="w-5 h-5" />
            </span>
            <span className="text-[var(--text-small)] font-normal text-[#4B5563]">Call</span>
          </a>
        ) : (
          <div className="flex flex-col items-center gap-1.5 opacity-45">
            <span className="nl-circle-action">
              <Phone className="w-5 h-5" />
            </span>
            <span className="text-[var(--text-small)] font-normal text-[#4B5563]">No Phone</span>
          </div>
        )}

        {caseWhatsAppUrl ? (
          <a
            href={caseWhatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 group"
          >
            <span className="nl-circle-action !bg-[#15803D]/10 !border-[#15803D]/30 !text-[#15803D] group-hover:!bg-[#15803D] group-hover:!text-white">
              <MessageCircle className="w-5 h-5" />
            </span>
            <span className="text-[var(--text-small)] font-normal text-[#4B5563]">WhatsApp</span>
          </a>
        ) : (
          <div className="flex flex-col items-center gap-1.5 opacity-45">
            <span className="nl-circle-action">
              <MessageCircle className="w-5 h-5" />
            </span>
            <span className="text-[var(--text-small)] font-normal text-[#4B5563]">WhatsApp</span>
          </div>
        )}

        <button
          type="button"
          onClick={() => setActiveTab('fees')}
          className="flex flex-col items-center gap-1.5 group"
        >
          <span
            className={`nl-circle-action ${
              due > 0
                ? '!border-[#B91C1C]/35 !bg-[#B91C1C]/10 !text-[#B91C1C]'
                : '!border-[#15803D]/35 !bg-[#15803D]/10 !text-[#15803D]'
            }`}
          >
            <IndianRupee className="w-5 h-5" />
          </span>
          <span className="text-[var(--text-small)] font-normal text-[#4B5563]">Fees</span>
        </button>

        <Link
          href={`/hearings/new?caseId=${item._id}`}
          className="flex flex-col items-center gap-1.5 group"
        >
          <span className="nl-circle-action !bg-[#1B2A4A] !border-[#1B2A4A] !text-[#C9A24B]">
            <CalendarPlus className="w-5 h-5" />
          </span>
          <span className="text-[var(--text-small)] font-semibold text-[#1B2A4A]">+ Hearing</span>
        </Link>
      </div>

      {/* Needs Attention Smart Card (like reference screenshot!) */}
      {item.status !== 'Disposed' && (!item.nextHearingDate || due > 0) && (
        <div className="nl-card p-4 mb-4 flex items-center justify-between gap-3 border-l-[4px] border-l-[#D97706]">
          <div className="min-w-0">
            <div className="text-[var(--text-small)] font-semibold text-[#D97706] uppercase tracking-wide">
              Needs attention
            </div>
            <div className="text-[var(--text-table)] font-semibold text-[#1F2937] mt-0.5">
              {!item.nextHearingDate
                ? 'No hearing date added yet'
                : `Fee pending: ${formatINR(due)}`}
            </div>
            <div className="text-[var(--text-small)] text-[#4B5563] mt-0.5">
              {!item.nextHearingDate
                ? 'Add the next hearing date so it appears on your Day Board.'
                : 'Record payment or send a gentle WhatsApp reminder.'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab(!item.nextHearingDate ? 'hearings' : 'fees')}
            className="nl-btn-outline shrink-0"
          >
            {!item.nextHearingDate ? 'Add date' : 'Record fee'}
          </button>
        </div>
      )}

      {/* Segmented Pill Tab Bar — Auto-fit widths so "Hearings 1" never truncates */}
      <div className="flex items-center gap-1 bg-white border border-[#DCE1EA] rounded-full p-1 mb-4 shadow-sm overflow-x-auto no-scrollbar">
        {(
          [
            { key: 'overview', label: 'Overview', count: null },
            { key: 'hearings', label: 'Hearings', count: item.hearingHistory.length },
            { key: 'fees', label: 'Fees', count: null },
            { key: 'docs', label: 'Docs', count: null }
          ] as const
        ).map(({ key, label, count }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`flex-auto min-h-[44px] px-2.5 sm:px-4 rounded-full text-[var(--text-small)] font-semibold transition inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 tabular-nums ${
                active
                  ? 'bg-[#1B2A4A] text-white shadow-sm'
                  : 'text-[#4B5563] hover:text-[#1B2A4A]'
              }`}
            >
              <span>{label}</span>
              {count !== null && count > 0 && (
                <span
                  className={`inline-flex items-center justify-center min-w-[1.25rem] h-[1.25rem] px-1 rounded-full text-[var(--text-small)] leading-none ${
                    active ? 'bg-white/20 text-white' : 'bg-[#F3F5FA] text-[#1B2A4A]'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 0: OVERVIEW — Complete At-a-Glance Case View (matches reference!) */}
      {activeTab === 'overview' && (
        <div className="space-y-4 animate-nl-step">
          {/* Case Info Card with Clean Icon Rows */}
          <section className="rounded-[24px] bg-white border border-[#E5E8EF] shadow-[0_3px_14px_rgba(27,42,74,0.05)] p-5 space-y-4">
            <div className="flex items-start gap-3.5">
              <span className="w-9 h-9 rounded-full bg-[#F3F5FA] text-[#1B2A4A] flex items-center justify-center shrink-0">
                <Landmark className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-[var(--text-small)] text-[#4B5563]">Court</div>
                <div className="text-[var(--text-body)] font-semibold text-[#1B2A4A]">
                  {item.court || '—'}
                  {item.bench ? ` · ${item.bench}` : ''}
                </div>
              </div>
            </div>

            {item.judge && (
              <div className="flex items-start gap-3.5">
                <span className="w-9 h-9 rounded-full bg-[#F3F5FA] text-[#1B2A4A] flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[var(--text-small)] text-[#4B5563]">Judge</div>
                  <div className="text-[var(--text-body)] font-semibold text-[#1F2937]">
                    {item.judge}
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-start gap-3.5">
              <span className="w-9 h-9 rounded-full bg-[#15803D]/10 text-[#15803D] flex items-center justify-center shrink-0">
                <Phone className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-[var(--text-small)] text-[#4B5563]">Client phone</div>
                {phone ? (
                  <a
                    href={`tel:${phone}`}
                    className="text-[var(--text-body)] font-semibold text-[#1B2A4A] hover:underline tabular-nums"
                  >
                    {phone}
                  </a>
                ) : (
                  <div className="text-[var(--text-table)] text-[#4B5563]">Not added</div>
                )}
              </div>
            </div>

            {(item.oppositeParty || item.oppositeCounsel) && (
              <div className="flex items-start gap-3.5">
                <span className="w-9 h-9 rounded-full bg-[#F3F5FA] text-[#1B2A4A] flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[var(--text-small)] text-[#4B5563]">Opposite party</div>
                  <div className="text-[var(--text-table)] font-semibold text-[#1F2937]">
                    {item.oppositeParty || '—'}
                  </div>
                  {item.oppositeCounsel && (
                    <div className="text-[var(--text-small)] text-[#4B5563]">
                      Counsel: {item.oppositeCounsel}
                    </div>
                  )}
                </div>
              </div>
            )}

            {item.cnr && (
              <div className="flex items-start gap-3.5">
                <span className="w-9 h-9 rounded-full bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[var(--text-small)] text-[#4B5563]">CNR Number</div>
                  <div className="text-[var(--text-table)] font-semibold text-[#1B2A4A] tabular-nums break-all">
                    {item.cnr}
                  </div>
                </div>
              </div>
            )}

            {item.notes && (
              <div className="flex items-start gap-3.5 pt-2 border-t border-[#E5E8EF]">
                <span className="w-9 h-9 rounded-full bg-[#D97706]/10 text-[#D97706] flex items-center justify-center shrink-0">
                  <StickyNote className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[var(--text-small)] text-[#4B5563]">Chamber note</div>
                  <div className="text-[var(--text-table)] text-[#1F2937] whitespace-pre-line">
                    {item.notes}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Documents Section (Clean Quick Card!) */}
          <section className="space-y-2.5">
            <h2 className="nl-section-heading px-1">Documents</h2>
            <div className="rounded-[24px] bg-white border border-[#E5E8EF] shadow-[0_3px_14px_rgba(27,42,74,0.05)] p-5 space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('docs')}
                  className="nl-btn-primary"
                >
                  <Paperclip className="w-4 h-4 text-[#C9A24B]" />
                  Add files
                </button>
              </div>
            </div>
          </section>

          {/* Fees Summary Card with Live Progress Bar! */}
          <section className="space-y-2.5">
            <h2 className="nl-section-heading px-1">Fees</h2>
            <div className="rounded-[24px] bg-white border border-[#E5E8EF] shadow-[0_3px_14px_rgba(27,42,74,0.05)] p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-[var(--text-small)] text-[#4B5563]">Received</div>
                  <div className="text-[var(--text-title)] font-semibold text-[#15803D] tabular-nums mt-0.5">
                    {formatINR(paid)}
                  </div>
                </div>
                <div>
                  <div className="text-[var(--text-small)] text-[#4B5563]">Balance</div>
                  <div
                    className={`text-[var(--text-title)] font-semibold tabular-nums mt-0.5 ${
                      due > 0 ? 'text-[#B91C1C]' : 'text-[#1B2A4A]'
                    }`}
                  >
                    {formatINR(due)}
                  </div>
                </div>
              </div>

              {/* Clean Progress Bar */}
              <div className="space-y-1.5">
                <div className="h-2.5 w-full rounded-full bg-[#E5E8EF] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#15803D] transition-all duration-300"
                    style={{
                      width: `${
                        item.agreedFee > 0
                          ? Math.min(100, Math.round((paid / item.agreedFee) * 100))
                          : paid > 0
                          ? 100
                          : 0
                      }%`
                    }}
                  />
                </div>
                <div className="text-[var(--text-small)] text-[#4B5563] tabular-nums">
                  {item.agreedFee > 0
                    ? `Agreed fee: ${formatINR(item.agreedFee)} (${Math.min(
                        100,
                        Math.round((paid / item.agreedFee) * 100)
                      )}% paid)`
                    : 'No agreed fee set yet.'}
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('fees')}
                  className="w-full min-h-[50px] rounded-full bg-[#1B2A4A] hover:bg-[#24375E] text-white text-[var(--text-body)] font-semibold shadow-sm inline-flex items-center justify-center gap-2 transition"
                >
                  <Plus className="w-5 h-5 text-[#C9A24B]" /> Record a payment
                </button>
                <Link
                  href={`/hearings/new?caseId=${item._id}`}
                  className="w-full min-h-[48px] rounded-full bg-white border border-[#DCE1EA] hover:bg-[#F3F5FA] text-[#1B2A4A] text-[var(--text-table)] font-semibold inline-flex items-center justify-center gap-2 transition"
                >
                  <CalendarPlus className="w-4 h-4" /> Schedule / Update Hearing
                </Link>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 1: HEARINGS — Ultra-Clean CTA + Date-Pill Hearing Cards (matches reference!) */}
      {activeTab === 'hearings' && (
        <div className="space-y-3.5 animate-nl-step">
          <Link
            href={`/hearings/new?caseId=${item._id}`}
            className="w-full min-h-[52px] rounded-full bg-[#1B2A4A] hover:bg-[#24375E] text-white text-[var(--text-body)] font-semibold shadow-[0_6px_18px_rgba(27,42,74,0.22)] inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <CalendarPlus className="w-5 h-5 text-[#C9A24B]" />
            Add hearing
          </Link>

          {hearingFeeChargedTotal > 0 && (
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-[18px] bg-white border border-[#E5E8EF] p-2.5 text-center shadow-sm">
                <div className="text-[var(--text-small)] text-[#4B5563]">Fee</div>
                <div className="text-[var(--text-table)] font-semibold text-[#1B2A4A] tabular-nums">
                  {formatINR(hearingFeeChargedTotal)}
                </div>
              </div>
              <div className="rounded-[18px] bg-[#15803D]/[0.06] border border-[#15803D]/25 p-2.5 text-center">
                <div className="text-[var(--text-small)] text-[#15803D]">Paid</div>
                <div className="text-[var(--text-table)] font-semibold text-[#15803D] tabular-nums">
                  {formatINR(hearingFeePaidTotal)}
                </div>
              </div>
              <div className="rounded-[18px] bg-[#B91C1C]/[0.06] border border-[#B91C1C]/25 p-2.5 text-center">
                <div className="text-[var(--text-small)] text-[#B91C1C]">Pending</div>
                <div className="text-[var(--text-table)] font-semibold text-[#B91C1C] tabular-nums">
                  {formatINR(hearingFeePendingTotal)}
                </div>
              </div>
            </div>
          )}

          {item.hearingHistory.length === 0 ? (
            <div className="py-10 text-center text-[var(--text-table)] text-[#4B5563]">
              No hearings recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {item.hearingHistory.map((h) => {
                const d = new Date(h.date);
                const dayNum = Number.isNaN(d.getTime()) ? '—' : String(d.getDate()).padStart(2, '0');
                const monShort = Number.isNaN(d.getTime())
                  ? ''
                  : d.toLocaleDateString('en-IN', { month: 'short' }).toLowerCase();
                const isTodayHearing =
                  !Number.isNaN(d.getTime()) && d.toDateString() === new Date().toDateString();
                const hCharged = h.feeCharged || 0;
                const hPaid = h.feePaid || 0;
                const hPending = Math.max(0, hCharged - hPaid);
                const hWaUrl = buildWhatsAppUrl({
                  phone,
                  clientName: item.client?.name || item.partyNames,
                  caseNumber: item.caseNumber,
                  title: item.title,
                  court: item.court,
                  stage: h.stage || item.stage,
                  nextHearingDate: h.nextDate || item.nextHearingDate,
                  proceedings: h.proceedings,
                  pendingFee: hPending > 0 ? hPending : due,
                  pendingWork: h.pendingWork,
                  advocateName: user?.name,
                  lang
                });
                return (
                  <div
                    key={h._id}
                    className="rounded-[24px] bg-white border border-[#E5E8EF] shadow-[0_3px_12px_rgba(27,42,74,0.05)] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-[52px] h-[52px] rounded-[16px] bg-[#2563EB]/10 border border-[#2563EB]/25 flex flex-col items-center justify-center shrink-0 tabular-nums leading-tight">
                        <span className="text-[var(--text-body)] font-semibold text-[#1B2A4A]">
                          {dayNum}
                        </span>
                        <span className="text-[var(--text-small)] font-normal text-[#2563EB]">
                          {monShort}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-[var(--text-body)] text-[#1B2A4A] truncate">
                          {h.stage || 'Hearing'}
                        </div>
                        <div className="text-[var(--text-small)] text-[#4B5563] truncate">
                          {h.nextDate ? `Next: ${formatDate(h.nextDate)}` : formatDate(h.date)}
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[var(--text-small)] font-semibold border shrink-0 ${
                          hPending > 0
                            ? 'bg-[#B91C1C]/10 border-[#B91C1C]/25 text-[#B91C1C]'
                            : isTodayHearing
                            ? 'bg-[#2563EB]/10 border-[#2563EB]/25 text-[#2563EB]'
                            : 'bg-[#15803D]/10 border-[#15803D]/25 text-[#15803D]'
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{
                            backgroundColor:
                              hPending > 0 ? '#B91C1C' : isTodayHearing ? '#2563EB' : '#15803D'
                          }}
                        />
                        {hPending > 0
                          ? `Due ${formatINR(hPending)}`
                          : isTodayHearing
                          ? 'Today'
                          : 'Done'}
                      </span>
                    </div>

                    {h.proceedings && (
                      <p className="text-[var(--text-table)] text-[#4B5563] leading-snug pl-1">
                        {h.proceedings}
                      </p>
                    )}

                    {(h.pendingWork || hWaUrl) && (
                      <div className="flex items-center justify-between gap-2 pt-0.5 pl-1">
                        <span className="text-[var(--text-small)] text-[#D97706] truncate">
                          {h.pendingWork ? `To-Do: ${h.pendingWork}` : ''}
                        </span>
                        {hWaUrl && (
                          <a
                            href={hWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#15803D] text-white px-3 min-h-[36px] text-[var(--text-small)] font-semibold shrink-0"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FEES — Case-Wise Fee Ledger + WhatsApp Receipt & UPI Reminder */}
      {activeTab === 'fees' && (() => {
        const effectiveUpi = (quickUpi || user?.upiId || '').trim();
        const reminderUrl =
          due > 0
            ? buildFeeReminderWhatsAppUrl({
                phone,
                clientName: item.client?.name || item.partyNames,
                caseNumber: item.caseNumber,
                totalFee: item.agreedFee || 0,
                totalPaid: paid,
                pendingBalance: due,
                advocateName: user?.name,
                upiId: effectiveUpi
              })
            : null;

        return (
          <div className="space-y-3.5 animate-nl-step">
            {/* Case Financial Summary Card: Total Fee | Total Paid | Pending Balance */}
            <div className="rounded-[22px] bg-white border border-[#DCE1EA] shadow-sm p-4 space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-[16px] bg-[#F8F9FC] border border-[#E5E8EF] p-3 text-center">
                  <div className="text-[11px] sm:text-xs text-[#4B5563] flex items-center justify-center gap-1">
                    <span>Total Fee</span>
                    <button
                      type="button"
                      onClick={() => {
                        setTotalFeeInput(String(item.agreedFee || 0));
                        setEditingTotalFee((v) => !v);
                      }}
                      title="Edit Total Decided Fee"
                      className="text-[#1B2A4A] hover:opacity-70"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="text-sm sm:text-base font-semibold text-[#1B2A4A] tabular-nums mt-0.5">
                    {formatINR(item.agreedFee)}
                  </div>
                </div>
                <div className="rounded-[16px] bg-[#15803D]/[0.06] border border-[#15803D]/25 p-3 text-center">
                  <div className="text-[11px] sm:text-xs text-[#15803D]">Total Paid</div>
                  <div className="text-sm sm:text-base font-semibold text-[#15803D] tabular-nums mt-0.5">
                    {formatINR(item.paidFee)}
                  </div>
                </div>
                <div className="rounded-[16px] bg-[#B91C1C]/[0.06] border border-[#B91C1C]/25 p-3 text-center">
                  <div className="text-[11px] sm:text-xs text-[#B91C1C]">Pending Balance</div>
                  <div className="text-sm sm:text-base font-semibold text-[#B91C1C] tabular-nums mt-0.5">
                    {formatINR(due)}
                  </div>
                </div>
              </div>

              {editingTotalFee && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={totalFeeInput}
                    onChange={(e) => setTotalFeeInput(e.target.value)}
                    placeholder="Enter Total Decided Fee (₹)"
                    className="nl-input tabular-nums flex-1"
                  />
                  <button
                    type="button"
                    onClick={handleSaveTotalFee}
                    disabled={savingTotalFee}
                    className="nl-btn-primary !min-h-[42px] !px-4 !text-xs shrink-0"
                  >
                    {savingTotalFee ? 'Saving…' : 'Save'}
                  </button>
                </div>
              )}

              {/* 1-Click Send Fee Reminder with UPI ID */}
              {due > 0 && (
                <div className="pt-2 border-t border-[#E5E8EF] flex flex-col sm:flex-row sm:items-center gap-2">
                  {!user?.upiId && (
                    <input
                      type="text"
                      value={quickUpi}
                      onChange={(e) => setQuickUpi(e.target.value)}
                      placeholder="Optional UPI ID (e.g. adv@okaxis)"
                      className="nl-input !min-h-[40px] !py-1.5 text-xs flex-1"
                    />
                  )}
                  {reminderUrl ? (
                    <a
                      href={reminderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-xs sm:text-sm font-semibold shadow-sm transition whitespace-nowrap"
                    >
                      <Send className="w-4 h-4" />
                      <span>
                        {effectiveUpi
                          ? 'Send Fee Reminder (with UPI)'
                          : 'Send Fee Reminder'}
                      </span>
                    </a>
                  ) : (
                    <span className="text-xs text-[#4B5563]">
                      Add client phone number to send WhatsApp fee reminder.
                    </span>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowFeeForm((v) => !v)}
              className="nl-btn-primary w-full !min-h-[50px]"
            >
              <Plus className="w-5 h-5" style={{ color: '#C9A24B' }} />
              <span>{showFeeForm ? 'Close Form' : '+ Add Payment / Expense'}</span>
            </button>

            {showFeeForm && (
              <div className="nl-card p-4 animate-nl-expand">
                <form onSubmit={handleAddFee} className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="nl-label">Amount (₹)</label>
                      <input
                        type="number"
                        min="1"
                        inputMode="numeric"
                        required
                        value={feeForm.amount}
                        onChange={(e) => setFeeForm({ ...feeForm, amount: e.target.value })}
                        placeholder="e.g. 5000"
                        className="nl-input tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="nl-label">Payment Mode</label>
                      <CustomSelect
                        label="Payment Mode"
                        value={feeForm.mode}
                        onChange={(val) => setFeeForm({ ...feeForm, mode: val })}
                        options={['UPI', 'Cash', 'Bank']}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="nl-label">Payment Type</label>
                      <CustomSelect
                        label="Payment Type"
                        value={feeForm.paymentType}
                        onChange={(val) => setFeeForm({ ...feeForm, paymentType: val })}
                        options={[
                          'Advance',
                          'Appearance Fee',
                          'Clerk/Typing Expense',
                          'Final'
                        ]}
                      />
                    </div>
                    <div>
                      <label className="nl-label">Date</label>
                      <input
                        type="date"
                        value={feeForm.date}
                        onChange={(e) => setFeeForm({ ...feeForm, date: e.target.value })}
                        className="nl-input tabular-nums"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="nl-label">Notes</label>
                    <input
                      type="text"
                      value={feeForm.remarks}
                      onChange={(e) => setFeeForm({ ...feeForm, remarks: e.target.value })}
                      placeholder="e.g. Bail appearance / clerk & typing charges"
                      className="nl-input"
                    />
                  </div>
                  <button type="submit" disabled={savingFee} className="nl-btn-primary w-full">
                    {savingFee ? 'Recording…' : 'Save Entry'}
                  </button>
                </form>
              </div>
            )}

            {fees.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#4B5563]">
                No payments or expenses recorded yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {fees.map((f) => {
                  const receiptWaUrl = buildFeeReceiptWhatsAppUrl({
                    phone,
                    clientName: item.client?.name || item.partyNames,
                    caseNumber: item.caseNumber,
                    amount: f.amount,
                    paymentMode: f.mode,
                    totalPaid: paid,
                    pendingBalance: due,
                    advocateName: user?.name
                  });
                  const isExpense = f.paymentType === 'Clerk/Typing Expense';
                  return (
                    <div
                      key={f._id}
                      className="rounded-[20px] bg-white border border-[#E5E8EF] shadow-sm px-4 py-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                                isExpense
                                  ? 'bg-[#D97706]/10 border-[#D97706]/30 text-[#D97706]'
                                  : 'bg-[#2563EB]/10 border-[#2563EB]/25 text-[#2563EB]'
                              }`}
                            >
                              {f.paymentType || 'Advance'}
                            </span>
                            <span className="font-semibold text-xs sm:text-sm text-[#1B2A4A] tabular-nums">
                              {formatDate(f.date)} · {f.mode}
                            </span>
                          </div>
                          <div className="text-xs text-[#4B5563] tabular-nums">
                            {f.receiptNo} {f.remarks && `· ${f.remarks}`}
                          </div>
                        </div>
                        <div className="font-semibold text-base text-[#15803D] tabular-nums shrink-0">
                          {formatINR(f.amount)}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F3F5FA]">
                        {receiptWaUrl ? (
                          <a
                            href={receiptWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#15803D] hover:bg-[#166534] text-white px-3.5 py-1.5 text-xs font-semibold transition"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Send Receipt on WhatsApp</span>
                          </a>
                        ) : (
                          <span className="text-[11px] text-[#4B5563]">
                            No client phone saved
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteFee(f._id)}
                          aria-label="Delete entry"
                          className="w-8 h-8 rounded-full hover:bg-[#B91C1C]/10 text-[#B91C1C] flex items-center justify-center transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* TAB 3: DOCS — Clean CTA + Collapsible Upload Form + Crisp Cards */}
      {activeTab === 'docs' && (
        <div className="space-y-3.5 animate-nl-step">
          <button
            type="button"
            onClick={() => setShowDocForm((v) => !v)}
            className="w-full min-h-[52px] rounded-full bg-[#1B2A4A] hover:bg-[#24375E] text-white text-[var(--text-body)] font-semibold shadow-[0_6px_18px_rgba(27,42,74,0.22)] inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <Paperclip className="w-5 h-5 text-[#C9A24B]" />
            {showDocForm ? 'Close form' : 'Add document'}
          </button>

          {showDocForm && (
            <div className="nl-card p-4 animate-nl-expand">
              <form onSubmit={handleUpload} className="space-y-3">
                <input
                  type="text"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder="Document title (e.g. Certified Order)"
                  className="nl-input"
                />
                <CustomSelect
                  label="Document Category"
                  value={uploadCategory}
                  onChange={setUploadCategory}
                  options={[
                    'Pleading',
                    'Order / Judgment',
                    'Evidence',
                    'Vakalatnama',
                    'Notice',
                    'Identity / KYC',
                    'Receipt',
                    'Other'
                  ]}
                />
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.webp,.xls,.xlsx"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="w-full text-[var(--text-table)] file:mr-3 file:py-2 file:px-4 file:rounded-full file:border file:border-[#DCE1EA] file:text-[var(--text-small)] file:font-semibold file:bg-[#F3F5FA] file:text-[#1B2A4A]"
                />
                <button type="submit" disabled={uploading} className="nl-btn-primary w-full">
                  <FileUp className="w-4 h-4 text-[#C9A24B]" />
                  {uploading ? 'Uploading…' : 'Upload Document'}
                </button>
              </form>
            </div>
          )}

          {docs.length === 0 ? (
            <div className="py-8 text-center text-[var(--text-table)] text-[#4B5563]">
              No documents attached to this case yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {docs.map((d) => (
                <div
                  key={d._id}
                  className="rounded-[20px] bg-white border border-[#E5E8EF] shadow-sm px-4 py-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex items-center gap-3">
                    <span className="w-10 h-10 rounded-[14px] bg-[#F3F5FA] text-[#1B2A4A] flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[var(--text-table)] font-semibold text-[#1B2A4A] truncate">
                        {d.title}
                      </div>
                      <div className="text-[var(--text-small)] text-[#4B5563] tabular-nums">
                        {d.category} · {(d.size / 1024).toFixed(1)} KB
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleDownload(d)}
                      className="min-w-[44px] min-h-[44px] rounded-full hover:bg-[#F3F5FA] text-[#1B2A4A] flex items-center justify-center"
                      title="Download"
                      aria-label="Download document"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteDoc(d._id)}
                      className="min-w-[44px] min-h-[44px] rounded-full hover:bg-[#B91C1C]/10 text-[#B91C1C] flex items-center justify-center"
                      title="Delete"
                      aria-label="Delete document"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {/* Full-Width Court Application Generator Modal */}
      {draftModalOpen && (
        <div
          className="nl-draft-modal-shell fixed inset-0 z-[95] bg-black/60 backdrop-blur-[2px] flex items-start justify-center p-2 sm:p-5 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Court Application Generator"
          onClick={() => setDraftModalOpen(false)}
        >
          <div
            className="nl-draft-modal-inner w-full max-w-6xl bg-[#F2F4F8] rounded-[24px] p-3 sm:p-5 shadow-2xl my-2 sm:my-4"
            onClick={(e) => e.stopPropagation()}
          >
            <CourtApplicationGenerator
              caseData={item}
              initialLang={lang === 'hi' ? 'hi' : 'en'}
              onClose={() => setDraftModalOpen(false)}
            />
          </div>
        </div>
      )}
    </AppShell>
  );
}
