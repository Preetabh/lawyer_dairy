'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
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
import { buildWhatsAppUrl } from '@/lib/whatsapp';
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
  StickyNote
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

  // Fee form
  const [feeForm, setFeeForm] = useState({
    amount: '',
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
          amount: Number(feeForm.amount),
          mode: feeForm.mode,
          date: feeForm.date,
          remarks: feeForm.remarks
        })
      });
      setFeeForm({
        amount: '',
        mode: 'UPI',
        date: toInputDate(new Date().toISOString()),
        remarks: ''
      });
      setNotice('Payment recorded in ledger.');
      loadDetail();
    } catch (err: any) {
      setError(err.message || 'Failed to record payment');
    } finally {
      setSavingFee(false);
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

  return (
    <AppShell>
      {/* Minimal Top Bar — Circular Back, Dispose Pill & Circular Delete */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <Link
          href="/cases"
          aria-label="Back to Cases"
          className="w-11 h-11 rounded-full bg-white border border-[#DCE1EA] text-[#1B2A4A] flex items-center justify-center shadow-sm active:scale-95 transition"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex items-center gap-2">
          {item.status !== 'Disposed' && (
            <button
              onClick={handleDisposeCase}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#15803D]/35 bg-[#15803D]/10 px-4 min-h-[44px] text-[var(--text-small)] font-semibold text-[#15803D] hover:bg-[#15803D]/15 transition"
            >
              <CheckCircle2 className="w-4 h-4" /> Mark Disposed
            </button>
          )}
          <button
            onClick={handleDeleteCase}
            className="w-11 h-11 rounded-full border border-[#B91C1C]/30 bg-white text-[#B91C1C] flex items-center justify-center shadow-sm hover:bg-[#B91C1C]/10 transition"
            aria-label="Delete case"
            title="Delete case"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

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

      {/* Reference-Inspired Executive Gradient Hero Card */}
      <div className="nl-hero-card p-5 mb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[var(--text-title)] font-semibold text-white leading-snug">
              {item.title}
            </h1>
            <div className="text-[var(--text-table)] text-white/80 mt-0.5 tabular-nums">
              {item.caseNumber}
              {item.court ? ` · ${item.court}` : ''}
            </div>
          </div>
          {item.cnr && (
            <a
              href="https://services.ecourts.gov.in/ecourtindia_v6/"
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-3 py-1.5 text-[var(--text-small)] font-semibold text-white min-h-[44px] transition"
              title="Verify CNR on official eCourts portal"
            >
              eCourts <ExternalLink className="w-3.5 h-3.5 text-[#C9A24B]" />
            </a>
          )}
        </div>

        {/* Translucent Glass Status Pills */}
        <div className="flex flex-wrap items-center gap-2 mt-3.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/25 px-3 py-1 text-[var(--text-small)] font-semibold text-white">
            <span
              className="w-2 h-2 rounded-full"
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
          <span className="inline-flex items-center rounded-full bg-white/15 border border-white/20 px-3 py-1 text-[var(--text-small)] font-normal text-white">
            {item.stage}
          </span>
          <span className="inline-flex items-center rounded-full bg-white/15 border border-white/20 px-3 py-1 text-[var(--text-small)] font-normal text-white tabular-nums">
            {item.nextHearingDate
              ? `Next: ${new Date(item.nextHearingDate).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: '2-digit'
                })}`
              : 'No date set'}
          </span>
        </div>

        <div className="mt-3 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-[var(--text-small)] text-white/90">
          <span>
            Client:{' '}
            <strong className="font-semibold text-white">
              {item.client?.name || item.partyNames || '—'}
            </strong>
          </span>
          <span className="font-semibold tabular-nums text-[#C9A24B]">
            {due > 0 ? `Due ${formatINR(due)}` : 'Fee Settled'}
          </span>
        </div>
      </div>

      {/* 4 Big Circular Quick-Action Buttons (Exact serene UX from reference!) */}
      <div className="grid grid-cols-4 gap-2 mb-4 px-1">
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

      {/* Segmented Pill Tab Bar — Exact serene reference rhythm */}
      <div className="grid grid-cols-4 gap-1 bg-white border border-[#DCE1EA] rounded-full p-1 mb-4 shadow-sm">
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
              className={`min-h-[44px] px-1.5 rounded-full text-[var(--text-small)] font-semibold transition inline-flex items-center justify-center gap-1 truncate tabular-nums ${
                active
                  ? 'bg-[#1B2A4A] text-white shadow-sm'
                  : 'text-[#4B5563] hover:text-[#1B2A4A]'
              }`}
            >
              <span className="truncate">{label}</span>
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
                  <a
                    href="https://services.ecourts.gov.in/ecourtindia_v6/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[var(--text-table)] font-semibold text-[#2563EB] hover:underline tabular-nums"
                  >
                    {item.cnr} <ExternalLink className="w-3.5 h-3.5" />
                  </a>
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
                <button
                  type="button"
                  onClick={() => setActiveTab('docs')}
                  className="nl-btn-outline tabular-nums"
                >
                  View all ({docs.length})
                </button>
              </div>
              <p className="text-[var(--text-small)] text-[#4B5563]">
                Attach scans, orders, vakalatnama, and filings so everything for this case lives securely on Cloudinary.
              </p>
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

      {/* TAB 2: FEES — Clean CTA + Collapsible Payment Form + Crisp Rows */}
      {activeTab === 'fees' && (
        <div className="space-y-3.5 animate-nl-step">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-[20px] bg-white border border-[#E5E8EF] p-3 text-center shadow-sm">
              <div className="text-[var(--text-small)] text-[#4B5563]">Agreed</div>
              <div className="text-[var(--text-body)] font-semibold text-[#1B2A4A] tabular-nums">
                {formatINR(item.agreedFee)}
              </div>
            </div>
            <div className="rounded-[20px] bg-[#15803D]/[0.06] border border-[#15803D]/25 p-3 text-center">
              <div className="text-[var(--text-small)] text-[#15803D]">Paid</div>
              <div className="text-[var(--text-body)] font-semibold text-[#15803D] tabular-nums">
                {formatINR(item.paidFee)}
              </div>
            </div>
            <div className="rounded-[20px] bg-[#B91C1C]/[0.06] border border-[#B91C1C]/25 p-3 text-center">
              <div className="text-[var(--text-small)] text-[#B91C1C]">Due</div>
              <div className="text-[var(--text-body)] font-semibold text-[#B91C1C] tabular-nums">
                {formatINR(due)}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowFeeForm((v) => !v)}
            className="w-full min-h-[52px] rounded-full bg-[#1B2A4A] hover:bg-[#24375E] text-white text-[var(--text-body)] font-semibold shadow-[0_6px_18px_rgba(27,42,74,0.22)] inline-flex items-center justify-center gap-2 active:scale-[0.98] transition"
          >
            <Plus className="w-5 h-5 text-[#C9A24B]" />
            {showFeeForm ? 'Close form' : 'Record payment'}
          </button>

          {showFeeForm && (
            <div className="nl-card p-4 animate-nl-expand">
              <form onSubmit={handleAddFee} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="number"
                    min="1"
                    inputMode="numeric"
                    required
                    value={feeForm.amount}
                    onChange={(e) => setFeeForm({ ...feeForm, amount: e.target.value })}
                    placeholder="Amount (₹)"
                    className="nl-input tabular-nums"
                  />
                  <CustomSelect
                    label="Payment Mode"
                    value={feeForm.mode}
                    onChange={(val) => setFeeForm({ ...feeForm, mode: val })}
                    options={['UPI', 'Bank Transfer', 'Cash', 'Cheque', 'Online']}
                  />
                </div>
                <input
                  type="date"
                  value={feeForm.date}
                  onChange={(e) => setFeeForm({ ...feeForm, date: e.target.value })}
                  className="nl-input tabular-nums"
                />
                <input
                  type="text"
                  value={feeForm.remarks}
                  onChange={(e) => setFeeForm({ ...feeForm, remarks: e.target.value })}
                  placeholder="Remarks (e.g. Drafting instalment)"
                  className="nl-input"
                />
                <button type="submit" disabled={savingFee} className="nl-btn-primary w-full">
                  {savingFee ? 'Recording…' : 'Save Payment'}
                </button>
              </form>
            </div>
          )}

          {fees.length === 0 ? (
            <div className="py-8 text-center text-[var(--text-table)] text-[#4B5563]">
              No payments recorded yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {fees.map((f) => (
                <div
                  key={f._id}
                  className="rounded-[20px] bg-white border border-[#E5E8EF] shadow-sm px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--text-table)] text-[#1B2A4A] tabular-nums">
                      {formatDate(f.date)} · {f.mode}
                    </div>
                    <div className="text-[var(--text-small)] text-[#4B5563] tabular-nums truncate">
                      {f.receiptNo} {f.remarks && `· ${f.remarks}`}
                    </div>
                  </div>
                  <div className="font-semibold text-[var(--text-body)] text-[#15803D] tabular-nums shrink-0">
                    {formatINR(f.amount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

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
                  {uploading ? 'Uploading…' : 'Upload to Cloudinary'}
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
    </AppShell>
  );
}
