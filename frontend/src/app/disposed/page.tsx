'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { apiFetch, formatDate, formatINR, getCachedData } from '@/lib/api';
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  Download,
  Search,
  X,
  AlertCircle
} from 'lucide-react';

interface DisposedCase {
  _id: string;
  caseNumber: string;
  title: string;
  partyNames: string;
  oppositeParty: string;
  court: string;
  caseType: string;
  stage: string;
  status: string;
  clientPhone: string;
  client?: { _id: string; name: string; phone: string } | null;
  disposalDate?: string | null;
  disposalRemarks?: string;
  nextHearingDate?: string | null;
  agreedFee: number;
  paidFee: number;
}

export default function DisposedCasesPage() {
  const [cases, setCases] = useState<DisposedCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const loadDisposed = useCallback(async () => {
    const params = new URLSearchParams({ status: 'Disposed' });
    if (query.trim()) params.set('q', query.trim());
    const path = `/cases?${params.toString()}`;
    const cached = getCachedData<{ cases: DisposedCase[] }>(path);
    if (cached) {
      setCases(cached.cases);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const data = await apiFetch<{ cases: DisposedCase[] }>(path);
      setCases(data.cases);
    } catch (err: any) {
      setError(err.message || 'Could not load disposed records');
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadDisposed();
    }, 180);
    return () => clearTimeout(t);
  }, [loadDisposed]);

  const handleExportCsv = () => {
    const headers = [
      'S.No',
      'Case No.',
      'Title',
      'Court',
      'Client',
      'Phone',
      'Disposal Date',
      'Judgment / Remarks',
      'Agreed Fee',
      'Paid Fee',
      'Due Fee'
    ];
    const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = cases.map((c, i) => [
      i + 1,
      c.caseNumber,
      c.title,
      c.court,
      c.client?.name || c.partyNames || '',
      c.clientPhone || c.client?.phone || '',
      formatDate(c.disposalDate || c.nextHearingDate),
      c.disposalRemarks || '',
      c.agreedFee || 0,
      c.paidFee || 0,
      Math.max(0, (c.agreedFee || 0) - (c.paidFee || 0))
    ]);
    const csv = [headers, ...rows].map((r) => r.map(escape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `disposed-cases-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const disposedTopBar = searchOpen ? (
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
          placeholder="Search disposed case, client, court…"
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
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <Link
          href="/cases"
          aria-label="Back to Cases"
          className="min-w-[44px] min-h-[44px] rounded-full bg-[#24375E] hover:bg-[#2F4674] border border-white/15 text-white flex items-center justify-center shrink-0 transition"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="min-w-0 leading-tight">
          <h1 className="text-[var(--text-heading)] font-semibold text-white truncate leading-tight">
            Disposed
          </h1>
          <p className="text-[var(--text-small)] text-[#C9A24B] tabular-nums truncate leading-tight">
            {cases.length} closed record{cases.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="Search disposed cases"
          title="Search disposed cases"
          className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition ${
            query.trim()
              ? 'bg-[#C9A24B] text-[#1B2A4A]'
              : 'bg-[#24375E] hover:bg-[#2F4674] text-white border border-white/15'
          }`}
        >
          <Search className="w-[18px] h-[18px]" />
        </button>

        {cases.length > 0 && (
          <button
            type="button"
            onClick={handleExportCsv}
            aria-label="Export disposed CSV"
            title="Export disposed CSV"
            className="min-w-[44px] min-h-[44px] sm:px-3 rounded-full bg-[#24375E] hover:bg-[#2F4674] border border-white/15 text-white inline-flex items-center justify-center gap-1.5 text-[var(--text-small)] font-semibold transition"
          >
            <Download className="w-4 h-4" />
            <span className="hidden md:inline">CSV</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <AppShell topBarContent={disposedTopBar}>
      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-[14px] border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3.5 py-2.5 text-[var(--text-table)] text-[#B91C1C]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {query.trim() && (
        <div className="flex items-center gap-2 mb-2.5">
          <button
            type="button"
            onClick={() => setQuery('')}
            className="inline-flex items-center gap-1.5 min-h-[44px] rounded-full bg-[#1B2A4A] text-white px-3.5 text-[var(--text-small)] font-semibold"
          >
            <Search className="w-3.5 h-3.5 text-[#C9A24B]" />
            <span className="max-w-[180px] truncate">{query.trim()}</span>
            <X className="w-3.5 h-3.5 text-white/80" />
          </button>
        </div>
      )}

      <div className="md:bg-white md:border md:border-[#E5E8EF] md:rounded-[18px] md:shadow-sm md:overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-[var(--text-table)] text-[#4B5563] bg-white rounded-[24px] md:rounded-none border border-[#E5E8EF] md:border-0">
            Loading disposed records…
          </div>
        ) : cases.length === 0 ? (
          <div className="p-8 sm:p-10 text-center bg-white rounded-[24px] md:rounded-none border border-[#E5E8EF] md:border-0">
            <CheckCircle2 className="w-10 h-10 text-[#15803D]/50 mx-auto mb-2" />
            <h2 className="nl-card-title">No disposed records yet</h2>
            <p className="text-[var(--text-table)] text-[#4B5563] mt-1 mb-4">
              Cases you mark as Disposed will stay archived here separately from active cases.
            </p>
            <Link href="/cases" className="nl-btn-outline">
              <ArrowLeft className="w-4 h-4" /> Back to Active Cases
            </Link>
          </div>
        ) : (
          <>
            {/* Mobile: Clean Floating Green-Accented Disposed Record Cards */}
            <div className="md:hidden space-y-3">
              {cases.map((c) => {
                const due = Math.max(0, (c.agreedFee || 0) - (c.paidFee || 0));
                const closedDate = c.disposalDate || c.nextHearingDate;
                return (
                  <Link
                    key={c._id}
                    href={`/cases/${c._id}`}
                    className="block rounded-[24px] bg-white border border-[#15803D]/25 shadow-[0_4px_16px_rgba(27,42,74,0.06)] p-4 space-y-3 active:scale-[0.99] transition"
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="w-12 h-12 rounded-full flex items-center justify-center shrink-0 bg-[#15803D]/10 text-[#15803D] border-2 border-[#15803D]">
                        <CheckCircle2 className="w-5 h-5" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-[var(--text-body)] text-[#1B2A4A] leading-snug truncate">
                          {c.title}
                        </div>
                        <div className="text-[var(--text-small)] text-[#4B5563] mt-0.5 truncate tabular-nums">
                          {c.client?.name || c.court} · {c.caseNumber}
                        </div>
                      </div>
                      <span
                        aria-hidden="true"
                        className="w-11 h-11 rounded-full border border-[#DCE1EA] bg-[#F8F9FC] text-[#1B2A4A] flex items-center justify-center shrink-0"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </span>
                    </div>

                    {c.disposalRemarks && (
                      <p className="text-[var(--text-small)] text-[#4B5563] bg-[#F3F5FA] rounded-[12px] px-3 py-2 line-clamp-2">
                        {c.disposalRemarks}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E5E8EF]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 text-[var(--text-small)] font-semibold px-2.5 py-1 rounded-full border bg-[#15803D]/10 text-[#15803D] border-[#15803D]/30">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#15803D]" />
                          Disposed
                        </span>
                        {due > 0 && (
                          <span className="inline-flex items-center rounded-full bg-[#B91C1C]/10 border border-[#B91C1C]/25 text-[#B91C1C] px-2.5 py-1 text-[var(--text-small)] font-semibold tabular-nums">
                            Due {formatINR(due)}
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-[var(--text-small)] text-[#4B5563] tabular-nums shrink-0 whitespace-nowrap">
                        <CalendarIcon className="w-4 h-4" />
                        {closedDate ? formatDate(closedDate) : '—'}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* Desktop: Navy Header Disposed Archive Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="nl-table text-left">
                <thead>
                  <tr>
                    <th className="px-4 py-2.5 border-r">Case No.</th>
                    <th className="px-4 py-2.5 border-r">Title & Client</th>
                    <th className="px-4 py-2.5 border-r">Court</th>
                    <th className="px-4 py-2.5 border-r">Disposed On</th>
                    <th className="px-4 py-2.5 border-r">Judgment / Remarks</th>
                    <th className="px-4 py-2.5 border-r">Fees</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {cases.map((c) => {
                    const due = Math.max(0, (c.agreedFee || 0) - (c.paidFee || 0));
                    return (
                      <tr
                        key={c._id}
                        className="border-l-[3px] border-l-[#15803D] bg-[#15803D]/[0.025] hover:bg-[#15803D]/[0.06] transition"
                      >
                        <td className="px-4 py-3 text-[var(--text-small)] font-semibold text-[#1B2A4A] tabular-nums whitespace-nowrap border-r border-[#E5E7EB]">
                          {c.caseNumber}
                        </td>
                        <td className="px-4 py-3 border-r border-[#E5E7EB]">
                          <div className="font-semibold text-[#1F2937]">{c.title}</div>
                          <div className="text-[var(--text-small)] text-[#4B5563]">
                            {c.client?.name || c.partyNames || '—'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[var(--text-table)] text-[#1F2937] border-r border-[#E5E7EB]">
                          {c.court}
                        </td>
                        <td className="px-4 py-3 text-[var(--text-table)] font-semibold text-[#15803D] tabular-nums whitespace-nowrap border-r border-[#E5E7EB]">
                          {formatDate(c.disposalDate || c.nextHearingDate)}
                        </td>
                        <td className="px-4 py-3 text-[var(--text-small)] text-[#4B5563] max-w-xs border-r border-[#E5E7EB]">
                          {c.disposalRemarks || c.stage || '—'}
                        </td>
                        <td className="px-4 py-3 text-[var(--text-small)] tabular-nums whitespace-nowrap border-r border-[#E5E7EB]">
                          {due > 0 ? (
                            <span className="font-semibold text-[#B91C1C]">
                              Due {formatINR(due)}
                            </span>
                          ) : (
                            <span className="font-semibold text-[#15803D]">Settled</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <Link
                            href={`/cases/${c._id}`}
                            className="inline-flex items-center gap-1 rounded-[8px] bg-[#1B2A4A] hover:bg-[#24375E] px-3 py-1.5 text-[var(--text-small)] font-semibold text-white transition"
                          >
                            <span className="text-white">Open</span>
                            <ArrowUpRight className="w-3.5 h-3.5 text-[#C9A24B]" />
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
    </AppShell>
  );
}
