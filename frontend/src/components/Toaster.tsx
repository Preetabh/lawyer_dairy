'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastPayload {
  id: number;
  type: ToastType;
  message: string;
  title?: string;
  duration: number;
  closing?: boolean;
}

const TOAST_EVENT = 'nl:toast';
let nextToastId = 1;
let lastKey = '';
let lastTime = 0;

function dispatchToast(type: ToastType, message: string, title?: string, duration?: number) {
  if (typeof window === 'undefined' || !message?.trim()) return;
  const cleanMsg = message.trim();
  const dedupeKey = `${type}::${cleanMsg}`;
  const now = Date.now();
  // Prevent duplicate identical toasts within 1.2s
  if (dedupeKey === lastKey && now - lastTime < 1200) return;
  lastKey = dedupeKey;
  lastTime = now;

  const detail: ToastPayload = {
    id: nextToastId++,
    type,
    message: cleanMsg,
    title,
    duration: duration ?? (type === 'error' || type === 'warning' ? 4600 : 3200)
  };
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail }));
}

export const toast = {
  success: (message: string, title?: string) => dispatchToast('success', message, title),
  error: (message: string, title?: string) => dispatchToast('error', message, title),
  warning: (message: string, title?: string) => dispatchToast('warning', message, title),
  info: (message: string, title?: string) => dispatchToast('info', message, title)
};

const TONE_STYLES: Record<
  ToastType,
  { iconWrap: string; bar: string; Icon: typeof CheckCircle2; ring: string }
> = {
  success: {
    iconWrap: 'bg-[#15803D]/30 border-[#4ADE80]/45 text-[#4ADE80]',
    bar: 'bg-[#4ADE80]',
    ring: 'border-[#4ADE80]/25',
    Icon: CheckCircle2
  },
  error: {
    iconWrap: 'bg-[#B91C1C]/35 border-[#F87171]/50 text-[#F87171]',
    bar: 'bg-[#F87171]',
    ring: 'border-[#F87171]/30',
    Icon: XCircle
  },
  warning: {
    iconWrap: 'bg-[#D97706]/30 border-[#FBBF24]/50 text-[#FBBF24]',
    bar: 'bg-[#FBBF24]',
    ring: 'border-[#FBBF24]/30',
    Icon: AlertTriangle
  },
  info: {
    iconWrap: 'bg-[#C9A24B]/20 border-[#C9A24B]/50 text-[#C9A24B]',
    bar: 'bg-[#C9A24B]',
    ring: 'border-[#C9A24B]/30',
    Icon: Info
  }
};

export function Toaster() {
  const [items, setItems] = useState<ToastPayload[]>([]);
  const timersRef = useRef<Map<number, number>>(new Map());

  const dismiss = (id: number) => {
    const existing = timersRef.current.get(id);
    if (existing) {
      window.clearTimeout(existing);
      timersRef.current.delete(id);
    }
    setItems((prev) => prev.map((t) => (t.id === id ? { ...t, closing: true } : t)));
    window.setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 220);
  };

  useEffect(() => {
    const handler = (e: Event) => {
      const payload = (e as CustomEvent<ToastPayload>).detail;
      if (!payload) return;

      setItems((prev) => {
        const next = [payload, ...prev.filter((x) => !x.closing)].slice(0, 3);
        return next;
      });

      const timer = window.setTimeout(() => dismiss(payload.id), payload.duration);
      timersRef.current.set(payload.id, timer);
    };

    window.addEventListener(TOAST_EVENT, handler);
    return () => {
      window.removeEventListener(TOAST_EVENT, handler);
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
      timersRef.current.clear();
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="no-print fixed left-1/2 -translate-x-1/2 z-[120] w-[min(23rem,calc(100vw-1.5rem))] flex flex-col items-center gap-2 pointer-events-none"
      style={{ top: 'max(0.75rem, env(safe-area-inset-top, 0px))' }}
    >
      {items.map((item) => {
        const tone = TONE_STYLES[item.type];
        const Icon = tone.Icon;
        return (
          <div
            key={item.id}
            role={item.type === 'error' ? 'alert' : 'status'}
            onClick={() => dismiss(item.id)}
            className={`pointer-events-auto relative w-full overflow-hidden rounded-[22px] bg-[#142038]/95 backdrop-blur-xl text-white border ${tone.ring} shadow-[0_18px_44px_rgba(11,19,36,0.42)] cursor-pointer select-none ${
              item.closing ? 'animate-nl-toast-out' : 'animate-nl-toast-in'
            }`}
          >
            <div className="flex items-center gap-2.5 pl-3 pr-1 py-1.5 min-h-[52px]">
              <span
                className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 ${tone.iconWrap}`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={2.2} />
              </span>

              <div className="flex-1 min-w-0 py-0.5">
                {item.title && (
                  <div className="text-[var(--text-small)] font-semibold text-white leading-tight truncate">
                    {item.title}
                  </div>
                )}
                <div className="text-[var(--text-table)] text-white/95 leading-snug break-words">
                  {item.message}
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  dismiss(item.id);
                }}
                aria-label="Dismiss notification"
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 shrink-0 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Smooth shrinking countdown bar */}
            <div className="h-[3px] w-full bg-white/10">
              <div
                className={`h-full ${tone.bar} origin-left`}
                style={{
                  animation: `nl-toast-progress ${item.duration}ms linear forwards`
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
