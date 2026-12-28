import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { downloadCsvFile } from './researchMath';
import { formatINR, formatPercent } from './currency';
import { formatDisplayDate } from './date';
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

export function generatePortfolioPdfReport(params: {
  overview: PortfolioOverviewMetrics;
  risk: PortfolioRiskAnalytics | null;
  analysisDateIso: string;
}): void {
  const { overview, risk, analysisDateIso } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;

  // Brand header bar
  doc.setFillColor(25, 61, 53); // #193d35
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setFillColor(217, 154, 85); // #d99a55
  doc.rect(0, 65, pageWidth, 3, 'F');

  doc.setTextColor(247, 241, 232); // #f7f1e8
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('ShriNivesh — Portfolio X-Ray Report', marginX, 34);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Analysis Date: ${formatDisplayDate(analysisDateIso)}  |  Schemes: ${overview.schemeCount}  |  AMCs: ${overview.amcCount}`,
    marginX,
    52
  );

  let y = 92;

  // Executive Summary KPI Grid
  doc.setTextColor(38, 53, 46);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. Portfolio Overview', marginX, y);
  y += 10;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['Metric', 'Value', 'Metric', 'Value']],
    body: [
      [
        'Total Portfolio Value',
        formatINR(overview.totalValue),
        'Total Invested',
        formatINR(overview.totalInvested),
      ],
      [
        'Unrealised Gain / Loss',
        formatINR(overview.unrealizedGain),
        'Absolute Return',
        overview.absoluteReturnPct !== null ? formatPercent(overview.absoluteReturnPct, { signed: true }) : 'N/A',
      ],
      [
        'Portfolio XIRR',
        overview.xirrPct !== null ? formatPercent(overview.xirrPct, { signed: true }) : 'Needs dates',
        'Schemes / AMCs',
        `${overview.schemeCount} / ${overview.amcCount}`,
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [25, 61, 53], textColor: [255, 255, 255], fontSize: 9 },
    bodyStyles: { fontSize: 9, textColor: [38, 53, 46] },
    alternateRowStyles: { fillColor: [250, 247, 242] },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

  // Asset Allocation & Schemes
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('2. Asset Allocation & Scheme Summary', marginX, y);
  y += 10;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['Asset Class', 'Schemes', 'Amount (INR)', 'Weight %']],
    body: overview.assetAllocation.map((row) => [
      row.label,
      String(row.count),
      formatINR(row.amount),
      formatPercent(row.pct, { decimals: 1 }),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [25, 61, 53], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [38, 53, 46] },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    head: [['Scheme', 'Asset / Category', 'Invested', 'Current Value', 'Weight']],
    body: overview.schemeWeights.map(({ scheme, weightPct }) => [
      scheme.schemeName,
      `${scheme.assetClass} · ${scheme.category}`,
      formatINR(scheme.investedAmount),
      formatINR(scheme.currentValue),
      formatPercent(weightPct, { decimals: 1 }),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [35, 79, 69], fontSize: 8 },
    bodyStyles: { fontSize: 8, textColor: [38, 53, 46] },
    columnStyles: { 0: { cellWidth: 195 } },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 20;

  // Risk Summary
  if (risk) {
    if (y > 660) {
      doc.addPage();
      y = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('3. Historical Risk & Return Analytics', marginX, y);
    y += 10;

    autoTable(doc, {
      startY: y,
      margin: { left: marginX, right: marginX },
      head: [['Risk Metric', 'Value', 'Measurement Window']],
      body: [
        [
          'Annualized Return (CAGR)',
          risk.annualizedReturnPct !== null ? formatPercent(risk.annualizedReturnPct, { signed: true }) : 'N/A',
          `${formatDisplayDate(risk.commonStartDate)} – ${formatDisplayDate(risk.commonEndDate)}`,
        ],
        [
          'Annualized Volatility (σ)',
          risk.annualizedVolatilityPct !== null ? formatPercent(risk.annualizedVolatilityPct) : 'N/A',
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
      theme: 'grid',
      headStyles: { fillColor: [25, 61, 53], fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [38, 53, 46] },
    });

    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  }

  // Methodology & Disclosures footer
  if (y > 700) {
    doc.addPage();
    y = 48;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(25, 61, 53);
  doc.text('Methodology, Data Sources & Disclosures', marginX, y);
  y += 12;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(92, 91, 83);
  const disclaimerText = [
    '• Data sources: Live NAVs and historical NAV series come from official AMFI NAVAll.txt / MFapi.in.',
    '• Privacy: Personal portfolio values, units, cash flows, and uploaded spreadsheets are processed strictly inside your browser memory and local storage. No personal portfolio data is uploaded to ShriNivesh servers.',
    '• Disclaimer: This report is generated solely for educational analysis and portfolio review. Past performance may or may not be sustained in future. Mutual fund investments are subject to market risks; read all scheme-related documents carefully.',
  ].join('\n');
  const wrapped = doc.splitTextToSize(disclaimerText, pageWidth - marginX * 2);
  doc.text(wrapped, marginX, y);

  doc.save(`shrinivesh-portfolio-xray-${analysisDateIso}.pdf`);
}
