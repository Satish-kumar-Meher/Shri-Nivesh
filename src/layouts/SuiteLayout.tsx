import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { PageContainer } from '@/components/ui/PageContainer';
import { Breadcrumb, type BreadcrumbItem } from '@/components/ui/Breadcrumb';
import { cn } from '@/utils/cn';

export interface SuiteNavLink {
  label: string;
  to: string;
  group?: string;
}

export interface SuiteLayoutProps {
  suiteTitle: string;
  navLinks: SuiteNavLink[];
  breadcrumbs: BreadcrumbItem[];
  children: ReactNode;
}

export function SuiteLayout({ suiteTitle, navLinks, breadcrumbs, children }: SuiteLayoutProps) {
  const { pathname } = useLocation();

  return (
    <PageContainer className="py-6 sm:py-8 lg:py-10">
      <Breadcrumb items={breadcrumbs} className="mb-5" />

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        <aside
          aria-label={`${suiteTitle} navigation`}
          className="w-full lg:w-60 shrink-0 rounded-xl border border-border-warm bg-surface p-3 lg:sticky lg:top-24"
        >
          <p className="px-3 pb-2.5 pt-1 text-xs font-semibold text-forest border-b border-border-warm">
            {suiteTitle}
          </p>
          <nav className="mt-2 flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible pb-1 lg:pb-0">
            {navLinks.map((link) => {
              const isRootSuiteLink = link.to === '/research' || link.to === '/calculators' || link.to === '/portfolio-xray';
              const active =
                pathname === link.to ||
                (!isRootSuiteLink && pathname.startsWith(`${link.to}/`));
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-[38px] items-center rounded-lg px-3 text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors duration-150',
                    active
                      ? 'bg-forest text-white'
                      : 'text-ink hover:bg-cream hover:text-forest'
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </PageContainer>
  );
}
