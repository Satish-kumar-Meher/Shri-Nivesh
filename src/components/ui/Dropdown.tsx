import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface DropdownProps {
  label: string;
  children: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  panelClassName?: string;
  active?: boolean;
}

export function Dropdown({
  label,
  children,
  align = 'left',
  panelClassName,
  active = false,
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'relative inline-flex items-center gap-1 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer',
          active || open ? 'text-forest' : 'text-ink hover:text-forest'
        )}
      >
        <span>{label}</span>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 text-muted transition-transform duration-150',
            open ? 'rotate-180 text-forest' : ''
          )}
          aria-hidden="true"
        />
        {active ? (
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-gold" />
        ) : null}
      </button>

      {open ? (
        <div
          role="menu"
          className={cn(
            'absolute top-full mt-2 z-40 rounded-xl border border-border-warm bg-surface p-2 shadow-popover',
            align === 'right' ? 'right-0' : 'left-0',
            panelClassName ?? 'w-72'
          )}
        >
          {children(() => setOpen(false))}
        </div>
      ) : null}
    </div>
  );
}
