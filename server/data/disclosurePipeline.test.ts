import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as XLSX from 'xlsx';
import {
  computeFreshness,
  isValidIsin,
  parsePdfExtractedText,
  parseSpreadsheetDisclosureBuffer,
  validateAndNormalizeDisclosure,
} from './disclosurePipeline';

test('CSV disclosure buffer auto-detects banner header row, validates ISINs, and derives sectors/allocations', () => {
  const csv = [
    'Monthly Portfolio Statement',
    'As on 30-Nov-2026',
    'Security Name,ISIN,Sector,Instrument Type,Quantity,Market Value (Rs Lakhs),% to Net Assets',
    'HDFC Bank Ltd,INE040A01034,Financial Services,Equity,1000,520.00,52.00',
    'Infosys Ltd,INE009A01021,Information Technology,Equity,500,330.00,33.00',
    '7.18% GOI 2033,IN0020230085,Sovereign,Debt,100,100.00,10.00',
    'TREPS / Reverse Repo,,Cash & Equivalents,Cash/TREPS,,50.00,5.00',
  ].join('\n');

  const parsed = parseSpreadsheetDisclosureBuffer(Buffer.from(csv, 'utf8'), 'csv');
  assert.equal(parsed.headerRowIndex, 2);
  assert.equal(parsed.rawRows.length, 4);
  assert.equal(parsed.fileHashSha256.length, 64);

  const pkg = validateAndNormalizeDisclosure(
    parsed,
    {
      schemeCode: '122639',
      schemeName: 'Example Test Flexi Cap Portfolio',
      amcName: 'Example AMC',
      reportingDate: '2026-11-30',
      sourcePublicationDate: '2026-12-08',
      sourceUrl: 'https://www.amfiindia.com/investor',
    },
    { disclosureId: 'disc-test-1', importJobId: 'job-test-1', dataVersion: 1, importedAt: '2026-12-10T00:00:00Z' }
  );

  assert.equal(pkg.validationReport.isValid, true);
  assert.equal(pkg.disclosure.holdingsCount, 4);
  assert.ok(pkg.disclosure.totalDisclosedWeightPct >= 99 && pkg.disclosure.totalDisclosedWeightPct <= 101);
  assert.equal(pkg.disclosure.sectors[0].sector, 'Financial Services');
  assert.ok(pkg.disclosure.assetAllocation.some((a) => a.assetClass === 'Equity'));
  assert.ok(pkg.disclosure.assetAllocation.some((a) => a.assetClass === 'Debt'));
  assert.ok(pkg.disclosure.assetAllocation.some((a) => a.assetClass === 'Cash/TREPS'));
});

test('malformed disclosure CSV triggers duplicate, invalid ISIN, negative value, >100% weight, and missing name errors', () => {
  const malformedCsv = [
    'Security Name,ISIN,Sector,Instrument Type,Market Value (Rs Lakhs),% to Net Assets',
    'HDFC Bank Ltd,INE040A01034,Financial Services,Equity,500,60.0',
    'HDFC Bank Ltd,INE040A01034,Financial Services,Equity,500,60.0',
    'Mystery Bond,BADISIN,Financial Services,Debt,-10,40.0',
    'Overweight Stock,INE002A01018,Energy,Equity,500,120.0',
    'TREPS / Reverse Repo,,Cash & Equivalents,Cash/TREPS,25,2.5',
    ',INE009A01021,IT,Equity,100,5.0',
  ].join('\n');

  const parsed = parseSpreadsheetDisclosureBuffer(Buffer.from(malformedCsv, 'utf8'), 'csv');

  const pkg = validateAndNormalizeDisclosure(
    parsed,
    {
      schemeCode: '122639',
      schemeName: 'Broken Test Disclosure',
      amcName: 'Test AMC',
      reportingDate: '2026-11-30',
      sourceUrl: 'not-a-valid-url',
    },
    { disclosureId: 'disc-bad-1', importJobId: 'job-bad-1', dataVersion: 1 }
  );

  assert.equal(pkg.validationReport.isValid, false);
  assert.equal(pkg.disclosure.status, 'rejected');

  const codes = new Set(pkg.validationReport.issues.map((i) => i.code));
  assert.ok(codes.has('MISSING_SOURCE_METADATA'));
  assert.ok(codes.has('DUPLICATE_RECORD'));
  assert.ok(codes.has('INVALID_ISIN'));
  assert.ok(codes.has('NEGATIVE_MARKET_VALUE'));
  assert.ok(codes.has('INVALID_PERCENTAGE'));
  assert.ok(codes.has('MISSING_IDENTIFIER'));
  assert.equal(pkg.disclosure.holdingsCount, 2);
  assert.equal(pkg.validationReport.isinMatchedRows, 1);
  assert.equal(pkg.disclosure.isinCoveragePct, 50);
});

test('SheetJS XLSX binary buffer parses cleanly with formula evaluation disabled', () => {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([
    ['Fund Portfolio Disclosure'],
    ['Security Name', 'ISIN', 'Sector', 'Instrument Type', 'Weight %'],
    ['HDFC Bank Ltd', 'INE040A01034', 'Financial Services', 'Equity', 55.0],
    ['Infosys Ltd', 'INE009A01021', 'Information Technology', 'Equity', 45.0],
  ]);
  XLSX.utils.book_append_sheet(wb, ws, 'Holdings');
  const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

  const parsed = parseSpreadsheetDisclosureBuffer(xlsxBuf, 'xlsx');
  assert.equal(parsed.rawRows.length, 2);
  assert.equal(parsed.rawRows[0].isin, 'INE040A01034');
  assert.equal(parsed.rawRows[1].weightPct, 45);
});

test('PDF text parser flags manual verification and rejects unstructured text safely', () => {
  const unstructured = parsePdfExtractedText('Just random prose without any table or ISIN columns.');
  assert.ok(unstructured.parseIssues.some((i) => i.code === 'PDF_UNSTRUCTURED_WARNING'));
  assert.ok(unstructured.parseIssues.some((i) => i.code === 'PARSE_ERROR'));
  assert.equal(unstructured.rawRows.length, 0);

  const structured = parsePdfExtractedText(
    'HDFC Bank Ltd\tINE040A01034\tFinancial Services\t52.00%\nInfosys Ltd\tINE009A01021\tIT\t48.00%'
  );
  assert.equal(structured.rawRows.length, 2);
  assert.equal(structured.rawRows[0].isin, 'INE040A01034');
  assert.ok(structured.parseIssues.some((i) => i.code === 'PDF_UNSTRUCTURED_WARNING'));
});

test('ISIN validation and freshness helper handle edge cases strictly', () => {
  assert.equal(isValidIsin('INE040A01034'), true);
  assert.equal(isValidIsin('IN0020230085'), true);
  assert.equal(isValidIsin('BADISIN'), false);
  assert.equal(isValidIsin(''), false);

  const refNow = Date.parse('2026-12-13T00:00:00Z');
  assert.equal(computeFreshness('2026-12-10', { freshDays: 35, agingDays: 65 }, refNow), 'fresh');
  assert.equal(computeFreshness('2026-10-25', { freshDays: 35, agingDays: 65 }, refNow), 'aging');
  assert.equal(computeFreshness('2026-08-01', { freshDays: 35, agingDays: 65 }, refNow), 'stale');
  assert.equal(computeFreshness(null, undefined, refNow), 'unknown');
});
