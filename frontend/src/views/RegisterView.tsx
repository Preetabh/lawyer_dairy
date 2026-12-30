import { useEffect, useState } from 'react';
import Link from '@/lib/link';
import { useRouter } from '@/lib/navigation';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { BrandLogo } from '@/components/BrandLogo';
import { apiFetch } from '@/lib/api';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Loader2,
  MailCheck
} from 'lucide-react';

type SignupStep = 'details' | 'verify';

function isValidPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export default function RegisterPage() {
  const router = useRouter();
  const { user, loading, register } = useAuth();
  const { lang, setLang } = useLanguage();
  const [step, setStep] = useState<SignupStep>('details');
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    password: '',
    barCouncilNo: '',
    chamberAddress: ''
  });
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showOptional, setShowOptional] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isHi = lang === 'hi';

  // If already logged in, go straight to Day Board
  useEffect(() => {
    if (!loading && user) {
      router.replace('/dashboard');
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const validateDetails = () => {
    if (!form.name.trim()) {
      return isHi ? 'पूरा नाम आवश्यक है।' : 'Full name is required.';
    }
    if (!isValidPhone(form.phone)) {
      return isHi
        ? 'कृपया सही मोबाइल नंबर दर्ज करें (कम से कम 10 अंक)।'
        : 'Please enter a valid mobile number (at least 10 digits).';
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      return isHi ? 'कृपया सही ईमेल पता दर्ज करें।' : 'Please enter a valid email address.';
    }
    if (form.password.length < 6) {
      return isHi
        ? 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।'
        : 'Password must be at least 6 characters.';
    }
    return '';
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setInfo('');
    const validationError = validateDetails();
    if (validationError) {
      setError(validationError);
      return;
    }

    const cleanEmail = form.email.trim().toLowerCase();
    const cleanPhone = form.phone.trim();
    setSubmitting(true);
    try {
      await apiFetch('/auth/send-signup-otp', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          phone: cleanPhone,
          email: cleanEmail
        })
      });
      setForm((prev) => ({ ...prev, email: cleanEmail, phone: cleanPhone }));
      setOtp('');
      setStep('verify');
      setCooldown(60);
      setInfo(
        isHi
          ? '6 अंकों का सत्यापन OTP आपके ईमेल पर भेज दिया गया है।'
          : 'We sent a 6-digit verification code to your email.'
      );
    } catch (err: any) {
      setError(
        err.message || (isHi ? 'OTP भेजने में समस्या आई।' : 'Could not send verification OTP.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyAndCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    const cleanOtp = otp.replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError(isHi ? 'कृपया 6 अंकों का OTP दर्ज करें।' : 'Please enter the 6-digit OTP.');
      return;
    }

    setSubmitting(true);
    try {
      const verifyData = await apiFetch<{ verificationToken: string }>('/auth/verify-signup-otp', {
        method: 'POST',
        body: JSON.stringify({
          email: form.email.trim().toLowerCase(),
          otp: cleanOtp
        })
      });

      await register({
        ...form,
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        name: form.name.trim(),
        verificationToken: verifyData.verificationToken
      });
      router.replace('/dashboard');
    } catch (err: any) {
      setError(
        err.message || (isHi ? 'गलत या एक्सपायर OTP।' : 'Invalid or expired verification code.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-lang={lang}
      className="min-h-[100dvh] bg-[#F8F7F4] text-[#1F2937] flex flex-col px-3 py-2.5 sm:px-5 sm:py-3"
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
            className={`px-3 min-h-[44px] rounded-[6px] font-semibold transition ${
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
            className={`px-3 min-h-[44px] rounded-[6px] font-semibold transition ${
              lang === 'hi'
                ? 'bg-[#C9A24B] text-[#1B2A4A]'
                : 'text-white/85 hover:text-white'
            }`}
          >
            हिन्दी
          </button>
        </div>
      </header>

      {/* Compact upper-positioned sign-up card */}
      <main className="flex-1 flex items-start justify-center pt-1 pb-6 sm:pt-2 sm:pb-6">
        <div className="w-full max-w-[440px] animate-nl-page-enter">
          <div className="flex items-center justify-center gap-3 mb-3.5">
            <div className="rounded-[12px] border border-[#E5E7EB] shadow-sm bg-white p-0.5 shrink-0">
              <BrandLogo size={38} />
            </div>
            <div className="text-left leading-tight">
              <h1 className="nl-brand-title text-[#1B2A4A]">CourtRegister</h1>
              <p className="text-[var(--text-small)] text-[#4B5563]">
                {isHi ? 'अधिवक्ता डायरी · by DigentTech' : 'Advocate Diary · by DigentTech'}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-[16px] shadow-[0_4px_16px_rgba(27,42,74,0.06)] p-4 sm:p-5">
            <h2 className="nl-section-heading mb-3.5">
              {step === 'details'
                ? isHi
                  ? 'खाता बनाएँ'
                  : 'Create account'
                : isHi
                ? 'ईमेल सत्यापित करें'
                : 'Verify email'}
            </h2>

            {error && (
              <div
                id="register-error"
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-[10px] border border-[#B91C1C]/25 bg-[#B91C1C]/[0.06] px-3 py-2.5 text-[var(--text-table)] text-[#B91C1C]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {info && !error && (
              <div className="mb-4 flex items-start gap-2 rounded-[10px] border border-[#15803D]/25 bg-[#15803D]/[0.06] px-3 py-2.5 text-[var(--text-small)] text-[#15803D]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{info}</span>
              </div>
            )}

            {step === 'details' ? (
              <form onSubmit={handleSendOtp} noValidate className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="nl-label" htmlFor="reg-name">
                      {isHi ? 'पूरा नाम *' : 'Full name *'}
                    </label>
                    <input
                      id="reg-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      placeholder="Adv. Priya Nair"
                      className="nl-input"
                    />
                  </div>

                  <div>
                    <label className="nl-label" htmlFor="reg-phone">
                      {isHi ? 'मोबाइल नंबर *' : 'Mobile number *'}
                    </label>
                    <input
                      id="reg-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      required
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="+91 98110 00000"
                      className="nl-input tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="nl-label" htmlFor="reg-email">
                    {isHi ? 'ईमेल * (OTP सत्यापन अनिवार्य)' : 'Email * (OTP verification required)'}
                  </label>
                  <input
                    id="reg-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="advocate@example.in"
                    className="nl-input"
                  />
                </div>

                <div>
                  <label className="nl-label" htmlFor="reg-password">
                    {isHi ? 'पासवर्ड * (न्यूनतम 6 अक्षर)' : 'Password * (min 6 characters)'}
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      placeholder={isHi ? 'पासवर्ड चुनें' : 'Create a password'}
                      className="nl-input pr-12"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[8px] text-[#4B5563] hover:text-[#1B2A4A] transition"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={() => setShowOptional((v) => !v)}
                    aria-expanded={showOptional}
                    className="w-full min-h-[44px] flex items-center justify-between text-[var(--text-small)] font-normal text-[#4B5563] hover:text-[#1B2A4A] transition"
                  >
                    <span>
                      {isHi
                        ? 'चैंबर विवरण जोड़ें (वैकल्पिक)'
                        : 'Add chamber details (optional)'}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform duration-200 ${
                        showOptional ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {showOptional && (
                    <div className="mt-2 pt-3 border-t border-[#E5E7EB] space-y-3 animate-nl-expand">
                      <div>
                        <label className="nl-label" htmlFor="reg-bar">
                          {isHi ? 'बार काउंसिल नं.' : 'Bar Council no.'}
                        </label>
                        <input
                          id="reg-bar"
                          name="barCouncilNo"
                          type="text"
                          value={form.barCouncilNo}
                          onChange={(e) =>
                            setForm({ ...form, barCouncilNo: e.target.value })
                          }
                          placeholder="D/2104/2018"
                          className="nl-input tabular-nums"
                        />
                      </div>

                      <div>
                        <label className="nl-label" htmlFor="reg-chamber">
                          {isHi ? 'चैंबर पता' : 'Chamber address'}
                        </label>
                        <input
                          id="reg-chamber"
                          name="chamberAddress"
                          type="text"
                          autoComplete="street-address"
                          value={form.chamberAddress}
                          onChange={(e) =>
                            setForm({ ...form, chamberAddress: e.target.value })
                          }
                          placeholder="Chamber No., Court Complex, City"
                          className="nl-input"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="nl-btn-primary w-full"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#C9A24B]" />
                      <span>{isHi ? 'OTP भेजा जा रहा है…' : 'Sending OTP…'}</span>
                    </>
                  ) : (
                    <span>{isHi ? 'सत्यापन OTP भेजें' : 'Send verification OTP'}</span>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyAndCreate} noValidate className="space-y-4 animate-nl-step">
                <div className="flex items-center gap-3 rounded-[12px] bg-[#F3F5FA] border border-[#DCE1EA] px-3.5 py-2.5">
                  <span className="w-9 h-9 rounded-full bg-[#1B2A4A] text-[#C9A24B] flex items-center justify-center shrink-0">
                    <MailCheck className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[var(--text-small)] text-[#4B5563]">
                      {isHi ? 'OTP भेजा गया:' : 'OTP sent to:'}
                    </div>
                    <div className="text-[var(--text-table)] font-semibold text-[#1B2A4A] truncate">
                      {form.email}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('details');
                      setError('');
                      setInfo('');
                      setOtp('');
                    }}
                    className="min-h-[44px] px-2 text-[var(--text-small)] font-semibold text-[#1B2A4A] hover:underline shrink-0"
                  >
                    {isHi ? 'बदलें' : 'Change'}
                  </button>
                </div>

                <div>
                  <label className="nl-label" htmlFor="reg-otp">
                    {isHi ? '6 अंकों का OTP दर्ज करें' : 'Enter 6-digit OTP'}
                  </label>
                  <input
                    id="reg-otp"
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="nl-input text-center font-semibold tracking-[0.45em] tabular-nums"
                  />
                  <p className="text-[var(--text-small)] text-[#4B5563] mt-1.5">
                    {isHi
                      ? 'यह OTP 10 मिनट तक मान्य है। स्पैम/जंक फ़ोल्डर भी जाँचें।'
                      : 'Valid for 10 minutes. Check Spam/Junk if not visible.'}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={submitting || otp.length !== 6}
                  className="nl-btn-primary w-full"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#C9A24B]" />
                      <span>{isHi ? 'सत्यापन हो रहा है…' : 'Verifying…'}</span>
                    </>
                  ) : (
                    <span>{isHi ? 'सत्यापित करें और खाता बनाएँ' : 'Verify & create account'}</span>
                  )}
                </button>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('details');
                      setError('');
                      setInfo('');
                    }}
                    className="inline-flex items-center gap-1 min-h-[44px] text-[var(--text-small)] font-semibold text-[#4B5563] hover:text-[#1B2A4A]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    {isHi ? 'पीछे जाएँ' : 'Back'}
                  </button>

                  <button
                    type="button"
                    disabled={cooldown > 0 || submitting}
                    onClick={() => handleSendOtp()}
                    className="min-h-[44px] px-2 text-[var(--text-small)] font-semibold text-[#1B2A4A] disabled:text-[#4B5563]/60 disabled:cursor-not-allowed hover:underline tabular-nums"
                  >
                    {cooldown > 0
                      ? isHi
                        ? `फिर से भेजें (${cooldown}s)`
                        : `Resend (${cooldown}s)`
                      : isHi
                      ? 'OTP फिर भेजें'
                      : 'Resend OTP'}
                  </button>
                </div>
              </form>
            )}
          </div>

          <p className="mt-3 text-center text-[var(--text-table)] text-[#4B5563]">
            {isHi ? 'पहले से खाता है?' : 'Already have an account?'}{' '}
            <Link
              href="/login"
              className="font-semibold text-[#1B2A4A] hover:underline underline-offset-2"
            >
              {isHi ? 'लॉगिन करें' : 'Sign in'}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
