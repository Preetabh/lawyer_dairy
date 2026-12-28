'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { useAuth, UserProfile } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { apiFetch } from '@/lib/api';
import {
  Camera,
  Trash2,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Settings,
  Mail,
  BadgeCheck,
  Phone,
  MapPin
} from 'lucide-react';

export default function ProfilePage() {
  const { user, setUser, refreshUser } = useAuth();
  const { lang } = useLanguage();
  const isHi = lang === 'hi';
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    name: '',
    barCouncilNo: '',
    phone: '',
    chamberAddress: ''
  });
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        barCouncilNo: user.barCouncilNo || '',
        phone: user.phone || '',
        chamberAddress: user.chamberAddress || ''
      });
    }
  }, [user]);

  const initials = (user?.name || 'A')
    .replace(/^Adv\.?\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('');

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');
    setMessage('');

    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setError(
        isHi
          ? 'कृपया JPG, PNG या WEBP इमेज चुनें।'
          : 'Please choose a JPG, PNG, or WEBP image.'
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(
        isHi
          ? 'फ़ोटो 5 MB से छोटी होनी चाहिए।'
          : 'Profile photo must be smaller than 5 MB.'
      );
      return;
    }

    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const data = await apiFetch<{ user: UserProfile }>('/auth/avatar', {
        method: 'POST',
        body: fd
      });
      setUser(data.user);
      setMessage(isHi ? 'प्रोफ़ाइल फ़ोटो अपडेट हो गई।' : 'Profile photo updated.');
    } catch (err: any) {
      setError(
        err.message ||
          (isHi ? 'फ़ोटो अपलोड नहीं हो पाई।' : 'Could not upload profile photo.')
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!confirm(isHi ? 'प्रोफ़ाइल फ़ोटो हटाएँ?' : 'Remove your profile photo?')) return;
    setError('');
    setMessage('');
    setUploadingPhoto(true);
    try {
      const data = await apiFetch<{ user: UserProfile }>('/auth/avatar', {
        method: 'DELETE'
      });
      setUser(data.user);
      setMessage(isHi ? 'प्रोफ़ाइल फ़ोटो हटा दी गई।' : 'Profile photo removed.');
    } catch (err: any) {
      setError(err.message || (isHi ? 'फ़ोटो नहीं हट पाई।' : 'Could not remove photo.'));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!form.name.trim()) {
      setError(isHi ? 'पूरा नाम आवश्यक है।' : 'Full name is required.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(form)
      });
      await refreshUser();
      setMessage(isHi ? 'प्रोफ़ाइल सहेजी गई।' : 'Profile saved successfully.');
    } catch (err: any) {
      setError(err.message || (isHi ? 'प्रोफ़ाइल अपडेट विफल।' : 'Could not update profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="nl-page-title">{isHi ? 'मेरी प्रोफ़ाइल' : 'My Profile'}</h1>
            <p className="text-[var(--text-table)] text-[#4B5563] mt-0.5">
              {isHi
                ? 'अपनी फ़ोटो, नाम और चैंबर जानकारी यहाँ से अपडेट करें।'
                : 'Manage your profile photo, contact details, and chamber information.'}
            </p>
          </div>
          <Link href="/settings" className="nl-btn-outline">
            <Settings className="w-4 h-4 text-[#1B2A4A]" />
            {isHi ? 'सेटिंग्स व बैकअप' : 'Settings & Backup'}
          </Link>
        </div>

        {message && (
          <div className="flex items-center gap-2 rounded-[8px] border border-[#15803D]/30 bg-[#15803D]/10 px-4 py-2.5 text-[var(--text-table)] text-[#15803D]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{message}</span>
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-[8px] border border-[#B91C1C]/30 bg-[#B91C1C]/10 px-4 py-2.5 text-[var(--text-table)] text-[#B91C1C]"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Profile Photo Card (Cloudinary) */}
        <section className="nl-card p-5 border-l-[4px] border-l-[#1B2A4A]">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="relative shrink-0 self-start">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="w-24 h-24 rounded-full object-cover border-[3px] border-[#1B2A4A] shadow-sm bg-[#F3F5FA]"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-[#1B2A4A] border-[3px] border-[#C9A24B] text-[#C9A24B] flex items-center justify-center text-[var(--text-title)] font-semibold shadow-sm">
                  {initials || 'AV'}
                </div>
              )}
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileRef.current?.click()}
                aria-label={isHi ? 'फ़ोटो बदलें' : 'Change photo'}
                className="absolute bottom-0 right-0 w-11 h-11 rounded-full bg-[#1B2A4A] border-2 border-white text-[#C9A24B] flex items-center justify-center shadow hover:bg-[#24375E] transition"
              >
                {uploadingPhoto ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </div>

            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <h2 className="nl-section-heading truncate">{user?.name}</h2>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-[var(--text-small)] text-[#4B5563]">
                  <span className="inline-flex items-center gap-1 min-w-0">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{user?.email}</span>
                  </span>
                  {user?.barCouncilNo && (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <BadgeCheck className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                      {user.barCouncilNo}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => fileRef.current?.click()}
                  className="nl-btn-primary"
                >
                  <Camera className="w-4 h-4 text-[#C9A24B]" />
                  {uploadingPhoto
                    ? isHi
                      ? 'अपलोड हो रहा है…'
                      : 'Uploading…'
                    : user?.avatarUrl
                    ? isHi
                      ? 'फ़ोटो बदलें'
                      : 'Change Photo'
                    : isHi
                    ? 'फ़ोटो अपलोड करें'
                    : 'Upload Photo'}
                </button>
                {user?.avatarUrl && (
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={handleRemovePhoto}
                    className="nl-btn-outline text-[#B91C1C] border-[#B91C1C]/30 hover:bg-[#B91C1C]/5"
                  >
                    <Trash2 className="w-4 h-4" />
                    {isHi ? 'हटाएँ' : 'Remove'}
                  </button>
                )}
              </div>
              <p className="text-[var(--text-small)] text-[#4B5563]">
                {isHi
                  ? 'JPG, PNG या WEBP · अधिकतम 5 MB · Cloudinary पर सुरक्षित'
                  : 'JPG, PNG, or WEBP · Max 5 MB · Stored on Cloudinary'}
              </p>
            </div>
          </div>
        </section>

        {/* Editable Advocate Profile Form */}
        <form onSubmit={handleSave} className="nl-card p-5 space-y-4">
          <h2 className="nl-section-heading border-b border-[#E5E7EB] pb-2">
            {isHi ? 'अधिवक्ता विवरण' : 'Advocate Details'}
          </h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="nl-label" htmlFor="prof-name">
                {isHi ? 'पूरा नाम' : 'Full Name'}
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="nl-input"
              />
            </div>

            <div>
              <label className="nl-label" htmlFor="prof-email">
                {isHi ? 'ईमेल (लॉगिन)' : 'Email (Login)'}
              </label>
              <input
                id="prof-email"
                type="email"
                value={user?.email || ''}
                disabled
                className="nl-input bg-[#F8F7F4] text-[#4B5563] cursor-not-allowed"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="nl-label" htmlFor="prof-bar">
                <span className="inline-flex items-center gap-1">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  {isHi ? 'बार काउंसिल नंबर' : 'Bar Council No.'}
                </span>
              </label>
              <input
                id="prof-bar"
                type="text"
                value={form.barCouncilNo}
                onChange={(e) => setForm({ ...form, barCouncilNo: e.target.value })}
                placeholder="D/1842/2014"
                className="nl-input tabular-nums"
              />
            </div>

            <div>
              <label className="nl-label" htmlFor="prof-phone">
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" />
                  {isHi ? 'मोबाइल नंबर' : 'Phone'}
                </span>
              </label>
              <input
                id="prof-phone"
                type="tel"
                inputMode="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98110 00000"
                className="nl-input tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="nl-label" htmlFor="prof-chamber">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {isHi ? 'चैंबर पता' : 'Chamber Address'}
              </span>
            </label>
            <textarea
              id="prof-chamber"
              rows={2}
              value={form.chamberAddress}
              onChange={(e) => setForm({ ...form, chamberAddress: e.target.value })}
              placeholder="Chamber No., Court Complex, City"
              className="nl-input"
            />
          </div>

          <div className="pt-1">
            <button type="submit" disabled={saving} className="nl-btn-primary w-full sm:w-auto">
              <Save className="w-4 h-4 text-[#C9A24B]" />
              {saving
                ? isHi
                  ? 'सहेजा जा रहा है…'
                  : 'Saving…'
                : isHi
                ? 'प्रोफ़ाइल सहेजें'
                : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
