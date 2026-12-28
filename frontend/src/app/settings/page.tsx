'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { apiFetch } from '@/lib/api';
import { toast } from '@/components/Toaster';
import { Save, Download, CheckCircle2, AlertCircle, Type, Languages } from 'lucide-react';

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const { lang, setLang } = useLanguage();
  const isHi = lang === 'hi';
  const [fontSize, setFontSize] = useState<'xs' | 'sm' | 'md' | 'lg'>('sm');

  useEffect(() => {
    const saved = localStorage.getItem('cr_font_size');
    if (saved === 'xs' || saved === 'sm' || saved === 'md' || saved === 'lg') {
      setFontSize(saved);
    } else {
      setFontSize('sm');
    }
  }, []);

  const changeFontSize = (size: 'xs' | 'sm' | 'md' | 'lg') => {
    setFontSize(size);
    document.documentElement.dataset.fontSize = size;
    localStorage.setItem('cr_font_size', size);
    const labelMap = {
      xs: 'A−− (Compact)',
      sm: 'A− (Default)',
      md: 'A (Normal)',
      lg: 'A+ (Large)'
    };
    toast.info(`Font size set to ${labelMap[size]}`);
  };
  const [form, setForm] = useState({
    name: user?.name || '',
    barCouncilNo: user?.barCouncilNo || '',
    phone: user?.phone || '',
    chamberAddress: user?.chamberAddress || '',
    courts: (user?.courts || []).join('\n'),
    stages: (user?.stages || []).join('\n')
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await apiFetch('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: form.name,
          barCouncilNo: form.barCouncilNo,
          phone: form.phone,
          chamberAddress: form.chamberAddress,
          courts: form.courts.split('\n').map((s) => s.trim()).filter(Boolean),
          stages: form.stages.split('\n').map((s) => s.trim()).filter(Boolean)
        })
      });
      await refreshUser();
      setMessage('Chamber profile and custom dropdowns saved.');
    } catch (err: any) {
      setError(err.message || 'Could not update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleExportBackup = async () => {
    try {
      const data = await apiFetch('/backup/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nyayaledger-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || 'Export failed');
    }
  };

  const handleRemoveSample = async () => {
    if (
      !confirm(
        'Remove all seeded sample cases, clients, fees, reminders, and sample notes? Your own created data will NOT be touched.'
      )
    )
      return;
    setMessage('');
    setError('');
    try {
      const res = await apiFetch<{ message: string; removed: { cases: number; clients: number } }>(
        '/backup/sample-data',
        { method: 'DELETE' }
      );
      setMessage(
        `${res.message} (Removed ${res.removed.cases} sample cases, ${res.removed.clients} sample clients.)`
      );
    } catch (err: any) {
      setError(err.message || 'Could not remove sample data');
    }
  };

  return (
    <AppShell>
      <div className="mb-3 sm:mb-4">
        <h1 className="nl-page-title">Chamber Profile & Backup</h1>
        <p className="text-[var(--text-table)] sm:text-[var(--text-table)] text-[#4B5563] mt-0.5">
          Personalise your printable cause-list letterhead, courts, stages, and export data backups.
        </p>
      </div>

      {message && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[var(--text-table)] text-emerald-800">
          <CheckCircle2 className="w-4 h-4" /> {message}
        </div>
      )}
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-[var(--text-table)] text-red-700">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-8 nl-card p-6 space-y-4">
          <h2 className="nl-section-heading border-b border-stone-100 pb-2">
            Advocate Details
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="nl-label">Full Name</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="nl-input"
              />
            </div>
            <div>
              <label className="nl-label">Bar Council No.</label>
              <input
                value={form.barCouncilNo}
                onChange={(e) => setForm({ ...form, barCouncilNo: e.target.value })}
                className="nl-input"
              />
            </div>
          </div>
          <div>
            <label className="nl-label">Phone</label>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="nl-input"
            />
          </div>
          <div>
            <label className="nl-label">Chamber Address (printed on cause list & receipts)</label>
            <textarea
              rows={2}
              value={form.chamberAddress}
              onChange={(e) => setForm({ ...form, chamberAddress: e.target.value })}
              className="nl-input"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="nl-label">Custom Courts (one per line)</label>
              <textarea
                rows={5}
                value={form.courts}
                onChange={(e) => setForm({ ...form, courts: e.target.value })}
                className="nl-input font-mono text-[var(--text-small)]"
              />
            </div>
            <div>
              <label className="nl-label">Custom Hearing Stages (one per line)</label>
              <textarea
                rows={5}
                value={form.stages}
                onChange={(e) => setForm({ ...form, stages: e.target.value })}
                className="nl-input font-mono text-[var(--text-small)]"
              />
            </div>
          </div>
          <button type="submit" disabled={saving} className="nl-btn-primary">
            <Save className="w-4 h-4" />
            {saving ? 'Saving…' : 'Save Settings'}
          </button>
        </form>

        <div className="lg:col-span-4 space-y-5 h-fit">
          <div className="nl-card p-6 space-y-3">
            <h2 className="nl-section-heading border-b border-[#E5E7EB] pb-2 flex items-center gap-2">
              <Languages className="w-4 h-4 text-[#1B2A4A]" />
              {isHi ? 'भाषा / Language' : 'Language / भाषा'}
            </h2>
            <p className="text-[var(--text-small)] text-[#4B5563]">
              {isHi
                ? 'ऐप की भाषा चुनें (English या हिन्दी)।'
                : 'Choose the display language for the entire app.'}
            </p>
            <div role="group" aria-label="Language" className="grid grid-cols-2 gap-2">
              {(
                [
                  { key: 'en', label: 'English', sub: 'EN' },
                  { key: 'hi', label: 'हिन्दी', sub: 'Hindi' }
                ] as const
              ).map(({ key, label, sub }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={lang === key}
                  onClick={() => {
                    setLang(key);
                    toast.info(key === 'hi' ? 'भाषा हिन्दी में बदली गई' : 'Language switched to English');
                  }}
                  className={`flex flex-col items-center justify-center rounded-[12px] border px-3 py-2.5 transition ${
                    lang === key
                      ? 'bg-[#1B2A4A] border-[#1B2A4A] text-[#C9A24B]'
                      : 'bg-white border-[#E5E7EB] text-[#1F2937] hover:bg-[#F3F5FA]'
                  }`}
                >
                  <span className="text-[var(--text-body)] font-semibold leading-tight">
                    {label}
                  </span>
                  <span
                    className={`text-[var(--text-small)] mt-0.5 ${
                      lang === key ? 'text-white/90' : 'text-[#4B5563]'
                    }`}
                  >
                    {sub}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="nl-card p-6 space-y-3">
            <h2 className="nl-section-heading border-b border-[#E5E7EB] pb-2 flex items-center gap-2">
              <Type className="w-4 h-4 text-[#1B2A4A]" />
              {isHi ? 'फ़ॉन्ट साइज़' : 'Font Size'}
            </h2>
            <p className="text-[var(--text-small)] text-[#4B5563]">
              {isHi
                ? 'पूरी वेबसाइट पर पढ़ने के लिए टेक्स्ट का आकार चुनें।'
                : 'Choose the reading size used across the entire app.'}
            </p>
            <div
              role="group"
              aria-label="Font size"
              className="grid grid-cols-2 sm:grid-cols-4 gap-2"
            >
              {(
                [
                  { key: 'xs', label: 'A−−', sub: isHi ? 'बहुत छोटा' : 'Compact' },
                  { key: 'sm', label: 'A−', sub: isHi ? 'डिफ़ॉल्ट' : 'Default' },
                  { key: 'md', label: 'A', sub: isHi ? 'सामान्य' : 'Normal' },
                  { key: 'lg', label: 'A+', sub: isHi ? 'बड़ा' : 'Large' }
                ] as const
              ).map(({ key, label, sub }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={fontSize === key}
                  onClick={() => changeFontSize(key)}
                  className={`flex flex-col items-center justify-center rounded-[8px] border px-2 py-2.5 transition ${
                    fontSize === key
                      ? 'bg-[#1B2A4A] border-[#1B2A4A] text-[#C9A24B]'
                      : 'bg-white border-[#E5E7EB] text-[#1F2937] hover:bg-[#F3F5FA]'
                  }`}
                >
                  <span className="text-[var(--text-body)] font-semibold leading-tight">
                    {label}
                  </span>
                  <span
                    className={`text-[var(--text-small)] mt-0.5 ${
                      fontSize === key ? 'text-white/90' : 'text-[#4B5563]'
                    }`}
                  >
                    {sub}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="nl-card p-6 space-y-4">
            <h2 className="nl-section-heading border-b border-stone-100 pb-2">
              Data Backup
            </h2>
            <p className="text-[var(--text-table)] text-stone-600">
              Download a complete JSON export of your clients, cases, hearing history, fee receipts,
              reminders, and handbook notes.
            </p>
            <button onClick={handleExportBackup} className="nl-btn-outline w-full">
              <Download className="w-4 h-4" />
              Export Chamber Backup (.json)
            </button>
          </div>

          <div className="nl-card p-6 space-y-3 border-red-100">
            <h2 className="nl-section-heading text-[#B91C1C] border-b border-red-100 pb-2">
              Sample Data
            </h2>
            <p className="text-[var(--text-small)] text-stone-600">
              Cleanly remove all seeded sample records when you are ready to use CourtRegister with
              only your own real cases.
            </p>
            <button
              onClick={handleRemoveSample}
              className="w-full rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-[var(--text-small)] font-semibold text-red-800 hover:bg-red-100 transition"
            >
              Remove Sample Data
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
