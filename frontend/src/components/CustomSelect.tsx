'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Search, X } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: (string | SelectOption)[];
  placeholder?: string;
  label?: string;
  className?: string;
  disabled?: boolean;
  searchable?: boolean;
  id?: string;
  name?: string;
  ariaLabel?: string;
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = 'Select option…',
  label,
  className = '',
  disabled = false,
  searchable,
  id,
  ariaLabel
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const normalized: SelectOption[] = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === 'string' ? { value: opt, label: opt } : opt
      ),
    [options]
  );

  const selected = normalized.find((o) => o.value === value);
  const showSearch = searchable ?? normalized.length > 7;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return normalized;
    return normalized.filter((o) => o.label.toLowerCase().includes(q));
  }, [normalized, search]);

  // Close desktop popover on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (
        window.innerWidth >= 768 &&
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [open]);

  // Reset search when closed
  useEffect(() => {
    if (!open) setSearch('');
  }, [open]);

  const handleSelect = (val: string) => {
    onChange(val);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel || label || placeholder}
        onClick={() => !disabled && setOpen((p) => !p)}
        className={`nl-input flex items-center justify-between gap-2 text-left cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
          open ? 'border-[#1B2A4A] ring-2 ring-[#1B2A4A]/15' : ''
        }`}
      >
        <span
          className={`truncate ${
            selected ? 'text-[#1F2937]' : 'text-[#4B5563]/65'
          }`}
        >
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#4B5563] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#1B2A4A]' : ''
          }`}
        />
      </button>

      {/* Desktop Floating Website Popover */}
      {open && (
        <div
          role="listbox"
          className="hidden md:block absolute left-0 right-0 top-[calc(100%+4px)] z-[80] bg-white border border-[#E5E7EB] rounded-[8px] shadow-xl overflow-hidden animate-nl-expand"
        >
          {showSearch && (
            <div className="p-2 border-b border-[#E5E7EB] bg-[#F8F7F4]">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#4B5563] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search…"
                  className="w-full rounded-[6px] border border-[#E5E7EB] bg-white pl-8 pr-2.5 py-2 text-[var(--text-control)] text-[#1F2937] min-h-[2.75rem] focus:border-[#1B2A4A] focus:outline-none"
                />
              </div>
            </div>
          )}
          <div className="max-h-60 overflow-y-auto overscroll-contain py-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-3 text-[var(--text-table)] text-[#4B5563] text-center">
                No matching options
              </div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value || '__empty__'}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full px-3 py-2 min-h-[2.75rem] text-left text-[var(--text-table)] flex items-center justify-between gap-2 transition ${
                      isSelected
                        ? 'bg-[#1B2A4A] text-[#C9A24B] font-semibold'
                        : 'text-[#1F2937] hover:bg-[#F3F5FA]'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="w-4 h-4 shrink-0 text-[#C9A24B]" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Mobile In-App Website Bottom Sheet rendered in portal on document.body (never trapped inside modals!) */}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="md:hidden fixed inset-0 z-[90] flex items-end bg-black/55 backdrop-blur-[1px] animate-nl-backdrop"
            onClick={() => setOpen(false)}
          >
            <div
              role="listbox"
              className="w-full bg-white rounded-t-2xl shadow-2xl max-h-[75dvh] flex flex-col animate-nl-sheet pb-safe"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-[#1B2A4A] text-white rounded-t-2xl shrink-0">
                <div className="flex justify-center pt-2">
                  <span className="w-10 h-1 rounded-full bg-white/35" />
                </div>
                <div className="flex items-center justify-between px-4 py-2.5">
                  <span className="nl-modal-title truncate">
                    {label || ariaLabel || placeholder}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="min-w-[2.75rem] min-h-[2.75rem] flex items-center justify-center rounded-[8px] hover:bg-[#24375E] text-white/90"
                    aria-label="Close options"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {showSearch && (
                <div className="p-3 border-b border-[#E5E7EB] bg-[#F8F7F4] shrink-0">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#4B5563] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Type to search…"
                      className="nl-input pl-9 bg-white"
                    />
                  </div>
                </div>
              )}

              <div className="overflow-y-auto overscroll-contain min-h-0 flex-1 divide-y divide-[#E5E7EB]">
                {filtered.length === 0 ? (
                  <div className="px-4 py-8 text-center text-[var(--text-table)] text-[#4B5563]">
                    No matching options
                  </div>
                ) : (
                  filtered.map((opt) => {
                    const isSelected = opt.value === value;
                    return (
                      <button
                        key={opt.value || '__empty__'}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelect(opt.value)}
                        className={`w-full px-4 min-h-[48px] py-2.5 text-left text-[var(--text-body)] flex items-center justify-between gap-3 transition ${
                          isSelected
                            ? 'bg-[#1B2A4A]/5 text-[#1B2A4A] font-semibold'
                            : 'text-[#1F2937] active:bg-[#F3F5FA]'
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        {isSelected ? (
                          <span className="w-6 h-6 rounded-full bg-[#1B2A4A] text-[#C9A24B] flex items-center justify-center shrink-0">
                            <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                          </span>
                        ) : (
                          <span className="w-6 h-6 rounded-full border border-[#E5E7EB] shrink-0" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
