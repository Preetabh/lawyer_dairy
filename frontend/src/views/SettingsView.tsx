import { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { toast } from '@/components/Toaster';
import { apiFetch } from '@/lib/api';
import {
  Save,
  Download,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Type,
  Languages,
  Plus,
  X,
  User,
  ListChecks,
  SlidersHorizontal,
  ChevronDown,
  Fingerprint,
  Loader2
} from 'lucide-react';

type Tab = 'general' | 'chamber' | 'lists';

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const { lang, setLang } = useLanguage();
  const isHi = lang === 'hi';

  const [tab, setTab] = useState<Tab>('general');
  const [fontSize, setFontSize] = useState<'xs' | 'sm' | 'md'>('sm');

  useEffect(() => {
    const saved = localStorage.getItem('cr_font_size');
    if (saved === 'xs' || saved === 'sm' || saved === 'md') {
      setFontSize(saved);
    } else if (saved === 'lg') {
      setFontSize('md');
      document.documentElement.dataset.fontSize = 'md';
      localStorage.setItem('cr_font_size', 'md');
    } else {
      setFontSize('sm');
    }
  }, []);

  const changeFontSize = (size: 'xs' | 'sm' | 'md') => {
    setFontSize(size);
    document.documentElement.dataset.fontSize = size;
    localStorage.setItem('cr_font_size', size);
    const labelMap = {
      xs: 'A− (Compact)',
      sm: 'A (Default)',
      md: 'A+ (Large)'
    };
    toast.info(`Font size set to ${labelMap[size]}`);
  };

  const [form, setForm] = useState({
    name: user?.name || '',
    barCouncilNo: user?.barCouncilNo || '',
    phone: user?.phone || '',
    chamberAddress: user?.chamberAddress || ''
  });
  const [courts, setCourts] = useState<string[]>(user?.courts || []);
  const [stages, setStages] = useState<string[]>(user?.stages || []);
  const [newCourt, setNewCourt] = useState('');
  const [newStage, setNewStage] = useState('');
  const [courtsOpen, setCourtsOpen] = useState(false);
  const [stagesOpen, setStagesOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    setForm({
      name: user.name || '',
      barCouncilNo: user.barCouncilNo || '',
      phone: user.phone || '',
      chamberAddress: user.chamberAddress || ''
    });
    setCourts(user.courts || []);
    setStages(user.stages || []);
  }, [user]);

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [passkeys, setPasskeys] = useState<
    { id: string; name: string; deviceType?: string; backedUp?: boolean; createdAt?: string }[]
  >([]);
  const [passkeyBusy, setPasskeyBusy] = useState(false);

  const loadPasskeys = async () => {
    try {
      const data = await apiFetch<{ passkeys: typeof passkeys }>('/auth/passkey/list');
      setPasskeys(data.passkeys || []);
    } catch {
      // ignore if unsupported
    }
  };

  useEffect(() => {
    if (user) loadPasskeys();
  }, [user]);

  const handleEnablePasskey = async () => {
    setError('');
    setMessage('');
    if (typeof window === 'undefined' || !window.PublicKeyCredential) {
      setError(
        isHi
          ? 'यह ब्राउज़र Passkey / Fingerprint सपोर्ट नहीं करता।'
          : 'This browser does not support Passkey / Fingerprint login.'
      );
      return;
    }
    setPasskeyBusy(true);
    try {
      const { startRegistration } = await import('@simplewebauthn/browser');
      const optRes = await apiFetch<{ options: any; challengeToken: string }>(
        '/auth/passkey/register-options',
        { method: 'POST' }
      );
      const attResp = await startRegistration({ optionsJSON: optRes.options });
      const ua = navigator.userAgent || '';
      const deviceName = /Android/i.test(ua)
        ? 'Android Fingerprint'
        : /iPhone|iPad/i.test(ua)
        ? 'iPhone / iPad Face ID'
        : /Windows/i.test(ua)
        ? 'Windows Hello'
        : /Mac/i.test(ua)
        ? 'Mac Touch ID'
        : 'Passkey Device';

      const verifyRes = await apiFetch<{ passkeys: typeof passkeys; message?: string }>(
        '/auth/passkey/register-verify',
        {
          method: 'POST',
          body: JSON.stringify({
            response: attResp,
            challengeToken: optRes.challengeToken,
            name: deviceName
          })
        }
      );
      setPasskeys(verifyRes.passkeys || []);
      setMessage(
        isHi
          ? 'Fingerprint / Passkey लॉगिन चालू हो गया!'
          : 'Fingerprint / Passkey login enabled!'
      );
    } catch (err: any) {
      if (err?.name === 'NotAllowedError') {
        setError(
          isHi ? 'पासकी सेटअप रद्द कर दिया गया।' : 'Passkey setup was cancelled.'
        );
      } else {
        setError(err?.message || 'Could not enable passkey');
      }
    } finally {
      setPasskeyBusy(false);
    }
  };

  const handleRemovePasskey = async (id: string) => {
    setError('');
    setMessage('');
    setPasskeyBusy(true);
    try {
      const res = await apiFetch<{ passkeys: typeof passkeys }>(`/auth/passkey/${id}`, {
        method: 'DELETE'
      });
      setPasskeys(res.passkeys || []);
      setMessage(isHi ? 'पासकी हटा दी गई।' : 'Passkey removed.');
    } catch (err: any) {
      setError(err?.message || 'Could not remove passkey');
    } finally {
      setPasskeyBusy(false);
    }
  };

  const saveProfile = async (nextCourts = courts, nextStages = stages) => {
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
          courts: nextCourts,
          stages: nextStages
        })
      });
      await refreshUser();
      setMessage(isHi ? 'सेटिंग्स सेव हो गईं।' : 'Settings saved.');
    } catch (err: any) {
      setError(err.message || 'Could not update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveChamber = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveProfile();
  };

  const addCourt = () => {
    const val = newCourt.trim();
    if (!val || courts.includes(val)) return;
    setCourts((prev) => [...prev, val]);
    setNewCourt('');
  };

  const removeCourt = (item: string) => {
    setCourts((prev) => prev.filter((c) => c !== item));
  };

  const addStage = () => {
    const val = newStage.trim();
    if (!val || stages.includes(val)) return;
    setStages((prev) => [...prev, val]);
    setNewStage('');
  };

  const removeStage = (item: string) => {
    setStages((prev) => prev.filter((s) => s !== item));
  };

  const handleExportBackup = async () => {
    try {
      const data = await apiFetch('/backup/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `courtregister-backup-${new Date().toISOString().slice(0, 10)}.json`;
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
      <div className="max-w-2xl mx-auto space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h1 className="nl-page-title">{isHi ? 'सेटिंग्स' : 'Settings'}</h1>
        </div>

        {/* Simple 3-Tab Switcher */}
        <div className="grid grid-cols-3 gap-1 rounded-[14px] bg-white border border-[#E5E8EF] p-1 shadow-sm">
          {(
            [
              { id: 'general', label: isHi ? 'सामान्य' : 'General', icon: SlidersHorizontal },
              { id: 'chamber', label: isHi ? 'चैंबर' : 'Chamber', icon: User },
              { id: 'lists', label: isHi ? 'लिस्ट' : 'Lists', icon: ListChecks }
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setMessage('');
                  setError('');
                }}
                className={`flex items-center justify-center gap-1.5 min-h-[40px] rounded-[10px] text-[var(--text-small)] font-semibold transition ${
                  active
                    ? 'bg-[#1B2A4A] text-white shadow-sm'
                    : 'text-[#4B5563] hover:bg-[#F3F5FA]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#C9A24B]' : ''}`} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {message && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[var(--text-small)] text-emerald-800">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {message}
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-[var(--text-small)] text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        {/* TAB 1: General (Language + Font Size + Backup) */}
        {tab === 'general' && (
          <div className="space-y-3">
            <div className="nl-card p-4 space-y-2.5">
              <h2 className="text-[var(--text-body)] font-semibold text-[#1B2A4A] flex items-center gap-2">
                <Languages className="w-4 h-4 text-[#1B2A4A]" />
                {isHi ? 'भाषा / Language' : 'Language / भाषा'}
              </h2>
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
                    className={`flex flex-col items-center justify-center rounded-[10px] border px-3 py-2 transition ${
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

            <div className="nl-card p-4 space-y-2.5">
              <h2 className="text-[var(--text-body)] font-semibold text-[#1B2A4A] flex items-center gap-2">
                <Type className="w-4 h-4 text-[#1B2A4A]" />
                {isHi ? 'फ़ॉन्ट साइज़' : 'Font Size'}
              </h2>
              <div role="group" aria-label="Font size" className="grid grid-cols-3 gap-2">
                {(
                  [
                    { key: 'xs', label: 'A−', sub: isHi ? 'छोटा' : 'Compact' },
                    { key: 'sm', label: 'A', sub: isHi ? 'डिफ़ॉल्ट' : 'Default' },
                    { key: 'md', label: 'A+', sub: isHi ? 'बड़ा' : 'Large' }
                  ] as const
                ).map(({ key, label, sub }) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={fontSize === key}
                    onClick={() => changeFontSize(key)}
                    className={`flex flex-col items-center justify-center rounded-[10px] border px-2 py-2 transition ${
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

            <div className="nl-card p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[var(--text-body)] font-semibold text-[#1B2A4A] flex items-center gap-2">
                  <Fingerprint className="w-4 h-4 text-[#1B2A4A]" />
                  {isHi ? 'Fingerprint / Passkey लॉगिन' : 'Fingerprint / Passkey Login'}
                </h2>
                {passkeys.length > 0 && (
                  <span className="rounded-full bg-[#15803D]/10 text-[#15803D] px-2 py-0.5 text-[11px] font-semibold">
                    {passkeys.length} active
                  </span>
                )}
              </div>
              <p className="text-[var(--text-small)] text-[#4B5563]">
                {isHi
                  ? 'बिना पासवर्ड डाले Fingerprint / Face ID / Windows Hello से तुरंत लॉगिन करें।'
                  : 'Sign in instantly using Fingerprint, Face ID, or Windows Hello without typing your password.'}
              </p>

              {passkeys.length > 0 && (
                <div className="divide-y divide-[#F1F3F7] rounded-[10px] border border-[#E5E8EF]">
                  {passkeys.map((pk) => (
                    <div
                      key={pk.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-[var(--text-small)]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Fingerprint className="w-4 h-4 text-[#15803D] shrink-0" />
                        <span className="font-medium text-[#1B2A4A] truncate">{pk.name}</span>
                      </div>
                      <button
                        type="button"
                        disabled={passkeyBusy}
                        onClick={() => handleRemovePasskey(pk.id)}
                        aria-label={`Remove ${pk.name}`}
                        className="p-1 text-[#6B7280] hover:text-[#B91C1C] shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                disabled={passkeyBusy}
                onClick={handleEnablePasskey}
                className="nl-btn-primary w-full sm:w-auto justify-center"
              >
                {passkeyBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#C9A24B]" />
                ) : (
                  <Fingerprint className="w-4 h-4 text-[#C9A24B]" />
                )}
                {isHi ? 'इस डिवाइस पर Fingerprint चालू करें' : 'Enable Passkey on This Device'}
              </button>
            </div>

            <div className="nl-card p-4 space-y-2.5">
              <h2 className="text-[var(--text-body)] font-semibold text-[#1B2A4A]">
                {isHi ? 'डेटा और बैकअप' : 'Data & Backup'}
              </h2>
              <div className="grid sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="nl-btn-outline w-full justify-center"
                >
                  <Download className="w-4 h-4 text-[#1B2A4A]" />
                  {isHi ? 'बैकअप डाउनलोड करें' : 'Download Backup'}
                </button>
                <button
                  type="button"
                  onClick={handleRemoveSample}
                  className="nl-btn-outline w-full justify-center text-[#B91C1C] border-[#B91C1C]/30 hover:bg-[#B91C1C]/5"
                >
                  <Trash2 className="w-4 h-4" />
                  {isHi ? 'सैंपल डेटा हटाएं' : 'Remove Sample Data'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Chamber Profile */}
        {tab === 'chamber' && (
          <form onSubmit={handleSaveChamber} className="nl-card p-4 space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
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
              <label className="nl-label">Chamber Address</label>
              <textarea
                rows={2}
                value={form.chamberAddress}
                onChange={(e) => setForm({ ...form, chamberAddress: e.target.value })}
                className="nl-input"
              />
            </div>
            <button type="submit" disabled={saving} className="nl-btn-primary w-full sm:w-auto">
              <Save className="w-4 h-4 text-[#C9A24B]" />
              {saving ? 'Saving…' : isHi ? 'सेव करें' : 'Save Details'}
            </button>
          </form>
        )}

        {/* TAB 3: Collapsible Dropdown Lists for Courts & Hearing Stages */}
        {tab === 'lists' && (
          <div className="space-y-2.5">
            {/* Courts Dropdown */}
            <div className="nl-card overflow-hidden">
              <button
                type="button"
                onClick={() => setCourtsOpen((v) => !v)}
                aria-expanded={courtsOpen}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#F8F9FC] transition"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[var(--text-body)] font-semibold text-[#1B2A4A]">
                    {isHi ? 'कोर्ट्स (Courts)' : 'Courts'}
                  </span>
                  <span className="rounded-full bg-[#F3F5FA] border border-[#DCE1EA] px-2 py-0.5 text-[12px] font-semibold text-[#4B5563] tabular-nums">
                    {courts.length}
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#4B5563] shrink-0 transition-transform duration-200 ${
                    courtsOpen ? 'rotate-180 text-[#1B2A4A]' : ''
                  }`}
                />
              </button>

              {courtsOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-[#E5E8EF] space-y-2.5">
                  <div className="flex gap-2">
                    <input
                      value={newCourt}
                      onChange={(e) => setNewCourt(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCourt();
                        }
                      }}
                      placeholder={isHi ? 'नया कोर्ट लिखें…' : 'Add court name…'}
                      className="nl-input flex-1 min-w-0"
                    />
                    <button
                      type="button"
                      onClick={addCourt}
                      className="nl-btn-primary px-4 shrink-0"
                    >
                      <Plus className="w-4 h-4 text-[#C9A24B]" /> Add
                    </button>
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-[#F1F3F7] rounded-[10px] border border-[#E5E8EF]">
                    {courts.length === 0 ? (
                      <div className="px-3 py-3 text-center text-[var(--text-small)] text-[#4B5563]">
                        {isHi ? 'कोई कोर्ट नहीं।' : 'No courts added.'}
                      </div>
                    ) : (
                      courts.map((c) => (
                        <div
                          key={c}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-[var(--text-small)] text-[#1B2A4A] bg-white"
                        >
                          <span className="truncate font-medium">{c}</span>
                          <button
                            type="button"
                            onClick={() => removeCourt(c)}
                            aria-label={`Remove ${c}`}
                            className="p-1 text-[#6B7280] hover:text-[#B91C1C] shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Hearing Stages Dropdown */}
            <div className="nl-card overflow-hidden">
              <button
                type="button"
                onClick={() => setStagesOpen((v) => !v)}
                aria-expanded={stagesOpen}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#F8F9FC] transition"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[var(--text-body)] font-semibold text-[#1B2A4A]">
                    {isHi ? 'सुनवाई के चरण (Stages)' : 'Hearing Stages'}
                  </span>
                  <span className="rounded-full bg-[#F3F5FA] border border-[#DCE1EA] px-2 py-0.5 text-[12px] font-semibold text-[#4B5563] tabular-nums">
                    {stages.length}
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#4B5563] shrink-0 transition-transform duration-200 ${
                    stagesOpen ? 'rotate-180 text-[#1B2A4A]' : ''
                  }`}
                />
              </button>

              {stagesOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-[#E5E8EF] space-y-2.5">
                  <div className="flex gap-2">
                    <input
                      value={newStage}
                      onChange={(e) => setNewStage(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addStage();
                        }
                      }}
                      placeholder={isHi ? 'नया चरण लिखें…' : 'Add hearing stage…'}
                      className="nl-input flex-1 min-w-0"
                    />
                    <button
                      type="button"
                      onClick={addStage}
                      className="nl-btn-primary px-4 shrink-0"
                    >
                      <Plus className="w-4 h-4 text-[#C9A24B]" /> Add
                    </button>
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-[#F1F3F7] rounded-[10px] border border-[#E5E8EF]">
                    {stages.length === 0 ? (
                      <div className="px-3 py-3 text-center text-[var(--text-small)] text-[#4B5563]">
                        {isHi ? 'कोई चरण नहीं।' : 'No stages added.'}
                      </div>
                    ) : (
                      stages.map((s) => (
                        <div
                          key={s}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-[var(--text-small)] text-[#1B2A4A] bg-white"
                        >
                          <span className="truncate font-medium">{s}</span>
                          <button
                            type="button"
                            onClick={() => removeStage(s)}
                            aria-label={`Remove ${s}`}
                            className="p-1 text-[#6B7280] hover:text-[#B91C1C] shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => saveProfile(courts, stages)}
              className="nl-btn-primary w-full sm:w-auto"
            >
              <Save className="w-4 h-4 text-[#C9A24B]" />
              {saving ? 'Saving…' : isHi ? 'लिस्ट सेव करें' : 'Save Lists'}
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
