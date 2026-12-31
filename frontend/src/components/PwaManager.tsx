import { useEffect, useState } from 'react';
import { Download, Share, PlusSquare, X, Smartphone } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

function isIosDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  return /iphone|ipad|ipod/i.test(ua);
}

export function PwaRegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if ('serviceWorker' in navigator && window.isSecureContext) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Ignore SW errors in unsupported/LAN HTTP dev contexts
      });
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredPrompt = e as BeforeInstallPromptEvent;
      notify();
    };

    const onInstalled = () => {
      deferredPrompt = null;
      notify();
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  return null;
}

export function InstallAppButton({
  collapsed = false
}: {
  collapsed?: boolean;
}) {
  const { lang } = useLanguage();
  const isHi = lang === 'hi';
  const [installed, setInstalled] = useState(true);
  const [canPrompt, setCanPrompt] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const sync = () => {
      setInstalled(isStandaloneMode());
      setCanPrompt(Boolean(deferredPrompt));
    };
    sync();
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);

  if (installed) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      const promptEvent = deferredPrompt;
      deferredPrompt = null;
      notify();
      try {
        await promptEvent.prompt();
        await promptEvent.userChoice;
      } catch {
        // Fall back to guide if browser rejects programmatic prompt
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const ios = isIosDevice();
  const insecureLan =
    typeof window !== 'undefined' &&
    !window.isSecureContext &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  return (
    <>
      <button
        type="button"
        onClick={handleInstall}
        title={isHi ? 'ऐप होम स्क्रीन पर जोड़ें' : 'Add app to Home Screen'}
        className={`w-full flex text-gray-200  items-center rounded-[8px] border border-[#C9A24B]/45 bg-[#24375E] text-[#C9A24B] hover:bg-[#2F4674] text-[var(--text-table)] font-semibold min-h-[2.75rem] transition ${
          collapsed ? 'lg:justify-center lg:px-0 px-3 py-2 gap-2.5' : 'px-3 py-2 gap-2.5'
        }`}
      >
        <Download className="w-4 h-4 text-gray-200 shrink-0 " />
        <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>
          {canPrompt
            ? isHi
              ? 'ऐप इंस्टॉल करें'
              : 'Install App'
            : isHi
            ? 'होम स्क्रीन पर जोड़ें'
            : 'Add to Home Screen'}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[90] flex items-end md:items-center justify-center bg-black/55 backdrop-blur-[1px] p-0 md:p-4 animate-nl-backdrop"
          onClick={() => setShowGuide(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isHi ? 'होम स्क्रीन पर जोड़ें' : 'Add to Home Screen'}
            className="w-full md:max-w-[400px] bg-white rounded-t-2xl md:rounded-[10px] shadow-2xl overflow-hidden animate-nl-sheet pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 bg-[#1B2A4A] text-white">
              <h2 className="nl-modal-title">
                {isHi ? 'होम स्क्रीन पर जोड़ें' : 'Add to Home Screen'}
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close"
                className="min-w-[2.75rem] min-h-[2.75rem] flex items-center justify-center rounded-[8px] hover:bg-[#24375E] text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-[var(--text-body)] text-[#1F2937]">
              {ios ? (
                <ol className="space-y-3 list-decimal list-inside">
                  <li>
                    {isHi ? (
                      <>
                        Safari में नीचे{' '}
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Share className="w-4 h-4 inline" /> Share
                        </span>{' '}
                        आइकन दबाएँ।
                      </>
                    ) : (
                      <>
                        In Safari, tap the{' '}
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Share className="w-4 h-4 inline" /> Share
                        </span>{' '}
                        button.
                      </>
                    )}
                  </li>
                  <li>
                    {isHi ? (
                      <>
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <PlusSquare className="w-4 h-4 inline" /> Add to Home Screen
                        </span>{' '}
                        चुनें और <strong>Add</strong> दबाएँ।
                      </>
                    ) : (
                      <>
                        Tap{' '}
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <PlusSquare className="w-4 h-4 inline" /> Add to Home Screen
                        </span>{' '}
                        and then tap Add.
                      </>
                    )}
                  </li>
                </ol>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5 text-[var(--text-table)] text-[#4B5563]">
                    <Smartphone className="w-5 h-5 text-[#1B2A4A] shrink-0 mt-0.5" />
                    <p>
                      {isHi
                        ? 'Chrome / Edge मेनू (⋮) खोलें और "Add to Home screen" या "Install app" चुनें।'
                        : 'Open your browser menu (⋮) and choose "Add to Home screen" or "Install app".'}
                    </p>
                  </div>
                  {insecureLan && (
                    <p className="text-[var(--text-small)] text-[#4B5563] bg-[#F8F7F4] border border-[#E5E7EB] rounded-[8px] p-3">
                      {isHi
                        ? 'नोट: ऑटोमैटिक 1-टैप इंस्टॉल (standalone app) HTTPS लाइव URL पर काम करता है। लोकल Wi-Fi HTTP लिंक पर "Add to Home screen" शॉर्टकट से जोड़ सकते हैं।'
                        : 'Note: One-tap standalone PWA install requires HTTPS when deployed live. On a local HTTP Wi-Fi URL, use your browser menu → "Add to Home screen".'}
                    </p>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="nl-btn-primary w-full"
              >
                {isHi ? 'ठीक है' : 'Got it'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const DAILY_PROMPT_KEY = 'cr_install_prompt_date';

function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function DailyInstallPrompt() {
  const { lang } = useLanguage();
  const isHi = lang === 'hi';
  const [open, setOpen] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [canPrompt, setCanPrompt] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isStandaloneMode()) return;

    const syncPrompt = () => {
      if (isStandaloneMode()) {
        setOpen(false);
        setShowGuide(false);
        return;
      }
      setCanPrompt(Boolean(deferredPrompt));
    };
    syncPrompt();
    listeners.add(syncPrompt);

    let lastDate = '';
    try {
      lastDate = window.localStorage.getItem(DAILY_PROMPT_KEY) || '';
    } catch {
      lastDate = '';
    }

    let timer: number | undefined;
    if (lastDate !== getTodayKey()) {
      timer = window.setTimeout(() => {
        if (!isStandaloneMode()) {
          setCanPrompt(Boolean(deferredPrompt));
          setOpen(true);
        }
      }, 2500);
    }

    return () => {
      listeners.delete(syncPrompt);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  const dismissForToday = () => {
    try {
      window.localStorage.setItem(DAILY_PROMPT_KEY, getTodayKey());
    } catch {
      // ignore storage failure
    }
    setOpen(false);
    setShowGuide(false);
  };

  const handleInstall = async () => {
    if (deferredPrompt) {
      const promptEvent = deferredPrompt;
      deferredPrompt = null;
      notify();
      try {
        await promptEvent.prompt();
        await promptEvent.userChoice;
        dismissForToday();
      } catch {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  if (!open) return null;

  const ios = isIosDevice();
  const insecureLan =
    typeof window !== 'undefined' &&
    !window.isSecureContext &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  return (
    <div
      className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[1px] p-0 sm:p-4 animate-nl-backdrop no-print"
      onClick={dismissForToday}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isHi ? 'CourtRegister इंस्टॉल करें' : 'Install CourtRegister'}
        className="w-full sm:max-w-[390px] bg-white rounded-t-2xl sm:rounded-[14px] shadow-2xl overflow-hidden animate-nl-sheet pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#1B2A4A] text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/icons/icon-192.png"
              alt=""
              width={28}
              height={28}
              className="w-7 h-7 rounded-lg shrink-0"
            />
            <h2 className="nl-modal-title truncate">
              {isHi ? 'CourtRegister इंस्टॉल करें' : 'Install CourtRegister'}
            </h2>
          </div>
          <button
            type="button"
            onClick={dismissForToday}
            aria-label="Close"
            className="min-w-[2.5rem] min-h-[2.5rem] flex items-center justify-center rounded-[8px] hover:bg-[#24375E] text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 text-[var(--text-body)] text-[#1F2937]">
          {!showGuide ? (
            <>
              <p className="text-[var(--text-table)] text-[#4B5563]">
                {isHi
                  ? 'तेज़ और 1-टैप इस्तेमाल के लिए ऐप को अपनी होम स्क्रीन पर जोड़ें।'
                  : 'Add CourtRegister to your home screen for fast, one-tap access every day.'}
              </p>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={dismissForToday}
                  className="flex-1 min-h-[42px] rounded-[10px] border border-[#D1D5DB] bg-white px-3 text-[13.5px] font-medium text-[#374151] hover:bg-[#F3F4F6] transition"
                >
                  {isHi ? 'बाद में' : 'Later'}
                </button>
                <button
                  type="button"
                  onClick={handleInstall}
                  className="nl-btn-primary flex-1 !min-h-[42px] !text-[13.5px] inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>
                    {canPrompt
                      ? isHi
                        ? 'इंस्टॉल करें'
                        : 'Install App'
                      : isHi
                      ? 'होम स्क्रीन पर जोड़ें'
                      : 'Add to Home Screen'}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <>
              {ios ? (
                <ol className="space-y-3 list-decimal list-inside text-[var(--text-table)]">
                  <li>
                    {isHi ? (
                      <>
                        Safari में नीचे{' '}
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Share className="w-4 h-4 inline" /> Share
                        </span>{' '}
                        आइकन दबाएँ।
                      </>
                    ) : (
                      <>
                        In Safari, tap the{' '}
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Share className="w-4 h-4 inline" /> Share
                        </span>{' '}
                        button.
                      </>
                    )}
                  </li>
                  <li>
                    {isHi ? (
                      <>
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <PlusSquare className="w-4 h-4 inline" /> Add to Home Screen
                        </span>{' '}
                        चुनें और <strong>Add</strong> दबाएँ।
                      </>
                    ) : (
                      <>
                        Tap{' '}
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <PlusSquare className="w-4 h-4 inline" /> Add to Home Screen
                        </span>{' '}
                        and then tap <strong>Add</strong>.
                      </>
                    )}
                  </li>
                </ol>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5 text-[var(--text-table)] text-[#4B5563]">
                    <Smartphone className="w-5 h-5 text-[#1B2A4A] shrink-0 mt-0.5" />
                    <p>
                      {isHi
                        ? 'Chrome / Edge मेनू (⋮) खोलें और "Add to Home screen" या "Install app" चुनें।'
                        : 'Open your browser menu (⋮) and choose "Add to Home screen" or "Install app".'}
                    </p>
                  </div>
                  {insecureLan && (
                    <p className="text-[var(--text-small)] text-[#4B5563] bg-[#F8F7F4] border border-[#E5E7EB] rounded-[8px] p-3">
                      {isHi
                        ? 'नोट: ऑटोमैटिक 1-टैप इंस्टॉल HTTPS लाइव URL पर काम करता है।'
                        : 'Note: One-tap standalone PWA install requires HTTPS when deployed live.'}
                    </p>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={dismissForToday}
                className="nl-btn-primary w-full"
              >
                {isHi ? 'ठीक है' : 'Got it'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
