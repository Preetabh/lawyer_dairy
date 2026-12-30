import { useEffect, useRef, useState } from 'react';
import Link from '@/lib/link';
import { AppShell } from '@/components/AppShell';
import { useAuth, type UserProfile } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { apiFetch, formatDate, formatINR } from '@/lib/api';
import {
  Camera,
  Pencil,
  Trash2,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Mail,
  BadgeCheck,
  Phone,
  MapPin,
  ShieldCheck,
  CalendarDays,
  Clock,
  IndianRupee,
  RefreshCw,
  ArrowUpRight,
  FileText,
  MessageCircle
} from 'lucide-react';

const PLAN_META: Record<
  string,
  { en: string; hi: string; defaultPrice: number; durationEn: string; durationHi: string }
> = {
  trial: { en: '1-Month Free Trial', hi: '1 माह फ़्री ट्रायल', defaultPrice: 0, durationEn: '1 Month', durationHi: '1 माह' },
  monthly: { en: '1 Month Plan', hi: '1 माह प्लान', defaultPrice: 79, durationEn: '1 Month', durationHi: '1 माह' },
  bimonthly: { en: '2 Months Plan', hi: '2 माह प्लान', defaultPrice: 149, durationEn: '2 Months', durationHi: '2 माह' },
  quarterly: { en: '3 Months Plan', hi: '3 माह प्लान', defaultPrice: 219, durationEn: '3 Months', durationHi: '3 माह' },
  halfyearly: { en: '6 Months Plan', hi: '6 माह प्लान', defaultPrice: 399, durationEn: '6 Months', durationHi: '6 माह' },
  yearly: { en: '1 Year Plan', hi: '1 वर्ष प्लान', defaultPrice: 699, durationEn: '12 Months', durationHi: '12 माह' },
  lifetime: { en: 'Lifetime Plan', hi: 'लाइफटाइम प्लान', defaultPrice: 0, durationEn: 'Unlimited', durationHi: 'असीमित' },
  custom: { en: 'Custom Plan', hi: 'कस्टम प्लान', defaultPrice: 0, durationEn: 'Custom', durationHi: 'कस्टम' }
};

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
  const [refreshingPlan, setRefreshingPlan] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [editSrc, setEditSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const editImgRef = useRef<HTMLImageElement | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const handleRefreshPlan = async () => {
    setRefreshingPlan(true);
    try {
      await refreshUser();
    } finally {
      setRefreshingPlan(false);
    }
  };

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

  const closeEditor = () => {
    if (editSrc) URL.revokeObjectURL(editSrc);
    setEditSrc(null);
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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

    if (editSrc) URL.revokeObjectURL(editSrc);
    const objectUrl = URL.createObjectURL(file);
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setEditSrc(objectUrl);
  };

  const handleSaveEditedPhoto = async () => {
    const img = editImgRef.current;
    if (!img || !editSrc) return;

    setUploadingPhoto(true);
    setError('');
    setMessage('');
    try {
      const OUT = 512;
      const VIEW = 260;
      const scaleRatio = OUT / VIEW;

      const canvas = document.createElement('canvas');
      canvas.width = OUT;
      canvas.height = OUT;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas not supported');

      ctx.fillStyle = '#1B2A4A';
      ctx.fillRect(0, 0, OUT, OUT);

      const baseScale = Math.max(VIEW / img.naturalWidth, VIEW / img.naturalHeight);
      const totalScale = baseScale * zoom * scaleRatio;

      ctx.save();
      ctx.translate(OUT / 2 + offset.x * scaleRatio, OUT / 2 + offset.y * scaleRatio);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(totalScale, totalScale);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      ctx.restore();

      const blob: Blob = await new Promise((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to export image'))),
          'image/jpeg',
          0.92
        )
      );

      const fd = new FormData();
      fd.append('avatar', blob, 'avatar.jpg');
      const data = await apiFetch<{ user: UserProfile }>('/auth/avatar', {
        method: 'POST',
        body: fd
      });
      setUser(data.user);
      closeEditor();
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
      setPhotoOpen(false);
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

  const sub = user?.subscription;
  const planKey = sub?.plan || 'lifetime';
  const planMeta = PLAN_META[planKey] || PLAN_META.custom;
  const planDisplayName = sub?.planLabel?.trim()
    ? sub.planLabel.trim()
    : isHi
    ? planMeta.hi
    : planMeta.en;
  const subState = user?.subscriptionState || 'lifetime';
  const daysRem = user?.daysRemaining;
  const isSuspended = user?.role !== 'admin' && user?.accountStatus === 'suspended';

  const statusBadge = isSuspended
    ? {
        label: isHi ? 'निलंबित' : 'Suspended',
        cls: 'bg-[#B91C1C] text-white border-[#F87171]/60',
        dot: '#FFFFFF',
        barColor: '#B91C1C'
      }
    : subState === 'expired'
    ? {
        label: isHi ? 'समाप्त' : 'Expired',
        cls: 'bg-[#B91C1C] text-white border-[#F87171]/60',
        dot: '#FFFFFF',
        barColor: '#B91C1C'
      }
    : subState === 'expires_today'
    ? {
        label: isHi ? 'आज समाप्त' : 'Expires Today',
        cls: 'bg-[#B91C1C] text-white border-[#F87171]/60',
        dot: '#FFFFFF',
        barColor: '#B91C1C'
      }
    : subState === 'expiring_3d' || subState === 'expiring_soon'
    ? {
        label: isHi ? `${daysRem ?? 0} दिन शेष` : 'Expiring Soon',
        cls: 'bg-[#D97706] text-white border-[#FBBF24]/60',
        dot: '#FFFFFF',
        barColor: '#D97706'
      }
    : subState === 'lifetime'
    ? {
        label: isHi ? 'लाइफटाइम सक्रिय' : 'Lifetime Active',
        cls: 'bg-[#15803D] text-white border-[#4ADE80]/50',
        dot: '#FFFFFF',
        barColor: '#15803D'
      }
    : {
        label: isHi ? 'सक्रिय' : 'Active',
        cls: 'bg-[#15803D] text-white border-[#4ADE80]/50',
        dot: '#FFFFFF',
        barColor: '#15803D'
      };

  const amountValue =
    sub?.amountPaid !== undefined && sub?.amountPaid !== null ? sub.amountPaid : planMeta.defaultPrice;
  const feeDisplay =
    planKey === 'lifetime' && amountValue === 0
      ? isHi
        ? 'लाइफटाइम'
        : 'Lifetime'
      : amountValue === 0
      ? isHi
        ? '₹0 (फ़्री)'
        : '₹0 (Free)'
      : formatINR(amountValue);

  const remainingText =
    subState === 'lifetime'
      ? isHi
        ? 'असीमित'
        : 'Unlimited'
      : subState === 'expired'
      ? isHi
        ? `${Math.abs(daysRem ?? 0)} दिन समाप्त`
        : `${Math.abs(daysRem ?? 0)}d overdue`
      : subState === 'expires_today'
      ? isHi
        ? 'आज अंतिम दिन'
        : 'Ends today'
      : isHi
      ? `${daysRem ?? 0} दिन शेष`
      : `${daysRem ?? 0} day${daysRem === 1 ? '' : 's'} left`;

  const progressPct = (() => {
    if (subState === 'lifetime' || !sub?.endDate) return 100;
    if (subState === 'expired') return 0;
    const total = sub.totalDays && sub.totalDays > 0 ? sub.totalDays : null;
    if (!total || daysRem === null || daysRem === undefined) return 100;
    return Math.max(4, Math.min(100, Math.round((daysRem / total) * 100)));
  })();

  const fmtPlanDate = (val?: string | null) => {
    if (!val) return '—';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return '—';
    return isHi
      ? d.toLocaleDateString('hi-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      : formatDate(val);
  };

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-4">
        <div>
          <h1 className="nl-page-title">{isHi ? 'मेरी प्रोफ़ाइल' : 'My Profile'}</h1>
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

        {/* Profile Photo Card */}
        <section className="nl-card p-5 border-l-[4px] border-l-[#1B2A4A]">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="relative shrink-0 self-start">
              <button
                type="button"
                onClick={() => (user?.avatarUrl ? setPhotoOpen(true) : fileRef.current?.click())}
                aria-label={user?.avatarUrl ? 'View profile photo' : 'Upload profile photo'}
                className="block rounded-full focus:outline-none focus:ring-2 focus:ring-[#C9A24B]"
              >
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="w-24 h-24 rounded-full object-cover border-[3px] border-[#1B2A4A] shadow-sm bg-[#F3F5FA] hover:opacity-95 transition"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-full bg-[#1B2A4A] border-[3px] border-[#C9A24B] flex items-center justify-center shadow-sm">
                    <span className="text-[var(--text-title)] font-semibold" style={{ color: '#C9A24B' }}>
                      {initials || 'AV'}
                    </span>
                  </div>
                )}
              </button>
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileRef.current?.click()}
                aria-label={user?.avatarUrl ? (isHi ? 'फ़ोटो एडिट करें' : 'Edit photo') : (isHi ? 'फ़ोटो अपलोड करें' : 'Upload photo')}
                className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-[#1B2A4A] border-2 border-white text-[#C9A24B] flex items-center justify-center shadow hover:bg-[#24375E] transition"
              >
                {uploadingPhoto ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : user?.avatarUrl ? (
                  <Pencil className="w-4 h-4" />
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
                  {user?.avatarUrl ? (
                    <Pencil className="w-4 h-4 text-[#C9A24B]" />
                  ) : (
                    <Camera className="w-4 h-4 text-[#C9A24B]" />
                  )}
                  {uploadingPhoto
                    ? isHi
                      ? 'अपलोड हो रहा है…'
                      : 'Uploading…'
                    : user?.avatarUrl
                    ? isHi
                      ? 'फ़ोटो एडिट करें'
                      : 'Edit Photo'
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
                {isHi ? 'JPG, PNG या WEBP · अधिकतम 5 MB' : 'JPG, PNG, or WEBP · Max 5 MB'}
              </p>
            </div>
          </div>
        </section>

        {/* Active Plan & Validity Card (Managed Live from Admin Panel) */}
        <section className="nl-card overflow-hidden">
          <div className="bg-[#1B2A4A] text-white px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-full bg-[#24375E] border border-[#C9A24B]/60 text-[#C9A24B] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="text-[var(--text-small)] font-semibold text-[#C9A24B] leading-tight">
                  {isHi ? 'मेरा वर्तमान प्लान' : 'Current Plan & Validity'}
                </div>
                <h2 className="text-[var(--text-heading)] font-semibold text-white leading-tight truncate">
                  {planDisplayName}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[var(--text-small)] font-semibold ${statusBadge.cls}`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: statusBadge.dot }}
                />
                {statusBadge.label}
              </span>
              <button
                type="button"
                onClick={handleRefreshPlan}
                disabled={refreshingPlan}
                aria-label={isHi ? 'प्लान स्टेटस रीफ़्रेश करें' : 'Refresh plan status'}
                title={isHi ? 'रीफ़्रेश करें' : 'Refresh plan'}
                className="min-w-[44px] min-h-[44px] rounded-full bg-[#24375E] hover:bg-[#2F4674] border border-white/15 text-white flex items-center justify-center transition"
              >
                <RefreshCw className={`w-4 h-4 ${refreshingPlan ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
              <div className="rounded-[12px] bg-[#F8F9FC] border border-[#E5E8EF] p-3 min-w-0">
                <div className="flex items-center gap-1.5 text-[var(--text-small)] text-[#4B5563]">
                  <IndianRupee className="w-3.5 h-3.5 text-[#1B2A4A] shrink-0" />
                  <span className="truncate">{isHi ? 'प्लान शुल्क' : 'Plan Fee'}</span>
                </div>
                <div className="text-[var(--text-body)] font-semibold text-[#1B2A4A] mt-1 truncate">
                  {feeDisplay}
                </div>
              </div>

              <div className="rounded-[12px] bg-[#F8F9FC] border border-[#E5E8EF] p-3 min-w-0">
                <div className="flex items-center gap-1.5 text-[var(--text-small)] text-[#4B5563]">
                  <CalendarDays className="w-3.5 h-3.5 text-[#1B2A4A] shrink-0" />
                  <span className="truncate">{isHi ? 'शुरू तारीख' : 'Valid From'}</span>
                </div>
                <div className="text-[var(--text-table)] font-semibold text-[#1B2A4A] mt-1 truncate">
                  {fmtPlanDate(sub?.startDate || user?.createdAt)}
                </div>
              </div>

              <div className="rounded-[12px] bg-[#F8F9FC] border border-[#E5E8EF] p-3 min-w-0">
                <div className="flex items-center gap-1.5 text-[var(--text-small)] text-[#4B5563]">
                  <CalendarDays className="w-3.5 h-3.5 text-[#1B2A4A] shrink-0" />
                  <span className="truncate">{isHi ? 'वैधता तक' : 'Valid Until'}</span>
                </div>
                <div className="text-[var(--text-table)] font-semibold text-[#1B2A4A] mt-1 truncate">
                  {subState === 'lifetime' || !sub?.endDate
                    ? isHi
                      ? 'कोई समाप्ति नहीं'
                      : 'No Expiry'
                    : fmtPlanDate(sub.endDate)}
                </div>
              </div>

              <div className="rounded-[12px] bg-[#F8F9FC] border border-[#E5E8EF] p-3 min-w-0">
                <div className="flex items-center gap-1.5 text-[var(--text-small)] text-[#4B5563]">
                  <Clock className="w-3.5 h-3.5 text-[#1B2A4A] shrink-0" />
                  <span className="truncate">{isHi ? 'शेष समय' : 'Remaining'}</span>
                </div>
                <div
                  className="text-[var(--text-table)] font-semibold mt-1 truncate"
                  style={{ color: statusBadge.barColor }}
                >
                  {remainingText}
                </div>
              </div>
            </div>

            {subState !== 'lifetime' && sub?.endDate && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[var(--text-small)] text-[#4B5563]">
                  <span>{isHi ? 'वैधता प्रगति' : 'Plan Validity Remaining'}</span>
                  <span className="font-semibold tabular-nums" style={{ color: statusBadge.barColor }}>
                    {progressPct}%
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[#F3F5FA] border border-[#E5E8EF] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${progressPct}%`,
                      backgroundColor: statusBadge.barColor
                    }}
                  />
                </div>
              </div>
            )}

            {sub?.notes && (
              <div className="flex items-start gap-2 rounded-[12px] bg-[#F3F5FA] border border-[#DCE1EA] px-3.5 py-2.5 text-[var(--text-small)] text-[#1F2937]">
                <FileText className="w-4 h-4 text-[#1B2A4A] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-semibold text-[#1B2A4A]">
                    {isHi ? 'प्लान विवरण / भुगतान संदर्भ: ' : 'Remarks / Payment Ref: '}
                  </span>
                  <span>{sub.notes}</span>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-2 border-t border-[#E5E8EF]">
              <div className="space-y-0.5 text-[var(--text-small)] text-[#4B5563] tabular-nums">
                <div>
                  {user?.role === 'admin'
                    ? isHi
                      ? 'एडमिन खाता — सभी प्लान एडमिन पैनल से प्रबंधित होते हैं।'
                      : 'Platform Admin account — manage all advocate plans from Admin Portal.'
                    : isHi
                    ? 'प्लान दरें: ₹79 (1 माह) · ₹149 (2 माह) · ₹399 (6 माह) · ₹699 (1 वर्ष)'
                    : 'Standard plans: ₹79 (1m) · ₹149 (2m) · ₹399 (6m) · ₹699 (1y)'}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <a href="tel:+919194134646" className="hover:text-[#1B2A4A] font-semibold">
                    +91-9194134646
                  </a>
                  <span>·</span>
                  <a
                    href="https://instagram.com/digenttech"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#1B2A4A] font-semibold"
                  >
                    Instagram: @digenttech
                  </a>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {user?.role === 'admin' ? (
                  <Link href="/admin" className="nl-btn-primary">
                    <ShieldCheck className="w-4 h-4 text-[#C9A24B]" />
                    <span>{isHi ? 'एडमिन पैनल खोलें' : 'Open Admin Portal'}</span>
                  </Link>
                ) : (
                  <>
                    <Link href="/#pricing" className="nl-btn-outline">
                      <span>{isHi ? 'सभी प्लान देखें' : 'View Plans'}</span>
                    </Link>
                    <a
                      href={`https://wa.me/919194134646?text=${encodeURIComponent(
                        `Namaste DigentTech Team,\n\nI would like to renew/upgrade my CourtRegister plan.\n\nName: ${user?.name || ''}\nEmail: ${user?.email || ''}\nPhone: ${user?.phone || ''}\nCurrent Plan: ${planDisplayName}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2 rounded-full bg-[#15803D] hover:bg-[#166534] text-white text-[var(--text-table)] font-semibold shadow-sm transition"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{isHi ? 'WhatsApp पर रिन्यू' : 'Renew on WhatsApp'}</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                  </>
                )}
              </div>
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

      {/* Full-Screen Profile Photo Viewer */}
      {photoOpen && user?.avatarUrl && (
        <div
          className="fixed inset-0 z-[90] bg-black flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Profile photo full screen"
        >
          <div className="flex items-center justify-between px-4 py-3 text-white bg-black/60 shrink-0">
            <span className="font-semibold text-[var(--text-body)] truncate pr-2">
              {user.name}
            </span>
            <button
              type="button"
              onClick={() => setPhotoOpen(false)}
              aria-label="Close full screen preview"
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5 text-white" />
            </button>
          </div>

          <div
            className="flex-1 flex items-center justify-center p-2 overflow-hidden"
            onClick={() => setPhotoOpen(false)}
          >
            <img
              src={user.avatarUrl}
              alt={user.name}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-full w-auto h-auto object-contain select-none"
            />
          </div>

          <div className="flex items-center justify-center gap-3 px-4 py-4 pb-safe bg-black/60 shrink-0">
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => {
                setPhotoOpen(false);
                fileRef.current?.click();
              }}
              className="nl-btn-primary px-6"
            >
              <Pencil className="w-4 h-4 text-[#C9A24B]" />
              {isHi ? 'एडिट करें' : 'Edit Photo'}
            </button>
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={handleRemovePhoto}
              className="nl-btn-outline bg-white/10 border-white/25 text-white hover:bg-[#B91C1C]"
            >
              <Trash2 className="w-4 h-4" />
              {isHi ? 'हटाएँ' : 'Remove'}
            </button>
          </div>
        </div>
      )}

      {/* Photo Crop / Zoom / Rotate Editor Before Upload */}
      {editSrc && (
        <div
          className="fixed inset-0 z-[95] bg-black/95 flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Edit profile photo"
        >
          <div className="flex items-center justify-between px-4 py-3 text-white shrink-0">
            <span className="font-semibold text-[var(--text-body)]">
              {isHi ? 'फ़ोटो एडिट करें' : 'Edit Photo'}
            </span>
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={closeEditor}
              aria-label="Cancel photo edit"
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
            >
              <X className="w-5 h-5 text-white" />
            </button>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center gap-5 px-4 overflow-hidden">
            <div
              className="relative w-[260px] h-[260px] rounded-full overflow-hidden border-[3px] border-[#C9A24B] bg-[#1B2A4A] touch-none cursor-grab active:cursor-grabbing select-none shadow-2xl"
              onPointerDown={(e) => {
                (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                dragRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current) return;
                setOffset({
                  x: dragRef.current.ox + (e.clientX - dragRef.current.x),
                  y: dragRef.current.oy + (e.clientY - dragRef.current.y)
                });
              }}
              onPointerUp={() => {
                dragRef.current = null;
              }}
              onPointerCancel={() => {
                dragRef.current = null;
              }}
            >
              <img
                ref={editImgRef}
                src={editSrc}
                alt="Crop preview"
                draggable={false}
                className="absolute left-1/2 top-1/2 max-w-none max-h-none min-w-full min-h-full object-cover pointer-events-none select-none"
                style={{
                  transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) rotate(${rotation}deg) scale(${zoom})`,
                  transformOrigin: 'center center'
                }}
              />
            </div>

            <div className="w-full max-w-[280px] flex items-center gap-3 text-white">
              <ZoomOut className="w-4 h-4 text-white/75 shrink-0" />
              <input
                type="range"
                min={0.3}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                aria-label="Zoom"
                className="flex-1 accent-[#C9A24B]"
              />
              <ZoomIn className="w-4 h-4 text-white/75 shrink-0" />
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                aria-label="Rotate 90 degrees"
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
              >
                <RotateCw className="w-4 h-4 text-[#C9A24B]" />
              </button>
            </div>
            <p className="text-[12px] text-white/60">
              {isHi ? 'फ़ोटो को खींचकर सही जगह सेट करें' : 'Drag photo to position inside the circle'}
            </p>
          </div>

          <div className="flex items-center justify-center gap-3 px-4 py-4 pb-safe shrink-0 bg-black/60">
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={closeEditor}
              className="nl-btn-outline bg-white/10 border-white/25 text-white hover:bg-white/20 px-5"
            >
              {isHi ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={handleSaveEditedPhoto}
              className="nl-btn-primary px-6"
            >
              {uploadingPhoto ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#C9A24B]" />
              ) : (
                <Save className="w-4 h-4 text-[#C9A24B]" />
              )}
              {uploadingPhoto
                ? isHi
                  ? 'अपलोड हो रहा है…'
                  : 'Uploading…'
                : isHi
                ? 'सेव व अपलोड'
                : 'Save & Upload'}
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
