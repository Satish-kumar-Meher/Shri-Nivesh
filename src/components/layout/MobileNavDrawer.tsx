import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, Search, X } from 'lucide-react';
import { MAIN_NAVIGATION } from '@/config/navigation';
import { useUiStore } from '@/hooks/useUiStore';
import { cn } from '@/utils/cn';
import { BrandMark } from './BrandMark';

export function MobileNavDrawer() {
  const { isMobileNavOpen, closeMobileNav, openSearch } = useUiStore();
  const { pathname } = useLocation();
  const [expandedLabel, setExpandedLabel] = useState<string | null>(null);

  useEffect(() => {
    closeMobileNav();
  }, [pathname, closeMobileNav]);

  useEffect(() => {
    if (!isMobileNavOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMobileNav();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isMobileNavOpen, closeMobileNav]);

  if (!isMobileNavOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 lg:hidden flex justify-end bg-forest/30"
      role="dialog"
      aria-modal="true"
      aria-label="Mobile navigation"
      onClick={(event) => {
        if (event.target === event.currentTarget) closeMobileNav();
      }}
    >
      <div className="flex h-full w-full max-w-sm flex-col bg-surface border-l border-border-warm shadow-popover">
        <div className="flex h-16 items-center justify-between border-b border-border-warm px-4">
          <Link to="/" onClick={closeMobileNav}>
            <BrandMark />
          </Link>
          <button
            type="button"
            onClick={closeMobileNav}
            aria-label="Close menu"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink hover:bg-cream cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-border-warm p-4">
          <button
            type="button"
            onClick={openSearch}
            className="flex h-11 w-full items-center gap-2.5 rounded-lg border border-border-warm bg-cream px-3 text-sm text-muted-strong cursor-pointer"
          >
            <Search className="h-4 w-4 text-forest" aria-hidden="true" />
            <span>Search mutual funds or tools...</span>
          </button>
        </div>

        <nav aria-label="Mobile navigation links" className="flex-1 overflow-y-auto px-3 py-3">
          <ul className="space-y-1">
            {MAIN_NAVIGATION.map((item) => {
              const hasChildren = Boolean(item.children && item.children.length > 0);
              const isExpanded = expandedLabel === item.label;

              if (!hasChildren) {
                const isActive =
                  item.to === '/'
                    ? pathname === '/'
                    : pathname === item.to || pathname.startsWith(`${item.to}/`);
                return (
                  <li key={item.label}>
                    <Link
                      to={item.to}
                      onClick={closeMobileNav}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-cream text-forest font-semibold'
                          : 'text-ink hover:bg-cream'
                      )}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              }

              return (
                <li key={item.label} className="border-b border-border-warm/60 last:border-b-0 pb-1">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedLabel(isExpanded ? null : item.label)}
                    className="flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 text-sm font-medium text-ink hover:bg-cream cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 text-muted transition-transform duration-150',
                        isExpanded ? 'rotate-180 text-forest' : ''
                      )}
                      aria-hidden="true"
                    />
                  </button>
                  {isExpanded ? (
                    <ul className="mt-1 space-y-0.5 pl-4">
                      {item.children?.map((child) => (
                        <li key={child.to}>
                          <Link
                            to={child.to}
                            onClick={closeMobileNav}
                            className="flex min-h-[42px] items-center rounded-lg px-3 text-sm text-muted-strong hover:bg-cream hover:text-forest"
                          >
                            {child.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="space-y-3 border-t border-border-warm bg-cream-subtle p-4">
          <Link
            to="/invest"
            onClick={closeMobileNav}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-forest px-4 text-sm font-semibold text-white hover:bg-forest-hover transition-colors"
          >
            <span>Start Investing</span>
          </Link>
          <p className="text-xs leading-relaxed text-muted-strong">
            Mutual fund investments are subject to market risks. Read all scheme-related documents carefully.
          </p>
        </div>
      </div>
    </div>
  );
}
