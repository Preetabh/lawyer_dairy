import { useEffect, useState, useCallback } from 'react';
import { AppShell } from '@/components/AppShell';
import { CustomSelect } from '@/components/CustomSelect';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, formatDate, formatINR, getCachedData, toInputDate } from '@/lib/api';
import {
  Plus,
  IndianRupee,
  Printer,
  Trash2,
  X,
  AlertCircle,
  CheckCircle2,
  Search,
  SlidersHorizontal
} from 'lucide-react';

interface FeeTxn {
  _id: string;
  amount: number;
  date: string;
  mode: string;
  receiptNo: string;
  remarks: string;
  case?: { _id: string; caseNumber: string; title: string; court: string } | null;
  client?: { _id: string; name: string; phone: string } | null;
}

interface CaseDue {
  _id: string;
  caseNumber: string;
  title: string;
  client?: { _id: string; name: string; phone: string } | null;
  agreedFee: number;
  paidFee: number;
  dueFee: number;
}

export default function FeesPage() {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<FeeTxn[]>([]);
  const [caseDues, setCaseDues] = useState<CaseDue[]>([]);
  const [allCases, setAllCases] = useState<{ _id: string; caseNumber: string; title: string }[]>([]);
  const [summary, setSummary] = useState({ totalAgreed: 0, totalCollected: 0, pending: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<FeeTxn | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Filters
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState('');
  const [feeStatusFilter, setFeeStatusFilter] = useState<'all' | 'due' | 'settled'>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const activeFilterCount =
    (modeFilter ? 1 : 0) +
    (feeStatusFilter !== 'all' ? 1 : 0) +
    (fromDate ? 1 : 0) +
    (toDate ? 1 : 0);

  const clearAllFilters = () => {
    setQuery('');
    setModeFilter('');
    setFeeStatusFilter('all');
    setFromDate('');
    setToDate('');
  };

  const qLower = query.trim().toLowerCase();

  const filteredCaseDues = caseDues.filter((c) => {
    if (feeStatusFilter === 'due' && c.dueFee <= 0) return false;
    if (feeStatusFilter === 'settled' && c.dueFee > 0) return false;
    if (qLower) {
      const hay = `${c.caseNumber} ${c.title} ${c.client?.name || ''}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });

  const filteredTransactions = transactions.filter((t) => {
    if (modeFilter && t.mode !== modeFilter) return false;
    if (fromDate) {
      const d = new Date(t.date);
      const from = new Date(fromDate + 'T00:00:00');
      if (d < from) return false;
    }
    if (toDate) {
      const d = new Date(t.date);
      const to = new Date(toDate + 'T23:59:59');
      if (d > to) return false;
    }
    if (qLower) {
      const hay = `${t.receiptNo} ${t.case?.caseNumber || ''} ${t.case?.title || ''} ${t.client?.name || ''} ${t.mode} ${t.remarks || ''}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });

  const filteredCollected = filteredTransactions.reduce((s, t) => s + (t.amount || 0), 0);

  const [form, setForm] = useState({
    caseId: '',
    amount: '',
    mode: 'UPI',
    date: toInputDate(new Date().toISOString()),
    receiptNo: '',
    remarks: ''
  });

  const loadFees = useCallback(async () => {
    const cachedFees = getCachedData<{
      transactions: FeeTxn[];
      caseDues: CaseDue[];
      summary: { totalAgreed: number; totalCollected: number; pending: number };
    }>('/fees');
    const cachedCases = getCachedData<{ cases: { _id: string; caseNumber: string; title: string }[] }>('/cases');
    if (cachedFees) {
      setTransactions(cachedFees.transactions);
      setCaseDues(cachedFees.caseDues);
      setSummary(cachedFees.summary);
      setLoading(false);
    } else {
      setLoading(true);
    }
    if (cachedCases) setAllCases(cachedCases.cases);
    setError('');
    try {
      const [feeData, casesData] = await Promise.all([
        apiFetch<{
          transactions: FeeTxn[];
          caseDues: CaseDue[];
          summary: { totalAgreed: number; totalCollected: number; pending: number };
        }>('/fees'),
        apiFetch<{ cases: { _id: string; caseNumber: string; title: string }[] }>('/cases')
      ]);
      setTransactions(feeData.transactions);
      setCaseDues(feeData.caseDues);
      setSummary(feeData.summary);
      setAllCases(casesData.cases);
    } catch (err: any) {
      setError(err.message || 'Could not load fee ledger');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFees();
  }, [loadFees]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.amount || Number(form.amount) <= 0) {
      setFormError('Enter a valid positive amount.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/fees', {
        method: 'POST',
        body: JSON.stringify({
          caseId: form.caseId || null,
          amount: Number(form.amount),
          mode: form.mode,
          date: form.date,
          receiptNo: form.receiptNo,
          remarks: form.remarks
        })
      });
      setShowModal(false);
      setForm({
        caseId: '',
        amount: '',
        mode: 'UPI',
        date: toInputDate(new Date().toISOString()),
        receiptNo: '',
        remarks: ''
      });
      loadFees();
    } catch (err: any) {
      setFormError(err.message || 'Could not save payment');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this fee payment entry?')) return;
    try {
      await apiFetch(`/fees/${id}`, { method: 'DELETE' });
      loadFees();
    } catch (err: any) {
      setError(err.message || 'Could not delete entry');
    }
  };

  return (
    <AppShell>
      {/* Receipt Print Modal (Bottom sheet on mobile) */}
      {receipt && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[1px] sm:p-4 animate-nl-backdrop">
          <div className="bg-white rounded-t-2xl sm:rounded-[8px] shadow-2xl w-full max-w-md p-5 sm:p-6 pb-safe print-full animate-nl-sheet">
            <div className="border-b-2 border-[#1B2A4A] pb-3 mb-4 flex justify-between items-start">
              <div>
                <h2 className="nl-section-heading text-[#1B2A4A]">Fee Receipt</h2>
                <div className="text-[var(--text-table)] text-[#4B5563]">{user?.name}</div>
                {user?.barCouncilNo && (
                  <div className="text-[var(--text-small)] text-[#4B5563] tabular-nums">
                    Bar Council: {user.barCouncilNo}
                  </div>
                )}
              </div>
              <div className="text-right text-[var(--text-small)] tabular-nums">
                <div className="font-semibold text-[#1B2A4A]">{receipt.receiptNo}</div>
                <div className="text-[#4B5563]">{formatDate(receipt.date)}</div>
              </div>
            </div>

            <div className="space-y-2.5 text-[var(--text-table)] mb-5">
              <div className="flex justify-between gap-2">
                <span className="text-[#4B5563]">Received From</span>
                <span className="font-semibold text-[#1F2937]">
                  {receipt.client?.name || 'Client'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#4B5563]">Case</span>
                <span className="font-normal text-[#1F2937] text-right tabular-nums">
                  {receipt.case ? `${receipt.case.caseNumber}` : 'General Retainer'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#4B5563]">Mode</span>
                <span className="font-normal text-[#1F2937]">{receipt.mode}</span>
              </div>
              {receipt.remarks && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#4B5563]">Towards</span>
                  <span className="text-[#1F2937] text-right">{receipt.remarks}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#E5E7EB] pt-3 text-[var(--text-heading)]">
                <span className="font-semibold text-[#1B2A4A]">Amount Received</span>
                <span className="font-semibold text-[#15803D] tabular-nums">
                  {formatINR(receipt.amount)}
                </span>
              </div>
            </div>

            <div className="text-[var(--text-small)] text-[#4B5563] border-t border-[#E5E7EB] pt-3 mb-4">
              {user?.chamberAddress || 'Generated via CourtRegister — Advocate Diary'}
            </div>

            <div className="no-print flex justify-end gap-2">
              <button onClick={() => setReceipt(null)} className="nl-btn-outline flex-1 sm:flex-none">
                Close
              </button>
              <button onClick={() => window.print()} className="nl-btn-primary flex-1 sm:flex-none">
                <Printer className="w-4 h-4 text-[#C9A24B]" /> Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="no-print">
        <div className="hidden sm:flex items-center justify-between gap-2 mb-3">
          <div>
            <h1 className="nl-page-title">Fee Ledger</h1>
            <p className="text-[var(--text-small)] text-[#4B5563]">
              Payments, dues & printable receipts
            </p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="hidden sm:inline-flex nl-btn-primary"
          >
            <Plus className="w-4 h-4 text-[#C9A24B]" />
            Record Payment
          </button>
        </div>

        {/* Summary Strip — compact 3-column grid (no clipping on mobile) */}
        <div className="grid grid-cols-3 gap-2 sm:gap-2.5 mb-2.5 sm:mb-3.5">
          <div className="min-w-0 bg-[#F3F5FA] border border-[#1B2A4A]/20 border-t-[3px] border-t-[#1B2A4A] rounded-[10px] p-2.5 sm:p-3.5 shadow-sm">
            <div className="text-[11px] sm:text-[var(--text-small)] font-semibold text-[#1B2A4A] truncate">Total Agreed</div>
            <div className="text-[15px] sm:text-[var(--text-title)] font-semibold text-[#1B2A4A] tabular-nums mt-0.5 truncate">
              {formatINR(summary.totalAgreed)}
            </div>
          </div>
          <div className="min-w-0 bg-[#15803D]/[0.06] border border-[#15803D]/25 border-t-[3px] border-t-[#15803D] rounded-[10px] p-2.5 sm:p-3.5 shadow-sm">
            <div className="text-[11px] sm:text-[var(--text-small)] font-semibold text-[#15803D] truncate">Collected</div>
            <div className="text-[15px] sm:text-[var(--text-title)] font-semibold text-[#15803D] tabular-nums mt-0.5 truncate">
              {formatINR(summary.totalCollected)}
            </div>
          </div>
          <div className="min-w-0 bg-[#B91C1C]/[0.06] border border-[#B91C1C]/25 border-t-[3px] border-t-[#B91C1C] rounded-[10px] p-2.5 sm:p-3.5 shadow-sm">
            <div className="text-[11px] sm:text-[var(--text-small)] font-semibold text-[#B91C1C] truncate">Pending</div>
            <div className="text-[15px] sm:text-[var(--text-title)] font-semibold text-[#B91C1C] tabular-nums mt-0.5 truncate">
              {formatINR(summary.pending)}
            </div>
          </div>
        </div>

        {/* Mobile: Single-Row Summary + Expandable Search Icon + Filter Icon */}
        <div className="sm:hidden mb-2 space-y-2">
          <div className="flex items-center justify-between gap-2 min-h-[40px]">
            {searchOpen ? (
              <div className="flex-1 flex items-center gap-1.5 bg-white border border-[#1B2A4A] rounded-[8px] px-2.5 shadow-sm ring-2 ring-[#1B2A4A]/10">
                <Search className="w-4 h-4 text-[#1B2A4A] shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search receipt, case, client…"
                  className="w-full py-2 text-[var(--text-body)] text-[#1F2937] placeholder:text-[#4B5563]/60 focus:outline-none bg-transparent min-w-0"
                />
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSearchOpen(false);
                  }}
                  aria-label="Close search"
                  className="p-1 text-[#4B5563] hover:text-[#1F2937] shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto no-scrollbar">
                <span className="text-[var(--text-table)] font-semibold text-[#4B5563] tabular-nums shrink-0">
                  {filteredTransactions.length} receipt{filteredTransactions.length === 1 ? '' : 's'}
                </span>
                {modeFilter && (
                  <button
                    type="button"
                    onClick={() => setModeFilter('')}
                    className="inline-flex items-center gap-1 rounded-full bg-[#2563EB]/10 text-[#2563EB] px-2 py-0.5 text-[var(--text-small)] font-semibold shrink-0"
                  >
                    {modeFilter} <X className="w-3 h-3" />
                  </button>
                )}
                {feeStatusFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setFeeStatusFilter('all')}
                    className="inline-flex items-center gap-1 rounded-full bg-[#B91C1C]/10 text-[#B91C1C] px-2 py-0.5 text-[var(--text-small)] font-semibold shrink-0"
                  >
                    {feeStatusFilter === 'due' ? 'Due Only' : 'Settled'} <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center gap-1.5 shrink-0">
              {!searchOpen && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(true);
                    setFilterOpen(false);
                  }}
                  aria-label="Search fees"
                  className="w-11 h-11 rounded-[8px] bg-white border border-[#E5E7EB] text-[#1B2A4A] flex items-center justify-center shadow-sm active:bg-[#F3F5FA] transition"
                >
                  <Search className="w-[18px] h-[18px]" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setFilterOpen((p) => !p)}
                aria-label="Filter fees"
                className={`relative w-11 h-11 rounded-[8px] border flex items-center justify-center shadow-sm transition ${
                  filterOpen || activeFilterCount > 0
                    ? 'bg-[#1B2A4A] border-[#1B2A4A] text-[#C9A24B]'
                    : 'bg-white border-[#E5E7EB] text-[#1B2A4A] active:bg-[#F3F5FA]'
                }`}
              >
                <SlidersHorizontal className="w-[18px] h-[18px]" />
                {activeFilterCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[1.25rem] h-[1.25rem] px-1 rounded-full bg-[#B91C1C] text-white text-[var(--text-small)] font-semibold leading-none flex items-center justify-center tabular-nums">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {filterOpen && (
            <div
              className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
              onClick={() => setFilterOpen(false)}
              role="dialog"
              aria-modal="true"
              aria-label="Filter Fees"
            >
              <div
                className="w-full max-w-[26rem] rounded-[20px] bg-white border border-[#DCE1EA] shadow-[0_20px_56px_rgba(27,42,74,0.28)] p-3.5 space-y-3 animate-nl-expand"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E8EF]">
                  <h2 className="text-[var(--text-heading)] font-semibold text-[#1B2A4A]">
                    Filter Fees
                  </h2>
                  <button
                    type="button"
                    onClick={() => setFilterOpen(false)}
                    aria-label="Close filter popup"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#4B5563] hover:bg-[#F3F5FA] hover:text-[#1B2A4A] transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="nl-label">Payment Mode</label>
                    <CustomSelect
                      label="Payment Mode"
                      value={modeFilter}
                      onChange={setModeFilter}
                      options={[
                        { value: '', label: 'All Modes' },
                        'UPI',
                        'Bank Transfer',
                        'Cash',
                        'Cheque',
                        'Online'
                      ]}
                    />
                  </div>
                  <div>
                    <label className="nl-label">Fee Status</label>
                    <CustomSelect
                      label="Fee Status"
                      value={feeStatusFilter}
                      onChange={(v) => setFeeStatusFilter(v as 'all' | 'due' | 'settled')}
                      options={[
                        { value: 'all', label: 'All Cases' },
                        { value: 'due', label: 'Pending Due' },
                        { value: 'settled', label: 'Settled' }
                      ]}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="nl-label">From Date</label>
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="nl-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="nl-label">To Date</label>
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="nl-input tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#E5E8EF]">
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="min-h-[40px] px-2 text-[var(--text-small)] font-semibold text-[#B91C1C] hover:underline"
                  >
                    Clear All
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterOpen(false)}
                    className="nl-btn-primary text-white py-2 px-5 text-[var(--text-table)] min-h-[40px]"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Desktop: Inline Search + Filter Bar */}
        <div className="hidden sm:grid nl-card p-2.5 mb-3.5 sm:grid-cols-12 sm:gap-2 items-center">
          <div className="sm:col-span-4 relative">
            <Search className="w-4 h-4 text-[#4B5563] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search receipt, case, client, remarks…"
              className="nl-input pl-9"
            />
          </div>
          <div className="sm:col-span-2">
            <CustomSelect
              label="Payment Mode"
              value={modeFilter}
              onChange={setModeFilter}
              options={[
                { value: '', label: 'All Modes' },
                'UPI',
                'Bank Transfer',
                'Cash',
                'Cheque',
                'Online'
              ]}
            />
          </div>
          <div className="sm:col-span-2">
            <CustomSelect
              label="Fee Status"
              value={feeStatusFilter}
              onChange={(v) => setFeeStatusFilter(v as 'all' | 'due' | 'settled')}
              options={[
                { value: 'all', label: 'All Statuses' },
                { value: 'due', label: 'Pending Due' },
                { value: 'settled', label: 'Settled' }
              ]}
            />
          </div>
          <div className="sm:col-span-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From date"
              title="From date"
              className="nl-input tabular-nums"
            />
          </div>
          <div className="sm:col-span-2 flex items-center gap-1.5">
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To date"
              title="To date"
              className="nl-input tabular-nums min-w-0"
            />
            {(activeFilterCount > 0 || query) && (
              <button
                type="button"
                onClick={clearAllFilters}
                title="Clear filters"
                className="p-2 rounded-[8px] border border-[#E5E7EB] text-[#B91C1C] hover:bg-[#B91C1C]/10 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="mb-3 flex items-center gap-2 rounded-[8px] border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3 py-2.5 text-[var(--text-table)] text-[#B91C1C]">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        {/* Case-wise Fee Status */}
        <div className="nl-card overflow-hidden mb-4">
          <div className="px-4 py-2.5 border-b border-[#E5E7EB] bg-white flex items-center justify-between">
            <h2 className="nl-section-heading">Case-wise Fee Status</h2>
            <span className="text-[var(--text-small)] font-semibold text-[#4B5563] tabular-nums">
              {filteredCaseDues.length} case{filteredCaseDues.length === 1 ? '' : 's'}
            </span>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden divide-y divide-[#E5E7EB]">
            {filteredCaseDues.length === 0 ? (
              <div className="p-6 text-center text-[var(--text-table)] text-[#4B5563]">
                No matching cases found.
              </div>
            ) : (
              filteredCaseDues.map((c) => {
                const isSettled = c.dueFee <= 0;
                const isPartial = c.paidFee > 0 && c.dueFee > 0;
                const cardTone = isSettled
                  ? 'border-l-[3px] border-l-[#15803D] bg-[#15803D]/[0.025]'
                  : isPartial
                  ? 'border-l-[3px] border-l-[#D97706] bg-[#D97706]/[0.03]'
                  : 'border-l-[3px] border-l-[#B91C1C] bg-[#B91C1C]/[0.03]';
                return (
                <div key={c._id} className={`p-3.5 ${cardTone}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="tabular-nums text-[var(--text-small)] font-semibold text-[#1B2A4A]">
                        {c.caseNumber}
                      </div>
                      <div className="font-semibold text-[var(--text-table)] text-[#1F2937] truncate">
                        {c.title}
                      </div>
                      <div className="text-[var(--text-small)] text-[#4B5563]">{c.client?.name || '—'}</div>
                    </div>
                    {isSettled ? (
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#15803D]/10 border border-[#15803D]/30 text-[#15803D] px-2.5 py-0.5 text-[var(--text-small)] font-semibold">
                        <CheckCircle2 className="w-3 h-3" /> Settled
                      </span>
                    ) : isPartial ? (
                      <span className="shrink-0 rounded-full bg-[#D97706]/10 border border-[#D97706]/30 text-[#D97706] px-2.5 py-0.5 text-[var(--text-small)] font-semibold tabular-nums">
                        Partial · Due {formatINR(c.dueFee)}
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-[#B91C1C]/10 border border-[#B91C1C]/30 text-[#B91C1C] px-2.5 py-0.5 text-[var(--text-small)] font-semibold tabular-nums">
                        Unpaid · {formatINR(c.dueFee)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-4 mt-2 text-[var(--text-small)] tabular-nums">
                    <span className="text-[#4B5563]">
                      Agreed: <strong className="text-[#1F2937]">{formatINR(c.agreedFee)}</strong>
                    </span>
                    <span className="text-[#15803D] font-semibold">
                      Paid: {formatINR(c.paidFee)}
                    </span>
                  </div>
                </div>
                );
              })
            )}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="nl-table text-left">
              <thead>
                <tr>
                  <th className="px-4 py-2.5 border-r">Case</th>
                  <th className="px-4 py-2.5 border-r">Client</th>
                  <th className="px-4 py-2.5 border-r text-right">Agreed</th>
                  <th className="px-4 py-2.5 border-r text-right">Paid</th>
                  <th className="px-4 py-2.5 text-right">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filteredCaseDues.map((c) => {
                  const isSettled = c.dueFee <= 0;
                  const isPartial = c.paidFee > 0 && c.dueFee > 0;
                  const rowTone = isSettled
                    ? 'border-l-[3px] border-l-[#15803D] bg-[#15803D]/[0.025] hover:bg-[#15803D]/[0.06]'
                    : isPartial
                    ? 'border-l-[3px] border-l-[#D97706] bg-[#D97706]/[0.025] hover:bg-[#D97706]/[0.06]'
                    : 'border-l-[3px] border-l-[#B91C1C] bg-[#B91C1C]/[0.025] hover:bg-[#B91C1C]/[0.06]';
                  return (
                  <tr key={c._id} className={`transition ${rowTone}`}>
                    <td className="px-4 py-2.5 border-r border-[#E5E7EB]">
                      <div className="tabular-nums text-[var(--text-small)] font-semibold text-[#1B2A4A]">
                        {c.caseNumber}
                      </div>
                      <div className="text-[var(--text-table)] text-[#4B5563]">{c.title}</div>
                    </td>
                    <td className="px-4 py-2.5 text-[var(--text-table)] text-[#1F2937] border-r border-[#E5E7EB]">
                      {c.client?.name || '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-normal border-r border-[#E5E7EB]">
                      {formatINR(c.agreedFee)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-[#15803D] border-r border-[#E5E7EB]">
                      {formatINR(c.paidFee)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-semibold">
                      {isSettled ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#15803D]/10 border border-[#15803D]/25 px-2.5 py-0.5 text-[#15803D] text-[var(--text-small)]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Settled
                        </span>
                      ) : isPartial ? (
                        <span className="inline-block rounded-full bg-[#D97706]/10 border border-[#D97706]/30 px-2.5 py-0.5 text-[#D97706] text-[var(--text-small)]">
                          Partial · {formatINR(c.dueFee)}
                        </span>
                      ) : (
                        <span className="inline-block rounded-full bg-[#B91C1C]/10 border border-[#B91C1C]/30 px-2.5 py-0.5 text-[#B91C1C] text-[var(--text-small)]">
                          Unpaid · {formatINR(c.dueFee)}
                        </span>
                      )}
                    </td>
                  </tr>
                  );
                })}
                {filteredCaseDues.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[var(--text-table)] text-[#4B5563]">
                      No matching fee agreements.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Payment Receipts */}
        <div className="nl-card overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#E5E7EB] bg-white flex items-center justify-between gap-2">
            <h2 className="nl-section-heading">
              Payment Receipts ({filteredTransactions.length})
            </h2>
            {(activeFilterCount > 0 || query) && (
              <span className="text-[var(--text-small)] font-semibold text-[#15803D] tabular-nums">
                Filtered: {formatINR(filteredCollected)}
              </span>
            )}
          </div>

          {loading ? (
            <div className="p-8 text-center text-[var(--text-table)] text-[#4B5563]">Loading ledger…</div>
          ) : filteredTransactions.length === 0 ? (
            <div className="p-10 text-center text-[var(--text-table)] text-[#4B5563]">
              <IndianRupee className="w-8 h-8 text-[#4B5563]/40 mx-auto mb-2" />
              No matching payment receipts.
            </div>
          ) : (
            <>
              {/* Mobile WhatsApp-style Payment Rows */}
              <div className="md:hidden divide-y divide-[#E5E7EB]">
                {filteredTransactions.map((t) => (
                  <div key={t._id} className="p-3.5 bg-white">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[var(--text-small)] font-semibold text-[#1B2A4A] tabular-nums">
                          {t.receiptNo} · {formatDate(t.date)}
                        </div>
                        <div className="font-semibold text-[var(--text-table)] text-[#1F2937] truncate mt-0.5">
                          {t.case?.caseNumber || 'General Retainer'}
                        </div>
                        <div className="text-[var(--text-small)] text-[#4B5563] truncate">
                          {t.client?.name || '—'} · {t.mode}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-semibold text-[var(--text-body)] text-[#15803D] tabular-nums">
                          {formatINR(t.amount)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-2.5">
                      <button
                        onClick={() => setReceipt(t)}
                        className="nl-btn-outline flex-1 py-1.5 text-[var(--text-table)]"
                      >
                        <Printer className="w-3.5 h-3.5 text-[#1B2A4A]" /> View / Print Receipt
                      </button>
                      <button
                        onClick={() => handleDelete(t._id)}
                        className="p-2 rounded-[8px] border border-[#E5E7EB] text-[#4B5563] hover:text-[#B91C1C]"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="nl-table text-left">
                  <thead>
                    <tr>
                      <th className="px-4 py-2.5 border-r">Receipt</th>
                      <th className="px-4 py-2.5 border-r">Date</th>
                      <th className="px-4 py-2.5 border-r">Case & Client</th>
                      <th className="px-4 py-2.5 border-r">Mode</th>
                      <th className="px-4 py-2.5 border-r text-right">Amount</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {filteredTransactions.map((t) => (
                      <tr key={t._id} className="even:bg-[#F8F7F4]/60 hover:bg-[#F3F5FA]">
                        <td className="px-4 py-2.5 tabular-nums text-[var(--text-table)] font-semibold text-[#1B2A4A] border-r border-[#E5E7EB]">
                          {t.receiptNo}
                        </td>
                        <td className="px-4 py-2.5 tabular-nums text-[var(--text-table)] text-[#4B5563] whitespace-nowrap border-r border-[#E5E7EB]">
                          {formatDate(t.date)}
                        </td>
                        <td className="px-4 py-2.5 text-[var(--text-table)] border-r border-[#E5E7EB]">
                          <div className="font-semibold text-[#1F2937]">
                            {t.case?.caseNumber || 'General Retainer'}
                          </div>
                          <div className="text-[#4B5563]">
                            {t.client?.name || '—'} {t.remarks && `· ${t.remarks}`}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-[var(--text-table)] border-r border-[#E5E7EB]">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[var(--text-small)] font-semibold ${
                              t.mode === 'UPI'
                                ? 'bg-[#2563EB]/10 border-[#2563EB]/25 text-[#2563EB]'
                                : t.mode === 'Cash'
                                ? 'bg-[#15803D]/10 border-[#15803D]/25 text-[#15803D]'
                                : t.mode === 'Cheque'
                                ? 'bg-[#D97706]/10 border-[#D97706]/30 text-[#D97706]'
                                : 'bg-[#1B2A4A]/10 border-[#1B2A4A]/20 text-[#1B2A4A]'
                            }`}
                          >
                            {t.mode}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-[#15803D] tabular-nums border-r border-[#E5E7EB]">
                          {formatINR(t.amount)}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          <button
                            onClick={() => setReceipt(t)}
                            className="inline-flex items-center gap-1 text-[var(--text-small)] font-semibold text-[#1B2A4A] hover:underline mr-3"
                          >
                            <Printer className="w-3.5 h-3.5" /> Receipt
                          </button>
                          <button
                            onClick={() => handleDelete(t._id)}
                            className="text-[#4B5563] hover:text-[#B91C1C]"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4 inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Floating + button (mobile) */}
      <button
        type="button"
        onClick={() => setShowModal(true)}
        className="nl-fab"
        aria-label="Record Payment"
      >
        <Plus className="w-6 h-6" strokeWidth={2.4} />
      </button>

      {/* Add Payment Modal (Bottom sheet on mobile) */}
      {showModal && (
        <div className="no-print fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[1px] sm:p-4 animate-nl-backdrop">
          <div className="bg-white rounded-t-2xl sm:rounded-[8px] shadow-2xl w-full max-w-md max-h-[92dvh] flex flex-col animate-nl-sheet">
            <div className="flex items-center justify-between px-4 py-3 bg-[#1B2A4A] text-white rounded-t-2xl sm:rounded-t-[8px] shrink-0">
              <h2 className="nl-modal-title">Record Fee Payment</h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-[8px] hover:bg-[#24375E] text-white/90"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              id="fee-form"
              onSubmit={handleRecord}
              className="p-4 space-y-3 overflow-y-auto overscroll-contain min-h-0 flex-1"
            >
              {formError && (
                <div className="rounded-[8px] border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3 py-2 text-[var(--text-table)] text-[#B91C1C]">
                  {formError}
                </div>
              )}
              <div>
                <label className="nl-label">Case</label>
                <CustomSelect
                  label="Select Case"
                  searchable
                  value={form.caseId}
                  onChange={(val) => setForm({ ...form, caseId: val })}
                  options={[
                    { value: '', label: 'General Retainer / Unlinked' },
                    ...allCases.map((c) => ({
                      value: c._id,
                      label: `${c.caseNumber} — ${c.title}`
                    }))
                  ]}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="nl-label">Amount (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    inputMode="numeric"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="25000"
                    className="nl-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="nl-label">Mode</label>
                  <CustomSelect
                    label="Payment Mode"
                    value={form.mode}
                    onChange={(val) => setForm({ ...form, mode: val })}
                    options={['UPI', 'Bank Transfer', 'Cash', 'Cheque', 'Online']}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="nl-label">Date</label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="nl-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="nl-label">Receipt No.</label>
                  <input
                    value={form.receiptNo}
                    onChange={(e) => setForm({ ...form, receiptNo: e.target.value })}
                    placeholder="Auto-generated"
                    className="nl-input tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="nl-label">Remarks</label>
                <input
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  placeholder="e.g. Appearance fee / instalment"
                  className="nl-input"
                />
              </div>
            </form>
            <div className="flex justify-end gap-2 px-4 py-3 border-t border-[#E5E7EB] bg-[#F8F7F4] sm:rounded-b-[8px] pb-safe shrink-0">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="nl-btn-outline flex-1 sm:flex-none"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="fee-form"
                disabled={saving}
                className="nl-btn-primary flex-1 sm:flex-none"
              >
                {saving ? 'Saving…' : 'Save Receipt'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
