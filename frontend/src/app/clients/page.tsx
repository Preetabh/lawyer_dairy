'use client';

import { useEffect, useState, useCallback } from 'react';
import { AppShell } from '@/components/AppShell';
import { apiFetch, formatINR, getCachedData } from '@/lib/api';
import { Plus, Search, Phone, Mail, Users, X, Trash2, AlertCircle } from 'lucide-react';

interface ClientRow {
  _id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  company: string;
  notes: string;
  caseCount: number;
  totalAgreed: number;
  totalPaid: number;
  pendingBalance: number;
}

function getInitials(name: string): string {
  const parts = (name || 'C').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export default function ClientsPage() {
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    company: '',
    address: '',
    notes: ''
  });

  const loadClients = useCallback(async () => {
    const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
    const path = `/clients${qs}`;
    const cached = getCachedData<{ clients: ClientRow[] }>(path);
    if (cached) {
      setClients(cached.clients);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const data = await apiFetch<{ clients: ClientRow[] }>(path);
      setClients(data.clients);
    } catch (err: any) {
      setError(err.message || 'Could not load clients');
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const t = setTimeout(() => loadClients(), 180);
    return () => clearTimeout(t);
  }, [loadClients]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) {
      setFormError('Client name is required.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/clients', { method: 'POST', body: JSON.stringify(form) });
      setShowModal(false);
      setForm({ name: '', phone: '', email: '', company: '', address: '', notes: '' });
      loadClients();
    } catch (err: any) {
      setFormError(err.message || 'Could not add client');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remove this client? Their linked cases will remain in the register.')) return;
    try {
      await apiFetch(`/clients/${id}`, { method: 'DELETE' });
      loadClients();
    } catch (err: any) {
      setError(err.message || 'Delete failed');
    }
  };

  return (
    <AppShell>
      <div className="hidden sm:flex items-center justify-between gap-2 mb-3">
        <div>
          <h1 className="nl-page-title">Client Directory</h1>
          <p className="text-[var(--text-small)] text-[#4B5563] tabular-nums">
            {clients.length} client{clients.length === 1 ? '' : 's'}
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="hidden sm:inline-flex nl-btn-primary"
        >
          <Plus className="w-4 h-4 text-[#C9A24B]" />
          Add Client
        </button>
      </div>

      <div className="nl-card p-2.5 mb-3 relative">
        <Search className="w-4 h-4 text-[#4B5563] absolute left-5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search client by name, phone, email…"
          className="nl-input pl-9"
        />
      </div>

      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-[8px] border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3 py-2.5 text-[var(--text-table)] text-[#B91C1C]">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {loading ? (
        <div className="nl-card p-8 text-center text-[var(--text-table)] text-[#4B5563]">Loading clients…</div>
      ) : clients.length === 0 ? (
        <div className="nl-card p-10 text-center">
          <Users className="w-9 h-9 text-[#4B5563]/40 mx-auto mb-2" />
          <h3 className="nl-card-title">No clients found</h3>
          <p className="text-[var(--text-table)] text-[#4B5563] mt-1 mb-4">
            Add clients to link them directly to cases and receipts.
          </p>
          <button onClick={() => setShowModal(true)} className="nl-btn-primary">
            <Plus className="w-4 h-4 text-[#C9A24B]" /> Add Client
          </button>
        </div>
      ) : (
        <>
          {/* Mobile: WhatsApp Contacts Style */}
          <div className="md:hidden nl-card overflow-hidden divide-y divide-[#E5E7EB]">
            {clients.map((cl) => (
              <div key={cl._id} className="p-3.5 bg-white">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-full bg-[#1B2A4A] text-[#C9A24B] flex items-center justify-center text-[var(--text-table)] font-semibold shrink-0">
                    {getInitials(cl.name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="nl-card-title truncate">
                          {cl.name}
                        </h3>
                        {cl.company && (
                          <p className="text-[var(--text-small)] text-[#4B5563] truncate">{cl.company}</p>
                        )}
                      </div>
                      <button
                        onClick={() => handleDelete(cl._id)}
                        className="p-1.5 rounded-[8px] text-[#4B5563] hover:text-[#B91C1C] hover:bg-[#B91C1C]/10 shrink-0"
                        title="Delete client"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center gap-3 mt-1.5 text-[var(--text-small)] tabular-nums">
                      <span className="text-[#4B5563]">
                        Cases: <strong className="text-[#1F2937]">{cl.caseCount}</strong>
                      </span>
                      <span className="text-[#15803D] font-semibold">
                        Paid {formatINR(cl.totalPaid)}
                      </span>
                      {cl.pendingBalance > 0 && (
                        <span className="text-[#B91C1C] font-semibold">
                          Due {formatINR(cl.pendingBalance)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {(cl.phone || cl.email) && (
                  <div className="flex items-center gap-2 mt-3 pl-14">
                    {cl.phone && (
                      <a
                        href={`tel:${cl.phone}`}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-[#15803D]/10 border border-[#15803D]/25 text-[#15803D] py-2 text-[var(--text-table)] font-semibold active:bg-[#15803D] active:text-white transition"
                      >
                        <Phone className="w-4 h-4" /> Call
                      </a>
                    )}
                    {cl.email && (
                      <a
                        href={`mailto:${cl.email}`}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-[#F8F7F4] border border-[#E5E7EB] text-[#1B2A4A] py-2 text-[var(--text-table)] font-semibold active:bg-[#E5E7EB] transition"
                      >
                        <Mail className="w-4 h-4" /> Email
                      </a>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Desktop: Clean Card Grid */}
          <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {clients.map((cl) => (
              <div key={cl._id} className="nl-card p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#1B2A4A] text-[#C9A24B] flex items-center justify-center text-[var(--text-small)] font-semibold shrink-0">
                        {getInitials(cl.name)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="nl-card-title truncate">
                          {cl.name}
                        </h3>
                        {cl.company && (
                          <p className="text-[var(--text-small)] text-[#4B5563] truncate">{cl.company}</p>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDelete(cl._id)}
                      className="p-1.5 rounded-[8px] hover:bg-[#B91C1C]/10 text-[#4B5563] hover:text-[#B91C1C]"
                      title="Delete client"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-3 space-y-1.5 text-[var(--text-table)] text-[#4B5563]">
                    {cl.phone && (
                      <a
                        href={`tel:${cl.phone}`}
                        className="flex items-center gap-2 text-[#1B2A4A] hover:underline font-normal tabular-nums"
                      >
                        <Phone className="w-3.5 h-3.5" /> {cl.phone}
                      </a>
                    )}
                    {cl.email && (
                      <a
                        href={`mailto:${cl.email}`}
                        className="flex items-center gap-2 text-[#4B5563] hover:underline truncate"
                      >
                        <Mail className="w-3.5 h-3.5" /> {cl.email}
                      </a>
                    )}
                    {cl.address && <p className="text-[var(--text-small)] line-clamp-2">{cl.address}</p>}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E5E7EB] grid grid-cols-3 gap-2 text-center text-[var(--text-small)] tabular-nums">
                  <div>
                    <div className="text-[#4B5563]">Cases</div>
                    <div className="font-semibold text-[#1F2937] text-[var(--text-table)]">{cl.caseCount}</div>
                  </div>
                  <div>
                    <div className="text-[#4B5563]">Paid</div>
                    <div className="font-semibold text-[#15803D] text-[var(--text-table)]">
                      {formatINR(cl.totalPaid)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#4B5563]">Due</div>
                    <div
                      className={`font-semibold text-[var(--text-table)] ${
                        cl.pendingBalance > 0 ? 'text-[#B91C1C]' : 'text-[#4B5563]'
                      }`}
                    >
                      {formatINR(cl.pendingBalance)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Floating + button (mobile) */}
      <button
        type="button"
        onClick={() => setShowModal(true)}
        className="nl-fab"
        aria-label="Add Client"
      >
        <Plus className="w-6 h-6" strokeWidth={2.4} />
      </button>

      {/* Modal (Bottom Sheet on mobile) */}
      {showModal && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[1px] sm:p-4 animate-nl-backdrop">
          <div className="bg-white rounded-t-2xl sm:rounded-[8px] shadow-2xl w-full max-w-lg max-h-[92dvh] flex flex-col animate-nl-sheet">
            <div className="flex items-center justify-between px-4 py-3 bg-[#1B2A4A] text-white rounded-t-2xl sm:rounded-t-[8px] shrink-0">
              <h2 className="nl-modal-title">Add New Client</h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-[8px] hover:bg-[#24375E] text-white/90"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              id="create-client-form"
              onSubmit={handleCreate}
              className="p-4 space-y-3 overflow-y-auto overscroll-contain min-h-0 flex-1"
            >
              {formError && (
                <div className="rounded-[8px] border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-3 py-2 text-[var(--text-table)] text-[#B91C1C]">
                  {formError}
                </div>
              )}
              <div>
                <label className="nl-label">Full Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Ramesh Sharma"
                  className="nl-input"
                />
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="nl-label">Phone</label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 98101 00000"
                    className="nl-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="nl-label">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="client@example.in"
                    className="nl-input"
                  />
                </div>
              </div>
              <div>
                <label className="nl-label">Company / Organization</label>
                <input
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                  placeholder="Individual or Company Name"
                  className="nl-input"
                />
              </div>
              <div>
                <label className="nl-label">Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="City / Sector / Pin"
                  className="nl-input"
                />
              </div>
              <div>
                <label className="nl-label">Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
                form="create-client-form"
                disabled={saving}
                className="nl-btn-primary flex-1 sm:flex-none"
              >
                {saving ? 'Saving…' : 'Save Client'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
