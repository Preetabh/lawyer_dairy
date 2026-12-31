import { useEffect, useState, useCallback } from 'react';
import { AppShell } from '@/components/AppShell';
import { CustomSelect } from '@/components/CustomSelect';
import { apiFetch } from '@/lib/api';
import {
  Search,
  Plus,
  ExternalLink,
  BookOpen,
  Pin,
  Trash2,
  X,
  AlertCircle,
  ShieldAlert
} from 'lucide-react';

interface HandbookItem {
  _id: string;
  title: string;
  category: string;
  ipcSection: string;
  bnsSection: string;
  limitationPeriod: string;
  sectionRef: string;
  content: string;
  sourceLabel: string;
  sourceUrl: string;
  tags: string[];
  pinned: boolean;
}

const CATEGORIES = [
  'All',
  'IPC to BNS',
  'Limitation Act',
  'NI Act',
  'BNSS / CrPC',
  'CPC',
  'Evidence / BSA',
  'Drafting',
  'Personal Note'
];

export default function HandbookPage() {
  const [items, setItems] = useState<HandbookItem[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    title: '',
    category: 'Personal Note',
    ipcSection: '',
    bnsSection: '',
    limitationPeriod: '',
    sectionRef: '',
    content: '',
    sourceLabel: '',
    sourceUrl: '',
    tags: ''
  });

  const loadHandbook = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (category !== 'All') params.set('category', category);
      const data = await apiFetch<{ notes: HandbookItem[] }>(`/handbook?${params.toString()}`);
      setItems(data.notes);
    } catch (err: any) {
      setError(err.message || 'Could not load handbook');
    } finally {
      setLoading(false);
    }
  }, [query, category]);

  useEffect(() => {
    const t = setTimeout(() => loadHandbook(), 180);
    return () => clearTimeout(t);
  }, [loadHandbook]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.title.trim() || !form.content.trim()) {
      setFormError('Title and content are required.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/handbook', { method: 'POST', body: JSON.stringify(form) });
      setShowModal(false);
      setForm({
        title: '',
        category: 'Personal Note',
        ipcSection: '',
        bnsSection: '',
        limitationPeriod: '',
        sectionRef: '',
        content: '',
        sourceLabel: '',
        sourceUrl: '',
        tags: ''
      });
      loadHandbook();
    } catch (err: any) {
      setFormError(err.message || 'Could not save entry');
    } finally {
      setSaving(false);
    }
  };

  const togglePin = async (item: HandbookItem) => {
    try {
      await apiFetch(`/handbook/${item._id}`, {
        method: 'PUT',
        body: JSON.stringify({ pinned: !item.pinned })
      });
      loadHandbook();
    } catch (err: any) {
      setError(err.message || 'Could not update pin');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this handbook note?')) return;
    try {
      await apiFetch(`/handbook/${id}`, { method: 'DELETE' });
      loadHandbook();
    } catch (err: any) {
      setError(err.message || 'Could not delete note');
    }
  };

  return (
    <AppShell>
      <div className="flex items-center justify-between gap-2 mb-3">
        <div>
          <h1 className="nl-page-title">Advocate Handbook</h1>
          <p className="text-[var(--text-small)] sm:text-[var(--text-table)] text-[#4B5563] mt-0.5">
            IPC → BNS, Limitation Act & personal chamber notes.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="hidden sm:inline-flex nl-btn-primary shrink-0"
        >
          <Plus className="w-4 h-4 text-[#C9A24B]" />
          Add Note / Reference
        </button>
      </div>

      {/* Verification Disclaimer Banner */}
      <div className="mb-3 flex items-start gap-2 rounded-[8px] border border-[#D97706]/30 bg-[#D97706]/10 px-3.5 py-2.5 text-[var(--text-small)] text-[#1F2937]">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706]" />
        <span>
          <strong>Always verify statutory text:</strong> Entries link to official{' '}
          <strong>India Code</strong> URLs. Confirm exact wording and Gazette amendments before
          filing or arguing.
        </span>
      </div>

      {/* Search & Horizontally Swipeable Category Chips */}
      <div className="nl-card p-3 mb-4 space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[#4B5563] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search IPC 420, BNS 318, limitation, 138…"
            className="nl-input pl-9"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-[var(--text-small)] font-semibold transition border ${
                category === cat
                  ? 'bg-[#1B2A4A] text-[#C9A24B] border-[#1B2A4A]'
                  : 'bg-white text-[#4B5563] border-[#E5E7EB] hover:bg-[#F8F7F4]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Floating + FAB (mobile) */}
      <button
        type="button"
        onClick={() => setShowModal(true)}
        className="nl-fab"
        aria-label="Add Note"
      >
        <Plus className="w-6 h-6" strokeWidth={2.4} />
      </button>

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[var(--text-table)] text-red-700">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}

      {loading ? (
        <div className="nl-card p-10 text-center text-[var(--text-table)] text-stone-500">Searching handbook…</div>
      ) : items.length === 0 ? (
        <div className="nl-card p-12 text-center">
          <BookOpen className="w-10 h-10 text-stone-300 mx-auto mb-3" />
          <h3 className="nl-card-title">No handbook entries match</h3>
          <p className="text-[var(--text-table)] text-stone-500 mt-1">
            Try another keyword or add your own chamber reference note.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {items.map((item) => {
            const cat = (item.category || '').toLowerCase();
            const catStyle = cat.includes('limitation')
              ? { border: 'border-l-[3px] border-l-[#D97706]', badge: 'bg-[#D97706]/10 text-[#D97706] border-[#D97706]/30' }
              : cat.includes('ipc') || cat.includes('bns')
              ? { border: 'border-l-[3px] border-l-[#2563EB]', badge: 'bg-[#2563EB]/10 text-[#2563EB] border-[#2563EB]/30' }
              : cat.includes('note')
              ? { border: 'border-l-[3px] border-l-[#15803D]', badge: 'bg-[#15803D]/10 text-[#15803D] border-[#15803D]/30' }
              : { border: 'border-l-[3px] border-l-[#1B2A4A]', badge: 'bg-[#1B2A4A]/10 text-[#1B2A4A] border-[#1B2A4A]/20' };
            return (
            <article key={item._id} className={`nl-card p-5 flex flex-col justify-between gap-3 ${catStyle.border}`}>
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`text-[var(--text-small)] font-semibold uppercase tracking-wide px-2 py-0.5 rounded border ${catStyle.badge}`}>
                      {item.category}
                    </span>
                    {item.ipcSection && item.bnsSection && (
                      <span className="text-[var(--text-small)] font-mono font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
                        {item.ipcSection} → {item.bnsSection}
                      </span>
                    )}
                    {item.limitationPeriod && (
                      <span className="text-[var(--text-small)] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                        Limit: {item.limitationPeriod}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => togglePin(item)}
                      className={`p-1 rounded ${
                        item.pinned ? 'text-brass-500' : 'text-stone-300 hover:text-stone-600'
                      }`}
                      title={item.pinned ? 'Unpin' : 'Pin'}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(item._id)}
                      className="p-1 rounded text-stone-300 hover:text-red-700"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <h3 className="nl-card-title text-[#1B2A4A]">{item.title}</h3>
                {item.sectionRef && !item.ipcSection && (
                  <div className="text-[var(--text-small)] font-mono text-stone-500 mt-0.5">{item.sectionRef}</div>
                )}
                <p className="text-[var(--text-table)] text-stone-700 mt-2 whitespace-pre-line leading-relaxed">
                  {item.content}
                </p>
              </div>

              {(item.sourceUrl || item.sourceLabel) && (() => {
                let safeSourceUrl = '';
                if (item.sourceUrl) {
                  try {
                    const u = new URL(item.sourceUrl);
                    if (u.protocol === 'https:' || u.protocol === 'http:') safeSourceUrl = u.toString();
                  } catch {
                    safeSourceUrl = '';
                  }
                }
                return (
                  <div className="pt-2.5 border-t border-stone-100 text-[var(--text-small)] text-stone-500 flex items-center justify-between gap-2">
                    <span className="truncate">{item.sourceLabel || 'Source'}</span>
                    {safeSourceUrl && (
                      <a
                        href={safeSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-forest-800 hover:underline shrink-0"
                      >
                        Verify Source
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                );
              })()}
            </article>
            );
          })}
        </div>
      )}

      {/* Add Modal (Bottom Sheet on mobile) */}
      {showModal && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[1px] sm:p-4 animate-nl-backdrop">
          <div className="bg-white rounded-t-2xl sm:rounded-[8px] shadow-2xl w-full max-w-lg max-h-[92dvh] flex flex-col animate-nl-sheet">
            <div className="flex items-center justify-between px-4 py-3 bg-[#1B2A4A] text-white rounded-t-2xl sm:rounded-t-[8px] shrink-0">
              <h2 className="nl-modal-title">
                Add Handbook Note / Reference
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-[8px] hover:bg-[#24375E] text-white/90"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-4 space-y-3 overflow-y-auto overscroll-contain min-h-0 flex-1 pb-safe">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[var(--text-table)] text-red-700">
                  {formError}
                </div>
              )}
              <div>
                <label className="nl-label">Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Anticipatory Bail checklist"
                  className="nl-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="nl-label">Category</label>
                  <CustomSelect
                    label="Category"
                    value={form.category}
                    onChange={(val) => setForm({ ...form, category: val })}
                    options={CATEGORIES.filter((c) => c !== 'All')}
                  />
                </div>
                <div>
                  <label className="nl-label">Limitation Period</label>
                  <input
                    value={form.limitationPeriod}
                    onChange={(e) => setForm({ ...form, limitationPeriod: e.target.value })}
                    placeholder="e.g. 90 Days / 3 Years"
                    className="nl-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="nl-label">IPC Section</label>
                  <input
                    value={form.ipcSection}
                    onChange={(e) => setForm({ ...form, ipcSection: e.target.value })}
                    placeholder="e.g. IPC Sec 420"
                    className="nl-input"
                  />
                </div>
                <div>
                  <label className="nl-label">BNS Section</label>
                  <input
                    value={form.bnsSection}
                    onChange={(e) => setForm({ ...form, bnsSection: e.target.value })}
                    placeholder="e.g. BNS Sec 318(4)"
                    className="nl-input"
                  />
                </div>
              </div>
              <div>
                <label className="nl-label">Content / Notes *</label>
                <textarea
                  rows={4}
                  required
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  placeholder="Enter statutory note, case-law point, or drafting checklist…"
                  className="nl-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="nl-label">Source Label</label>
                  <input
                    value={form.sourceLabel}
                    onChange={(e) => setForm({ ...form, sourceLabel: e.target.value })}
                    placeholder="e.g. India Code"
                    className="nl-input"
                  />
                </div>
                <div>
                  <label className="nl-label">Source URL to Verify</label>
                  <input
                    type="url"
                    value={form.sourceUrl}
                    onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
                    placeholder="https://www.indiacode.nic.in/..."
                    className="nl-input"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="nl-btn-outline">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="nl-btn-primary">
                  {saving ? 'Saving…' : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
