import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';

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
  searchable: _searchable,
  id,
  ariaLabel
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const normalized: SelectOption[] = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === 'string' ? { value: opt, label: opt } : opt
      ),
    [options]
  );

  const selected = normalized.find((o) => o.value === value);

  // Close dropdown popover on outside click/tap or Escape (mobile & desktop)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onClickOutside = (e: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('touchstart', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('touchstart', onClickOutside);
    };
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

      {/* Clean Dropdown List Popover (Mobile & Desktop — no bottom sheet, no search box) */}
      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+4px)] z-[90] bg-white border border-[#DCE1EA] rounded-[8px] shadow-[0_12px_32px_rgba(27,42,74,0.18)] overflow-hidden animate-nl-expand"
        >
          <div className="max-h-60 overflow-y-auto overscroll-contain py-1">
            {normalized.length === 0 ? (
              <div className="px-3 py-3 text-[var(--text-table)] text-[#4B5563] text-center">
                No options
              </div>
            ) : (
              normalized.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value || '__empty__'}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full px-3 py-2 min-h-[2.5rem] text-left text-[var(--text-table)] flex items-center justify-between gap-2 transition ${
                      isSelected
                        ? 'bg-[#1B2A4A] text-white font-semibold'
                        : 'text-[#1F2937] hover:bg-[#F3F5FA] active:bg-[#E8ECF4]'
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
    </div>
  );
}
