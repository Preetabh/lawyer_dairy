import { useEffect, useRef, useState } from 'react';
import Link from '@/lib/link';
import { useRouter } from '@/lib/navigation';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { BrandLogo } from '@/components/BrandLogo';
import { AlertCircle, Eye, EyeOff, Fingerprint, Loader2 } from 'lucide-react';

function resolvePostLoginPath(role?: string) {
  const nextParam =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('next')
      : null;
  if (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')) {
    return nextParam;
  }
  return role === 'admin' ? '/admin' : '/dashboard';
}

export default function LoginPage() {
  const router = useRouter();
  const { user, loading, login, loginWithPasskey } = useAuth();
  const { lang, setLang } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  const isHi = lang === 'hi';

  // If the user already has a valid session, skip the login form and go straight to dashboard
  useEffect(() => {
    if (!loading && user) {
      router.replace(resolvePostLoginPath(user.role));
    }
  }, [loading, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError(
        isHi
          ? 'कृपया ईमेल और पासवर्ड दोनों दर्ज करें।'
          : 'Please enter both email and password.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const loggedIn = await login(email.trim(), password);
      router.replace(resolvePostLoginPath(loggedIn?.role));
    } catch (err: any) {
      setError(
        err.message ||
          (isHi
            ? 'लॉगिन विफल रहा। कृपया विवरण जांचें।'
            : 'Sign in failed. Please check your credentials.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasskeyLogin = async () => {
    setError('');
    if (typeof window === 'undefined' || !window.PublicKeyCredential) {
      setError(
        isHi
          ? 'यह ब्राउज़र Passkey / Fingerprint सपोर्ट नहीं करता।'
          : 'This browser does not support Passkey / Fingerprint login.'
      );
      return;
    }
    setPasskeyLoading(true);
    try {
      await loginWithPasskey(email);
      router.replace(resolvePostLoginPath());
    } catch (err: any) {
      if (err?.name === 'NotAllowedError') {
        setError(
          isHi ? 'फिंगरप्रिंट / पासकी रद्द कर दी गई।' : 'Passkey verification was cancelled.'
        );
      } else {
        setError(
          err?.message ||
            (isHi ? 'पासकी लॉगिन विफल रहा।' : 'Passkey sign-in failed.')
        );
      }
    } finally {
      setPasskeyLoading(false);
    }
  };

  if (loading || user) {
    return (
      <div
        data-lang={lang}
        className="min-h-[100dvh] bg-[#F8F7F4] text-[#1B2A4A] flex flex-col items-center justify-center gap-3 px-4"
      >
        <BrandLogo size={40} />
        <div className="flex items-center gap-2 text-[14px] font-medium">
          <Loader2 className="w-4 h-4 animate-spin text-[#C9A24B]" />
          <span>
            {user
              ? isHi
                ? 'डैशबोर्ड पर भेजा जा रहा है…'
                : 'Redirecting to dashboard…'
              : isHi
              ? 'सेशन जांचा जा रहा है…'
              : 'Checking session…'}
          </span>
        </div>
      </div>
    );
  }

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
            className={`px-2.5 min-h-[34px] rounded-[6px] font-semibold transition ${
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
            className={`px-2.5 min-h-[34px] rounded-[6px] font-semibold transition ${
              lang === 'hi'
                ? 'bg-[#C9A24B] text-[#1B2A4A]'
                : 'text-white/85 hover:text-white'
            }`}
          >
            हिन्दी
          </button>
        </div>
      </header>

      {/* Compact login card */}
      <main className="flex-1 flex items-start justify-center pt-4 sm:pt-8 pb-6">
        <div className="w-full max-w-[350px] animate-nl-page-enter">
          <div className="flex items-center justify-center gap-2.5 mb-3.5">
            <div className="rounded-[10px] border border-[#E5E7EB] shadow-sm bg-white p-0.5 shrink-0">
              <BrandLogo size={34} />
            </div>
            <div className="text-left leading-tight">
              <h1 className="text-[17px] font-semibold text-[#1B2A4A] leading-tight">
                CourtRegister
              </h1>
              <p className="text-[12px] text-[#4B5563]">
                {isHi ? 'अधिवक्ता डायरी' : 'Advocate Diary'}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-[12px] shadow-[0_2px_10px_rgba(27,42,74,0.06)] p-4 sm:p-5">
            <h2 className="text-[15px] font-semibold text-[#1B2A4A] mb-3.5">
              {isHi ? 'लॉगिन करें' : 'Sign in'}
            </h2>

            {error && (
              <div
                id="login-error"
                role="alert"
                className="mb-3 flex items-start gap-2 rounded-[8px] border border-[#B91C1C]/25 bg-[#B91C1C]/[0.06] px-2.5 py-2 text-[12.5px] text-[#B91C1C]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-3">
              <div>
                <label className="nl-label !text-[12px] !mb-1" htmlFor="login-email">
                  {isHi ? 'ईमेल' : 'Email'}
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'login-error' : undefined}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !password) {
                      e.preventDefault();
                      passwordRef.current?.focus();
                    }
                  }}
                  enterKeyHint="next"
                  placeholder="advocate@example.in"
                  className="nl-input !text-[13.5px] !py-2 !min-h-[38px]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="nl-label !text-[12px] !mb-0" htmlFor="login-password">
                    {isHi ? 'पासवर्ड' : 'Password'}
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-[12px] font-semibold text-[#1B2A4A] hover:underline underline-offset-2"
                  >
                    {isHi ? 'पासवर्ड भूल गए?' : 'Forgot password?'}
                  </Link>
                </div>
                <div className="relative">
                  <input
                    ref={passwordRef}
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'login-error' : undefined}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isHi ? 'पासवर्ड दर्ज करें' : 'Enter your password'}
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

              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="submit"
                  disabled={submitting || passkeyLoading}
                  className="nl-btn-primary flex-1 !min-h-[40px] !text-[13.5px]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#C9A24B]" />
                      {isHi ? 'लॉगिन हो रहा है…' : 'Signing in…'}
                    </>
                  ) : (
                    <>{isHi ? 'लॉगिन करें' : 'Sign in'}</>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handlePasskeyLogin}
                  disabled={submitting || passkeyLoading}
                  aria-label={isHi ? 'Fingerprint / Passkey से लॉगिन करें' : 'Login with Passkey'}
                  title={isHi ? 'Fingerprint / Passkey से लॉगिन करें' : 'Login with Fingerprint / Passkey'}
                  className="!min-h-[40px] w-[40px] h-[40px] rounded-full border border-[#1B2A4A]/25 bg-[#F3F5FA] text-[#1B2A4A] hover:bg-[#1B2A4A] hover:text-[#C9A24B] hover:border-[#1B2A4A] flex items-center justify-center shrink-0 transition active:scale-95 disabled:opacity-60"
                >
                  {passkeyLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Fingerprint className="w-4 h-4" />
                  )}
                </button>
              </div>
            </form>
          </div>

          <p className="mt-3 text-center text-[12.5px] text-[#4B5563]">
            {isHi ? 'खाता नहीं है?' : "Don't have an account?"}{' '}
            <Link
              href="/register"
              className="font-semibold text-[#1B2A4A] hover:underline underline-offset-2"
            >
              {isHi ? 'साइन अप करें' : 'Sign up'}
            </Link>
          </p>
          <p className="mt-1.5 text-center text-[11.5px] text-[#6B7280]">
            CourtRegister <span className="font-semibold text-[#1B2A4A]">by DigentTech</span>
          </p>
        </div>
      </main>
    </div>
  );
}
