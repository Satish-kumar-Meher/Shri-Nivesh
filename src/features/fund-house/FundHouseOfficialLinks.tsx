import { ExternalLink } from 'lucide-react';
import type { FundHouseOfficialLinks } from '@/types/fundHouse';

interface FundHouseOfficialLinksProps {
  shortName: string;
  links: FundHouseOfficialLinks | null;
}

export function FundHouseOfficialLinksSection({
  shortName,
  links,
}: FundHouseOfficialLinksProps) {
  if (!links || (!links.websiteUrl && !links.factsheetUrl && !links.portfolioDisclosureUrl)) {
    return null;
  }

  const items = [
    links.websiteUrl ? { label: 'Website', url: links.websiteUrl } : null,
    links.factsheetUrl ? { label: 'Monthly factsheets', url: links.factsheetUrl } : null,
    links.portfolioDisclosureUrl
      ? { label: 'Monthly portfolios (AMFI)', url: links.portfolioDisclosureUrl }
      : null,
  ].filter((x): x is NonNullable<typeof x> => Boolean(x));

  return (
    <section
      aria-labelledby="official-amc-links-heading"
      className="rounded-2xl border border-border-warm bg-surface p-5 space-y-2.5"
    >
      <h2
        id="official-amc-links-heading"
        className="text-base font-bold tracking-tight text-ink"
      >
        From {shortName} itself
      </h2>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {items.map((item) => (
          <a
            key={item.label}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline"
          >
            <span>{item.label}</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        ))}
      </div>

      <p className="text-xs text-muted">
        Verified public links to the fund house portal and AMFI&apos;s official disclosure center. They open in a new tab.
      </p>
    </section>
  );
}
