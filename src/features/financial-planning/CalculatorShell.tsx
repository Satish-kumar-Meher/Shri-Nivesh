import { useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Download, FileDown, Info, Link2, RotateCcw } from 'lucide-react';
import { Button, SectionHeading } from '@/components/ui';
import {
  captureChartsFromElement,
  generateShriNiveshPdf,
  type ShriNiveshPdfSection,
} from '@/utils/shriNiveshPdf';

export interface CalculatorShellProps {
  eyebrow: string;
  title: string;
  description: string;
  formulas: string[];
  assumptions: string[];
  onReset: () => void;
  onDownloadCsv?: () => void;
  getPdfSections?: () => ShriNiveshPdfSection[];
  pdfFileName?: string;
  shareUrl?: string;
  children: ReactNode;
}

export function CalculatorShell({
  eyebrow,
  title,
  description,
  formulas,
  assumptions,
  onReset,
  onDownloadCsv,
  getPdfSections,
  pdfFileName,
  shareUrl,
  children,
}: CalculatorShellProps) {
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl ?? window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleDownloadPdf = async () => {
    const slug =
      pdfFileName ??
      `shrinivesh-${title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}.pdf`;

    const dataSections: ShriNiveshPdfSection[] = getPdfSections
      ? getPdfSections()
      : [{ type: 'text', title, body: description }];

    const chartSections = await captureChartsFromElement(containerRef.current);

    await generateShriNiveshPdf({
      fileName: slug,
      eyebrow,
      reportTitle: title,
      sections: [...dataSections, ...chartSections],
      notes: [...formulas, ...assumptions],
    });
  };

  return (
    <div ref={containerRef} className="space-y-6">
      <SectionHeading
        as="h1"
        eyebrow={eyebrow}
        title={title}
        description={description}
        action={
          <div className="no-print flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onReset}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
            {onDownloadCsv ? (
              <Button variant="secondary" size="sm" onClick={onDownloadCsv}>
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download CSV</span>
              </Button>
            ) : null}
            <Button variant="secondary" size="sm" onClick={() => { void handleDownloadPdf(); }}>
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download PDF</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={() => { void handleShare(); }}>
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-forest" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Share</span>
                </>
              )}
            </Button>
          </div>
        }
      />

      {children}

      {/* Formula & Assumptions */}
      <details className="group rounded-xl border border-border-warm bg-surface print-break-avoid">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-ink hover:bg-cream-subtle/60 transition-colors rounded-xl">
          <span className="inline-flex items-center gap-2">
            <Info className="h-4 w-4 text-forest shrink-0" aria-hidden="true" />
            <span>Formulas, assumptions &amp; important disclaimers</span>
          </span>
          <ChevronDown
            className="h-4 w-4 text-muted transition-transform group-open:rotate-180 shrink-0"
            aria-hidden="true"
          />
        </summary>
        <div className="grid grid-cols-1 gap-5 border-t border-border-warm px-5 py-4 md:grid-cols-2 text-xs leading-relaxed text-muted-strong">
          <div>
            <h3 className="font-semibold text-ink mb-2">Formulas used</h3>
            <ul className="list-disc pl-4 space-y-1.5">
              {formulas.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-semibold text-ink mb-2">Key assumptions</h3>
            <ul className="list-disc pl-4 space-y-1.5">
              {assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        </div>
      </details>

      <footer className="rounded-xl border border-border-warm bg-cream-subtle px-4 py-3 text-[11px] leading-relaxed text-muted">
        <strong className="text-ink">Illustrative projection only:</strong> Outputs from assumed-rate calculators are mathematical estimates based solely on your entered assumptions and do not represent guaranteed mutual fund returns, SEBI-approved advice, or personalised insurance/investment recommendations.
      </footer>
    </div>
  );
}
