import { useEffect, useRef, useState } from 'react';
import Link from '@/lib/link';
import { useRouter } from '@/lib/navigation';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { BrandLogo } from '@/components/BrandLogo';
import { toast } from '@/components/Toaster';
import { apiFetch } from '@/lib/api';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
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
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [cooldown, setCooldown] = useState(0);

  const otpDigits = Array.from({ length: 6 }, (_, i) => otp[i] || '');

  const setOtpDigit = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = '';
      setOtp(next.join(''));
      return;
    }
    if (cleaned.length > 1) {
      const merged = cleaned.slice(0, 6);
      setOtp(merged);
      otpRefs.current[Math.min(merged.length - 1, 5)]?.focus();
      return;
    }
    const next = [...otpDigits];
    next[index] = cleaned;
    setOtp(next.join(''));
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      e.preventDefault();
      const next = [...otpDigits];
      next[index - 1] = '';
      setOtp(next.join(''));
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    setOtp(pasted);
    otpRefs.current[Math.min(pasted.length - 1, 5)]?.focus();
  };

  const handlePasteButton = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const pasted = text.replace(/\D/g, '').slice(0, 6);
      if (!pasted) {
        toast.warning(isHi ? 'क्लिपबोर्ड में कोई 6 अंकों का OTP नहीं मिला।' : 'No OTP digits found in clipboard.');
        return;
      }
      setOtp(pasted);
      otpRefs.current[Math.min(pasted.length - 1, 5)]?.focus();
      if (pasted.length === 6) {
        toast.success(isHi ? 'OTP पेस्ट हो गया!' : 'OTP pasted!');
      }
    } catch {
      toast.info(isHi ? 'पहले बॉक्स में लंबे समय तक दबाकर पेस्ट करें।' : 'Tap the first box and press Ctrl+V / Paste.');
    }
  };

  useEffect(() => {
    if (step === 'verify') {
      const id = window.setTimeout(() => otpRefs.current[0]?.focus(), 80);
      return () => window.clearTimeout(id);
    }
  }, [step]);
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
          className="inline-flex items-center gap-0.5 rounded-[8px] bg-[#1B2A4A] p-0.5 text-[12px]"
        >
          <button
            type="button"
            onClick={() => setLang('en')}
            aria-pressed={lang === 'en'}
            className={`px-2.5 !min-h-[34px] rounded-[6px] font-semibold transition ${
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
            className={`px-2.5 !min-h-[34px] rounded-[6px] font-semibold transition ${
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
      <main className="flex-1 flex items-start justify-center pt-1 sm:pt-3 pb-6">
        <div className="w-full max-w-[400px] animate-nl-page-enter">
          <div className="flex items-center justify-center gap-2.5 mb-3">
            <div className="rounded-[10px] border border-[#E5E7EB] shadow-sm bg-white p-0.5 shrink-0">
              <BrandLogo size={34} />
            </div>
            <div className="text-left leading-tight">
              <h1 className="text-[17px] font-semibold text-[#1B2A4A] leading-tight">
                CourtRegister
              </h1>
              <p className="text-[12px] text-[#4B5563]">
                {isHi ? 'अधिवक्ता डायरी · by DigentTech' : 'Advocate Diary · by DigentTech'}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-[12px] shadow-[0_2px_10px_rgba(27,42,74,0.06)] p-4">
            <h2 className="text-[15px] font-semibold text-[#1B2A4A] mb-3">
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
                className="mb-3 flex items-start gap-2 rounded-[8px] border border-[#B91C1C]/25 bg-[#B91C1C]/[0.06] px-2.5 py-2 text-[12.5px] text-[#B91C1C]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {info && !error && (
              <div className="mb-3 flex items-start gap-2 rounded-[8px] border border-[#15803D]/25 bg-[#15803D]/[0.06] px-2.5 py-2 text-[12px] text-[#15803D]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{info}</span>
              </div>
            )}

            {step === 'details' ? (
              <form onSubmit={handleSendOtp} noValidate className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="nl-label !text-[12px] !mb-1" htmlFor="reg-name">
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
                      className="nl-input !text-[13.5px] !py-2 !min-h-[38px]"
                    />
                  </div>

                  <div>
                    <label className="nl-label !text-[12px] !mb-1" htmlFor="reg-phone">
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
                      className="nl-input !text-[13.5px] !py-2 !min-h-[38px] tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="nl-label !text-[12px] !mb-1" htmlFor="reg-email">
                    {isHi ? 'ईमेल * (OTP अनिवार्य)' : 'Email * (OTP required)'}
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
                    className="nl-input !text-[13.5px] !py-2 !min-h-[38px]"
                  />
                </div>

                <div>
                  <label className="nl-label !text-[12px] !mb-1" htmlFor="reg-password">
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
                      className="nl-input !text-[13.5px] !py-2 !min-h-[38px] pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 !min-h-[34px] w-[34px] flex items-center justify-center rounded-[6px] text-[#4B5563] hover:text-[#1B2A4A] transition"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setShowOptional((v) => !v)}
                    aria-expanded={showOptional}
                    className="w-full !min-h-[34px] flex items-center justify-between text-[12px] font-normal text-[#4B5563] hover:text-[#1B2A4A] transition"
                  >
                    <span>
                      {isHi
                        ? 'चैंबर विवरण जोड़ें (वैकल्पिक)'
                        : 'Add chamber details (optional)'}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        showOptional ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {showOptional && (
                    <div className="mt-1.5 pt-2.5 border-t border-[#E5E7EB] space-y-2.5 animate-nl-expand">
                      <div>
                        <label className="nl-label !text-[12px] !mb-1" htmlFor="reg-bar">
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
                          className="nl-input !text-[13.5px] !py-2 !min-h-[38px] tabular-nums"
                        />
                      </div>

                      <div>
                        <label className="nl-label !text-[12px] !mb-1" htmlFor="reg-chamber">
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
                          className="nl-input !text-[13.5px] !py-2 !min-h-[38px]"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="nl-btn-primary w-full !min-h-[40px] !text-[13.5px]"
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
              <form onSubmit={handleVerifyAndCreate} noValidate className="space-y-3 animate-nl-step">
                <div className="flex items-center gap-2.5 rounded-[10px] bg-[#F3F5FA] border border-[#DCE1EA] px-3 py-2">
                  <span className="w-8 h-8 rounded-full bg-[#1B2A4A] text-[#C9A24B] flex items-center justify-center shrink-0">
                    <MailCheck className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11.5px] text-[#4B5563]">
                      {isHi ? 'OTP भेजा गया:' : 'OTP sent to:'}
                    </div>
                    <div className="text-[12.5px] font-semibold text-[#1B2A4A] truncate">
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
                    className="!min-h-[34px] px-2 text-[12px] font-semibold text-[#1B2A4A] hover:underline shrink-0"
                  >
                    {isHi ? 'बदलें' : 'Change'}
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <label className="nl-label !text-[12px] !mb-0" htmlFor="reg-otp-0">
                      {isHi ? '6 अंकों का OTP दर्ज करें' : 'Enter 6-digit OTP'}
                    </label>
                    <button
                      type="button"
                      onClick={handlePasteButton}
                      className="inline-flex items-center gap-1 !min-h-[30px] px-2.5 rounded-full bg-[#F3F5FA] hover:bg-[#1B2A4A] text-[#1B2A4A] hover:text-[#C9A24B] border border-[#DCE1EA] text-[11.5px] font-semibold transition"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" />
                      <span>{isHi ? 'पेस्ट' : 'Paste'}</span>
                    </button>
                  </div>

                  {/* 6 Crisp Segmented OTP Digit Boxes */}
                  <div
                    role="group"
                    aria-label={isHi ? '6 अंकों का सत्यापन कोड' : '6-digit verification code'}
                    className="flex items-center justify-between gap-1.5 sm:gap-2"
                  >
                    {otpDigits.map((digit, i) => (
                      <div key={i} className="contents">
                        {i === 3 && (
                          <span
                            aria-hidden="true"
                            className="w-2 h-[2px] rounded-full bg-[#CBD5E1] shrink-0"
                          />
                        )}
                        <input
                          ref={(el) => {
                            otpRefs.current[i] = el;
                          }}
                          id={`reg-otp-${i}`}
                          name={`otp-digit-${i}`}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          autoComplete={i === 0 ? 'one-time-code' : 'off'}
                          data-1p-ignore="true"
                          data-lpignore="true"
                          maxLength={6}
                          value={digit}
                          onChange={(e) => setOtpDigit(i, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(i, e)}
                          onPaste={handleOtpPaste}
                          onFocus={(e) => e.currentTarget.select()}
                          aria-label={`Digit ${i + 1}`}
                          className={`flex-1 min-w-0 h-[48px] rounded-[11px] border text-center text-[20px] font-semibold tabular-nums outline-none transition-all duration-150 ${
                            digit
                              ? 'bg-[#F3F5FA] border-[#1B2A4A] text-[#1B2A4A] shadow-[0_2px_8px_rgba(27,42,74,0.1)]'
                              : 'bg-white border-[#D1D5DB] text-[#1F2937] focus:border-[#1B2A4A] focus:ring-2 focus:ring-[#C9A24B]/35'
                          }`}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-2">
                    <p
                      className={`text-[11.5px] font-semibold ${
                        otp.length === 6 ? 'text-[#15803D]' : 'text-[#4B5563] font-normal'
                      }`}
                    >
                      {otp.length === 6
                        ? isHi
                          ? '✓ कोड तैयार है — सत्यापित करें'
                          : '✓ Ready to verify'
                        : isHi
                        ? `${otp.length}/6 अंक दर्ज · 10 मिनट मान्य`
                        : `${otp.length}/6 digits · Valid 10 min`}
                    </p>
                    {otp.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setOtp('');
                          otpRefs.current[0]?.focus();
                        }}
                        className="!min-h-[26px] text-[11.5px] font-semibold text-[#B91C1C] hover:underline"
                      >
                        {isHi ? 'साफ़ करें' : 'Clear'}
                      </button>
                    )}
                  </div>
                  <p className="text-[11.5px] text-[#6B7280] mt-1">
                    {isHi
                      ? 'ईमेल न दिखे तो स्पैम/जंक फ़ोल्डर भी जाँचें।'
                      : 'Check Spam/Junk folder if email is not visible.'}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={submitting || otp.length !== 6}
                  className="nl-btn-primary w-full !min-h-[40px] !text-[13.5px]"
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

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('details');
                      setError('');
                      setInfo('');
                    }}
                    className="inline-flex items-center gap-1 !min-h-[34px] text-[12px] font-semibold text-[#4B5563] hover:text-[#1B2A4A]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    {isHi ? 'पीछे जाएँ' : 'Back'}
                  </button>

                  <button
                    type="button"
                    disabled={cooldown > 0 || submitting}
                    onClick={() => handleSendOtp()}
                    className="!min-h-[34px] px-2 text-[12px] font-semibold text-[#1B2A4A] disabled:text-[#4B5563]/60 disabled:cursor-not-allowed hover:underline tabular-nums"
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

          <p className="mt-3 text-center text-[12.5px] text-[#4B5563]">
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
