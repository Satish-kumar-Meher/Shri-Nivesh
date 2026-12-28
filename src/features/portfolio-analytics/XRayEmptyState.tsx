import { Link } from 'react-router-dom';
import { FileSpreadsheet, Plus, ShieldCheck, Upload } from 'lucide-react';
import { Button } from '@/components/ui';
import {
  downloadPortfolioCsvTemplate,
  downloadPortfolioXlsxTemplate,
} from '@/utils/portfolioExport';

export function XRayEmptyState() {
  return (
    <div className="rounded-2xl border border-border-warm bg-surface p-6 sm:p-10 space-y-8">
      <div className="max-w-2xl space-y-3">
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-gold-ink">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>100% browser-local · Zero server storage of personal portfolios</span>
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-ink">
          Portfolio X-Ray &amp; Analytics
        </h1>
        <p className="text-sm sm:text-[15px] leading-relaxed text-muted-strong">
          Inspect your asset allocation, category mix, AMC concentration, portfolio XIRR, historical volatility, drawdowns, and correlation matrix — calculated transparently inside your browser from your own portfolio data.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-xl border border-border-warm bg-cream-subtle p-5">
          <div className="space-y-2">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-forest text-surface">
              <Plus className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-ink">Add schemes manually</h2>
            <p className="text-xs leading-relaxed text-muted-strong">
              Search live AMFI schemes, enter units or rupee values, and let ShriNivesh compute P&amp;L, allocation, and live NAV risk metrics.
            </p>
          </div>
          <Link to="/portfolio-xray/import" className="mt-5">
            <Button variant="primary" size="sm" className="w-full justify-center">
              Add Schemes
            </Button>
          </Link>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-border-warm bg-cream-subtle p-5">
          <div className="space-y-2">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-surface border border-border-warm text-forest">
              <Upload className="h-4 w-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-ink">Upload CSV / XLSX</h2>
            <p className="text-xs leading-relaxed text-muted-strong">
              Import portfolio spreadsheets with interactive column mapping, validation preview, and row-level error checks before saving locally.
            </p>
          </div>
          <Link to="/portfolio-xray/import" className="mt-5">
            <Button variant="secondary" size="sm" className="w-full justify-center">
              Upload Spreadsheet
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-warm pt-5 text-xs text-muted">
        <span>Need a starting spreadsheet format?</span>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={downloadPortfolioCsvTemplate}>
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>CSV Template</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={downloadPortfolioXlsxTemplate}>
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>XLSX Template</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
