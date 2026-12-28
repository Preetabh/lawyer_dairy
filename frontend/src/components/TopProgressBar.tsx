'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/**
 * YouTube-style razor-thin edge-to-edge top progress bar.
 * Advances smoothly from 0% -> ~85% during navigation/API calls,
 * then snaps to 100% and fades out cleanly.
 */
export function TopProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navLoading, setNavLoading] = useState(false);
  const [apiCount, setApiCount] = useState(0);
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trickTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Route navigation trigger
  useEffect(() => {
    setNavLoading(true);
    const t = setTimeout(() => setNavLoading(false), 260);
    return () => clearTimeout(t);
  }, [pathname, searchParams]);

  // Live API request activity trigger
  useEffect(() => {
    const onApiStart = () => setApiCount((c) => c + 1);
    const onApiEnd = () => setApiCount((c) => Math.max(0, c - 1));
    window.addEventListener('nl:api-start', onApiStart);
    window.addEventListener('nl:api-end', onApiEnd);
    return () => {
      window.removeEventListener('nl:api-start', onApiStart);
      window.removeEventListener('nl:api-end', onApiEnd);
    };
  }, []);

  const active = navLoading || apiCount > 0;

  useEffect(() => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
    if (trickTimer.current) {
      clearInterval(trickTimer.current);
      trickTimer.current = null;
    }

    if (active) {
      setVisible(true);
      setProgress((p) => (p > 12 && p < 90 ? p : 22));
      trickTimer.current = setInterval(() => {
        setProgress((p) => {
          if (p >= 90) return p;
          const step = p < 50 ? 10 : p < 75 ? 4 : 1.5;
          return Math.min(90, p + step);
        });
      }, 180);
    } else if (visible) {
      setProgress(100);
      hideTimer.current = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 220);
    }

    return () => {
      if (trickTimer.current) clearInterval(trickTimer.current);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [active, visible]);

  if (!visible) return null;

  return (
    <div
      className="no-print fixed top-0 inset-x-0 z-[100] h-[3px] bg-transparent pointer-events-none"
      role="progressbar"
      aria-label="Loading"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress)}
    >
      <div
        className="h-full transition-[width,opacity] duration-200 ease-out"
        style={{
          width: `${progress}%`,
          opacity: progress === 100 ? 0 : 1,
          background: 'linear-gradient(90deg, #1B2A4A 0%, #C9A24B 72%, #D97706 100%)',
          boxShadow: '0 0 8px rgba(201, 162, 75, 0.7)'
        }}
      />
    </div>
  );
}
