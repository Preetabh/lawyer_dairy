import { useEffect, useRef, useState } from 'react';
import Link from '@/lib/link';
import { BrandLogo } from '@/components/BrandLogo';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { API_URL } from '@/lib/api';
import { ArrowRight, ArrowUpRight, Check, Phone, MessageCircle, Instagram } from 'lucide-react';

interface PublicStats {
  totalUsers: number;
  freeTrialLimit: number;
  freeSlotsLeft: number;
  freeTrialOpen: boolean;
}

const FEATURES = [
  {
    num: '01',
    titleEn: 'Daily Cause List',
    titleHi: 'दैनिक कॉज़ लिस्ट',
    descEn: 'Today, tomorrow, and missed dates with crisp A4 printing.',
    descHi: 'आज, कल और छूटी तारीखें — साफ़ A4 प्रिंट के साथ।'
  },
  {
    num: '02',
    titleEn: 'Case Register',
    titleHi: 'केस रजिस्टर',
    descEn: 'Active matters kept clean and separate from disposed records.',
    descHi: 'चलते मामले और निस्तारित केस बिल्कुल अलग।'
  },
  {
    num: '03',
    titleEn: 'Hearing History',
    titleHi: 'सुनवाई इतिहास',
    descEn: 'Next date, judge remarks, pending tasks, and hearing fees.',
    descHi: 'अगली तारीख, टिप्पणी, बाकी काम और सुनवाई फीस।'
  },
  {
    num: '04',
    titleEn: 'Fee Ledger',
    titleHi: 'फीस बहीखाता',
    descEn: 'Agreed fees, receipts, pending dues, and WhatsApp reminders.',
    descHi: 'तय फीस, रसीदें, बकाया और सीधे WhatsApp रिमाइंडर।'
  },
  {
    num: '05',
    titleEn: 'Private Documents',
    titleHi: 'निजी दस्तावेज़',
    descEn: 'Orders, pleadings, and vakalatnamas stored per case.',
    descHi: 'आदेश, दावे और वकालतनामा हर केस के साथ सुरक्षित।'
  },
  {
    num: '06',
    titleEn: 'IPC → BNS Handbook',
    titleHi: 'IPC → BNS हैंडबुक',
    descEn: 'Quick section cross-reference and personal chamber notes.',
    descHi: 'त्वरित धारा संदर्भ और आपके अपने चैंबर नोट्स।'
  }
];

const PRICING_PLANS = [
  {
    id: 'trial',
    nameEn: '1-Month Trial',
    nameHi: '1 माह ट्रायल',
    price: '₹0',
    periodEn: '30 days · first 200',
    periodHi: '30 दिन · पहले 200',
    noteEn: 'Free right now',
    noteHi: 'अभी फ़्री चालू',
    tagEn: 'Open',
    tagHi: 'चालू',
    featured: 'trial' as const
  },
  {
    id: 'monthly',
    nameEn: '1 Month',
    nameHi: '1 माह',
    price: '₹79',
    periodEn: '30 days',
    periodHi: '30 दिन',
    noteEn: 'After 200 users',
    noteHi: '200 यूज़र्स के बाद',
    tagEn: null,
    tagHi: null,
    featured: 'none' as const
  },
  {
    id: '2month',
    nameEn: '2 Months',
    nameHi: '2 माह',
    price: '₹149',
    periodEn: '60 days',
    periodHi: '60 दिन',
    noteEn: 'Save ₹9',
    noteHi: '₹9 की बचत',
    tagEn: 'Popular',
    tagHi: 'लोकप्रिय',
    featured: 'popular' as const
  },
  {
    id: '6month',
    nameEn: '6 Months',
    nameHi: '6 माह',
    price: '₹399',
    periodEn: '180 days',
    periodHi: '180 दिन',
    noteEn: 'Save ₹75',
    noteHi: '₹75 की बचत',
    tagEn: null,
    tagHi: null,
    featured: 'none' as const
  },
  {
    id: 'yearly',
    nameEn: '1 Year',
    nameHi: '1 वर्ष',
    price: '₹699',
    periodEn: '365 days',
    periodHi: '365 दिन',
    noteEn: 'Save ₹249',
    noteHi: '₹249 की बचत',
    tagEn: 'Best value',
    tagHi: 'सर्वश्रेष्ठ',
    featured: 'none' as const
  }
];

function useCountUp(target: number | null, duration = 680): number | null {
  const [val, setVal] = useState<number | null>(target);

  useEffect(() => {
    if (target === null) {
      setVal(null);
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setVal(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setVal(Math.round(target * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return val;
}

function Reveal({
  children,
  delay = 0,
  className = ''
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShown(true);
          obs.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`nl-reveal ${shown ? 'nl-reveal-in' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

export default function LandingView() {
  const { user } = useAuth();
  const { lang, setLang } = useLanguage();
  const isHi = lang === 'hi';

  const [stats, setStats] = useState<PublicStats | null>(null);
  const [statsFailed, setStatsFailed] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/public/stats`, { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error('stats failed');
        return r.json();
      })
      .then((data: PublicStats) => {
        if (active && typeof data?.totalUsers === 'number') {
          setStats(data);
        }
      })
      .catch(() => {
        if (active) setStatsFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const limit = stats?.freeTrialLimit ?? 200;
  const joined = stats?.totalUsers ?? null;
  const left = stats?.freeSlotsLeft ?? null;
  const pct = joined !== null ? Math.min(100, Math.round((joined / limit) * 100)) : 0;

  const joinedDisplay = useCountUp(joined, 720);
  const leftDisplay = useCountUp(left, 820);

  return (
    <div data-lang={lang} className="min-h-screen bg-[#F6F3EC] text-[#1F2937] overflow-x-clip">
      {/* Quiet Editorial Navigation Bar */}
      <header
        className={`sticky top-0 z-50 transition-colors duration-200 border-b ${
          scrolled
            ? 'bg-[#F6F3EC]/95 backdrop-blur-sm border-[#D5CEBF]'
            : 'bg-[#F6F3EC] border-[#E4DEC9]'
        }`}
      >
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 min-w-0 shrink-0">
            <div className="rounded-[7px] border border-[#D5CEBF] bg-white p-0.5 shrink-0">
              <BrandLogo size={28} />
            </div>
            <div className="leading-tight min-w-0">
              <div className="text-[15px] font-semibold text-[#1B2A4A] truncate tracking-[-0.01em]">
                CourtRegister
              </div>
              <div className="text-[13px] text-[#4B5563] leading-none">by DigentTech</div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-[14px] text-[#4B5563]">
            <a href="#features" className="hover:text-[#1B2A4A] transition-colors">
              {isHi ? 'सुविधाएँ' : 'Features'}
            </a>
            <a href="#practice" className="hover:text-[#1B2A4A] transition-colors">
              {isHi ? 'झलक' : 'In Practice'}
            </a>
            <a href="#pricing" className="hover:text-[#1B2A4A] transition-colors">
              {isHi ? 'प्लान व फीस' : 'Pricing'}
            </a>
            <a href="#contact" className="hover:text-[#1B2A4A] transition-colors">
              {isHi ? 'संपर्क' : 'Contact'}
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Language"
              className="hidden sm:inline-flex items-center border border-[#D5CEBF] bg-white rounded-[8px] p-0.5 text-[13px]"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`!min-h-[34px] px-2.5 rounded-[6px] font-semibold transition-colors ${
                  lang === 'en' ? 'bg-[#1B2A4A] text-white' : 'text-[#4B5563] hover:text-[#1B2A4A]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('hi')}
                className={`!min-h-[34px] px-2.5 rounded-[6px] font-semibold transition-colors ${
                  lang === 'hi' ? 'bg-[#1B2A4A] text-white' : 'text-[#4B5563] hover:text-[#1B2A4A]'
                }`}
              >
                हिन्दी
              </button>
            </div>

            {user ? (
              <Link
                href={user.role === 'admin' ? '/admin' : '/dashboard'}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-[8px] bg-[#1B2A4A] hover:bg-[#24375E] text-white text-[13.5px] font-semibold transition-colors whitespace-nowrap"
              >
                <span>{user.role === 'admin' ? 'Admin' : isHi ? 'डैशबोर्ड' : 'Open Diary'}</span>
                <ArrowRight className="w-4 h-4 text-[#C9A24B]" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex items-center min-h-[44px] px-3.5 text-[#1B2A4A] hover:text-[#24375E] text-[14px] font-semibold transition-colors whitespace-nowrap"
                >
                  {isHi ? 'लॉगिन' : 'Sign in'}
                </Link>
                <Link
                  href="/register"
                  className="hidden sm:inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-[8px] bg-[#1B2A4A] hover:bg-[#24375E] text-white text-[13.5px] font-semibold transition-colors whitespace-nowrap"
                >
                  <span>{isHi ? 'फ़्री जुड़ें' : 'Join free'}</span>
                  <ArrowRight className="w-4 h-4 text-[#C9A24B]" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Editorial Split Hero — Tight Margins, Balanced 2-Line Typography */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 pt-6 sm:pt-9 pb-8 sm:pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
          {/* Left Typography */}
          <div className="lg:col-span-5 space-y-4">
            <div
              className="animate-nl-rise flex items-center gap-2.5 text-[13px] font-semibold text-[#1B2A4A]"
              style={{ animationDelay: '0ms' }}
            >
              <span className="w-7 h-[2px] bg-[#C9A24B] shrink-0" aria-hidden="true" />
              <span className="tabular-nums">
                {stats?.freeTrialOpen === false
                  ? isHi
                    ? '200 फ़्री सीटें पूर्ण · ₹79/माह से'
                    : '200 launch seats filled · from ₹79/mo'
                  : left !== null
                  ? isHi
                    ? `1 माह फ़्री ट्रायल · पहले 200 अधिवक्ता (${left} बाकी)`
                    : `1-month free trial · first 200 advocates (${left} left)`
                  : isHi
                  ? 'पहले 200 अधिवक्ताओं के लिए 1 माह फ़्री ट्रायल'
                  : '1-month free trial for the first 200 advocates'}
              </span>
            </div>

            <h1
              className="animate-nl-rise text-[clamp(2rem,1.45rem+1.85vw,3.15rem)] font-semibold leading-[1.1] tracking-[-0.03em] text-[#1B2A4A]"
              style={{ animationDelay: '70ms' }}
            >
              {isHi ? (
                <>
                  भारतीय अधिवक्ताओं की
                  <br />
                  अपनी डिजिटल केस डायरी।
                </>
              ) : (
                <>
                  Digital case diary
                  <br />
                  for Indian advocates.
                </>
              )}
            </h1>

            <p
              className="animate-nl-rise text-[15.5px] text-[#4B5563] leading-[1.55] max-w-md"
              style={{ animationDelay: '140ms' }}
            >
              {isHi
                ? 'दैनिक कॉज़ लिस्ट, सुनवाई रिकॉर्ड, फीस बहीखाता, निजी दस्तावेज़ और IPC → BNS — जिला व हाई कोर्ट के लिए।'
                : 'Daily cause lists, hearing logs, fee ledgers, private files & IPC → BNS — made for District & High Courts.'}
            </p>

            {/* Minimal Hairline Live Meter */}
            <div
              className="animate-nl-rise pt-1 max-w-md space-y-1.5"
              style={{ animationDelay: '210ms' }}
            >
              <div className="flex items-baseline justify-between text-[13.5px] tabular-nums">
                <span className="font-semibold text-[#1B2A4A]">
                  {joinedDisplay !== null
                    ? isHi
                      ? `${joinedDisplay} / ${limit} अधिवक्ता जुड़ चुके`
                      : `${joinedDisplay} of ${limit} advocates joined`
                    : statsFailed
                    ? isHi
                      ? '200 फ़्री ट्रायल सीटें'
                      : '200 free launch seats'
                    : isHi
                    ? 'लोड हो रहा है…'
                    : 'Updating count…'}
                </span>
                <span className="text-[#4B5563]">
                  {isHi ? 'फिर ₹79/माह' : '₹79/mo after 200'}
                </span>
              </div>
              <div className="h-[3px] w-full bg-[#DDD7CA] overflow-hidden">
                <div
                  className="h-full bg-[#1B2A4A] transition-all duration-1000 ease-out"
                  style={{ width: `${joined !== null ? Math.max(4, pct) : 6}%` }}
                />
              </div>
            </div>

            <div
              className="animate-nl-rise flex flex-wrap items-center gap-5 pt-2"
              style={{ animationDelay: '280ms' }}
            >
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-[8px] bg-[#1B2A4A] hover:bg-[#24375E] text-white text-[14.5px] font-semibold transition-colors active:scale-[0.98]"
              >
                <span>
                  {stats?.freeTrialOpen === false
                    ? isHi
                      ? 'खाता बनाएँ'
                      : 'Create account'
                    : isHi
                    ? '1 माह फ़्री ट्रायल लें'
                    : 'Claim 1-month free trial'}
                </span>
                <ArrowRight className="w-4 h-4 text-[#C9A24B]" />
              </Link>
              <a
                href="#pricing"
                className="inline-flex items-center gap-1 min-h-[44px] text-[14.5px] font-semibold text-[#1B2A4A] underline underline-offset-4 decoration-[#1B2A4A]/40 hover:decoration-[#1B2A4A] transition-colors"
              >
                <span>{isHi ? 'प्लान देखें' : 'View plans'}</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Right Documentary Photo Composition — ZERO text overlaid on photos */}
          <div
            className="lg:col-span-7 relative animate-nl-rise"
            style={{ animationDelay: '130ms' }}
          >
            <div className="overflow-hidden border border-[#D5CEBF] bg-[#E8E2D5]">
              <img
                src="/landing/court-corridor.jpg"
                alt="Advocates walking through a sunlit Indian High Court corridor carrying red-ribbon case files"
                className="w-full aspect-[16/10] object-cover block"
              />
            </div>

            {/* Subtle Secondary Inset on Desktop */}
            <div className="hidden sm:block absolute -bottom-5 -left-5 w-[38%] max-w-[235px] overflow-hidden border-[4px] border-[#F6F3EC] shadow-[0_12px_28px_rgba(27,42,74,0.16)] bg-white">
              <img
                src="/landing/hero-advocate.jpg"
                alt="Indian advocate reviewing daily cause list in chamber"
                className="w-full aspect-[16/10] object-cover block"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Hairline Launch Figures Strip */}
      <section className="max-w-[1400px] mx-auto px-4 sm:px-6 pt-3 sm:pt-6 pb-8 sm:pb-10">
        <Reveal>
          <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-[#D5CEBF] divide-y lg:divide-y-0 divide-[#D5CEBF] tabular-nums">
            <div className="py-4 pr-4 lg:border-r lg:border-[#D5CEBF]">
              <div className="text-[28px] sm:text-[32px] font-semibold text-[#1B2A4A] leading-none">
                {joinedDisplay !== null ? joinedDisplay : '—'}
              </div>
              <div className="text-[13.5px] text-[#4B5563] mt-1.5">
                {isHi ? 'अधिवक्ता जुड़े' : 'Advocates joined'}
              </div>
            </div>
            <div className="py-4 pl-4 lg:px-6 border-l border-[#D5CEBF] lg:border-l-0 lg:border-r">
              <div className="text-[28px] sm:text-[32px] font-semibold text-[#15803D] leading-none">
                {leftDisplay !== null ? leftDisplay : limit}
              </div>
              <div className="text-[13.5px] text-[#4B5563] mt-1.5">
                {isHi ? 'फ़्री सीटें बाकी' : 'Free seats left'}
              </div>
            </div>
            <div className="py-4 pr-4 lg:px-6 lg:border-r lg:border-[#D5CEBF]">
              <div className="text-[28px] sm:text-[32px] font-semibold text-[#1B2A4A] leading-none">
                200
              </div>
              <div className="text-[13.5px] text-[#4B5563] mt-1.5">
                {isHi ? 'फ़्री ट्रायल सीमा' : 'Free trial limit'}
              </div>
            </div>
            <div className="py-4 pl-4 lg:pl-6 border-l border-[#D5CEBF] lg:border-l-0">
              <div className="text-[28px] sm:text-[32px] font-semibold text-[#1B2A4A] leading-none">
                ₹79<span className="text-[15px] font-normal text-[#4B5563]">/mo</span>
              </div>
              <div className="text-[13.5px] text-[#4B5563] mt-1.5">
                {isHi ? '200 के बाद शुरुआती शुल्क' : 'Starts after 200 users'}
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 01 · Inside the Diary — Sticky Still-Life Photo + Numbered Hairline Ledger */}
      <section id="features" className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8 sm:py-11">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
            <Reveal>
              <div className="text-[13px] font-semibold text-[#4B5563] tracking-wide uppercase tabular-nums">
                01 — {isHi ? 'डायरी में क्या है' : 'Inside the diary'}
              </div>
              <h2 className="text-[clamp(1.65rem,1.3rem+1.2vw,2.35rem)] font-semibold text-[#1B2A4A] leading-[1.16] tracking-[-0.02em] mt-2">
                {isHi
                  ? 'सिर्फ वही टूल्स जिनकी रोज़ कोर्ट में ज़रूरत है।'
                  : 'Only what a chamber uses every morning.'}
              </h2>
            </Reveal>

            <Reveal delay={100}>
              <div className="overflow-hidden border border-[#D5CEBF] bg-white">
                <img
                  src="/landing/desk-files.jpg"
                  alt="Legal briefs tied with red cotton ribbon next to fountain pen and tablet on a teak desk"
                  loading="lazy"
                  className="w-full aspect-[4/3] object-cover block"
                />
              </div>
              <p className="text-[13px] text-[#4B5563] mt-2.5">
                {isHi
                  ? 'पुराने कागज़ी रजिस्टर की जगह साफ़ और सुरक्षित डिजिटल रिकॉर्ड।'
                  : 'Built to replace physical diaries without getting in your way.'}
              </p>
            </Reveal>
          </div>

          <div className="lg:col-span-7 border-t border-[#D5CEBF]">
            {FEATURES.map((item, idx) => (
              <Reveal key={item.num} delay={idx * 45}>
                <div className="group border-b border-[#D5CEBF] py-5 sm:py-6 flex items-baseline gap-4 sm:gap-6 hover:bg-white/60 px-2 -mx-2 transition-colors duration-200">
                  <span className="text-[13.5px] font-semibold text-[#4B5563] tabular-nums shrink-0 w-7">
                    {item.num}
                  </span>
                  <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-6">
                    <h3 className="text-[17px] font-semibold text-[#1B2A4A] shrink-0">
                      {isHi ? item.titleHi : item.titleEn}
                    </h3>
                    <p className="text-[14.5px] text-[#4B5563] sm:text-right leading-relaxed">
                      {isHi ? item.descHi : item.descEn}
                    </p>
                  </div>
                  <ArrowRight className="hidden sm:block w-4 h-4 text-[#1B2A4A]/40 shrink-0 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#1B2A4A]" />
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 02 · Documentary Photo Strip — Pixel-Aligned 3-Column Editorial Gallery */}
      <section id="practice" className="bg-white border-y border-[#D5CEBF] py-10 sm:py-12">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6">
          <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7 pb-4 border-b border-[#E4DEC9]">
            <div>
              <div className="text-[13px] font-semibold text-[#4B5563] tracking-wide uppercase tabular-nums">
                02 — {isHi ? 'रोज़ के इस्तेमाल में' : 'In practice'}
              </div>
              <h2 className="text-[clamp(1.55rem,1.25rem+1vw,2.15rem)] font-semibold text-[#1B2A4A] tracking-[-0.02em] mt-1 leading-tight">
                {isHi ? 'चैंबर से कोर्ट रूम तक।' : 'From chamber desk to courtroom.'}
              </h2>
            </div>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#1B2A4A] underline underline-offset-4 decoration-[#1B2A4A]/40 hover:decoration-[#1B2A4A] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <span>{isHi ? '1 माह फ़्री ट्रायल लें' : 'Claim 1-month free trial'}</span>
              <ArrowRight className="w-4 h-4 text-[#1B2A4A]" />
            </Link>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                num: '01',
                src: '/landing/senior-advocate.jpg',
                alt: 'Senior Indian advocate consulting with a client inside a law chamber',
                pos: 'object-center',
                titleEn: 'Client consultations',
                titleHi: 'क्लाइंट मीटिंग व फीस',
                subEn: 'Agreed fees, receipts & WhatsApp dues.',
                subHi: 'तय फीस, रसीदें व WhatsApp रिमाइंडर।'
              },
              {
                num: '02',
                src: '/landing/chamber-team.jpg',
                alt: 'Two Indian advocates working together over briefs and laptop',
                pos: 'object-top',
                titleEn: 'Chamber teamwork',
                titleHi: 'चैंबर व Excel इम्पोर्ट',
                subEn: 'Import old Excel or CSV registers in minutes.',
                subHi: 'पुराने Excel या CSV रिकॉर्ड तुरंत लाएँ।'
              },
              {
                num: '03',
                src: '/landing/mobile-court.jpg',
                alt: 'Indian advocate checking hearing schedule on smartphone in corridor',
                pos: 'object-top',
                titleEn: 'Right outside court',
                titleHi: 'कोर्ट में तुरंत अपडेट',
                subEn: 'Log next dates & remarks from your phone.',
                subHi: 'मोबाइल से अगली तारीख व नोट्स सेव करें।'
              }
            ].map((item, idx) => (
              <Reveal key={item.num} delay={idx * 80} className="flex">
                <figure className="group flex flex-col w-full">
                  <div className="overflow-hidden border border-[#D5CEBF] bg-[#F6F3EC] aspect-[4/3]">
                    <img
                      src={item.src}
                      alt={item.alt}
                      loading="lazy"
                      className={`w-full h-full object-cover ${item.pos} block transition-transform duration-700 ease-out group-hover:scale-[1.03]`}
                    />
                  </div>
                  <figcaption className="pt-3.5 mt-3.5 border-t border-[#1B2A4A]/15 flex items-start justify-between gap-3 flex-1">
                    <div className="min-w-0">
                      <h3 className="text-[16px] font-semibold text-[#1B2A4A] leading-snug">
                        {isHi ? item.titleHi : item.titleEn}
                      </h3>
                      <p className="text-[13.5px] text-[#4B5563] mt-0.5 leading-relaxed">
                        {isHi ? item.subHi : item.subEn}
                      </p>
                    </div>
                    <span className="text-[13px] font-semibold text-[#4B5563] tabular-nums shrink-0 pt-0.5">
                      {item.num}
                    </span>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 03 · Honest Rate Card Pricing */}
      <section id="pricing" className="max-w-[1400px] mx-auto px-4 sm:px-6 py-10 sm:py-12">
        <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <div className="text-[13px] font-semibold text-[#4B5563] tracking-wide uppercase tabular-nums">
              03 — {isHi ? 'शुल्क विवरण' : 'Pricing'}
            </div>
            <h2 className="text-[clamp(1.65rem,1.3rem+1.2vw,2.35rem)] font-semibold text-[#1B2A4A] tracking-[-0.02em] mt-1">
              {isHi ? 'पहले 200 अधिवक्ताओं के लिए फ़्री।' : 'Free for the first 200 advocates.'}
            </h2>
          </div>
          <p className="text-[14px] text-[#4B5563] max-w-sm tabular-nums">
            {joined !== null
              ? isHi
                ? `अभी ${joined} / ${limit} जुड़ चुके हैं (${left} सीटें बाकी)। 200 के बाद नीचे दिए प्लान लागू होंगे।`
                : `${joined} of ${limit} joined (${left} free left). Paid plans below apply once 200 join.`
              : isHi
              ? '200 यूज़र्स के बाद पेड प्लान लागू होंगे — कोई छिपा शुल्क नहीं।'
              : 'Paid plans apply after 200 users. No auto-debit or hidden fees.'}
          </p>
        </Reveal>

        <Reveal delay={80}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 border border-[#D5CEBF] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#D5CEBF]">
            {PRICING_PLANS.map((plan) => {
              const isTrial = plan.featured === 'trial';
              const isPopular = plan.featured === 'popular';
              return (
                <div
                  key={plan.id}
                  className={`p-5 sm:p-6 flex flex-col justify-between transition-colors ${
                    isTrial
                      ? 'bg-[#1B2A4A] text-white'
                      : isPopular
                      ? 'bg-[#FBF9F4] text-[#1F2937]'
                      : 'bg-white text-[#1F2937] hover:bg-[#FAF8F3]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 min-h-[24px]">
                      <span
                        className={`text-[14px] font-semibold ${
                          isTrial ? 'text-white' : 'text-[#1B2A4A]'
                        }`}
                      >
                        {isHi ? plan.nameHi : plan.nameEn}
                      </span>
                      {(plan.tagEn || plan.tagHi) && (
                        <span
                          className={`text-[13px] font-semibold ${
                            isTrial ? 'text-[#C9A24B]' : 'text-[#15803D]'
                          }`}
                        >
                          {isHi ? plan.tagHi : plan.tagEn}
                        </span>
                      )}
                    </div>

                    <div className="mt-5 tabular-nums">
                      <div
                        className={`text-[34px] font-semibold leading-none tracking-[-0.02em] ${
                          isTrial ? 'text-[#C9A24B]' : 'text-[#1B2A4A]'
                        }`}
                      >
                        {plan.price}
                      </div>
                      <div
                        className={`text-[13.5px] mt-1.5 ${
                          isTrial ? 'text-white/80' : 'text-[#4B5563]'
                        }`}
                      >
                        {isHi ? plan.periodHi : plan.periodEn}
                      </div>
                    </div>

                    <div
                      className={`text-[13px] mt-3 pt-3 border-t ${
                        isTrial
                          ? 'border-white/15 text-white/85'
                          : 'border-[#E4DEC9] text-[#4B5563]'
                      }`}
                    >
                      {isHi ? plan.noteHi : plan.noteEn}
                    </div>
                  </div>

                  <Link
                    href="/register"
                    className={`mt-6 inline-flex items-center justify-center min-h-[44px] rounded-[8px] text-[13.5px] font-semibold transition-colors ${
                      isTrial
                        ? 'bg-[#C9A24B] hover:bg-[#D4B365] text-[#1B2A4A]'
                        : isPopular
                        ? 'bg-[#1B2A4A] hover:bg-[#24375E] text-white'
                        : 'border border-[#1B2A4A]/25 text-[#1B2A4A] hover:bg-[#1B2A4A] hover:text-white'
                    }`}
                  >
                    <span>
                      {isTrial ? (isHi ? '1 माह फ़्री लें' : 'Claim free month') : isHi ? 'चुनें' : 'Select'}
                    </span>
                  </Link>
                </div>
              );
            })}
          </div>
        </Reveal>

        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13.5px] text-[#4B5563]">
          {(isHi
            ? ['असीमित केस व मुवक्किल', 'A4 कॉज़ लिस्ट प्रिंट', 'WhatsApp रिमाइंडर', 'निजी दस्तावेज़']
            : ['Unlimited cases & clients', 'A4 cause list print', 'WhatsApp reminders', 'Private documents']
          ).map((perk) => (
            <span key={perk} className="inline-flex items-center gap-1.5">
              <Check className="w-4 h-4 text-[#15803D] shrink-0" />
              {perk}
            </span>
          ))}
        </div>
      </section>

      {/* Quiet Deep Navy Closing Band */}
      <section className="bg-[#1B2A4A] text-white">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-10 sm:py-12 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-2">
            <h2 className="text-[clamp(1.6rem,1.25rem+1.1vw,2.35rem)] font-semibold text-white tracking-[-0.02em] leading-tight">
              {isHi
                ? 'कागज़ी रजिस्टर से आज बाहर निकलें।'
                : 'Move off paper registers today.'}
            </h2>
            <p className="text-[14.5px] text-white/80 tabular-nums">
              {joined !== null
                ? isHi
                  ? `${joined} / ${limit} अधिवक्ता जुड़े · Email OTP से 30 सेकंड में सत्यापन।`
                  : `${joined} of ${limit} joined · Email OTP verified in 30 seconds.`
                : isHi
                ? 'Email OTP सत्यापन के साथ 30 सेकंड में शुरुआत।'
                : 'Email OTP verified in 30 seconds.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 min-h-[48px] px-6 rounded-[8px] bg-[#C9A24B] hover:bg-[#D4B365] text-[#1B2A4A] text-[14.5px] font-semibold transition-colors"
            >
              <span>{isHi ? '1 माह फ़्री ट्रायल लें' : 'Claim 1-month free trial'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center min-h-[48px] px-5 rounded-[8px] border border-white/25 hover:bg-white/10 text-white text-[14.5px] font-semibold transition-colors"
            >
              <span>{isHi ? 'लॉगिन' : 'Sign in'}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Minimal Footer & Contact */}
      <footer id="contact" className="bg-[#111B30] text-white/80 border-t border-white/10 scroll-mt-14">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-5 flex flex-col md:flex-row items-center justify-between gap-3 text-[13.5px]">
          <div className="flex items-center gap-2.5">
            <span className="rounded-[5px] bg-white p-0.5 shrink-0">
              <BrandLogo size={20} />
            </span>
            <span>
              <strong className="text-white">CourtRegister</strong> · by{' '}
              <span className="text-[#C9A24B]">DigentTech</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 tabular-nums">
            <a
              href="tel:+919194134646"
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap"
            >
              <Phone className="w-4 h-4 text-[#C9A24B] shrink-0" />
              <span>+91-9194134646</span>
            </a>
            <a
              href="https://wa.me/919194134646?text=Namaste%20DigentTech%2C%20I%20have%20a%20query%20about%20CourtRegister."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#C9A24B] hover:text-[#D4B365] font-semibold transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>WhatsApp</span>
            </a>
            <a
              href="https://instagram.com/digenttech"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap"
            >
              <Instagram className="w-4 h-4 text-[#C9A24B] shrink-0" />
              <span>@digenttech</span>
            </a>
            <span className="hidden sm:inline text-white/25" aria-hidden="true">|</span>
            <Link href="/login" className="hover:text-white transition-colors">
              Sign in
            </Link>
            <Link href="/register" className="hover:text-white transition-colors">
              Sign up
            </Link>
            <a href="#pricing" className="hover:text-white transition-colors">
              Pricing
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}