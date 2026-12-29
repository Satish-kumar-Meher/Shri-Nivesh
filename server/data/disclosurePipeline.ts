import crypto from 'node:crypto';
import * as XLSX from 'xlsx';
import { parseToIsoDate } from '../amfiParser.js';
import type {
  DataAdapter,
  DataFreshnessStatus,
  DataValidationIssue,
  DisclosureValidationReport,
  FundAssetAllocation,
  FundHolding,
  FundSector,
  HoldingInstrumentType,
  ImportFormat,
  PortfolioDisclosure,
} from '../../src/types/mfDataSchema';

const ISIN_REGEX = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
const SCHEME_CODE_REGEX = /^\d{4,8}$/;

export interface DisclosureSourceMetadata {
  schemeCode: string;
  schemeName: string;
  amcName: string;
  reportingDate: string; // YYYY-MM-DD
  sourcePublicationDate?: string | null;
  sourceUrl: string;
  sourceId?: string;
  correctionReason?: string | null;
}

export interface ParsedRawHoldingRow {
  rowNumber: number;
  securityName: string;
  isin: string | null;
  sector: string | null;
  industry: string | null;
  instrumentType: string | null;
  creditRating: string | null;
  quantity: number | null;
  marketValueLakh: number | null;
  weightPct: number | null;
}

export interface IngestionParseOutput {
  fileHashSha256: string;
  format: ImportFormat;
  headerRowIndex: number;
  rawRows: ParsedRawHoldingRow[];
  parseIssues: DataValidationIssue[];
}

export interface NormalizedDisclosurePackage {
  disclosure: PortfolioDisclosure;
  validationReport: DisclosureValidationReport;
}

export function sha256Hex(buffer: Buffer | string): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function isValidIsin(raw: string | null | undefined): boolean {
  if (!raw) return false;
  return ISIN_REGEX.test(raw.trim().toUpperCase());
}

export function isValidSchemeCode(raw: string | null | undefined): boolean {
  if (!raw) return false;
  return SCHEME_CODE_REGEX.test(raw.trim());
}

export function computeFreshness(
  isoDate: string | null | undefined,
  thresholds: { freshDays: number; agingDays: number } = { freshDays: 35, agingDays: 65 },
  nowMs = Date.now()
): DataFreshnessStatus {
  if (!isoDate) return 'unknown';
  const parsed = Date.parse(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return 'unknown';
  const ageDays = (nowMs - parsed) / 86_400_000;
  if (ageDays < 0) return 'fresh';
  if (ageDays <= thresholds.freshDays) return 'fresh';
  if (ageDays <= thresholds.agingDays) return 'aging';
  return 'stale';
}

export function normalizeInstrumentType(raw: string | null | undefined, securityName = ''): HoldingInstrumentType {
  const combined = `${raw ?? ''} ${securityName}`.toLowerCase();
  if (!raw && !securityName.trim()) return 'Unclassified';
  if (combined.includes('treps') || combined.includes('reverse repo') || combined.includes('net receivables') || combined.includes('net payables') || combined.includes('cash')) {
    return 'Cash/TREPS';
  }
  if (combined.includes('reit') || combined.includes('invit')) return 'REIT/InvIT';
  if (combined.includes('future') || combined.includes('option') || combined.includes('derivative') || combined.includes('swap')) {
    return 'Derivative';
  }
  if (combined.includes('gold') || combined.includes('silver')) return 'Gold/Silver';
  if (combined.includes('government of india') || combined.includes('sovereign') || combined.includes('treasury bill') || combined.includes('t-bill') || combined.includes('ncd') || combined.includes('debenture') || combined.includes('bond') || combined.includes('commercial paper') || combined.includes('certificate of deposit') || combined.includes('debt') || combined.includes('g-sec')) {
    return 'Debt';
  }
  if (combined.includes('adr') || combined.includes('gdr') || combined.includes('international')) {
    return 'International Equity';
  }
  if (combined.includes('equity') || combined.includes('stock') || combined.includes('shares')) {
    return 'Equity';
  }
  if (!raw || !raw.trim()) return 'Unclassified';
  return 'Other';
}

function parseNumeric(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const cleaned = String(raw)
    .trim()
    .replace(/,/g, '')
    .replace(/₹/g, '')
    .replace(/Rs\.?/gi, '')
    .replace(/%/g, '')
    .trim();
  if (!cleaned || cleaned === '-' || cleaned.toLowerCase() === 'n.a.' || cleaned.toLowerCase() === 'na') {
    return null;
  }
  // Support accounting parentheses like "(450.00)"
  const parenMatch = /^\(([\d.]+)\)$/.exec(cleaned);
  if (parenMatch) {
    const neg = Number.parseFloat(parenMatch[1]);
    return Number.isFinite(neg) ? -neg : null;
  }
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : null;
}

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9%]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface ColumnMap {
  name: number;
  isin: number;
  sector: number;
  industry: number;
  instrumentType: number;
  rating: number;
  quantity: number;
  marketValue: number;
  weightPct: number;
}

function detectHeaderRowAndColumns(matrix: unknown[][]): { headerRowIndex: number; cols: ColumnMap } | null {
  const maxScan = Math.min(matrix.length, 15);
  let best: { headerRowIndex: number; cols: ColumnMap; score: number } | null = null;

  for (let r = 0; r < maxScan; r += 1) {
    const row = matrix[r];
    if (!Array.isArray(row) || row.length < 2) continue;

    const cols: ColumnMap = {
      name: -1,
      isin: -1,
      sector: -1,
      industry: -1,
      instrumentType: -1,
      rating: -1,
      quantity: -1,
      marketValue: -1,
      weightPct: -1,
    };

    row.forEach((cell, idx) => {
      const h = normalizeHeader(cell);
      if (!h) return;

      if (cols.name === -1 && (h.includes('name of the instrument') || h.includes('instrument name') || h.includes('company') || h.includes('security') || h === 'name' || h === 'issuer')) {
        cols.name = idx;
      } else if (cols.isin === -1 && h.includes('isin')) {
        cols.isin = idx;
      } else if (cols.sector === -1 && (h.includes('sector') || h.includes('industry sector'))) {
        cols.sector = idx;
      } else if (cols.industry === -1 && h.includes('industry')) {
        cols.industry = idx;
      } else if (cols.instrumentType === -1 && (h.includes('instrument type') || h.includes('asset class') || h.includes('category'))) {
        cols.instrumentType = idx;
      } else if (cols.rating === -1 && (h.includes('rating') || h.includes('credit'))) {
        cols.rating = idx;
      } else if (cols.quantity === -1 && (h.includes('quantity') || h.includes('units') || h === 'qty')) {
        cols.quantity = idx;
      } else if (cols.marketValue === -1 && (h.includes('market') || h.includes('fair value') || h.includes('value rs') || h === 'value')) {
        cols.marketValue = idx;
      } else if (cols.weightPct === -1 && (h.includes('% to net') || h.includes('net asset') || h.includes('weight') || h.includes('nav %') || h === '%')) {
        cols.weightPct = idx;
      }
    });

    const score =
      (cols.name >= 0 ? 3 : 0) +
      (cols.weightPct >= 0 ? 3 : 0) +
      (cols.isin >= 0 ? 2 : 0) +
      (cols.sector >= 0 || cols.industry >= 0 ? 1 : 0) +
      (cols.marketValue >= 0 ? 1 : 0) +
      (cols.quantity >= 0 ? 1 : 0);

    if (cols.name >= 0 && cols.weightPct >= 0 && (!best || score > best.score)) {
      best = { headerRowIndex: r, cols, score };
    }
  }

  return best ? { headerRowIndex: best.headerRowIndex, cols: best.cols } : null;
}

function isSummaryFooterRow(name: string): boolean {
  const lower = name.trim().toLowerCase();
  return (
    lower === 'total' ||
    lower === 'grand total' ||
    lower === 'sub total' ||
    lower === 'subtotal' ||
    lower.startsWith('total (') ||
    lower.startsWith('grand total') ||
    lower.startsWith('note:') ||
    lower.startsWith('notes:')
  );
}

function cleanStr(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).replace(/\s+/g, ' ').trim();
  return s && s !== '-' ? s : null;
}

/**
 * Parses CSV, XLSX, or XLS buffers via SheetJS without evaluating formulas.
 */
export function parseSpreadsheetDisclosureBuffer(
  buffer: Buffer,
  format: 'csv' | 'xlsx' | 'xls'
): IngestionParseOutput {
  const fileHashSha256 = sha256Hex(buffer);
  const parseIssues: DataValidationIssue[] = [];

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, {
      type: 'buffer',
      cellFormula: false,
      cellDates: false,
      raw: true,
    });
  } catch (err) {
    return {
      fileHashSha256,
      format,
      headerRowIndex: -1,
      rawRows: [],
      parseIssues: [
        {
          code: 'PARSE_ERROR',
          severity: 'error',
          rowNumber: null,
          field: null,
          message: `Failed to parse ${format.toUpperCase()} file: ${err instanceof Error ? err.message : 'invalid binary or encoding'}`,
        },
      ],
    };
  }

  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) {
    return {
      fileHashSha256,
      format,
      headerRowIndex: -1,
      rawRows: [],
      parseIssues: [
        {
          code: 'PARSE_ERROR',
          severity: 'error',
          rowNumber: null,
          field: null,
          message: 'Spreadsheet contains no worksheets.',
        },
      ],
    };
  }

  const sheet = workbook.Sheets[firstSheet];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  const detected = detectHeaderRowAndColumns(matrix);
  if (!detected) {
    return {
      fileHashSha256,
      format,
      headerRowIndex: -1,
      rawRows: [],
      parseIssues: [
        {
          code: 'PARSE_ERROR',
          severity: 'error',
          rowNumber: null,
          field: null,
          message: 'Could not detect required header columns (Instrument/Company Name and % to Net Assets / Weight%).',
        },
      ],
    };
  }

  const { headerRowIndex, cols } = detected;
  const rawRows: ParsedRawHoldingRow[] = [];

  for (let i = headerRowIndex + 1; i < matrix.length; i += 1) {
    const row = matrix[i];
    if (!Array.isArray(row) || row.every((c) => !String(c ?? '').trim())) continue;

    const securityName = String(row[cols.name] ?? '').replace(/\s+/g, ' ').trim();
    if (isSummaryFooterRow(securityName)) continue;

    const rawIsin = cols.isin >= 0 ? cleanStr(row[cols.isin]) : null;
    const rawSector = cols.sector >= 0 ? cleanStr(row[cols.sector]) : null;
    const rawIndustry = cols.industry >= 0 ? cleanStr(row[cols.industry]) : null;
    const rawInst = cols.instrumentType >= 0 ? cleanStr(row[cols.instrumentType]) : null;
    const rawRating = cols.rating >= 0 ? cleanStr(row[cols.rating]) : null;
    const quantity = cols.quantity >= 0 ? parseNumeric(row[cols.quantity]) : null;
    const marketValueLakh = cols.marketValue >= 0 ? parseNumeric(row[cols.marketValue]) : null;
    const weightPct = cols.weightPct >= 0 ? parseNumeric(row[cols.weightPct]) : null;

    // Skip rows that have neither name nor ISIN nor numeric weight
    if (!securityName && !rawIsin && weightPct === null) continue;

    rawRows.push({
      rowNumber: i + 1, // 1-indexed spreadsheet row number
      securityName,
      isin: rawIsin ? rawIsin.toUpperCase() : null,
      sector: rawSector ?? rawIndustry,
      industry: rawIndustry,
      instrumentType: rawInst,
      creditRating: rawRating,
      quantity,
      marketValueLakh,
      weightPct,
    });
  }

  if (workbook.SheetNames.length > 1) {
    parseIssues.push({
      code: 'PDF_UNSTRUCTURED_WARNING',
      severity: 'info',
      rowNumber: null,
      field: 'sheet',
      message: `Workbook has ${workbook.SheetNames.length} sheets; parsed first sheet "${firstSheet}". Multi-scheme workbooks should be split per scheme.`,
    });
  }

  return { fileHashSha256, format, headerRowIndex, rawRows, parseIssues };
}

/**
 * Best-effort parser for plain text extracted from AMC PDF factsheets/disclosures.
 * Explicitly flags manual verification because not all PDFs are structured tables.
 */
export function parsePdfExtractedText(text: string): IngestionParseOutput {
  const fileHashSha256 = sha256Hex(text);
  const parseIssues: DataValidationIssue[] = [
    {
      code: 'PDF_UNSTRUCTURED_WARNING',
      severity: 'warning',
      rowNumber: null,
      field: 'format',
      message:
        'PDF-extracted text requires manual verification. Not all PDF disclosures contain deterministic table structures; prefer official AMC XLSX/CSV filings whenever published.',
    },
  ];

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const rawRows: ParsedRawHoldingRow[] = [];

  // Look for lines containing an ISIN token or ending with a percentage weight
  const linePattern = /^(.+?)\s+(IN[A-Z0-9]{10})?\s*(?:([A-Za-z &/,-]+?)\s+)?(-?\d{1,3}(?:\.\d{1,4})?)%?$/;

  lines.forEach((line, idx) => {
    const lower = line.toLowerCase();
    if (lower.startsWith('name of') || lower.startsWith('security') || isSummaryFooterRow(line)) {
      return;
    }
    const tabCols = line.split(/\t+|\s{2,}/).map((c) => c.trim()).filter(Boolean);
    if (tabCols.length >= 3) {
      const lastNum = parseNumeric(tabCols[tabCols.length - 1]);
      if (lastNum !== null) {
        const isinToken = tabCols.find((c) => isValidIsin(c)) ?? null;
        const name = tabCols[0] ?? '';
        const sector = tabCols.length >= 4 ? tabCols[tabCols.length - 2] : null;
        if (name && !isSummaryFooterRow(name)) {
          rawRows.push({
            rowNumber: idx + 1,
            securityName: name,
            isin: isinToken ? isinToken.toUpperCase() : null,
            sector: sector && !isValidIsin(sector) ? sector : null,
            industry: null,
            instrumentType: null,
            creditRating: null,
            quantity: null,
            marketValueLakh: null,
            weightPct: lastNum,
          });
          return;
        }
      }
    }

    const match = linePattern.exec(line);
    if (match && match[2] && isValidIsin(match[2])) {
      const weight = parseNumeric(match[4]);
      if (weight !== null) {
        rawRows.push({
          rowNumber: idx + 1,
          securityName: match[1].trim(),
          isin: match[2].toUpperCase(),
          sector: match[3] ? match[3].trim() : null,
          industry: null,
          instrumentType: null,
          creditRating: null,
          quantity: null,
          marketValueLakh: null,
          weightPct: weight,
        });
      }
    }
  });

  if (rawRows.length === 0) {
    parseIssues.push({
      code: 'PARSE_ERROR',
      severity: 'error',
      rowNumber: null,
      field: 'content',
      message: 'No structured holding rows detected in extracted PDF text. Upload an official CSV/XLSX/XLS disclosure or manually clean column delimiters.',
    });
  }

  return { fileHashSha256, format: 'pdf-text', headerRowIndex: -1, rawRows, parseIssues };
}

function normalizeSecurityExactKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function safeSourceUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Validates and normalizes parsed disclosure rows against all 6 Phase 8 quality checks:
 * 1. Missing source document metadata
 * 2. Duplicate records (by ISIN or exact normalized security key)
 * 3. Missing/invalid identifiers (security name & 12-char ISIN)
 * 4. Invalid percentages (< 0, > 100, non-numeric)
 * 5. Negative market values (flags equity negatives as errors; cash/derivative negatives as warnings)
 * 6. Inconsistent total net-asset percentages
 */
export function validateAndNormalizeDisclosure(
  parsed: IngestionParseOutput,
  meta: DisclosureSourceMetadata,
  options: { disclosureId: string; importJobId: string; dataVersion: number; importedAt?: string }
): NormalizedDisclosurePackage {
  const issues: DataValidationIssue[] = [...parsed.parseIssues];
  const importedAt = options.importedAt ?? new Date().toISOString();

  // Check 1: Source metadata completeness
  const cleanSchemeCode = meta.schemeCode.trim();
  const cleanSchemeName = meta.schemeName.trim();
  const cleanAmcName = meta.amcName.trim();
  const isoReportingDate = parseToIsoDate(meta.reportingDate);
  const isoPubDate = meta.sourcePublicationDate ? parseToIsoDate(meta.sourcePublicationDate) : null;
  const cleanSourceUrl = safeSourceUrl(meta.sourceUrl);

  if (!isValidSchemeCode(cleanSchemeCode)) {
    issues.push({
      code: 'MISSING_SOURCE_METADATA',
      severity: 'error',
      rowNumber: null,
      field: 'schemeCode',
      message: 'Valid 4–8 digit AMFI scheme code is required.',
    });
  }
  if (!cleanSchemeName) {
    issues.push({
      code: 'MISSING_SOURCE_METADATA',
      severity: 'error',
      rowNumber: null,
      field: 'schemeName',
      message: 'Official scheme name is required.',
    });
  }
  if (!cleanAmcName) {
    issues.push({
      code: 'MISSING_SOURCE_METADATA',
      severity: 'error',
      rowNumber: null,
      field: 'amcName',
      message: 'AMC / fund house name is required.',
    });
  }
  if (!isoReportingDate) {
    issues.push({
      code: 'MISSING_SOURCE_METADATA',
      severity: 'error',
      rowNumber: null,
      field: 'reportingDate',
      message: 'Valid disclosure reporting date (YYYY-MM-DD) is required.',
    });
  }
  if (!cleanSourceUrl) {
    issues.push({
      code: 'MISSING_SOURCE_METADATA',
      severity: 'error',
      rowNumber: null,
      field: 'sourceUrl',
      message: 'Valid official http(s) source document URL is required for audit provenance.',
    });
  }

  const holdings: FundHolding[] = [];
  const seenIsins = new Set<string>();
  const seenExactNames = new Set<string>();
  let droppedRows = 0;
  let duplicateRowCount = 0;
  let isinMatchedRows = 0;
  let totalWeightPct = 0;
  let marketValueSeen = false;
  let totalMarketValueLakh = 0;

  for (const row of parsed.rawRows) {
    const rowMissing: string[] = [];

    // Check 3: Missing security name / malformed ISIN
    if (!row.securityName) {
      issues.push({
        code: 'MISSING_IDENTIFIER',
        severity: 'error',
        rowNumber: row.rowNumber,
        field: 'securityName',
        message: `Row ${row.rowNumber}: missing company/security name.`,
      });
      droppedRows += 1;
      continue;
    }

    let validIsin: string | null = null;
    if (row.isin) {
      if (isValidIsin(row.isin)) {
        validIsin = row.isin.toUpperCase();
      } else {
        issues.push({
          code: 'INVALID_ISIN',
          severity: 'warning',
          rowNumber: row.rowNumber,
          field: 'isin',
          message: `Row ${row.rowNumber} (${row.securityName}): malformed ISIN "${row.isin}" ignored; do not fuzzy-match securities.`,
        });
        rowMissing.push('isin');
      }
    } else {
      rowMissing.push('isin');
    }

    const instType = normalizeInstrumentType(row.instrumentType, row.securityName);
    if (!row.sector) rowMissing.push('sector');
    if (row.quantity === null) rowMissing.push('quantity');
    if (row.marketValueLakh === null) rowMissing.push('marketValueLakh');

    // Check 4: Invalid percentage
    if (row.weightPct === null || !Number.isFinite(row.weightPct) || row.weightPct < 0 || row.weightPct > 100) {
      issues.push({
        code: 'INVALID_PERCENTAGE',
        severity: 'error',
        rowNumber: row.rowNumber,
        field: 'weightPct',
        message: `Row ${row.rowNumber} (${row.securityName}): invalid % to Net Assets "${String(row.weightPct ?? '')}" (must be 0–100).`,
      });
      droppedRows += 1;
      continue;
    }

    // Check 5: Negative market values
    if (row.marketValueLakh !== null && row.marketValueLakh < 0) {
      const isAllowedNegative = instType === 'Cash/TREPS' || instType === 'Derivative';
      issues.push({
        code: 'NEGATIVE_MARKET_VALUE',
        severity: isAllowedNegative ? 'warning' : 'error',
        rowNumber: row.rowNumber,
        field: 'marketValueLakh',
        message: isAllowedNegative
          ? `Row ${row.rowNumber} (${row.securityName}): negative value ₹${row.marketValueLakh.toFixed(2)} L recorded for ${instType}.`
          : `Row ${row.rowNumber} (${row.securityName}): unexpected negative market value ₹${row.marketValueLakh.toFixed(2)} L for ${instType}.`,
      });
      if (!isAllowedNegative) {
        droppedRows += 1;
        continue;
      }
    }

    // Check 2: Duplicate records (strict ISIN first, else exact normalized security key + instrument)
    const exactKey = `${normalizeSecurityExactKey(row.securityName)}::${instType}`;
    const isDuplicate = validIsin ? seenIsins.has(validIsin) : seenExactNames.has(exactKey);
    if (isDuplicate) {
      duplicateRowCount += 1;
      issues.push({
        code: 'DUPLICATE_RECORD',
        severity: 'warning',
        rowNumber: row.rowNumber,
        field: validIsin ? 'isin' : 'securityName',
        message: `Row ${row.rowNumber} (${row.securityName}): duplicate ${validIsin ? `ISIN ${validIsin}` : 'security name'} detected within disclosure.`,
      });
      droppedRows += 1;
      continue;
    }

    if (validIsin) {
      seenIsins.add(validIsin);
      isinMatchedRows += 1;
    } else {
      seenExactNames.add(exactKey);
    }

    totalWeightPct += row.weightPct;
    if (row.marketValueLakh !== null) {
      marketValueSeen = true;
      totalMarketValueLakh += row.marketValueLakh;
    }

    holdings.push({
      id: `${options.disclosureId}-r${row.rowNumber}`,
      disclosureId: options.disclosureId,
      schemeCode: cleanSchemeCode,
      securityName: row.securityName,
      normalizedSecurityKey: validIsin ?? exactKey,
      isin: validIsin,
      matchConfidence: validIsin ? 'isin' : 'unmatched',
      sector: row.sector,
      industry: row.industry,
      instrumentType: instType,
      creditRating: row.creditRating,
      quantity: row.quantity,
      marketValueLakh: row.marketValueLakh,
      weightPct: row.weightPct,
      reportingDate: isoReportingDate ?? meta.reportingDate,
      rowNumber: row.rowNumber,
      missingFields: rowMissing,
    });
  }

  // Check 6: Inconsistent total net assets percentage
  if (holdings.length === 0) {
    issues.push({
      code: 'INCONSISTENT_TOTAL',
      severity: 'error',
      rowNumber: null,
      field: 'totalWeightPct',
      message: 'No valid holdings rows survived validation.',
    });
  } else if (totalWeightPct > 102) {
    issues.push({
      code: 'INCONSISTENT_TOTAL',
      severity: 'error',
      rowNumber: null,
      field: 'totalWeightPct',
      message: `Total disclosed weight (${totalWeightPct.toFixed(2)}%) exceeds 102% of Net Assets. Verify duplicate rows or totals.`,
    });
  } else if (totalWeightPct < 90) {
    issues.push({
      code: 'INCONSISTENT_TOTAL',
      severity: 'warning',
      rowNumber: null,
      field: 'totalWeightPct',
      message: `Partial disclosure: holdings sum to ${totalWeightPct.toFixed(2)}% of Net Assets (< 90%). Missing rows may include cash/TREPS or derivatives.`,
    });
  }

  // Derive sectors & asset allocation STRICTLY from verified holdings (no fabrication)
  const sectorMap = new Map<string, FundSector>();
  const assetMap = new Map<HoldingInstrumentType, FundAssetAllocation>();

  for (const h of holdings) {
    const sectorName = h.sector?.trim() || 'Unclassified';
    const curSector = sectorMap.get(sectorName) ?? {
      sector: sectorName,
      weightPct: 0,
      holdingCount: 0,
      marketValueLakh: null,
      isClassified: Boolean(h.sector?.trim()),
    };
    curSector.weightPct += h.weightPct;
    curSector.holdingCount += 1;
    if (h.marketValueLakh !== null) {
      curSector.marketValueLakh = (curSector.marketValueLakh ?? 0) + h.marketValueLakh;
    }
    sectorMap.set(sectorName, curSector);

    const curAsset = assetMap.get(h.instrumentType) ?? {
      assetClass: h.instrumentType,
      weightPct: 0,
      holdingCount: 0,
      marketValueLakh: null,
    };
    curAsset.weightPct += h.weightPct;
    curAsset.holdingCount += 1;
    if (h.marketValueLakh !== null) {
      curAsset.marketValueLakh = (curAsset.marketValueLakh ?? 0) + h.marketValueLakh;
    }
    assetMap.set(h.instrumentType, curAsset);
  }

  const sectors = Array.from(sectorMap.values())
    .map((s) => ({ ...s, weightPct: Number(s.weightPct.toFixed(4)) }))
    .sort((a, b) => b.weightPct - a.weightPct);

  const assetAllocation = Array.from(assetMap.values())
    .map((a) => ({ ...a, weightPct: Number(a.weightPct.toFixed(4)) }))
    .sort((a, b) => b.weightPct - a.weightPct);

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;
  const isinCoveragePct = holdings.length > 0 ? Number(((isinMatchedRows / holdings.length) * 100).toFixed(1)) : 0;

  const disclosureMissing: string[] = [];
  if (!isoPubDate) disclosureMissing.push('sourcePublicationDate');
  if (!marketValueSeen) disclosureMissing.push('marketValueLakh');
  if (isinCoveragePct < 100) disclosureMissing.push('partialIsinCoverage');

  const disclosure: PortfolioDisclosure = {
    id: options.disclosureId,
    schemeCode: cleanSchemeCode,
    schemeName: cleanSchemeName,
    amcName: cleanAmcName,
    reportingDate: isoReportingDate ?? meta.reportingDate,
    sourcePublicationDate: isoPubDate,
    sourceUrl: cleanSourceUrl ?? meta.sourceUrl,
    sourceId: meta.sourceId ?? 'amc_disclosure',
    importJobId: options.importJobId,
    importedAt,
    fileHashSha256: parsed.fileHashSha256,
    dataVersion: options.dataVersion,
    status: errorCount === 0 ? 'verified' : 'rejected',
    supersededByVersion: null,
    correctionReason: meta.correctionReason?.trim() || null,
    totalDisclosedWeightPct: Number(totalWeightPct.toFixed(4)),
    totalMarketValueLakh: marketValueSeen ? Number(totalMarketValueLakh.toFixed(2)) : null,
    holdingsCount: holdings.length,
    isinCoveragePct,
    freshness: computeFreshness(isoReportingDate),
    missingFields: disclosureMissing,
    holdings: holdings.sort((a, b) => b.weightPct - a.weightPct),
    sectors,
    assetAllocation,
    validationSummary: { errorCount, warningCount, infoCount },
  };

  const validationReport: DisclosureValidationReport = {
    isValid: errorCount === 0,
    totalRowsParsed: parsed.rawRows.length,
    validRowsAccepted: holdings.length,
    droppedRows,
    totalWeightPct: Number(totalWeightPct.toFixed(4)),
    totalMarketValueLakh: marketValueSeen ? Number(totalMarketValueLakh.toFixed(2)) : null,
    isinMatchedRows,
    duplicateRowCount,
    issues,
  };

  return { disclosure, validationReport };
}

/**
 * Reusable DataAdapter implementation for AMC CSV / XLSX / XLS portfolio disclosures.
 */
export class SpreadsheetDisclosureAdapter
  implements DataAdapter<{ buffer: Buffer; format: 'csv' | 'xlsx' | 'xls' }, IngestionParseOutput>
{
  readonly sourceId = 'amc_disclosure';
  readonly name = 'AMC Spreadsheet Disclosure Adapter (SheetJS)';
  readonly supportedFormats = ['csv', 'xlsx', 'xls'];

  async fetchOrParse(input: { buffer: Buffer; format: 'csv' | 'xlsx' | 'xls' }): Promise<IngestionParseOutput> {
    return parseSpreadsheetDisclosureBuffer(input.buffer, input.format);
  }

  validate(output: IngestionParseOutput): { isValid: boolean; issues: DataValidationIssue[] } {
    const errors = output.parseIssues.filter((i) => i.severity === 'error');
    return { isValid: errors.length === 0 && output.rawRows.length > 0, issues: output.parseIssues };
  }
}

/**
 * Reusable DataAdapter for extracted PDF table text (never treats scanned/binary PDFs as tables).
 */
export class PdfTextDisclosureAdapter implements DataAdapter<{ text: string }, IngestionParseOutput> {
  readonly sourceId = 'amc_disclosure';
  readonly name = 'AMC PDF Text Table Adapter (Manual Verification Required)';
  readonly supportedFormats = ['pdf-text'];

  async fetchOrParse(input: { text: string }): Promise<IngestionParseOutput> {
    return parsePdfExtractedText(input.text);
  }

  validate(output: IngestionParseOutput): { isValid: boolean; issues: DataValidationIssue[] } {
    const errors = output.parseIssues.filter((i) => i.severity === 'error');
    return { isValid: errors.length === 0 && output.rawRows.length > 0, issues: output.parseIssues };
  }
}
