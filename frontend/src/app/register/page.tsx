'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { BrandLogo } from '@/components/BrandLogo';
import { AlertCircle, ChevronDown, Eye, EyeOff, Loader2 } from 'lucide-react';

export default function RegisterPage() {
  const router = useRouter();
  const { user, loading, register } = useAuth();
  const { lang, setLang } = useLanguage();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    barCouncilNo: '',
    phone: '',
    chamberAddress: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showOptional, setShowOptional] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isHi = lang === 'hi';

  // If already logged in, go straight to Day Board
  useEffect(() => {
    if (!loading && user) {
      router.replace('/dashboard');
    }
  }, [loading, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) {
      setError(isHi ? 'पूरा नाम आवश्यक है।' : 'Full name is required.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      setError(
        isHi
          ? 'कृपया सही ईमेल पता दर्ज करें।'
          : 'Please enter a valid email address.'
      );
      return;
    }
    if (form.password.length < 6) {
      setError(
        isHi
          ? 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।'
          : 'Password must be at least 6 characters.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await register({ ...form, email: form.email.trim(), name: form.name.trim() });
      router.replace('/dashboard');
    } catch (err: any) {
      setError(
        err.message || (isHi ? 'रजिस्ट्रेशन विफल रहा।' : 'Registration failed.')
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
            className={`px-2.5 py-1 rounded-[6px] font-semibold transition ${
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
            className={`px-2.5 py-1 rounded-[6px] font-semibold transition ${
              lang === 'hi'
                ? 'bg-[#C9A24B] text-[#1B2A4A]'
                : 'text-white/85 hover:text-white'
            }`}
          >
            हिन्दी
          </button>
        </div>
      </header>

      {/* Centered simple sign-up card */}
      <main className="flex-1 flex items-center justify-center py-6">
        <div className="w-full max-w-[380px] animate-nl-page-enter">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="rounded-[10px] border border-[#E5E7EB] shadow-sm bg-white p-0.5 mb-3">
              <BrandLogo size={42} />
            </div>
            <h1 className="nl-brand-title text-[#1B2A4A]">
              CourtRegister
            </h1>
            <p className="text-[var(--text-table)] text-[#4B5563] mt-0.5">
              {isHi ? 'अधिवक्ता डायरी' : 'Advocate Diary'}
            </p>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-[10px] shadow-[0_1px_3px_rgba(27,42,74,0.06)] p-6">
            <h2 className="nl-section-heading mb-5">
              {isHi ? 'खाता बनाएँ' : 'Create account'}
            </h2>

            {error && (
              <div
                id="register-error"
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-[8px] border border-[#B91C1C]/25 bg-[#B91C1C]/[0.06] px-3 py-2.5 text-[var(--text-table)] text-[#B91C1C]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label className="nl-label" htmlFor="reg-name">
                  {isHi ? 'पूरा नाम' : 'Full name'}
                </label>
                <input
                  id="reg-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'register-error' : undefined}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Adv. Priya Nair"
                  className="nl-input"
                />
              </div>

              <div>
                <label className="nl-label" htmlFor="reg-email">
                  {isHi ? 'ईमेल' : 'Email'}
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
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'register-error' : undefined}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="advocate@example.in"
                  className="nl-input"
                />
              </div>

              <div>
                <label className="nl-label" htmlFor="reg-password">
                  {isHi ? 'पासवर्ड (न्यूनतम 6 अक्षर)' : 'Password (min 6 characters)'}
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'register-error' : undefined}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder={isHi ? 'पासवर्ड चुनें' : 'Create a password'}
                    className="nl-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-[6px] text-[#4B5563] hover:text-[#1B2A4A] transition"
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
                  className="w-full flex items-center justify-between text-[var(--text-small)] font-normal text-[#4B5563] hover:text-[#1B2A4A] py-1 transition"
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
                  <div className="mt-3 pt-3 border-t border-[#E5E7EB] space-y-3 animate-nl-expand">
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
                      <label className="nl-label" htmlFor="reg-phone">
                        {isHi ? 'मोबाइल नंबर' : 'Phone'}
                      </label>
                      <input
                        id="reg-phone"
                        name="phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        value={form.phone}
                        onChange={(e) =>
                          setForm({ ...form, phone: e.target.value })
                        }
                        placeholder="+91 98110 00000"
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
                className="nl-btn-primary w-full min-h-[40px]"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#C9A24B]" />
                    {isHi ? 'खाता बन रहा है…' : 'Creating account…'}
                  </>
                ) : (
                  <>{isHi ? 'खाता बनाएँ' : 'Create account'}</>
                )}
              </button>
            </form>
          </div>

          <p className="mt-4 text-center text-[var(--text-table)] text-[#4B5563]">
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
