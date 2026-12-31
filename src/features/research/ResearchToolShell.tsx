import { useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, FileDown, Info, Link2 } from 'lucide-react';
import { Button, SectionHeading } from '@/components/ui';
import {
  captureChartsFromElement,
  generateShriNiveshPdf,
  type ShriNiveshPdfSection,
} from '@/utils/shriNiveshPdf';

export interface ResearchToolShellProps {
  eyebrow: string;
  title: string;
  description: string;
  dataSourceLabel: string;
  methodologyPoints: string[];
  assumptions: string[];
  headerActions?: ReactNode;
  getPdfSections?: () => ShriNiveshPdfSection[];
  pdfFileName?: string;
  pdfDisabled?: boolean;
  children: ReactNode;
}

export function ResearchToolShell({
  eyebrow,
  title,
  description,
  dataSourceLabel,
  methodologyPoints,
  assumptions,
  headerActions,
  getPdfSections,
  pdfFileName,
  pdfDisabled,
  children,
}: ResearchToolShellProps) {
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleDownloadPdf = async () => {
    if (!getPdfSections) return;
    const slug =
      pdfFileName ??
      `shrinivesh-${title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}.pdf`;

    const dataSections = getPdfSections();
    const chartSections = await captureChartsFromElement(containerRef.current);

    await generateShriNiveshPdf({
      fileName: slug,
      eyebrow,
      reportTitle: title,
      sections: [...dataSections, ...chartSections],
      notes: [
        `Data source: ${dataSourceLabel}`,
        ...methodologyPoints,
        ...assumptions,
      ],
    });
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted frames — gracefully ignore
    }
  };

  return (
    <div ref={containerRef} className="space-y-6">
      <SectionHeading
        as="h1"
        eyebrow={eyebrow}
        title={title}
        description={description}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {headerActions}
            {getPdfSections ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => { void handleDownloadPdf(); }}
                disabled={pdfDisabled}
              >
                <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download PDF</span>
              </Button>
            ) : null}
            <Button variant="secondary" size="sm" onClick={() => { void handleCopyLink(); }}>
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                  <span>Link copied</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Share link</span>
                </>
              )}
            </Button>
          </div>
        }
      />

      {children}

      {/* Methodology & Assumptions */}
      <details className="group rounded-xl border border-border-warm bg-surface">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-ink hover:bg-cream-subtle/60 transition-colors rounded-xl">
          <span className="inline-flex items-center gap-2">
            <Info className="h-4 w-4 text-forest shrink-0" aria-hidden="true" />
            <span>Methodology, assumptions &amp; calculation policy</span>
          </span>
          <ChevronDown
            className="h-4 w-4 text-muted transition-transform group-open:rotate-180 shrink-0"
            aria-hidden="true"
          />
        </summary>
        <div className="grid grid-cols-1 gap-5 border-t border-border-warm px-5 py-4 md:grid-cols-2 text-xs leading-relaxed text-muted-strong">
          <div>
            <h3 className="font-semibold text-ink mb-2">How this tool calculates</h3>
            <ul className="space-y-1.5 list-disc pl-4">
              {methodologyPoints.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-semibold text-ink mb-2">Key assumptions &amp; limits</h3>
            <ul className="space-y-1.5 list-disc pl-4">
              {assumptions.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </div>
        </div>
      </details>

      {/* Data Attribution & Standard Disclaimer */}
      <footer className="rounded-xl border border-border-warm bg-cream-subtle p-4 text-[11px] leading-relaxed text-muted space-y-1">
        <p className="font-semibold text-ink">Data source: {dataSourceLabel}</p>
        <p>
          Historical research results are derived strictly from verified NAV records for educational evaluation only. Past performance may or may not be sustained in future. Mutual fund investments are subject to market risks; read all scheme-related documents carefully before investing.
        </p>
      </footer>
    </div>
  );
}
