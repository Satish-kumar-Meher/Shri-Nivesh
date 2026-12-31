import * as XLSX from 'xlsx';
import { downloadCsvFile } from './researchMath';
import { formatINR, formatPercent } from './currency';
import { formatDisplayDate } from './date';
import { generateShriNiveshPdf, type ShriNiveshPdfSection } from './shriNiveshPdf';
import type {
  PortfolioOverviewMetrics,
  PortfolioRiskAnalytics,
} from './portfolioXRay';

export interface SpreadsheetData {
  fileName: string;
  sheetName: string;
  headers: string[];
  rows: Record<string, unknown>[];
}

/**
 * Reads CSV, XLSX, or XLS spreadsheet strictly in browser memory (zero server upload).
 */
export async function readSpreadsheetFile(file: File): Promise<SpreadsheetData> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', raw: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('The selected file does not contain any readable worksheets.');
  }
  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });

  // Locate first non-empty header row (>= 2 non-empty cells)
  let headerRowIdx = -1;
  for (let i = 0; i < Math.min(matrix.length, 25); i += 1) {
    const nonEmpty = (matrix[i] ?? []).filter((cell) => String(cell ?? '').trim().length > 0);
    if (nonEmpty.length >= 2) {
      headerRowIdx = i;
      break;
    }
  }
  if (headerRowIdx < 0) {
    throw new Error('Could not detect a valid column header row in this file.');
  }

  const rawHeaders = (matrix[headerRowIdx] ?? []).map((h, idx) => {
    const clean = String(h ?? '').trim();
    return clean || `Column_${idx + 1}`;
  });

  const rows: Record<string, unknown>[] = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r += 1) {
    const arr = matrix[r] ?? [];
    const hasValue = arr.some((c) => String(c ?? '').trim() !== '');
    if (!hasValue) continue;
    const obj: Record<string, unknown> = {};
    rawHeaders.forEach((h, cIdx) => {
      obj[h] = arr[cIdx] ?? '';
    });
    rows.push(obj);
  }

  return {
    fileName: file.name,
    sheetName,
    headers: rawHeaders,
    rows,
  };
}

export function downloadPortfolioCsvTemplate(): void {
  downloadCsvFile(
    'shrinivesh-portfolio-template.csv',
    ['Scheme Name', 'AMFI Code', 'AMC', 'Category', 'Asset Class', 'Units', 'Invested Amount', 'Current Value', 'Purchase Date'],
    [
      ['Parag Parikh Flexi Cap Fund - Direct Plan - Growth', '122639', 'PPFAS Mutual Fund', 'Flexi Cap Fund', 'Equity', '2500', '165000', '243164', '2023-03-15'],
      ['UTI Nifty 50 Index Fund - Direct Plan - Growth', '120716', 'UTI Mutual Fund', 'Index Funds', 'Equity', '1000', '142000', '182610', '2023-06-10'],
    ]
  );
}

export function downloadPortfolioXlsxTemplate(): void {
  const wb = XLSX.utils.book_new();
  const portfolioRows = [
    {
      'Scheme Name': 'Parag Parikh Flexi Cap Fund - Direct Plan - Growth',
      'AMFI Code': '122639',
      AMC: 'PPFAS Mutual Fund',
      Category: 'Flexi Cap Fund',
      'Asset Class': 'Equity',
      Units: 2500,
      'Invested Amount': 165000,
      'Current Value': 243164,
      'Purchase Date': '2023-03-15',
    },
    {
      'Scheme Name': 'UTI Nifty 50 Index Fund - Direct Plan - Growth',
      'AMFI Code': '120716',
      AMC: 'UTI Mutual Fund',
      Category: 'Index Funds',
      'Asset Class': 'Equity',
      Units: 1000,
      'Invested Amount': 142000,
      'Current Value': 182610,
      'Purchase Date': '2023-06-10',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(portfolioRows);
  XLSX.utils.book_append_sheet(wb, ws, 'Portfolio');

  XLSX.writeFile(wb, 'shrinivesh-portfolio-template.xlsx');
}

export async function generatePortfolioPdfReport(params: {
  overview: PortfolioOverviewMetrics;
  risk: PortfolioRiskAnalytics | null;
  analysisDateIso: string;
}): Promise<void> {
  const { overview, risk, analysisDateIso } = params;

  const sections: ShriNiveshPdfSection[] = [
    {
      type: 'summary',
      title: '1. Portfolio Overview',
      items: [
        { label: 'Total Portfolio Value', value: formatINR(overview.totalValue) },
        { label: 'Total Invested', value: formatINR(overview.totalInvested) },
        { label: 'Unrealised Gain / Loss', value: formatINR(overview.unrealizedGain) },
        {
          label: 'Absolute Return',
          value:
            overview.absoluteReturnPct !== null
              ? formatPercent(overview.absoluteReturnPct, { signed: true })
              : 'N/A',
        },
        {
          label: 'Portfolio XIRR',
          value:
            overview.xirrPct !== null
              ? formatPercent(overview.xirrPct, { signed: true })
              : 'Needs dates',
        },
        {
          label: 'Schemes / AMCs',
          value: `${overview.schemeCount} / ${overview.amcCount}`,
        },
      ],
    },
    {
      type: 'table',
      title: '2. Asset Allocation',
      headers: ['Asset Class', 'Schemes', 'Amount (INR)', 'Weight %'],
      rows: overview.assetAllocation.map((row) => [
        row.label,
        String(row.count),
        formatINR(row.amount),
        formatPercent(row.pct, { decimals: 1 }),
      ]),
    },
    {
      type: 'table',
      title: '3. Scheme Summary',
      headers: ['Scheme', 'Asset / Category', 'Invested', 'Current Value', 'Weight'],
      rows: overview.schemeWeights.map(({ scheme, weightPct }) => [
        scheme.schemeName,
        `${scheme.assetClass} · ${scheme.category}`,
        formatINR(scheme.investedAmount),
        formatINR(scheme.currentValue),
        formatPercent(weightPct, { decimals: 1 }),
      ]),
      columnStyles: { 0: { cellWidth: 185 } },
    },
  ];

  if (risk) {
    sections.push({
      type: 'table',
      title: '4. Historical Risk & Return Analytics',
      headers: ['Risk Metric', 'Value', 'Measurement Window'],
      rows: [
        [
          'Annualized Return (CAGR)',
          risk.annualizedReturnPct !== null
            ? formatPercent(risk.annualizedReturnPct, { signed: true })
            : 'N/A',
          `${formatDisplayDate(risk.commonStartDate)} - ${formatDisplayDate(risk.commonEndDate)}`,
        ],
        [
          'Annualized Volatility (sigma)',
          risk.annualizedVolatilityPct !== null
            ? formatPercent(risk.annualizedVolatilityPct)
            : 'N/A',
          `${risk.observationDays} aligned trading days`,
        ],
        [
          'Maximum Drawdown',
          risk.maxDrawdownPct !== null ? formatPercent(risk.maxDrawdownPct) : 'N/A',
          risk.maxDrawdownPeakDate && risk.maxDrawdownTroughDate
            ? `${formatDisplayDate(risk.maxDrawdownPeakDate)} to ${formatDisplayDate(risk.maxDrawdownTroughDate)}`
            : 'N/A',
        ],
        [
          `Sharpe Ratio (Rf ${risk.riskFreeRatePct.toFixed(1)}%)`,
          risk.sharpeRatio !== null ? risk.sharpeRatio.toFixed(2) : 'N/A',
          'Overlapping NAV-weighted series',
        ],
      ],
    });
  }

  await generateShriNiveshPdf({
    fileName: `shrinivesh-portfolio-xray-${analysisDateIso}.pdf`,
    eyebrow: 'Portfolio X-Ray',
    reportTitle: 'Portfolio X-Ray Report',
    reportSubtitle: `${overview.schemeCount} schemes · ${overview.amcCount} AMCs`,
    generatedDateIso: analysisDateIso,
    sections,
    notes: [
      'Data sources: Live NAVs and historical NAV series come from official AMFI NAVAll.txt / MFapi.in.',
      'Privacy: Personal portfolio values, units, cash flows, and uploaded spreadsheets are processed strictly inside your browser memory and local storage. No personal portfolio data is uploaded to ShriNivesh servers.',
    ],
  });
}
