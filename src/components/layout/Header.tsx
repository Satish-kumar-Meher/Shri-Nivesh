import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail, Menu, Phone, Search, ShieldCheck } from 'lucide-react';
import { PageContainer } from '@/components/ui/PageContainer';
import { SITE_CONFIG } from '@/config/site';
import { useUiStore } from '@/hooks/useUiStore';
import { BrandMark } from './BrandMark';
import { DesktopNav } from './DesktopNav';

export function Header() {
  const { openSearch, openMobileNav } = useUiStore();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isInputFocused =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if (
        (event.key === '/' && !isInputFocused) ||
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')
      ) {
        event.preventDefault();
        openSearch();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openSearch]);

  return (
    <>
      <div className="bg-forest text-[#dce8e3] text-[11px] sm:text-xs border-b border-[#122d27] no-print">
        <PageContainer className="flex min-h-[34px] items-center justify-between gap-4 py-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="h-3.5 w-3.5 text-gold shrink-0" aria-hidden="true" />
            <p className="truncate">
              <span>Mutual fund research &amp; portfolio analytics</span>
              <span className="hidden md:inline text-[#b7cbc4]">
                {' '}· {SITE_CONFIG.distributorRole} · {SITE_CONFIG.arn}
              </span>
            </p>
            <Link
              to="/disclosures"
              className="hidden sm:inline whitespace-nowrap underline underline-offset-2 text-gold hover:text-white transition-colors shrink-0"
            >
              Disclosures
            </Link>
          </div>

          <div className="hidden md:flex items-center gap-4 shrink-0 text-[#d0dfd9]">
            <a
              href={`tel:${SITE_CONFIG.phone.replace(/\s+/g, '')}`}
              className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap"
            >
              <Phone className="h-3 w-3 text-gold" aria-hidden="true" />
              <span className="tabular-nums">{SITE_CONFIG.phone}</span>
            </a>
            <a
              href={`mailto:${SITE_CONFIG.email}`}
              className="hidden lg:inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap"
            >
              <Mail className="h-3 w-3 text-gold" aria-hidden="true" />
              <span>{SITE_CONFIG.email}</span>
            </a>
          </div>
        </PageContainer>
      </div>

      <header className="sticky top-0 z-30 h-16 border-b border-border-warm bg-surface">
        <PageContainer className="flex h-full items-center justify-between gap-4 xl:gap-6">
          <Link to="/" className="whitespace-nowrap shrink-0" aria-label="ShriNivesh Home">
            <BrandMark />
          </Link>

          <DesktopNav />

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openSearch}
              aria-label="Search mutual funds and tools"
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-border-warm bg-cream-subtle px-2.5 xl:px-3 text-sm text-muted-strong hover:border-forest/40 hover:text-ink transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="h-4 w-4 text-forest" aria-hidden="true" />
              <span className="hidden xl:inline text-xs">Search</span>
              <span className="hidden xl:inline font-mono text-[10px] text-muted border border-border-warm rounded px-1 py-0.5 bg-surface">
                /
              </span>
            </button>

            <a
              href="https://invest.shrinivesh.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center justify-center rounded-lg px-2.5 text-sm font-medium text-ink hover:bg-cream hover:text-forest transition-colors whitespace-nowrap shrink-0"
            >
              Login
            </a>

            <Link
              to="/invest"
              className="hidden sm:inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-forest px-3.5 text-sm font-semibold text-white hover:bg-forest-hover transition-colors whitespace-nowrap shrink-0"
            >
              <span>Start Investing</span>
              <ArrowRight className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={openMobileNav}
              aria-label="Open navigation menu"
              className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-border-warm bg-surface text-ink hover:bg-cream transition-colors cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </PageContainer>
      </header>
    </>
  );
}
