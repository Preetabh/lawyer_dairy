'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { useLanguage } from '@/context/LanguageContext';
import { API_URL, apiFetch, getToken } from '@/lib/api';
import {
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  AlertCircle,
  ArrowRight
} from 'lucide-react';

interface PreviewRow {
  rowNumber: number;
  valid: boolean;
  isDuplicate: boolean;
  errors: string[];
  warnings: string[];
  data: {
    caseNumber: string;
    cnr: string;
    title: string;
    court: string;
    nextHearingDate: string | null;
    agreedFee: number;
    lastProceedings: string;
  };
}

interface PreviewResult {
  summary: { total: number; valid: number; duplicates: number; invalid: number };
  rows: PreviewRow[];
}

export default function ImportPage() {
  const { t } = useLanguage();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState('');
  const [importedCount, setImportedCount] = useState<number | null>(null);

  const downloadTemplate = async (format: 'xlsx' | 'csv') => {
    try {
      const token = getToken();
      const res = await fetch(`${API_URL}/import/template?format=${format}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!res.ok) throw new Error('Could not download template');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nyayaledger-import-template.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || 'Template download failed');
    }
  };

  const handlePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setImportedCount(null);
    if (!file) {
      setError('Please choose an Excel (.xlsx / .xls) or CSV (.csv) file first.');
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const result = await apiFetch<PreviewResult>('/import/preview', {
        method: 'POST',
        body: fd
      });
      setPreview(result);
    } catch (err: any) {
      setError(err.message || 'Could not parse spreadsheet');
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = async () => {
    if (!preview) return;
    const validRows = preview.rows
      .filter((r) => r.valid && !r.isDuplicate)
      .map((r) => r.data);
    if (validRows.length === 0) {
      setError('There are no valid, non-duplicate rows to import.');
      return;
    }
    setCommitting(true);
    setError('');
    try {
      const res = await apiFetch<{ imported: number }>('/import/commit', {
        method: 'POST',
        body: JSON.stringify({ rows: validRows })
      });
      setImportedCount(res.imported);
      setPreview(null);
      setFile(null);
    } catch (err: any) {
      setError(err.message || 'Import failed');
    } finally {
      setCommitting(false);
    }
  };

  return (
    <AppShell>
      <div className="mb-3 sm:mb-4">
        <h1 className="nl-page-title">{t('import_title')}</h1>
        <p className="text-[var(--text-table)] sm:text-[var(--text-table)] text-[#4B5563] mt-0.5">{t('import_subtitle')}</p>
      </div>

      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-[8px] border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3 py-2.5 text-[var(--text-table)] text-[#B91C1C]">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {importedCount !== null && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#15803D]/30 bg-[#15803D]/10 px-4 py-3 text-[var(--text-table)] text-[#15803D]">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            Successfully imported {importedCount} case{importedCount === 1 ? '' : 's'}!
          </div>
          <Link href="/cases" className="inline-flex items-center gap-1 font-semibold underline">
            View Case Register <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* Step 1: Download Template */}
      <div className="nl-card p-4 sm:p-5 mb-4">
        <h2 className="nl-section-heading mb-1.5">Step 1 — Download Sample Template</h2>
        <p className="text-[var(--text-table)] sm:text-[var(--text-table)] text-[#4B5563] mb-3 break-words">
          Columns:{' '}
          <code className="text-[var(--text-small)] bg-[#F8F7F4] border border-[#E5E7EB] px-1.5 py-0.5 rounded break-all">
            caseNumber, cnr, title, partyNames, oppositeParty, clientPhone, court, stage, status, nextHearingDate, agreedFee, lastHearingDate, lastProceedings, judgeRemarks, pendingWork
          </code>
        </p>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => downloadTemplate('xlsx')} className="nl-btn-outline flex-1 sm:flex-none">
            <Download className="w-4 h-4 text-[#1B2A4A]" /> Sample Excel (.xlsx)
          </button>
          <button onClick={() => downloadTemplate('csv')} className="nl-btn-outline flex-1 sm:flex-none">
            <Download className="w-4 h-4 text-[#1B2A4A]" /> Sample CSV (.csv)
          </button>
        </div>
      </div>

      {/* Step 2: Upload & Preview */}
      <div className="nl-card p-4 sm:p-5 mb-4">
        <h2 className="nl-section-heading mb-3">Step 2 — Upload File to Preview & Validate</h2>
        <form onSubmit={handlePreview} className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="text-[var(--text-table)] w-full sm:w-auto file:mr-3 file:py-2 file:px-4 file:rounded-[8px] file:border file:border-[#E5E7EB] file:text-[var(--text-table)] file:font-semibold file:bg-[#F8F7F4] file:text-[#1B2A4A] hover:file:bg-[#E5E7EB]/60"
          />
          <button type="submit" disabled={loading} className="nl-btn-primary w-full sm:w-auto">
            <Upload className="w-4 h-4 text-[#C9A24B]" />
            {loading ? 'Checking file…' : 'Preview & Validate Rows'}
          </button>
        </form>
      </div>

      {/* Step 3: Preview */}
      {preview && (
        <div className="nl-card overflow-hidden">
          <div className="p-3.5 sm:p-4 border-b border-[#E5E7EB] bg-[#F8F7F4] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-3 text-[var(--text-table)] font-semibold tabular-nums">
              <span className="text-[#1F2937]">Total: {preview.summary.total}</span>
              <span className="text-[#15803D]">Ready: {preview.summary.valid}</span>
              <span className="text-[#D97706]">Duplicates: {preview.summary.duplicates}</span>
              <span className="text-[#B91C1C]">Errors: {preview.summary.invalid}</span>
            </div>
            <button
              onClick={handleCommit}
              disabled={committing || preview.summary.valid === 0}
              className="nl-btn-primary w-full sm:w-auto"
            >
              {committing
                ? 'Importing…'
                : `Import ${preview.summary.valid} Valid Row${preview.summary.valid === 1 ? '' : 's'}`}
            </button>
          </div>

          {/* Mobile: Stacked Row Cards */}
          <div className="md:hidden divide-y divide-[#E5E7EB]">
            {preview.rows.map((r) => (
              <div
                key={r.rowNumber}
                className={`p-3.5 space-y-1.5 ${
                  !r.valid
                    ? 'bg-[#B91C1C]/5 border-l-[3px] border-l-[#B91C1C]'
                    : r.isDuplicate
                    ? 'bg-[#D97706]/5 border-l-[3px] border-l-[#D97706]'
                    : 'bg-white border-l-[3px] border-l-[#15803D]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--text-small)] font-semibold text-[#1B2A4A] tabular-nums">
                    Row #{r.rowNumber} · {r.data.caseNumber || '—'}
                  </span>
                  {!r.valid ? (
                    <span className="text-[var(--text-small)] font-semibold text-[#B91C1C]">Error</span>
                  ) : r.isDuplicate ? (
                    <span className="text-[var(--text-small)] font-semibold text-[#D97706]">Duplicate</span>
                  ) : (
                    <span className="text-[var(--text-small)] font-semibold text-[#15803D]">Ready</span>
                  )}
                </div>
                <div className="text-[var(--text-table)] font-semibold text-[#1F2937]">
                  {r.data.title || '—'}
                </div>
                <div className="text-[var(--text-small)] text-[#4B5563]">
                  {r.data.court || '—'} ·{' '}
                  <span className="tabular-nums">{r.data.nextHearingDate || '—'}</span>
                </div>
                {r.errors.map((err, i) => (
                  <div key={i} className="text-[var(--text-small)] text-[#B91C1C] font-normal">
                    • {err}
                  </div>
                ))}
                {r.warnings.map((w, i) => (
                  <div key={i} className="text-[var(--text-small)] text-[#D97706] font-normal">
                    • {w}
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/* Desktop: Navy Header Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="nl-table text-left">
              <thead>
                <tr>
                  <th className="px-4 py-2.5 border-r">Row</th>
                  <th className="px-4 py-2.5 border-r">Status</th>
                  <th className="px-4 py-2.5 border-r">Case Number & CNR</th>
                  <th className="px-4 py-2.5 border-r">Title & Court</th>
                  <th className="px-4 py-2.5 border-r">Next Date</th>
                  <th className="px-4 py-2.5">Validation Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {preview.rows.map((r) => (
                  <tr
                    key={r.rowNumber}
                    className={
                      !r.valid
                        ? 'bg-[#B91C1C]/5'
                        : r.isDuplicate
                        ? 'bg-[#D97706]/5'
                        : 'bg-white'
                    }
                  >
                    <td className="px-4 py-2.5 tabular-nums border-r border-[#E5E7EB]">
                      {r.rowNumber}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap border-r border-[#E5E7EB]">
                      {!r.valid ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#B91C1C] text-[var(--text-small)]">
                          <XCircle className="w-3.5 h-3.5" /> Error
                        </span>
                      ) : r.isDuplicate ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#D97706] text-[var(--text-small)]">
                          <AlertTriangle className="w-3.5 h-3.5" /> Duplicate
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#15803D] text-[var(--text-small)]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums border-r border-[#E5E7EB]">
                      <div className="font-semibold text-[#1B2A4A]">{r.data.caseNumber || '—'}</div>
                      {r.data.cnr && (
                        <div className="text-[var(--text-small)] text-[#4B5563]">{r.data.cnr}</div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 border-r border-[#E5E7EB]">
                      <div className="font-normal text-[#1F2937]">{r.data.title || '—'}</div>
                      <div className="text-[var(--text-small)] text-[#4B5563]">{r.data.court || '—'}</div>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap tabular-nums border-r border-[#E5E7EB]">
                      {r.data.nextHearingDate || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-[var(--text-small)]">
                      {r.errors.map((err, i) => (
                        <div key={i} className="text-[#B91C1C] font-normal">
                          • {err}
                        </div>
                      ))}
                      {r.warnings.map((w, i) => (
                        <div key={i} className="text-[#D97706] font-normal">
                          • {w}
                        </div>
                      ))}
                      {r.errors.length === 0 && r.warnings.length === 0 && (
                        <span className="text-[#15803D] font-semibold">OK</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}
