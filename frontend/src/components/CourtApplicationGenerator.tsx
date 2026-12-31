import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  COURT_TEMPLATES,
  CORE_FIELD_DEFS,
  type CourtApplicationTemplate,
  type RenderedCourtDraft,
  type TemplateFieldDef,
  type TemplateLang,
  buildRenderedDraft,
  extractTemplatePlaceholders,
  splitCaseNumberForTemplate
} from '@/lib/courtTemplates';
import {
  Printer,
  FileText,
  X,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  CheckCircle2,
  Copy
} from 'lucide-react';

export interface GeneratorCaseData {
  _id?: string;
  caseNumber?: string;
  title?: string;
  partyNames?: string;
  oppositeParty?: string;
  court?: string;
  caseType?: string;
  nextHearingDate?: string | null;
  client?: { name?: string; phone?: string } | null;
  notes?: string;
}

interface CourtApplicationGeneratorProps {
  caseData?: GeneratorCaseData | null;
  initialLang?: TemplateLang;
  onClose?: () => void;
  embedded?: boolean;
}

function formatTodayForLang(lang: TemplateLang): string {
  return new Date().toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });
}

function extractNoteValue(notes: string, labelRegex: RegExp): string {
  if (!notes) return '';
  const m = notes.match(labelRegex);
  return m ? m[1].trim() : '';
}

function buildAutoValues(
  caseData: GeneratorCaseData | null | undefined,
  user: { name?: string; barCouncilNo?: string } | null,
  lang: TemplateLang
): Record<string, string> {
  const split = splitCaseNumberForTemplate(caseData?.caseNumber);
  const notes = caseData?.notes || '';

  // Try to derive client & opponent names cleanly if partyNames/oppositeParty missing
  let clientName = (caseData?.client?.name || caseData?.partyNames || '').trim();
  let opponentName = (caseData?.oppositeParty || '').trim();
  if ((!clientName || !opponentName) && caseData?.title) {
    const vsMatch = caseData.title.split(/\s+(?:vs\.?|v\/s\.?|versus)\s+/i);
    if (vsMatch.length === 2) {
      if (!clientName) clientName = vsMatch[0].trim();
      if (!opponentName) opponentName = vsMatch[1].trim();
    }
  }

  const acts = extractNoteValue(notes, /Act\(s\):\s*([^\n]+)/i);
  const sections = extractNoteValue(notes, /Section\(s\):\s*([^\n]+)/i);
  const underSections = [acts, sections].filter(Boolean).join(' — ');
  const ps = extractNoteValue(notes, /(?:P\.S\.|Police Station):\s*([^\n]+)/i);

  const nextDateStr = caseData?.nextHearingDate
    ? new Date(caseData.nextHearingDate).toISOString().slice(0, 10)
    : '';

  return {
    court_name: (caseData?.court || '').trim(),
    case_number: split.caseNumber,
    case_year: split.caseYear,
    client_name: clientName,
    father_name: '',
    opponent_name: opponentName,
    police_station: ps,
    under_sections: underSections,
    advocate_name: (user?.name || '').trim(),
    advocate_enrolment_no: (user?.barCouncilNo || '').trim(),
    current_date: formatTodayForLang(lang),
    next_date: nextDateStr
  };
}

function AutoTextarea({
  value,
  onChange,
  className = '',
  ariaLabel
}: {
  value: string;
  onChange: (val: string) => void;
  className?: string;
  ariaLabel: string;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={ariaLabel}
      className={`overflow-hidden resize-none bg-transparent border border-transparent hover:border-[#DCE1EA] focus:border-[#1B2A4A]/40 focus:outline-none rounded ${className}`}
    />
  );
}

export function CourtApplicationGenerator({
  caseData,
  initialLang = 'en',
  onClose,
  embedded = false
}: CourtApplicationGeneratorProps) {
  const { user } = useAuth();
  const [templateId, setTemplateId] = useState<CourtApplicationTemplate['id']>('hajiri_maafi');
  const [lang, setLang] = useState<TemplateLang>(initialLang);
  const [values, setValues] = useState<Record<string, string>>(() =>
    buildAutoValues(caseData, user, initialLang)
  );
  const [showAllFields, setShowAllFields] = useState(false);
  const [manualEdits, setManualEdits] = useState<Partial<RenderedCourtDraft>>({});
  const [copiedMsg, setCopiedMsg] = useState(false);

  const isHi = lang === 'hi';

  const activeTemplate = useMemo(
    () => COURT_TEMPLATES.find((t) => t.id === templateId) || COURT_TEMPLATES[0],
    [templateId]
  );

  // Re-sync auto-filled fields when caseData or user changes (preserve advocate's custom typed extras)
  useEffect(() => {
    const auto = buildAutoValues(caseData, user, lang);
    setValues((prev) => {
      const next: Record<string, string> = { ...prev };
      for (const [k, v] of Object.entries(auto)) {
        if (k === 'current_date' || !prev[k] || prev[k].trim() === '') {
          next[k] = v;
        }
      }
      return next;
    });
  }, [caseData, user, lang]);

  // All field definitions relevant to current template
  const usedKeys = useMemo(
    () => extractTemplatePlaceholders(activeTemplate, lang),
    [activeTemplate, lang]
  );

  const autoKeysAtStart = useMemo(() => {
    const auto = buildAutoValues(caseData, user, lang);
    return new Set(Object.entries(auto).filter(([, v]) => Boolean(v.trim())).map(([k]) => k));
  }, [caseData, user, lang]);

  const allFieldDefs: TemplateFieldDef[] = useMemo(() => {
    const map = new Map<string, TemplateFieldDef>();
    for (const f of CORE_FIELD_DEFS) map.set(f.key, f);
    for (const f of activeTemplate.extraFields) map.set(f.key, f);
    return usedKeys.map(
      (k) =>
        map.get(k) || {
          key: k,
          labelEn: k.replace(/_/g, ' '),
          labelHi: k.replace(/_/g, ' '),
          placeholderEn: `Enter ${k.replace(/_/g, ' ')}`,
          placeholderHi: `${k.replace(/_/g, ' ')} भरें`
        }
    );
  }, [activeTemplate, usedKeys]);

  // Dynamically show ONLY missing or custom (extra) fields by default
  const visibleFields = useMemo(() => {
    if (showAllFields) return allFieldDefs;
    const extraSet = new Set(activeTemplate.extraFields.map((f) => f.key));
    return allFieldDefs.filter((f) => extraSet.has(f.key) || !autoKeysAtStart.has(f.key));
  }, [allFieldDefs, showAllFields, activeTemplate, autoKeysAtStart]);

  const autoRendered = useMemo(
    () => buildRenderedDraft(activeTemplate, lang, values),
    [activeTemplate, lang, values]
  );

  const draft: RenderedCourtDraft = useMemo(
    () => ({
      courtHeader: manualEdits.courtHeader ?? autoRendered.courtHeader,
      caseMeta: manualEdits.caseMeta ?? autoRendered.caseMeta,
      partyTop: manualEdits.partyTop ?? autoRendered.partyTop,
      versusLabel: manualEdits.versusLabel ?? autoRendered.versusLabel,
      partyBottom: manualEdits.partyBottom ?? autoRendered.partyBottom,
      subject: manualEdits.subject ?? autoRendered.subject,
      body: manualEdits.body ?? autoRendered.body,
      prayer: manualEdits.prayer ?? autoRendered.prayer,
      footerLeft: manualEdits.footerLeft ?? autoRendered.footerLeft,
      footerRight: manualEdits.footerRight ?? autoRendered.footerRight
    }),
    [autoRendered, manualEdits]
  );

  const handleTemplateChange = (id: CourtApplicationTemplate['id']) => {
    setTemplateId(id);
    setManualEdits({});
  };

  const handleLangChange = (nextLang: TemplateLang) => {
    setLang(nextLang);
    setManualEdits({});
  };

  const handleResetEdits = () => {
    setManualEdits({});
    setValues(buildAutoValues(caseData, user, lang));
  };

  const handlePrintPdf = () => {
    document.body.classList.add('nl-printing-draft');
    const cleanup = () => {
      document.body.classList.remove('nl-printing-draft');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
    }, 60);
  };

  const handleCopyPlainText = async () => {
    const fullText = [
      draft.courtHeader,
      '',
      draft.caseMeta,
      '',
      draft.partyTop,
      draft.versusLabel,
      draft.partyBottom,
      '',
      draft.subject,
      '',
      draft.body,
      '',
      draft.prayer,
      '',
      `${draft.footerLeft}\n\n${draft.footerRight}`
    ].join('\n');
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const updateField = (key: string, val: string) => {
    setValues((prev) => ({ ...prev, [key]: val }));
    // Clear manual body edits when form inputs change so auto-fill stays live
    if (Object.keys(manualEdits).length > 0) {
      setManualEdits({});
    }
  };

  const updateDraftSection = (key: keyof RenderedCourtDraft, val: string) => {
    setManualEdits((prev) => ({ ...prev, [key]: val }));
  };

  const autoFilledCount = autoKeysAtStart.size;

  return (
    <div className="space-y-4">
      {/* Header Controls (hidden during print) */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#1B2A4A] text-white rounded-[20px] px-4 py-3.5 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-9 h-9 rounded-full bg-[#C9A24B]/20 flex items-center justify-center shrink-0"
            style={{ color: '#C9A24B' }}
          >
            <FileText className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h2 className="nl-modal-title truncate">
              {isHi ? 'कोर्ट ड्राफ़्ट' : 'Court Drafts'}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {/* Hindi / English Toggle */}
          <div className="inline-flex items-center rounded-full bg-[#24375E] border border-white/15 p-0.5">
            <button
              type="button"
              onClick={() => handleLangChange('en')}
              className={`min-h-[36px] px-3 rounded-full text-xs font-semibold transition ${
                lang === 'en' ? 'bg-white text-[#1B2A4A]' : 'text-white/85 hover:text-white'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => handleLangChange('hi')}
              className={`min-h-[36px] px-3 rounded-full text-xs font-semibold transition ${
                lang === 'hi' ? 'bg-white text-[#1B2A4A]' : 'text-white/85 hover:text-white'
              }`}
            >
              हिन्दी
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full bg-[#C9A24B] hover:bg-[#D4B365] text-[#1B2A4A] text-xs font-semibold shadow-sm transition whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>{isHi ? 'प्रिंट / PDF' : 'Print / PDF'}</span>
          </button>

          {onClose && !embedded && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 rounded-full hover:bg-white/10 text-white flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* 6 Compact Template Pills (hidden during print) */}
      <div className="no-print flex flex-wrap gap-2">
        {COURT_TEMPLATES.map((tpl) => {
          const active = tpl.id === templateId;
          const shortLabels: Record<string, { en: string; hi: string }> = {
            hajiri_maafi: { en: 'Hajiri Maafi', hi: 'हाज़िरी माफ़ी' },
            adjournment: { en: 'Adjournment', hi: 'तारीख़ बढ़ाना' },
            certified_copy: { en: 'Certified Copy', hi: 'नकल प्राप्ति' },
            memo_appearance: { en: 'Vakalatnama', hi: 'वकालतनामा' },
            talbana: { en: 'Talbana', hi: 'तलबाना' },
            simple_bail: { en: 'Bail', hi: 'ज़मानत' }
          };
          const label = shortLabels[tpl.id]?.[lang] || (isHi ? tpl.titleHi : tpl.titleEn);
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => handleTemplateChange(tpl.id)}
              className={`min-h-[40px] px-4 rounded-full border text-xs sm:text-sm font-semibold transition whitespace-nowrap ${
                active
                  ? 'bg-[#1B2A4A] border-[#1B2A4A] shadow-sm'
                  : 'bg-white border-[#DCE1EA] hover:border-[#1B2A4A]/50'
              }`}
              style={{ color: active ? '#FFFFFF' : '#1B2A4A' }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Two-Column Workspace: Left Smart Form | Right Editable A4 Paper Preview */}
      <div className="grid xl:grid-cols-12 gap-4 items-start">
        {/* Smart Dynamic Fields Panel (hidden during print) */}
        <div className="no-print xl:col-span-5 rounded-[20px] bg-white border border-[#DCE1EA] shadow-sm p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E8EF]">
            <div className="text-sm font-semibold text-[#1B2A4A]">
              {isHi ? 'विवरण' : 'Details'}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowAllFields((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full border border-[#DCE1EA] bg-[#F3F5FA] px-2.5 py-1 text-[11px] font-semibold text-[#1B2A4A] hover:bg-[#E8ECF4]"
              >
                <SlidersHorizontal className="w-3 h-3" />
                {showAllFields ? (isHi ? 'कम' : 'Less') : isHi ? 'सभी' : 'All'}
              </button>
              <button
                type="button"
                onClick={handleResetEdits}
                title="Reset"
                className="inline-flex items-center justify-center w-7 h-7 rounded-full border border-[#DCE1EA] bg-white text-[#4B5563] hover:text-[#1B2A4A]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {visibleFields.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#4B5563]">
              {isHi ? 'सब भर चुका है।' : 'All filled.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleFields.map((f) => (
                <div key={f.key}>
                  <label className="nl-label">
                    {isHi ? f.labelHi : f.labelEn}
                  </label>
                  {f.multiline ? (
                    <textarea
                      rows={2}
                      value={values[f.key] || ''}
                      onChange={(e) => updateField(f.key, e.target.value)}
                      placeholder={isHi ? f.placeholderHi : f.placeholderEn}
                      className="nl-input text-sm"
                    />
                  ) : (
                    <input
                      type={f.type || 'text'}
                      value={values[f.key] || ''}
                      onChange={(e) => updateField(f.key, e.target.value)}
                      placeholder={isHi ? f.placeholderHi : f.placeholderEn}
                      className="nl-input text-sm"
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 pt-2 border-t border-[#E5E8EF]">
            <button
              type="button"
              onClick={handleCopyPlainText}
              className="nl-btn-outline flex-1 !min-h-[40px] !text-xs"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedMsg ? (isHi ? 'कॉपी हो गया!' : 'Copied!') : isHi ? 'टेक्स्ट कॉपी' : 'Copy Text'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="nl-btn-primary flex-1 !min-h-[40px] !text-xs"
            >
              <Printer className="w-3.5 h-3.5" style={{ color: '#C9A24B' }} />
              <span>{isHi ? 'प्रिंट / PDF डाउनलोड' : 'Print / PDF'}</span>
            </button>
          </div>
        </div>

        {/* Authentic Indian Court Editable A4 Preview */}
        <div className="xl:col-span-7 nl-a4-print-root">
          <div
            className={`nl-a4-paper bg-white border border-[#DCE1EA] shadow-[0_8px_28px_rgba(27,42,74,0.12)] rounded-[4px] mx-auto w-full max-w-[210mm] p-6 sm:p-10 text-[#111827] ${
              isHi ? 'nl-a4-hi' : 'nl-a4-en'
            }`}
          >
            {/* Interactive On-Screen Editable Fields (Zero scrollbars, auto-height!) */}
            <div className="nl-screen-only space-y-4">
              {/* Court Header */}
              <AutoTextarea
                value={draft.courtHeader}
                onChange={(v) => updateDraftSection('courtHeader', v)}
                ariaLabel="Court header"
                className="w-full text-center font-bold uppercase tracking-wide text-[14px] sm:text-[16px] leading-snug px-1 py-0.5 text-[#111827]"
              />

              {/* Case Meta (right-aligned clean block) */}
              <div className="flex justify-end">
                <AutoTextarea
                  value={draft.caseMeta}
                  onChange={(v) => updateDraftSection('caseMeta', v)}
                  ariaLabel="Case metadata"
                  className="w-full sm:w-[70%] text-right text-[12.5px] sm:text-[13px] leading-relaxed font-semibold px-1"
                />
              </div>

              {/* Centered Case Title: Party vs Opponent */}
              <div className="py-2 space-y-1 text-center">
                <AutoTextarea
                  value={draft.partyTop}
                  onChange={(v) => updateDraftSection('partyTop', v)}
                  ariaLabel="Applicant party"
                  className="w-full text-center font-semibold text-[13.5px] sm:text-[14px] leading-snug"
                />
                <div className="font-bold italic text-[13px] tracking-wider py-0.5">
                  {draft.versusLabel}
                </div>
                <AutoTextarea
                  value={draft.partyBottom}
                  onChange={(v) => updateDraftSection('partyBottom', v)}
                  ariaLabel="Opposite party"
                  className="w-full text-center font-semibold text-[13.5px] sm:text-[14px] leading-snug"
                />
              </div>

              {/* Divider & Subject */}
              <div className="border-t border-b border-[#111827] py-2">
                <AutoTextarea
                  value={draft.subject}
                  onChange={(v) => updateDraftSection('subject', v)}
                  ariaLabel="Application subject"
                  className="w-full text-center font-bold underline underline-offset-4 text-[13px] sm:text-[14px] leading-snug"
                />
              </div>

              {/* Body Paragraphs */}
              <AutoTextarea
                value={draft.body}
                onChange={(v) => updateDraftSection('body', v)}
                ariaLabel="Application body"
                className="w-full text-[13px] sm:text-[13.5px] text-justify leading-[1.75] px-1"
              />

              {/* Prayer */}
              <AutoTextarea
                value={draft.prayer}
                onChange={(v) => updateDraftSection('prayer', v)}
                ariaLabel="Prayer block"
                className="w-full text-[13px] sm:text-[13.5px] text-justify font-semibold leading-[1.75] px-1"
              />

              {/* Bottom Signature & Date Block */}
              <div className="pt-8 flex items-end justify-between gap-6">
                <AutoTextarea
                  value={draft.footerLeft}
                  onChange={(v) => updateDraftSection('footerLeft', v)}
                  ariaLabel="Date and stamps block"
                  className="w-[46%] text-[12.5px] leading-relaxed px-1"
                />
                <AutoTextarea
                  value={draft.footerRight}
                  onChange={(v) => updateDraftSection('footerRight', v)}
                  ariaLabel="Advocate signature block"
                  className="w-[48%] text-right text-[12.5px] font-semibold leading-relaxed px-1"
                />
              </div>
            </div>

            {/* Clean Static A4 Mirror (used ONLY during Print / PDF — zero clipping!) */}
            <div className="nl-print-mirror text-black">
              <div className="text-center font-bold uppercase tracking-wide text-[15pt] mb-5">
                {draft.courtHeader}
              </div>
              <div className="flex justify-end mb-6">
                <div className="w-[62%] text-right text-[11pt] font-semibold whitespace-pre-line leading-relaxed">
                  {draft.caseMeta}
                </div>
              </div>
              <div className="my-6 text-center space-y-1.5">
                <div className="text-[12pt] font-semibold whitespace-pre-line leading-snug">
                  {draft.partyTop}
                </div>
                <div className="text-[11pt] font-bold italic py-1">{draft.versusLabel}</div>
                <div className="text-[12pt] font-semibold whitespace-pre-line leading-snug">
                  {draft.partyBottom}
                </div>
              </div>
              <div className="border-t border-b border-black py-2 my-5 text-center text-[11.5pt] font-bold underline underline-offset-4 whitespace-pre-line">
                {draft.subject}
              </div>
              <div className="space-y-3 text-[11.5pt] text-justify leading-[1.8]">
                {draft.body.split(/\n{2,}/).map((para, i) => (
                  <p key={i} className="whitespace-pre-line" style={{ textIndent: i > 0 ? '2rem' : '0' }}>
                    {para}
                  </p>
                ))}
              </div>
              <div className="mt-5 text-[11.5pt] text-justify font-semibold whitespace-pre-line leading-[1.75]">
                {draft.prayer}
              </div>
              <div className="mt-14 pt-4 flex items-end justify-between gap-8">
                <div className="w-[45%] text-[11pt] whitespace-pre-line leading-relaxed">
                  {draft.footerLeft}
                </div>
                <div className="w-[48%] text-right text-[11pt] font-semibold whitespace-pre-line leading-relaxed">
                  {draft.footerRight}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
