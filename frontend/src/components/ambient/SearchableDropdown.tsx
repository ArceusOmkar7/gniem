import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

import { useDismiss } from '../../hooks/useDismiss';

export type DropdownOption = {
  value: string | null;
  label: string;
  count?: number;
};

type SearchableDropdownProps = {
  title: string;
  value: string | null;
  options: DropdownOption[];
  /** Shown when nothing is selected, e.g. "All". */
  placeholder: string;
  /** The value that means "no filter"; the control is highlighted for any other. */
  defaultValue?: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
  disabledReason?: string;
};

const SEARCH_THRESHOLD = 8;
const MENU_WIDTH = 256;

export const SearchableDropdown = ({
  title,
  value,
  options,
  placeholder,
  defaultValue = null,
  onChange,
  disabled = false,
  disabledReason,
}: SearchableDropdownProps) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const close = () => {
    setOpen(false);
    setQuery('');
  };
  useDismiss(wrapperRef, open, close);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? options.filter((opt) => opt.label.toLowerCase().includes(needle)) : options;
  }, [options, query]);

  const selected = options.find((opt) => opt.value === value);
  const isFiltering = value !== defaultValue && !!selected;
  const searchable = options.length > SEARCH_THRESHOLD;

  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  const toggle = () => {
    if (open) return close();
    setActiveIndex(Math.max(0, options.findIndex((opt) => opt.value === value)));
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      setPosition({ top: rect.bottom + 6, left: Math.max(8, Math.min(rect.left, window.innerWidth - MENU_WIDTH - 8)) });
    }
    setOpen(true);
  };

  const choose = (option: DropdownOption | undefined) => {
    if (!option) return;
    onChange(option.value);
    close();
    triggerRef.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!open) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((i) => Math.max(0, Math.min(filtered.length - 1, i + step)));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(filtered[activeIndex]);
    } else if (event.key === 'Tab') {
      close();
    }
  };

  return (
    <div className="relative shrink-0" ref={wrapperRef} onKeyDown={onKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        title={disabled ? disabledReason : undefined}
        className={`on-brand control ${isFiltering ? 'border-accent bg-raised' : ''}`}
      >
        <span className="font-normal text-ink-3">{title}</span>
        <span className="max-w-44 truncate text-ink">{selected?.label ?? placeholder}</span>
        <ChevronDown size={14} className="-mr-1 text-ink-3" />
      </button>

      {open && (
        <div // Fixed, so the scrolling filter row on phones can't clip it.
          style={position}
          className="fixed z-50 w-64 animate-pop rounded-panel border border-line-strong bg-panel shadow-pop">
          {searchable && (
            <div className="flex items-center gap-2 border-b border-line px-3">
              <Search size={14} className="shrink-0 text-ink-3" />
              <input
                autoFocus
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActiveIndex(0);
                }}
                aria-label={`Search ${title.toLowerCase()}`}
                placeholder={`Search ${title.toLowerCase()}`}
                className="h-10 w-full bg-transparent text-ui text-ink outline-none placeholder:text-ink-3"
              />
            </div>
          )}
          <div ref={listRef} id={listId} role="listbox" aria-label={title} className="max-h-72 overflow-y-auto p-1">
            {filtered.length === 0 && (
              <p className="px-3 py-4 text-center text-xs text-ink-3">No match for “{query}”</p>
            )}
            {filtered.map((option, index) => {
              const isSelected = option.value === value;
              return (
                <button
                  key={option.value ?? 'all'}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  data-index={index}
                  aria-selected={isSelected}
                  onClick={() => choose(option)}
                  onPointerMove={() => setActiveIndex(index)}
                  className={`flex w-full items-center gap-2 rounded-control px-2.5 py-1.5 text-left text-ui pointer-coarse:py-3 ${
                    index === activeIndex ? 'bg-raised text-ink' : 'text-ink-2'
                  }`}
                >
                  <Check size={14} className={`shrink-0 text-accent ${isSelected ? '' : 'invisible'}`} />
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {option.count != null && (
                    <span className="text-xs text-ink-3 tabular-nums">{option.count.toLocaleString()}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
