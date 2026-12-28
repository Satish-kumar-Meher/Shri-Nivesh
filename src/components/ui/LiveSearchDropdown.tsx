import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface LiveSearchDropdownProps<T> {
  label?: string;
  ariaLabel?: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
  items: T[];
  isLoading?: boolean;
  loadingMessage?: string;
  emptyMessage?: string;
  getItemKey: (item: T) => string;
  renderItem: (item: T, active: boolean) => ReactNode;
  onSelect?: (item: T) => void;
  /** Optional external URL per item; renders an accessible <a> row instead of a <button>. */
  getItemHref?: (item: T) => string | null;
  /** Called when user presses Enter with no highlighted option. */
  onSubmit?: (query: string) => void;
  /** Keep dropdown open when query is empty (shows suggestions on focus). */
  openOnEmpty?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  trailingHint?: ReactNode;
  className?: string;
  inputClassName?: string;
  dropdownClassName?: string;
  clearLabel?: string;
  disabled?: boolean;
}

export function LiveSearchDropdown<T>({
  label,
  ariaLabel,
  placeholder = 'Search...',
  value,
  onChange,
  onClear,
  items,
  isLoading = false,
  loadingMessage = 'Searching...',
  emptyMessage,
  getItemKey,
  renderItem,
  onSelect,
  getItemHref,
  onSubmit,
  openOnEmpty = true,
  header,
  footer,
  trailingHint,
  className,
  inputClassName,
  dropdownClassName,
  clearLabel = 'Clear search',
  disabled = false,
}: LiveSearchDropdownProps<T>) {
  const inputId = useId();
  const listboxId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const shouldShowDropdown =
    isOpen && !disabled && (openOnEmpty || value.trim().length > 0);

  useEffect(() => {
    setActiveIndex(0);
  }, [value, isOpen, items.length]);

  useEffect(() => {
    const onDocMouseDown = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, []);

  const chooseItem = (item: T) => {
    if (getItemHref) {
      const href = getItemHref(item);
      if (href) {
        setIsOpen(false);
        return;
      }
    }
    onSelect?.(item);
    setIsOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!shouldShowDropdown && event.key === 'ArrowDown') {
      setIsOpen(true);
      return;
    }
    if (event.key === 'Escape') {
      setIsOpen(false);
    } else if (event.key === 'ArrowDown') {
      if (items.length > 0) {
        event.preventDefault();
        setActiveIndex((prev) => (prev + 1) % items.length);
      }
    } else if (event.key === 'ArrowUp') {
      if (items.length > 0) {
        event.preventDefault();
        setActiveIndex((prev) => (prev <= 0 ? items.length - 1 : prev - 1));
      }
    } else if (event.key === 'Enter') {
      if (shouldShowDropdown && items[activeIndex]) {
        const activeItem = items[activeIndex];
        const href = getItemHref?.(activeItem);
        if (href) {
          event.preventDefault();
          const linkEl = wrapperRef.current?.querySelector<HTMLAnchorElement>(
            `[data-option-index="${activeIndex}"] a`
          );
          linkEl?.click();
          setIsOpen(false);
          return;
        }
        if (onSelect) {
          event.preventDefault();
          chooseItem(activeItem);
          return;
        }
      }
      if (onSubmit) {
        event.preventDefault();
        setIsOpen(false);
        onSubmit(value);
      }
    }
  };

  const handleClear = () => {
    onChange('');
    onClear?.();
  };

  return (
    <div ref={wrapperRef} className={cn('relative', label ? 'space-y-1.5' : '', className)}>
      {label ? (
        <label htmlFor={inputId} className="block text-xs font-semibold text-ink">
          {label}
        </label>
      ) : null}

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={shouldShowDropdown}
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-label={ariaLabel ?? label ?? placeholder}
          disabled={disabled}
          value={value}
          onFocus={() => setIsOpen(true)}
          onChange={(event) => {
            onChange(event.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={cn(
            'h-10 w-full rounded-lg border border-border-warm bg-surface pl-9 text-sm text-ink placeholder:text-muted/80 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15 transition-colors',
            value || trailingHint ? 'pr-10' : 'pr-3',
            disabled && 'cursor-not-allowed bg-cream-subtle text-muted',
            inputClassName
          )}
        />

        {value ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label={clearLabel}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:bg-cream hover:text-ink transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : trailingHint ? (
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2">
            {trailingHint}
          </span>
        ) : null}

        {shouldShowDropdown ? (
          <div
            className={cn(
              'absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-xl border border-border-warm bg-surface shadow-popover',
              dropdownClassName
            )}
          >
            {header ? (
              <div className="border-b border-border-warm bg-cream-subtle/60 px-3.5 py-1.5 text-[11px] font-medium text-muted-strong">
                {header}
              </div>
            ) : null}

            {isLoading && items.length === 0 ? (
              <p className="px-4 py-3 text-xs text-muted">{loadingMessage}</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-3 text-xs text-muted">
                {emptyMessage ?? `No matches found for “${value.trim() || 'query'}”.`}
              </p>
            ) : (
              <ul
                id={listboxId}
                role="listbox"
                className="max-h-72 divide-y divide-border-warm overflow-y-auto"
              >
                {items.map((item, idx) => {
                  const active = activeIndex === idx;
                  const href = getItemHref?.(item);
                  const rowClasses = cn(
                    'flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors',
                    active ? 'bg-cream' : 'hover:bg-cream'
                  );

                  return (
                    <li
                      key={getItemKey(item)}
                      role="option"
                      aria-selected={active}
                      data-option-index={idx}
                    >
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => setIsOpen(false)}
                          className={rowClasses}
                        >
                          {renderItem(item, active)}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onMouseDown={(event) => event.preventDefault()}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => chooseItem(item)}
                          className={cn(rowClasses, 'cursor-pointer')}
                        >
                          {renderItem(item, active)}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {footer ? (
              <div className="border-t border-border-warm bg-cream-subtle/60 px-3.5 py-2 text-xs">
                {footer}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
