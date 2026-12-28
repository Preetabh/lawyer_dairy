'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';
import { BrandLogo } from '@/components/BrandLogo';
import { apiFetch } from '@/lib/api';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ArrowLeft
} from 'lucide-react';

type Step = 'email' | 'otp' | 'reset' | 'done';

export default function ForgotPasswordPage() {
  const { lang, setLang } = useLanguage();
  const isHi = lang === 'hi';

  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const sendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setInfo('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      setError(
        isHi ? 'कृपया सही ईमेल पता दर्ज करें।' : 'Please enter a valid email address.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail })
      });
      setEmail(cleanEmail);
      setStep('otp');
      setCooldown(60);
      setInfo(
        isHi
          ? 'यदि यह ईमेल पंजीकृत है, तो 6 अंकों का OTP भेज दिया गया है।'
          : data.message || 'If registered, a 6-digit OTP has been sent to your email.'
      );
    } catch (err: any) {
      setError(
        err.message ||
          (isHi ? 'OTP भेजने में समस्या आई।' : 'Could not send OTP email.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    const cleanOtp = otp.replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError(
        isHi ? 'कृपया 6 अंकों का OTP दर्ज करें।' : 'Please enter the 6-digit OTP.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiFetch('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp: cleanOtp })
      });
      setResetToken(data.resetToken);
      setOtp('');
      setStep('reset');
      setInfo(
        isHi
          ? 'OTP सत्यापित हो गया। अब नया पासवर्ड सेट करें।'
          : 'OTP verified. Set your new password below.'
      );
    } catch (err: any) {
      setError(err.message || (isHi ? 'गलत या एक्सपायर OTP।' : 'Invalid or expired OTP.'));
    } finally {
      setSubmitting(false);
    }
  };

  const resetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (newPassword.length < 6) {
      setError(
        isHi
          ? 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।'
          : 'Password must be at least 6 characters.'
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(
        isHi ? 'दोनों पासवर्ड मेल नहीं खा रहे हैं।' : 'Passwords do not match.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, resetToken, newPassword })
      });
      setResetToken('');
      setNewPassword('');
      setConfirmPassword('');
      setStep('done');
    } catch (err: any) {
      setError(
        err.message ||
          (isHi ? 'पासवर्ड अपडेट नहीं हो पाया।' : 'Could not reset password.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-lang={lang}
      className="min-h-[100dvh] bg-[#F8F7F4] text-[#1F2937] flex flex-col p-4 sm:p-6"
    >
      {/* Minimal top bar — language switcher only */}
      <header className="flex justify-end">
        <div
          role="group"
          aria-label="Language"
          className="inline-flex items-center gap-0.5 rounded-[8px] bg-[#1B2A4A] p-0.5 text-[var(--text-small)]"
        >
          <button
            type="button"
            onClick={() => setLang('en')}
            aria-pressed={lang === 'en'}
            className={`px-2.5 min-w-[2.75rem] rounded-[6px] font-semibold transition ${
              lang === 'en'
                ? 'bg-[#C9A24B] text-[#1B2A4A]'
                : 'text-white/85 hover:text-white'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLang('hi')}
            aria-pressed={lang === 'hi'}
            className={`px-2.5 rounded-[6px] font-semibold transition ${
              lang === 'hi'
                ? 'bg-[#C9A24B] text-[#1B2A4A]'
                : 'text-white/85 hover:text-white'
            }`}
          >
            हिन्दी
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center py-6">
        <div className="w-full max-w-[380px] animate-nl-page-enter">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="rounded-[10px] border border-[#E5E7EB] shadow-sm bg-white p-0.5 mb-3">
              <BrandLogo size={42} />
            </div>
            <h1 className="nl-brand-title text-[#1B2A4A]">CourtRegister</h1>
            <p className="text-[var(--text-small)] text-[#4B5563] mt-0.5">
              {isHi ? 'अधिवक्ता डायरी' : 'Advocate Diary'}
            </p>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-[10px] shadow-[0_1px_3px_rgba(27,42,74,0.06)] p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="nl-section-heading">
                {step === 'email' && (isHi ? 'पासवर्ड रीसेट' : 'Reset password')}
                {step === 'otp' && (isHi ? 'OTP सत्यापित करें' : 'Verify OTP')}
                {step === 'reset' && (isHi ? 'नया पासवर्ड' : 'New password')}
                {step === 'done' && (isHi ? 'पासवर्ड बदल गया' : 'Password updated')}
              </h2>
              {step !== 'done' && (
                <span className="rounded-full bg-[#F3F5FA] border border-[#E5E7EB] px-2.5 py-0.5 text-[var(--text-small)] font-semibold text-[#1B2A4A] tabular-nums">
                  {step === 'email' ? '1/3' : step === 'otp' ? '2/3' : '3/3'}
                </span>
              )}
            </div>

            {error && (
              <div
                id="forgot-error"
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-[8px] border border-[#B91C1C]/25 bg-[#B91C1C]/[0.06] px-3 py-2.5 text-[var(--text-small)] text-[#B91C1C]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {info && step !== 'done' && (
              <div className="mb-4 rounded-[8px] border border-[#2563EB]/25 bg-[#2563EB]/[0.06] px-3 py-2.5 text-[var(--text-small)] text-[#2563EB]">
                {info}
              </div>
            )}

            {/* Step 1: Enter Gmail / Email */}
            {step === 'email' && (
              <form onSubmit={sendOtp} noValidate className="space-y-4">
                <p className="text-[var(--text-table)] text-[#4B5563]">
                  {isHi
                    ? 'अपना पंजीकृत Gmail / ईमेल दर्ज करें। हम 6 अंकों का OTP भेजेंगे।'
                    : 'Enter your registered email address and we will send a 6-digit OTP.'}
                </p>
                <div>
                  <label className="nl-label" htmlFor="fp-email">
                    {isHi ? 'ईमेल' : 'Email'}
                  </label>
                  <input
                    id="fp-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'forgot-error' : undefined}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="advocate@gmail.com"
                    className="nl-input"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="nl-btn-primary w-full"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#C9A24B]" />
                      {isHi ? 'OTP भेजा जा रहा है…' : 'Sending OTP…'}
                    </>
                  ) : (
                    <>{isHi ? 'OTP भेजें' : 'Send OTP'}</>
                  )}
                </button>
              </form>
            )}

            {/* Step 2: Verify 6-digit OTP */}
            {step === 'otp' && (
              <form onSubmit={verifyOtp} noValidate className="space-y-4">
                <p className="text-[var(--text-table)] text-[#4B5563]">
                  {isHi ? 'OTP इस ईमेल पर भेजा गया है:' : 'Enter the 6-digit OTP sent to:'}{' '}
                  <span className="font-semibold text-[#1B2A4A]">{email}</span>
                </p>
                <div>
                  <label className="nl-label" htmlFor="fp-otp">
                    {isHi ? '6 अंकों का OTP' : '6-digit OTP'}
                  </label>
                  <input
                    id="fp-otp"
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'forgot-error' : undefined}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="nl-input text-center tracking-[0.45em] font-semibold tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="nl-btn-primary w-full"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#C9A24B]" />
                      {isHi ? 'जाँच हो रही है…' : 'Verifying…'}
                    </>
                  ) : (
                    <>{isHi ? 'OTP सत्यापित करें' : 'Verify OTP'}</>
                  )}
                </button>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E7EB]">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('email');
                      setError('');
                      setInfo('');
                      setOtp('');
                    }}
                    className="text-[var(--text-small)] font-semibold text-[#4B5563] hover:text-[#1B2A4A] px-1"
                  >
                    {isHi ? 'ईमेल बदलें' : 'Change email'}
                  </button>
                  <button
                    type="button"
                    disabled={cooldown > 0 || submitting}
                    onClick={() => sendOtp()}
                    className="text-[var(--text-small)] font-semibold text-[#1B2A4A] disabled:text-[#4B5563] hover:underline px-1 tabular-nums"
                  >
                    {cooldown > 0
                      ? isHi
                        ? `पुनः भेजें (${cooldown}s)`
                        : `Resend (${cooldown}s)`
                      : isHi
                      ? 'OTP पुनः भेजें'
                      : 'Resend OTP'}
                  </button>
                </div>
              </form>
            )}

            {/* Step 3: Set New Password */}
            {step === 'reset' && (
              <form onSubmit={resetPassword} noValidate className="space-y-4">
                <div>
                  <label className="nl-label" htmlFor="fp-new-pass">
                    {isHi ? 'नया पासवर्ड (न्यूनतम 6 अक्षर)' : 'New password (min 6 characters)'}
                  </label>
                  <div className="relative">
                    <input
                      id="fp-new-pass"
                      name="newPassword"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      minLength={6}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder={isHi ? 'नया पासवर्ड लिखें' : 'Enter new password'}
                      className="nl-input pr-12"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[2.75rem] flex items-center justify-center rounded-[6px] text-[#4B5563] hover:text-[#1B2A4A]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="nl-label" htmlFor="fp-confirm-pass">
                    {isHi ? 'पासवर्ड दोहराएँ' : 'Confirm password'}
                  </label>
                  <input
                    id="fp-confirm-pass"
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={6}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={isHi ? 'वही पासवर्ड फिर से लिखें' : 'Re-enter new password'}
                    className="nl-input"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="nl-btn-primary w-full"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#C9A24B]" />
                      {isHi ? 'अपडेट हो रहा है…' : 'Updating…'}
                    </>
                  ) : (
                    <>{isHi ? 'पासवर्ड अपडेट करें' : 'Update password'}</>
                  )}
                </button>
              </form>
            )}

            {/* Step 4: Done */}
            {step === 'done' && (
              <div className="text-center space-y-4 py-2">
                <CheckCircle2 className="w-12 h-12 text-[#15803D] mx-auto" />
                <p className="text-[var(--text-body)] text-[#1F2937]">
                  {isHi
                    ? 'आपका पासवर्ड सफलतापूर्वक बदल गया है। अब नए पासवर्ड से लॉगिन करें।'
                    : 'Your password has been updated. You can now sign in with your new password.'}
                </p>
                <Link href="/login" className="nl-btn-primary w-full">
                  {isHi ? 'लॉगिन करें' : 'Go to sign in'}
                </Link>
              </div>
            )}
          </div>

          <p className="mt-4 text-center text-[var(--text-small)] text-[#4B5563]">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 font-semibold text-[#1B2A4A] hover:underline underline-offset-2 min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4" />
              {isHi ? 'लॉगिन पर वापस जाएँ' : 'Back to sign in'}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
