'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { apiFetch } from '@/lib/api';
import { CustomSelect } from '@/components/CustomSelect';
import {
  ArrowLeft,
  Folder,
  FileText,
  Landmark,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Trash2,
  Calendar,
  IndianRupee,
  Phone,
  User
} from 'lucide-react';

interface ClientOption {
  _id: string;
  name: string;
  phone: string;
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

const STATUS_OPTIONS = [
  { value: 'Active', dot: '#2563EB' },
  { value: 'Adjourned', dot: '#D97706' },
  { value: 'Stay', dot: '#B91C1C' },
  { value: 'Disposed', dot: '#15803D' }
];

const PRIORITY_OPTIONS = [
  { value: 'Normal', dot: '#2563EB' },
  { value: 'High', dot: '#D97706' },
  { value: 'Urgent', dot: '#B91C1C' }
];

export default function NewCasePage() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const { lang } = useLanguage();
  const isHi = lang === 'hi';

  const draftKey = `cr_new_case_draft_${user?.id || 'default'}`;

  const defaultForm = useMemo(
    () => ({
      title: '',
      caseNumber: '',
      caseYear: String(new Date().getFullYear()),
      cnr: '',
      caseType: 'Civil Suit',
      court: 'ASJ',
      bench: '',
      judge: '',
      stage: 'Admission',
      status: 'Active',
      priority: 'Normal',
      client: '',
      clientPhone: '',
      partyNames: '',
      oppositeParty: '',
      nextHearingDate: '',
      agreedFee: '',
      notes: ''
    }),
    []
  );

  const [form, setForm] = useState(defaultForm);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [customCourtMode, setCustomCourtMode] = useState(false);
  const [customCourtName, setCustomCourtName] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Load saved clients & restore draft
  useEffect(() => {
    apiFetch<{ clients: ClientOption[] }>('/clients')
      .then((d) => setClients(d.clients || []))
      .catch(() => {});

    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.title || parsed.caseNumber)) {
          setForm({ ...defaultForm, ...parsed });
          setHasDraft(true);
        }
      }
    } catch {
      // ignore invalid draft
    }
  }, [draftKey, defaultForm]);

  // Auto-save draft while typing
  useEffect(() => {
    const hasContent = Boolean(form.title.trim() || form.caseNumber.trim() || form.clientPhone.trim());
    if (!hasContent) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify(form));
        setHasDraft(true);
      } catch {
        // ignore storage quota errors
      }
    }, 350);
    return () => clearTimeout(t);
  }, [form, draftKey]);

  const courtOptions = useMemo(() => {
    const set = new Set([...STANDARD_COURTS, ...(user?.courts || [])]);
    return Array.from(set);
  }, [user?.courts]);

  const typeOptions = useMemo(() => {
    return user?.caseTypes?.length
      ? user.caseTypes
      : [
          'Civil Suit',
          'Criminal Trial',
          'Family / Matrimonial',
          'NI Act (Sec 138)',
          'Writ Petition',
          'Appeal',
          'Bail Application',
          'Arbitration',
          'Execution Petition'
        ];
  }, [user?.caseTypes]);

  const clearDraft = () => {
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
    setHasDraft(false);
    setForm(defaultForm);
    setCustomCourtMode(false);
    setCustomCourtName('');
    setError('');
  };

  const handleClientPick = (clientId: string) => {
    const cl = clients.find((c) => c._id === clientId);
    setForm((prev) => ({
      ...prev,
      client: clientId,
      clientPhone: cl?.phone || prev.clientPhone,
      partyNames: prev.partyNames || cl?.name || ''
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!form.title.trim()) {
      setError(isHi ? 'केस का नाम (Title) लिखना ज़रूरी है।' : 'Case title is required.');
      return;
    }

    const baseNo = form.caseNumber.trim();
    const yr = form.caseYear.trim();
    const fullCaseNumber = baseNo
      ? baseNo.includes('/') || !yr
        ? baseNo
        : `${baseNo}/${yr}`
      : `CASE-${Date.now().toString().slice(-4)}/${yr || new Date().getFullYear()}`;

    const finalCourt = customCourtMode ? customCourtName.trim() : form.court.trim();
    if (!finalCourt) {
      setError(isHi ? 'कृपया कोर्ट चुनें या लिखें।' : 'Please select or enter a court name.');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, any> = {
        caseNumber: fullCaseNumber,
        cnr: form.cnr.trim().toUpperCase(),
        title: form.title.trim(),
        caseType: form.caseType,
        court: finalCourt,
        bench: form.bench.trim(),
        judge: form.judge.trim(),
        stage: form.stage,
        status: form.status,
        priority: form.priority,
        clientPhone: form.clientPhone.trim(),
        partyNames: form.partyNames.trim(),
        oppositeParty: form.oppositeParty.trim(),
        nextHearingDate: form.nextHearingDate || null,
        agreedFee: form.agreedFee ? Number(form.agreedFee) : 0,
        notes: form.notes.trim()
      };
      if (form.client) payload.client = form.client;

      const data = await apiFetch<{ case: { _id: string } }>('/cases', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      if (customCourtMode && finalCourt && !(user?.courts || []).includes(finalCourt)) {
        try {
          await apiFetch('/auth/profile', {
            method: 'PUT',
            body: JSON.stringify({ courts: [...(user?.courts || []), finalCourt] })
          });
          await refreshUser();
        } catch {
          // non-fatal
        }
      }

      try {
        localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }

      router.replace(data?.case?._id ? `/cases/${data.case._id}` : '/cases');
    } catch (err: any) {
      setError(err.message || (isHi ? 'केस सेव नहीं हो पाया।' : 'Could not save case.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-lang={lang} className="min-h-[100dvh] bg-[#F2F4F8] text-[#1F2937] flex flex-col">
      {/* Full-Screen Minimal Top Bar */}
      <header className="sticky top-0 z-30 bg-[#F2F4F8]/95 backdrop-blur-md border-b border-[#E5E8EF]/80 px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/cases"
            aria-label="Back"
            className="w-11 h-11 rounded-full bg-white border border-[#DCE1EA] text-[#1B2A4A] flex items-center justify-center shadow-sm active:scale-95 transition shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="nl-page-title leading-tight truncate">
              {isHi ? 'नया केस' : 'New case'}
            </h1>
            {hasDraft && (
              <div className="inline-flex items-center gap-1 text-[var(--text-small)] text-[#15803D]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isHi ? 'ड्राफ़्ट सुरक्षित' : 'Draft saved'}
              </div>
            )}
          </div>
        </div>
        {hasDraft && (
          <button
            type="button"
            onClick={clearDraft}
            className="min-w-[44px] min-h-[44px] rounded-full bg-white border border-[#DCE1EA] text-[#B91C1C] flex items-center justify-center shadow-sm"
            aria-label="Clear draft"
            title="Clear draft"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </header>

      {/* Spacious Full-Screen Form */}
      <form
        id="full-new-case-form"
        onSubmit={handleSubmit}
        noValidate
        className="flex-1 w-full max-w-2xl mx-auto px-4 py-5 pb-32 space-y-5"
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

        {/* Pill Input: Case title */}
        <div className="relative">
          <Folder className="w-5 h-5 text-[#4B5563] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            autoFocus
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder={isHi ? 'केस का नाम * (जैसे: State vs Raj)' : 'Case title *'}
            className="w-full min-h-[54px] rounded-full border border-[#DCE1EA] bg-white pl-12 pr-4 text-[var(--text-control)] text-[#1F2937] placeholder:text-[#4B5563]/65 shadow-sm focus:border-[#1B2A4A] focus:outline-none focus:ring-2 focus:ring-[#1B2A4A]/15"
          />
        </div>

        {/* Pill Input: Case number | Year */}
        <div className="flex items-center min-h-[54px] rounded-full border border-[#DCE1EA] bg-white pl-4 pr-2 shadow-sm focus-within:border-[#1B2A4A] focus-within:ring-2 focus-within:ring-[#1B2A4A]/15 overflow-hidden">
          <FileText className="w-5 h-5 text-[#4B5563] shrink-0 mr-3" />
          <input
            value={form.caseNumber}
            onChange={(e) => setForm({ ...form, caseNumber: e.target.value })}
            placeholder={isHi ? 'केस नंबर (जैसे: CS 412)' : 'Case number'}
            className="w-full bg-transparent text-[var(--text-control)] text-[#1F2937] placeholder:text-[#4B5563]/65 focus:outline-none tabular-nums min-w-0"
          />
          <span className="text-[#DCE1EA] px-2 select-none">|</span>
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={form.caseYear}
            onChange={(e) =>
              setForm({ ...form, caseYear: e.target.value.replace(/\D/g, '').slice(0, 4) })
            }
            placeholder="Year"
            aria-label="Case Year"
            className="w-20 bg-transparent text-[var(--text-control)] text-[#1B2A4A] font-semibold text-center focus:outline-none tabular-nums shrink-0"
          />
        </div>

        {/* Clean In-App Dropdowns: Type & Court * */}
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="nl-label px-1">{isHi ? 'केस का प्रकार' : 'Type'}</label>
            <CustomSelect
              label={isHi ? 'केस का प्रकार' : 'Case Type'}
              searchable
              value={form.caseType}
              onChange={(val) => setForm({ ...form, caseType: val })}
              options={typeOptions}
            />
          </div>

          <div>
            <label className="nl-label px-1 flex items-center gap-1.5">
              <Landmark className="w-3.5 h-3.5" />
              {isHi ? 'कोर्ट *' : 'Court *'}
            </label>
            <CustomSelect
              label={isHi ? 'कोर्ट चुनें' : 'Select Court'}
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
                placeholder={isHi ? 'कोर्ट का नाम लिखें' : 'Enter custom court name'}
                className="nl-input mt-2"
              />
            )}
          </div>
        </div>

        {/* Clean In-App Dropdowns: Status & Priority */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="nl-label px-1">{isHi ? 'स्थिति' : 'Status'}</label>
            <CustomSelect
              label={isHi ? 'स्थिति चुनें' : 'Status'}
              value={form.status}
              onChange={(val) => setForm({ ...form, status: val })}
              options={STATUS_OPTIONS.map((o) => o.value)}
            />
          </div>

          <div>
            <label className="nl-label px-1">{isHi ? 'प्राथमिकता' : 'Priority'}</label>
            <CustomSelect
              label={isHi ? 'प्राथमिकता चुनें' : 'Priority'}
              value={form.priority}
              onChange={(val) => setForm({ ...form, priority: val })}
              options={PRIORITY_OPTIONS.map((o) => o.value)}
            />
          </div>
        </div>

        {/* Quick Hearing Date & Fee Row */}
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-[20px] bg-white border border-[#DCE1EA] px-4 py-2.5 shadow-sm">
            <label className="nl-label flex items-center gap-1.5 mb-1">
              <Calendar className="w-3.5 h-3.5" />
              {isHi ? 'अगली तारीख' : 'Next hearing date'}
            </label>
            <input
              type="date"
              value={form.nextHearingDate}
              onChange={(e) => setForm({ ...form, nextHearingDate: e.target.value })}
              className="w-full bg-transparent text-[var(--text-control)] text-[#1F2937] focus:outline-none tabular-nums"
            />
          </div>
          <div className="rounded-[20px] bg-white border border-[#DCE1EA] px-4 py-2.5 shadow-sm">
            <label className="nl-label flex items-center gap-1.5 mb-1">
              <IndianRupee className="w-3.5 h-3.5" />
              {isHi ? 'तय फीस (₹)' : 'Agreed fee (₹)'}
            </label>
            <input
              type="number"
              min="0"
              inputMode="numeric"
              value={form.agreedFee}
              onChange={(e) => setForm({ ...form, agreedFee: e.target.value })}
              placeholder="e.g. 50000"
              className="w-full bg-transparent text-[var(--text-control)] text-[#1F2937] placeholder:text-[#4B5563]/60 focus:outline-none tabular-nums"
            />
          </div>
        </div>

        {/* Expandable More Details (Client, Phone, CNR, Bench, Judge, Parties, Notes) */}
        <div className="rounded-[20px] bg-white border border-[#DCE1EA] shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            aria-expanded={showMore}
            className="w-full px-4 py-3.5 flex items-center justify-between text-[var(--text-table)] font-semibold text-[#1B2A4A]"
          >
            <span>
              {isHi
                ? 'क्लाइंट, फ़ोन, CNR व अन्य विवरण (वैकल्पिक)'
                : 'Client, phone, CNR & notes (optional)'}
            </span>
            <ChevronDown
              className={`w-5 h-5 text-[#4B5563] transition-transform duration-200 ${
                showMore ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showMore && (
            <div className="px-4 pb-4 pt-1 border-t border-[#E5E8EF] space-y-3.5 animate-nl-expand">
              {clients.length > 0 && (
                <div>
                  <label className="nl-label">
                    {isHi ? 'पुराने क्लाइंट चुनें' : 'Link saved client'}
                  </label>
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
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#4B5563] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={form.clientPhone}
                    onChange={(e) => setForm({ ...form, clientPhone: e.target.value })}
                    placeholder={isHi ? 'क्लाइंट मोबाइल नंबर' : 'Client phone'}
                    className="nl-input pl-10 tabular-nums"
                  />
                </div>
                <div className="relative">
                  <User className="w-4 h-4 text-[#4B5563] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    value={form.oppositeParty}
                    onChange={(e) => setForm({ ...form, oppositeParty: e.target.value })}
                    placeholder={isHi ? 'विपक्षी पार्टी' : 'Opposite party'}
                    className="nl-input pl-10"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="nl-label">CNR (16-char)</label>
                  <input
                    maxLength={16}
                    value={form.cnr}
                    onChange={(e) => setForm({ ...form, cnr: e.target.value.toUpperCase() })}
                    placeholder="DLHC010041202025"
                    className="nl-input uppercase tabular-nums"
                  />
                </div>
                <div>
                  <label className="nl-label">{isHi ? 'कोर्ट रूम / बेंच' : 'Court room / Bench'}</label>
                  <input
                    value={form.bench}
                    onChange={(e) => setForm({ ...form, bench: e.target.value })}
                    placeholder="e.g. Court No. 14"
                    className="nl-input"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="nl-label">{isHi ? 'जज का नाम' : 'Judge'}</label>
                  <input
                    value={form.judge}
                    onChange={(e) => setForm({ ...form, judge: e.target.value })}
                    placeholder="Hon'ble Judge…"
                    className="nl-input"
                  />
                </div>
                <div>
                  <label className="nl-label">{isHi ? 'स्टेज' : 'Stage'}</label>
                  <CustomSelect
                    label="Stage"
                    value={form.stage}
                    onChange={(val) => setForm({ ...form, stage: val })}
                    options={user?.stages || ['Admission', 'Evidence (PE)', 'Final Arguments']}
                  />
                </div>
              </div>

              <div>
                <label className="nl-label">{isHi ? 'नोट्स / निर्देश' : 'Notes'}</label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder={isHi ? 'ज़रुरी निर्देश या काग़ज़ात…' : 'Brief notes or documents to carry…'}
                  className="nl-input"
                />
              </div>
            </div>
          )}
        </div>
      </form>

      {/* Sticky Bottom Big Pill CTA (matches reference!) */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-[#F2F4F8]/95 backdrop-blur-md border-t border-[#E5E8EF] px-4 py-3 pb-safe">
        <div className="max-w-2xl mx-auto">
          <button
            type="submit"
            form="full-new-case-form"
            disabled={saving}
            className="w-full min-h-[52px] rounded-full bg-[#1B2A4A] hover:bg-[#24375E] text-white text-[var(--text-body)] font-semibold shadow-[0_8px_20px_rgba(27,42,74,0.28)] active:scale-[0.98] disabled:opacity-60 transition inline-flex items-center justify-center gap-2"
          >
            {saving ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin text-[#C9A24B]" />
                {isHi ? 'सेव हो रहा है…' : 'Adding case…'}
              </>
            ) : (
              <>{isHi ? 'केस जोड़ें' : 'Add case'}</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
