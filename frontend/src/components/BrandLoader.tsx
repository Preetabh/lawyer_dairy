'use client';

import { BrandLogo } from './BrandLogo';

/**
 * Clean non-rounded YouTube-style loading state (top edge progress bar + static crest).
 */
export function BrandLoader({
  label = 'Loading CourtRegister…',
  fullScreen = true
}: {
  label?: string;
  fullScreen?: boolean;
}) {
  return (
    <div
      className={`relative flex flex-col items-center justify-center gap-3 bg-[#F8F7F4] ${
        fullScreen ? 'min-h-screen w-full' : 'py-14 w-full'
      }`}
      role="status"
      aria-live="polite"
    >
      {/* YouTube-style straight edge-to-edge top progress bar (no circular spinner) */}
      <div
        className={`${
          fullScreen ? 'fixed top-0 inset-x-0' : 'absolute top-0 inset-x-0'
        } z-[100] h-[3px] bg-[#E5E7EB] overflow-hidden pointer-events-none`}
        aria-hidden="true"
      >
        <div
          className="h-full w-1/2 animate-nl-indeterminate"
          style={{
            background: 'linear-gradient(90deg, #1B2A4A 0%, #C9A24B 65%, #D97706 100%)',
            boxShadow: '0 0 8px rgba(201, 162, 75, 0.65)'
          }}
        />
      </div>

      <div className="rounded-[10px] border border-[#E5E7EB] p-1 bg-white shadow-sm">
        <BrandLogo size={46} />
      </div>

      <div className="text-center space-y-0.5">
        <div className="nl-brand-title text-[#1B2A4A]">CourtRegister</div>
        <p className="text-[var(--text-small)] text-[#4B5563]">{label}</p>
      </div>
    </div>
  );
}
