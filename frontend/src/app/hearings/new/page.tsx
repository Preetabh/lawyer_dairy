'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { apiFetch, toInputDate } from '@/lib/api';
import {
  ArrowLeft,
  Folder,
  Calendar,
  Gavel,
  Landmark,
  Search,
  X,
  AlertCircle,
  Loader2,
  ChevronRight,
  IndianRupee
} from 'lucide-react';

interface CaseOption {
  _id: string;
  caseNumber: string;
  title: string;
  court: string;
  bench?: string;
  stage: string;
  client?: { _id: string; name: string; phone: string } | null;
  updatedAt?: string;
}

const HEARING_STATUS_OPTIONS = [
  { value: 'Upcoming', backendStatus: 'Active', dot: '#2563EB' },
  { value: 'Done', backendStatus: 'Active', dot: '#15803D' },
  { value: 'Adjourned', backendStatus: 'Adjourned', dot: '#D97706' },
  { value: 'Disposed', backendStatus: 'Disposed', dot: '#15803D' }
];

function NewHearingContent() {
  const router = useRouter();
  const params = useSearchParams();
  const preselectedId = params.get('caseId') || '';
  const { user } = useAuth();
  const { lang } = useLanguage();
  const isHi = lang === 'hi';

  const [cases, setCases] = useState<CaseOption[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState(preselectedId);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerSort, setPickerSort] = useState<'az' | 'recent'>('recent');

  const todayIso = toInputDate(new Date().toISOString());
  const [hearingDate, setHearingDate] = useState(todayIso);
  const [nextDate, setNextDate] = useState('');
  const [purpose, setPurpose] = useState('');
  const [courtRoom, setCourtRoom] = useState('');
  const [hearingStatus, setHearingStatus] = useState('Upcoming');
  const [notes, setNotes] = useState('');
  const [feeCharged, setFeeCharged] = useState('');
  const [feePaid, setFeePaid] = useState('');
  const [feeMode, setFeeMode] = useState('UPI');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ cases: CaseOption[] }>('/cases')
      .then((d) => {
        const list = d.cases || [];
        setCases(list);
        if (preselectedId) {
          const found = list.find((c) => c._id === preselectedId);
          if (found) {
            setSelectedCaseId(found._id);
            setCourtRoom(found.bench || found.court || '');
            setPurpose(found.stage || '');
          }
        }
      })
      .catch(() => {});
  }, [preselectedId]);

  const selectedCase = useMemo(
    () => cases.find((c) => c._id === selectedCaseId) || null,
    [cases, selectedCaseId]
  );

  const filteredCases = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    let list = cases.filter(
      (c) =>
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.caseNumber.toLowerCase().includes(q) ||
        (c.client?.name || '').toLowerCase().includes(q) ||
        (c.court || '').toLowerCase().includes(q)
    );
    if (pickerSort === 'az') {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    } else {
      list = [...list].sort(
        (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
      );
    }
    return list;
  }, [cases, pickerSearch, pickerSort]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedCaseId) {
      setError(isHi ? 'कृपया पहले कोई केस चुनें।' : 'Please choose a case first.');
      setPickerOpen(true);
      return;
    }

    const proceedingsText =
      notes.trim() ||
      purpose.trim() ||
      (hearingStatus === 'Upcoming'
        ? `Scheduled hearing for ${selectedCase?.stage || 'hearing'}`
        : `Hearing status: ${hearingStatus}`);

    const statusObj = HEARING_STATUS_OPTIONS.find((s) => s.value === hearingStatus);

    setSaving(true);
    try {
      await apiFetch(`/cases/${selectedCaseId}/rollover`, {
        method: 'POST',
        body: JSON.stringify({
          hearingDate,
          nextDate: nextDate || (hearingStatus === 'Upcoming' ? hearingDate : ''),
          stage: purpose.trim() || selectedCase?.stage || 'Hearing',
          proceedings: proceedingsText,
          judgeRemarks: courtRoom.trim() ? `Court/Bench: ${courtRoom.trim()}` : '',
          pendingWork: '',
          status: statusObj?.backendStatus || 'Active',
          feeCharged: feeCharged !== '' ? Number(feeCharged) : 0,
          feePaid: feePaid !== '' ? Number(feePaid) : 0,
          feeMode: Number(feePaid || 0) > 0 ? feeMode : undefined
        })
      });

      router.replace(`/cases/${selectedCaseId}`);
    } catch (err: any) {
      setError(
        err.message || (isHi ? 'सुनवाई सेव नहीं हो पाई।' : 'Could not save hearing.')
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-lang={lang} className="min-h-[100dvh] bg-[#F2F4F8] text-[#1F2937] flex flex-col">
      {/* Full-Screen Minimal Top Bar */}
      <header className="sticky top-0 z-30 bg-[#F2F4F8]/95 backdrop-blur-md border-b border-[#E5E8EF]/80 px-4 py-3 flex items-center gap-3">
        <Link
          href={selectedCaseId ? `/cases/${selectedCaseId}` : '/dashboard'}
          aria-label="Back"
          className="w-11 h-11 rounded-full bg-white border border-[#DCE1EA] text-[#1B2A4A] flex items-center justify-center shadow-sm active:scale-95 transition shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="nl-page-title leading-tight truncate">
          {isHi ? 'नई सुनवाई' : 'New hearing'}
        </h1>
      </header>

      <form
        id="full-new-hearing-form"
        onSubmit={handleSubmit}
        noValidate
        className="flex-1 w-full max-w-2xl mx-auto px-4 py-5 pb-32 space-y-4"
      >
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[16px] border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-4 py-3 text-[var(--text-table)] text-[#B91C1C]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Case Picker Pill Card (opens searchable sheet just like reference!) */}
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="w-full rounded-[24px] bg-white border border-[#DCE1EA] px-4 py-3.5 shadow-sm flex items-center gap-3.5 text-left hover:border-[#1B2A4A] transition"
        >
          <span className="w-11 h-11 rounded-full bg-[#F3F5FA] text-[#1B2A4A] flex items-center justify-center shrink-0">
            <Folder className="w-5 h-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[var(--text-small)] font-semibold text-[#4B5563]">
              {isHi ? 'केस' : 'Case'}
            </div>
            <div className="text-[var(--text-body)] font-semibold text-[#1B2A4A] truncate">
              {selectedCase
                ? `${selectedCase.title} · ${selectedCase.caseNumber}`
                : isHi
                ? 'केस चुनें'
                : 'Choose a case'}
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#4B5563] shrink-0" />
        </button>

        {/* Date & Next Date Pill Cards */}
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-[24px] bg-white border border-[#DCE1EA] px-4 py-3 shadow-sm flex items-center gap-3">
            <Calendar className="w-5 h-5 text-[#1B2A4A] shrink-0" />
            <div className="flex-1 min-w-0">
              <label className="text-[var(--text-small)] font-semibold text-[#4B5563] block">
                {isHi ? 'सुनवाई की तारीख' : 'Hearing date'}
              </label>
              <input
                type="date"
                value={hearingDate}
                onChange={(e) => setHearingDate(e.target.value)}
                className="w-full bg-transparent text-[var(--text-control)] text-[#1F2937] focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <div className="rounded-[24px] bg-white border border-[#DCE1EA] px-4 py-3 shadow-sm flex items-center gap-3">
            <Calendar className="w-5 h-5 text-[#D97706] shrink-0" />
            <div className="flex-1 min-w-0">
              <label className="text-[var(--text-small)] font-semibold text-[#4B5563] block">
                {isHi ? 'अगली तारीख (वैकल्पिक)' : 'Next date (optional)'}
              </label>
              <input
                type="date"
                value={nextDate}
                onChange={(e) => setNextDate(e.target.value)}
                className="w-full bg-transparent text-[var(--text-control)] text-[#1F2937] focus:outline-none tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Purpose / Stage */}
        <div className="rounded-[24px] bg-white border border-[#DCE1EA] px-4 py-3 shadow-sm flex items-center gap-3">
          <Gavel className="w-5 h-5 text-[#4B5563] shrink-0" />
          <input
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder={
              isHi ? 'उद्देश्य / स्टेज (बहस, गवाही, आदेश…)' : 'Purpose (arguments, evidence, judgment…)'
            }
            className="w-full bg-transparent text-[var(--text-control)] text-[#1F2937] placeholder:text-[#4B5563]/65 focus:outline-none"
          />
        </div>

        {/* Court Room */}
        <div className="rounded-[24px] bg-white border border-[#DCE1EA] px-4 py-3 shadow-sm flex items-center gap-3">
          <Landmark className="w-5 h-5 text-[#4B5563] shrink-0" />
          <input
            value={courtRoom}
            onChange={(e) => setCourtRoom(e.target.value)}
            placeholder={isHi ? 'कोर्ट रूम / बेंच' : 'Court room'}
            className="w-full bg-transparent text-[var(--text-control)] text-[#1F2937] placeholder:text-[#4B5563]/65 focus:outline-none"
          />
        </div>

        {/* Status Chips */}
        <section className="space-y-2 pt-1">
          <label className="nl-label px-1">{isHi ? 'स्थिति' : 'Status'}</label>
          <div className="flex flex-wrap gap-2">
            {HEARING_STATUS_OPTIONS.map(({ value, dot }) => {
              const active = hearingStatus === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setHearingStatus(value)}
                  className={`nl-chip ${active ? 'nl-chip-active' : ''}`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: active ? '#C9A24B' : dot }}
                  />
                  {value}
                </button>
              );
            })}
          </div>
        </section>

        {/* Outcome / Orders */}
        <div>
          <textarea
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              isHi
                ? 'सुनवाई में क्या हुआ, आदेश और अगला कदम…'
                : 'Outcome, orders and next steps'
            }
            className="w-full rounded-[22px] border border-[#DCE1EA] bg-white px-4 py-3.5 text-[var(--text-control)] text-[#1F2937] placeholder:text-[#4B5563]/65 shadow-sm focus:border-[#1B2A4A] focus:outline-none focus:ring-2 focus:ring-[#1B2A4A]/15"
          />
        </div>

        {/* Optional Hearing Fee Row */}
        <div className="rounded-[22px] bg-white border border-[#DCE1EA] p-4 shadow-sm space-y-3">
          <div className="text-[var(--text-small)] font-semibold text-[#1B2A4A] flex items-center gap-1.5">
            <IndianRupee className="w-4 h-4 text-[#15803D]" />
            {isHi ? 'इस सुनवाई की फीस (वैकल्पिक)' : 'Hearing fee (optional)'}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="number"
              min="0"
              inputMode="numeric"
              value={feeCharged}
              onChange={(e) => setFeeCharged(e.target.value)}
              placeholder={isHi ? 'चार्ज ₹' : 'Charged ₹'}
              className="nl-input tabular-nums"
            />
            <input
              type="number"
              min="0"
              inputMode="numeric"
              value={feePaid}
              onChange={(e) => setFeePaid(e.target.value)}
              placeholder={isHi ? 'मिली ₹' : 'Paid ₹'}
              className="nl-input tabular-nums"
            />
          </div>
          {Number(feePaid || 0) > 0 && (
            <div className="flex flex-wrap gap-2">
              {['UPI', 'Cash', 'Bank Transfer', 'Cheque'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setFeeMode(m)}
                  className={`nl-chip ${feeMode === m ? 'nl-chip-active' : ''}`}
                >
                  {m}
                </button>
              ))}
            </div>
          )}
        </div>
      </form>

      {/* Sticky Bottom Big Pill CTA */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-[#F2F4F8]/95 backdrop-blur-md border-t border-[#E5E8EF] px-4 py-3 pb-safe">
        <div className="max-w-2xl mx-auto">
          <button
            type="submit"
            form="full-new-hearing-form"
            disabled={saving}
            className="w-full min-h-[52px] rounded-full bg-[#1B2A4A] hover:bg-[#24375E] text-white text-[var(--text-body)] font-semibold shadow-[0_8px_20px_rgba(27,42,74,0.28)] active:scale-[0.98] disabled:opacity-60 transition inline-flex items-center justify-center gap-2"
          >
            {saving ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin text-[#C9A24B]" />
                {isHi ? 'सेव हो रहा है…' : 'Saving hearing…'}
              </>
            ) : (
              <>{isHi ? 'सुनवाई सेव करें' : 'Schedule hearing'}</>
            )}
          </button>
        </div>
      </div>

      {/* Choose a Case — Searchable Bottom Sheet (matches reference screenshot 4!) */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-end md:items-center justify-center bg-black/55 backdrop-blur-[1px] animate-nl-backdrop"
          onClick={() => setPickerOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Choose a case"
            className="w-full md:max-w-md bg-white rounded-t-[28px] md:rounded-[24px] shadow-2xl max-h-[82dvh] flex flex-col animate-nl-sheet pb-safe overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center pt-2.5 md:hidden">
              <span className="w-10 h-1 rounded-full bg-[#DCE1EA]" />
            </div>
            <div className="flex items-center justify-between px-5 pt-3 pb-2">
              <h2 className="nl-section-heading">
                {isHi ? 'केस चुनें' : 'Choose a case'}
              </h2>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close"
                className="min-w-[44px] min-h-[44px] rounded-full hover:bg-[#F3F5FA] flex items-center justify-center text-[#4B5563]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 pb-3 space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-[#4B5563] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder={isHi ? 'नाम, क्लाइंट, नंबर खोजें…' : 'Search title, client, number'}
                  className="w-full min-h-[46px] rounded-full border border-[#DCE1EA] bg-[#F8F9FC] pl-11 pr-4 text-[var(--text-control)] focus:border-[#1B2A4A] focus:outline-none"
                />
              </div>

              {/* A to Z | Last modified Segmented Toggle */}
              <div className="grid grid-cols-2 gap-1 rounded-full bg-[#F3F5FA] border border-[#DCE1EA] p-1">
                {(
                  [
                    { key: 'az', label: 'A to Z' },
                    { key: 'recent', label: 'Last modified' }
                  ] as const
                ).map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPickerSort(key)}
                    className={`min-h-[44px] rounded-full text-[var(--text-small)] font-semibold transition ${
                      pickerSort === key
                        ? 'bg-[#1B2A4A] text-white shadow-sm'
                        : 'text-[#4B5563]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-2">
              {filteredCases.length === 0 ? (
                <div className="py-8 text-center text-[var(--text-table)] text-[#4B5563]">
                  {isHi ? 'कोई केस नहीं मिला।' : 'No matching cases.'}
                </div>
              ) : (
                filteredCases.map((c) => {
                  const active = c._id === selectedCaseId;
                  return (
                    <button
                      key={c._id}
                      type="button"
                      onClick={() => {
                        setSelectedCaseId(c._id);
                        setCourtRoom(c.bench || c.court || '');
                        setPurpose(c.stage || '');
                        setPickerOpen(false);
                      }}
                      className={`w-full rounded-[18px] border p-3.5 text-left transition ${
                        active
                          ? 'bg-[#1B2A4A] border-[#1B2A4A] text-white shadow-md'
                          : 'bg-[#F8F9FC] border-[#DCE1EA] text-[#1F2937] hover:bg-[#F3F5FA]'
                      }`}
                    >
                      <div className="font-semibold text-[var(--text-table)] truncate">
                        {c.title}
                      </div>
                      <div
                        className={`text-[var(--text-small)] mt-0.5 tabular-nums truncate ${
                          active ? 'text-[#C9A24B]' : 'text-[#4B5563]'
                        }`}
                      >
                        {(c.client?.name || c.court)} · {c.caseNumber}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function NewHearingPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F2F4F8] p-8 text-[#4B5563]">Loading…</div>}>
      <NewHearingContent />
    </Suspense>
  );
}
