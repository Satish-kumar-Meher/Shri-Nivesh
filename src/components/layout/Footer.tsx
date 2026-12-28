import { Link } from 'react-router-dom';
import { FOOTER_COLUMNS } from '@/config/navigation';
import { SITE_CONFIG } from '@/config/site';
import { PageContainer } from '@/components/ui/PageContainer';
import { BrandMark } from './BrandMark';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-border-warm bg-surface">
      <PageContainer className="py-12 lg:py-16">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <Link to="/" aria-label="ShriNivesh Home">
              <BrandMark />
            </Link>
            <p className="text-sm leading-relaxed text-muted-strong max-w-xs">
              {SITE_CONFIG.tagline}
            </p>
            <div className="space-y-1 text-xs text-muted">
              <p>Data plan: AMFI, MFapi &amp; curated news feeds.</p>
              <p>
                <a href={`mailto:${SITE_CONFIG.email}`} className="hover:text-forest transition-colors">
                  {SITE_CONFIG.email}
                </a>
                {' · '}
                <a href={`tel:${SITE_CONFIG.phone.replace(/\s+/g, '')}`} className="hover:text-forest transition-colors">
                  {SITE_CONFIG.phone}
                </a>
              </p>
            </div>
          </div>

          {FOOTER_COLUMNS.map((column) => (
            <div key={column.heading} className="space-y-3">
              <h3 className="text-sm font-semibold text-ink">{column.heading}</h3>
              <ul className="space-y-2.5 text-sm text-muted-strong">
                {column.links.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="hover:text-forest transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 space-y-3 border-t border-border-warm pt-6 text-xs leading-relaxed text-muted">
          <p>{SITE_CONFIG.riskDisclaimer}</p>
          <p>{SITE_CONFIG.registrationNote}</p>
          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} {SITE_CONFIG.name}. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link to="/disclosures" className="hover:text-forest transition-colors">
                Disclosures
              </Link>
              <Link to="/privacy-policy" className="hover:text-forest transition-colors">
                Privacy Policy
              </Link>
              <Link to="/terms" className="hover:text-forest transition-colors">
                Terms & Conditions
              </Link>
            </div>
          </div>
        </div>
      </PageContainer>
    </footer>
  );
}
