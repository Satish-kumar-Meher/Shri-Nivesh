import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Printer, Upload } from 'lucide-react';
import {
  Button,
  DataTable,
  FinancialMetricCard,
  SectionHeading,
  type DataTableColumn,
} from '@/components/ui';
import { PORTFOLIO_INPUT_FIXTURE } from '@/constants/fixtures';
import { formatINR, formatPercent } from '@/utils/currency';
import type { PortfolioPreviewRow } from '@/types';

export interface PortfolioPreviewPanelProps {
  sectionLabel: string;
}

export function PortfolioPreviewPanel({ sectionLabel }: PortfolioPreviewPanelProps) {
  const totals = useMemo(() => {
    const invested = PORTFOLIO_INPUT_FIXTURE.reduce((acc, row) => acc + row.investedAmount, 0);
    const current = PORTFOLIO_INPUT_FIXTURE.reduce((acc, row) => acc + row.currentValue, 0);
    const gain = current - invested;
    const absPct = invested > 0 ? (gain / invested) * 100 : 0;
    return { invested, current, gain, absPct };
  }, []);

  const columns: DataTableColumn<PortfolioPreviewRow>[] = [
    {
      key: 'schemeName',
      header: 'Scheme',
      sortValue: (row) => row.schemeName,
      render: (row) => (
        <div className="min-w-[230px]">
          <Link
            to={`/mutual-funds/${row.schemeCode}`}
            className="font-medium text-forest hover:underline"
          >
            {row.schemeName}
          </Link>
          <p className="mt-0.5 text-xs text-muted">
            {row.category} · AMFI {row.schemeCode}
          </p>
        </div>
      ),
    },
    {
      key: 'investedAmount',
      header: 'Invested (₹)',
      align: 'right',
      sortValue: (row) => row.investedAmount,
      render: (row) => formatINR(row.investedAmount),
    },
    {
      key: 'currentValue',
      header: 'Current Value (₹)',
      align: 'right',
      sortValue: (row) => row.currentValue,
      render: (row) => formatINR(row.currentValue),
    },
    {
      key: 'weight',
      header: 'Portfolio Wt.',
      align: 'right',
      sortValue: (row) => row.currentValue,
      render: (row) =>
        formatPercent(totals.current > 0 ? (row.currentValue / totals.current) * 100 : 0, {
          decimals: 1,
        }),
    },
  ];

  return (
    <div className="space-y-6">
      <SectionHeading
        as="h1"
        eyebrow="Portfolio Analysis · Sample Fixture Preview"
        title={`Portfolio X-Ray — ${sectionLabel}`}
        description="Inspect asset allocation, AMC concentration, and risk diagnostics from manual entry or in-memory CSV import. Zero server storage of uploaded files."
        action={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <Link to="/portfolio-xray/import">
              <Button variant="secondary" size="sm">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Import CSV (Phase 4)</span>
              </Button>
            </Link>
            <Button variant="primary" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print Layout</span>
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FinancialMetricCard
          label="Sample Portfolio Value"
          value={formatINR(totals.current)}
          subtitle={`Invested ${formatINR(totals.invested)}`}
          tone="forest"
        />
        <FinancialMetricCard
          label="Unrealised Gain / Loss"
          value={formatINR(totals.gain)}
          subtitle={`Absolute ${formatPercent(totals.absPct, { signed: true, decimals: 1 })}`}
          tone="positive"
        />
        <FinancialMetricCard
          label="Historical Risk Metrics"
          value="Live"
          subtitle="Volatility, drawdown & Sharpe from NAV"
          tone="muted"
        />
        <FinancialMetricCard
          label="Weighted Expense Ratio"
          value="Not available"
          subtitle="Requires sourced TER disclosure"
          tone="muted"
        />
      </div>

      <DataTable
        data={PORTFOLIO_INPUT_FIXTURE}
        columns={columns}
        rowKey={(row) => row.id}
        caption="Sample portfolio fixture rows for Phase 1 layout verification"
      />

      <div className="rounded-xl border border-border-warm bg-surface p-5 text-xs leading-relaxed text-muted-strong">
        <p className="font-semibold text-ink">Fixture Notice & Privacy Design</p>
        <p className="mt-1">
          The three rows above are explicitly marked sample inputs solely to demonstrate INR formatting, weight calculation, and table responsiveness.
        </p>
      </div>
    </div>
  );
}
