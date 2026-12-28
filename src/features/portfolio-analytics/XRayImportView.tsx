import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button, Input, Select } from '@/components/ui';
import { SchemePicker } from '@/features/research/SchemePicker';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import {
  autoDetectPortfolioMapping,
  normalizeAssetClass,
  validateAndMapPortfolioRows,
  type AssetBucket,
  type PortfolioColumnMapping,
  type PortfolioSchemeEntry,
} from '@/utils/portfolioXRay';
import {
  downloadPortfolioCsvTemplate,
  downloadPortfolioXlsxTemplate,
  readSpreadsheetFile,
  type SpreadsheetData,
} from '@/utils/portfolioExport';
import { formatINR, formatNav } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';
import type { DirectoryScheme } from '@/types';

const ASSET_OPTIONS: { value: AssetBucket; label: string }[] = [
  { value: 'Equity', label: 'Equity' },
  { value: 'Debt', label: 'Debt' },
  { value: 'Hybrid', label: 'Hybrid' },
  { value: 'Other', label: 'Other' },
  { value: 'Cash', label: 'Cash' },
  { value: 'Unclassified', label: 'Unclassified' },
];

export function XRayImportView() {
  const {
    schemes,
    cashFlows,
    addScheme,
    updateScheme,
    removeScheme,
    mergeSchemes,
    replaceSchemes,
    addCashFlow,
    removeCashFlow,
  } = usePortfolioStore();

  // Manual scheme add state
  const [selectedScheme, setSelectedScheme] = useState<DirectoryScheme | null>(null);
  const [manualUnits, setManualUnits] = useState('');
  const [manualInvested, setManualInvested] = useState('');
  const [manualCurrentValue, setManualCurrentValue] = useState('');
  const [manualDate, setManualDate] = useState('');
  const [manualAsset, setManualAsset] = useState<AssetBucket>('Equity');
  const [manualError, setManualError] = useState<string | null>(null);

  // Portfolio spreadsheet import state
  const [portfolioFile, setPortfolioFile] = useState<SpreadsheetData | null>(null);
  const [portfolioMapping, setPortfolioMapping] = useState<PortfolioColumnMapping | null>(null);
  const [portfolioUploadError, setPortfolioUploadError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  // Cash flow manual add state
  const [cfDate, setCfDate] = useState('');
  const [cfAmount, setCfAmount] = useState('');
  const [cfType, setCfType] = useState<'invest' | 'redeem'>('invest');
  const [cfNote, setCfNote] = useState('');
  const [cfError, setCfError] = useState<string | null>(null);

  const handleSelectDirectoryScheme = (scheme: DirectoryScheme) => {
    setSelectedScheme(scheme);
    setManualAsset(normalizeAssetClass(scheme.schemeCategory || scheme.subCategory, scheme.assetClass));
    setManualError(null);
  };

  const handleAddManualScheme = () => {
    setManualError(null);
    if (!selectedScheme) {
      setManualError('Select a mutual fund scheme from the AMFI search box first.');
      return;
    }
    const units = manualUnits.trim() ? Number.parseFloat(manualUnits) : null;
    const invested = manualInvested.trim() ? Number.parseFloat(manualInvested) : null;
    const explicitCurrent = manualCurrentValue.trim() ? Number.parseFloat(manualCurrentValue) : null;

    if (units !== null && (!Number.isFinite(units) || units < 0)) {
      setManualError('Units must be a non-negative number.');
      return;
    }
    const derivedValue =
      explicitCurrent !== null && Number.isFinite(explicitCurrent) && explicitCurrent > 0
        ? explicitCurrent
        : units !== null && selectedScheme.latestNav !== null
          ? units * selectedScheme.latestNav
          : invested;

    if (!derivedValue || !Number.isFinite(derivedValue) || derivedValue <= 0) {
      setManualError('Enter a valid positive current value, invested amount, or units.');
      return;
    }
    const investedAmount =
      invested !== null && Number.isFinite(invested) && invested >= 0 ? invested : derivedValue;

    const entry: PortfolioSchemeEntry = {
      id: `sch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      schemeCode: selectedScheme.schemeCode,
      schemeName: selectedScheme.fullName,
      fundHouse: selectedScheme.fundHouse || 'Unspecified AMC',
      category: selectedScheme.subCategory || selectedScheme.schemeCategory || 'Uncategorized',
      assetClass: manualAsset,
      plan: selectedScheme.plan,
      units,
      investedAmount,
      currentValue: derivedValue,
      manualNav: selectedScheme.latestNav,
      purchaseDate: manualDate || null,
      latestNavDate: selectedScheme.latestNavDate,
    };

    addScheme(entry);
    setSelectedScheme(null);
    setManualUnits('');
    setManualInvested('');
    setManualCurrentValue('');
    setManualDate('');
    setImportNotice(`Added ${entry.schemeName} to your local portfolio.`);
  };

  const handlePortfolioFileSelected = async (file: File | null) => {
    if (!file) return;
    setPortfolioUploadError(null);
    setImportNotice(null);
    try {
      const parsed = await readSpreadsheetFile(file);
      setPortfolioFile(parsed);
      setPortfolioMapping(autoDetectPortfolioMapping(parsed.headers));
    } catch (err) {
      setPortfolioFile(null);
      setPortfolioMapping(null);
      setPortfolioUploadError(err instanceof Error ? err.message : 'Unable to parse spreadsheet file.');
    }
  };

  const portfolioPreview = useMemo(() => {
    if (!portfolioFile || !portfolioMapping) return null;
    return validateAndMapPortfolioRows(portfolioFile.rows, portfolioMapping);
  }, [portfolioFile, portfolioMapping]);

  const commitPortfolioImport = (mode: 'merge' | 'replace') => {
    if (!portfolioPreview || portfolioPreview.validRows.length === 0) return;
    if (mode === 'replace') replaceSchemes(portfolioPreview.validRows);
    else mergeSchemes(portfolioPreview.validRows);
    setImportNotice(
      `Imported ${portfolioPreview.validRows.length} scheme row(s) (${mode === 'replace' ? 'replaced existing' : 'merged into'} local portfolio).`
    );
    setPortfolioFile(null);
    setPortfolioMapping(null);
  };

  const handleAddCashFlow = () => {
    setCfError(null);
    const num = Number.parseFloat(cfAmount);
    if (!cfDate || !Number.isFinite(num) || num <= 0) {
      setCfError('Enter a valid date and positive rupee amount.');
      return;
    }
    addCashFlow({
      id: `cf-${Date.now()}`,
      date: cfDate,
      amount: cfType === 'invest' ? -Math.abs(num) : Math.abs(num),
      note: cfNote.trim() || (cfType === 'invest' ? 'Investment' : 'Redemption'),
    });
    setCfDate('');
    setCfAmount('');
    setCfNote('');
  };

  const headerOptions = (headers: string[]) => [
    { value: '', label: '— Not mapped —' },
    ...headers.map((h) => ({ value: h, label: h })),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-gold-ink">Portfolio Data</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-ink">Import &amp; manage portfolio</h1>
          <p className="mt-1 text-sm text-muted-strong max-w-2xl">
            Add mutual funds manually, upload CSV/XLSX portfolio files with column mapping and row-level validation, or enter cash flows for exact XIRR.
          </p>
        </div>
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

      {importNotice ? (
        <div className="flex items-center gap-2 rounded-xl border border-forest/30 bg-forest/5 px-4 py-3 text-xs font-medium text-forest">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{importNotice}</span>
        </div>
      ) : null}

      {/* 1. Manual Add Scheme */}
      <section className="rounded-xl border border-border-warm bg-surface p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-ink">1. Add mutual fund manually</h2>
          <p className="text-xs text-muted">
            Search verified AMFI schemes and enter units, invested cost, or current value.
          </p>
        </div>

        <SchemePicker
          label="Search AMFI mutual fund scheme"
          selectedCodes={[]}
          maxSchemes={20}
          onSelect={handleSelectDirectoryScheme}
        />

        {selectedScheme ? (
          <div className="rounded-lg border border-border-warm bg-cream-subtle px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-forest">{selectedScheme.fullName}</span>
              <span className="ml-2 text-muted">
                {selectedScheme.fundHouse} · #{selectedScheme.schemeCode}
              </span>
            </div>
            {selectedScheme.latestNav !== null ? (
              <span className="font-medium text-ink tabular-nums">
                Latest NAV {formatNav(selectedScheme.latestNav)}
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            label="Units (optional)"
            type="number"
            min={0}
            step="any"
            placeholder="e.g. 1250.5"
            value={manualUnits}
            onChange={(e) => setManualUnits(e.target.value)}
          />
          <Input
            label="Invested amount (₹)"
            type="number"
            min={0}
            placeholder="e.g. 100000"
            value={manualInvested}
            onChange={(e) => setManualInvested(e.target.value)}
          />
          <Input
            label="Current value (₹)"
            type="number"
            min={0}
            placeholder="Auto if units + NAV"
            value={manualCurrentValue}
            onChange={(e) => setManualCurrentValue(e.target.value)}
          />
          <Input
            label="Purchase date (XIRR)"
            type="date"
            value={manualDate}
            onChange={(e) => setManualDate(e.target.value)}
          />
          <Select
            label="Asset class"
            value={manualAsset}
            onChange={(e) => setManualAsset(e.target.value as AssetBucket)}
            options={ASSET_OPTIONS}
          />
        </div>

        {manualError ? (
          <p className="text-xs text-[#a63a2b] font-medium">{manualError}</p>
        ) : null}

        <Button variant="primary" size="sm" onClick={handleAddManualScheme}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Scheme to Portfolio</span>
        </Button>
      </section>

      {/* 2. Upload Portfolio CSV / XLSX with Column Mapping & Validation */}
      <section className="rounded-xl border border-border-warm bg-surface p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-ink">2. Upload portfolio spreadsheet (CSV / XLSX)</h2>
          <p className="text-xs text-muted">
            Parsed strictly in browser memory. Preview, map columns, inspect row-level validation errors, and confirm before importing.
          </p>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-forest/40 bg-cream-subtle px-6 py-7 text-center hover:bg-cream transition-colors">
          <Upload className="h-5 w-5 text-forest" aria-hidden="true" />
          <span className="text-sm font-medium text-ink">
            {portfolioFile ? `Loaded: ${portfolioFile.fileName} (${portfolioFile.rows.length} rows)` : 'Choose CSV, XLSX, or XLS portfolio file'}
          </span>
          <span className="text-xs text-muted">Never uploaded to any server · Re-upload anytime to fix errors</span>
          <input
            type="file"
            accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(e) => {
              void handlePortfolioFileSelected(e.target.files?.[0] ?? null);
              e.currentTarget.value = '';
            }}
          />
        </label>

        {portfolioUploadError ? (
          <div className="rounded-lg border border-[#a63a2b]/40 bg-[#a63a2b]/5 px-4 py-3 text-xs text-[#a63a2b]">
            {portfolioUploadError}
          </div>
        ) : null}

        {portfolioFile && portfolioMapping ? (
          <div className="space-y-4 rounded-xl border border-border-warm bg-cream-subtle p-4">
            <h3 className="text-sm font-semibold text-ink">Column mapping</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  ['schemeName', 'Scheme Name *'],
                  ['schemeCode', 'AMFI Code'],
                  ['fundHouse', 'AMC / Fund House'],
                  ['category', 'Category'],
                  ['assetClass', 'Asset Class'],
                  ['units', 'Units'],
                  ['investedAmount', 'Invested Amount'],
                  ['currentValue', 'Current Value *'],
                  ['purchaseDate', 'Purchase Date'],
                ] as [keyof PortfolioColumnMapping, string][]
              ).map(([field, label]) => (
                <Select
                  key={field}
                  label={label}
                  value={portfolioMapping[field]}
                  onChange={(e) =>
                    setPortfolioMapping({ ...portfolioMapping, [field]: e.target.value })
                  }
                  options={headerOptions(portfolioFile.headers)}
                />
              ))}
            </div>

            {portfolioPreview ? (
              <div className="space-y-3 border-t border-border-warm pt-4">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <span className="font-semibold text-forest">
                    {portfolioPreview.validRows.length} valid row(s)
                  </span>
                  <span className={portfolioPreview.errors.length > 0 ? 'font-semibold text-[#a63a2b]' : 'text-muted'}>
                    {portfolioPreview.errors.length} error(s)
                  </span>
                  {portfolioPreview.warnings.length > 0 ? (
                    <span className="text-gold-ink">{portfolioPreview.warnings.length} warning(s)</span>
                  ) : null}
                </div>

                {portfolioPreview.errors.length > 0 ? (
                  <div className="max-h-40 overflow-y-auto rounded-lg border border-[#a63a2b]/30 bg-surface p-3 text-xs space-y-1">
                    {portfolioPreview.errors.map((err, i) => (
                      <p key={`${err.rowNumber}-${i}`} className="text-[#a63a2b]">
                        <span className="font-semibold">
                          {err.rowNumber === 0 ? 'Mapping' : `Row ${err.rowNumber}`} ({err.field}):
                        </span>{' '}
                        {err.message}
                        {err.rawValue ? ` [got "${err.rawValue}"]` : ''}
                      </p>
                    ))}
                  </div>
                ) : null}

                {portfolioPreview.warnings.length > 0 ? (
                  <div className="max-h-28 overflow-y-auto rounded-lg border border-gold/40 bg-gold/10 p-3 text-xs space-y-1 text-ink">
                    {portfolioPreview.warnings.map((w, i) => (
                      <p key={i} className="flex items-start gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 mt-0.5 text-gold-ink shrink-0" aria-hidden="true" />
                        <span>{w}</span>
                      </p>
                    ))}
                  </div>
                ) : null}

                {portfolioPreview.validRows.length > 0 ? (
                  <>
                    <div className="overflow-x-auto rounded-lg border border-border-warm bg-surface">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead className="bg-cream-subtle text-muted-strong border-b border-border-warm">
                          <tr>
                            <th className="px-3 py-2">Scheme</th>
                            <th className="px-3 py-2">Asset</th>
                            <th className="px-3 py-2 text-right">Units</th>
                            <th className="px-3 py-2 text-right">Invested</th>
                            <th className="px-3 py-2 text-right">Current</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-warm">
                          {portfolioPreview.validRows.slice(0, 6).map((r) => (
                            <tr key={r.id}>
                              <td className="px-3 py-2 font-medium text-ink">{r.schemeName}</td>
                              <td className="px-3 py-2 text-muted">{r.assetClass}</td>
                              <td className="px-3 py-2 text-right tabular-nums">
                                {r.units !== null && r.units !== undefined ? r.units.toFixed(2) : '—'}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums">{formatINR(r.investedAmount)}</td>
                              <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatINR(r.currentValue)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button variant="primary" size="sm" onClick={() => commitPortfolioImport('merge')}>
                        Merge {portfolioPreview.validRows.length} Scheme(s)
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => commitPortfolioImport('replace')}>
                        Replace Existing Portfolio
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => { setPortfolioFile(null); setPortfolioMapping(null); }}>
                        Cancel
                      </Button>
                    </div>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* 3. Current Portfolio Schemes Table */}
      {schemes.length > 0 ? (
        <section className="rounded-xl border border-border-warm bg-surface overflow-hidden">
          <div className="border-b border-border-warm px-5 py-4">
            <h2 className="text-base font-semibold text-ink">
              Current portfolio ({schemes.length} schemes)
            </h2>
            <p className="text-xs text-muted">
              Edit invested amounts, current values, or purchase dates inline. Saved automatically in browser storage.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-border-warm bg-cream-subtle text-muted-strong font-semibold">
                <tr>
                  <th className="px-4 py-2.5">Scheme</th>
                  <th className="px-3 py-2.5">Asset</th>
                  <th className="px-3 py-2.5 text-right">Invested (₹)</th>
                  <th className="px-3 py-2.5 text-right">Current Value (₹)</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {schemes.map((s) => (
                  <tr key={s.id} className="hover:bg-cream-subtle/50">
                    <td className="px-4 py-2.5 max-w-[260px]">
                      <p className="font-medium text-ink truncate">{s.schemeName}</p>
                      <p className="text-[11px] text-muted truncate">
                        {s.fundHouse} · #{s.schemeCode}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <select
                        aria-label={`Asset class for ${s.schemeName}`}
                        value={s.assetClass}
                        onChange={(e) =>
                          updateScheme(s.id, { assetClass: e.target.value as AssetBucket })
                        }
                        className="h-8 rounded-md border border-border-warm bg-surface px-2 text-xs text-ink"
                      >
                        {ASSET_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <input
                        type="number"
                        aria-label={`Invested amount for ${s.schemeName}`}
                        value={s.investedAmount}
                        onChange={(e) =>
                          updateScheme(s.id, {
                            investedAmount: Math.max(0, Number.parseFloat(e.target.value) || 0),
                          })
                        }
                        className="h-8 w-28 rounded-md border border-border-warm bg-surface px-2 text-right text-xs tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <input
                        type="number"
                        aria-label={`Current value for ${s.schemeName}`}
                        value={s.currentValue}
                        onChange={(e) =>
                          updateScheme(s.id, {
                            currentValue: Math.max(0, Number.parseFloat(e.target.value) || 0),
                          })
                        }
                        className="h-8 w-28 rounded-md border border-border-warm bg-surface px-2 text-right text-xs font-semibold tabular-nums"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => removeScheme(s.id)}
                        aria-label={`Remove ${s.schemeName}`}
                        className="rounded p-1.5 text-muted hover:bg-cream hover:text-[#a63a2b]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* 3. Dated Cash Flows for Exact XIRR */}
      <section className="rounded-xl border border-border-warm bg-surface p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-ink">3. Dated cash flows (for XIRR)</h2>
          <p className="text-xs text-muted">
            Optional transaction history (SIP installments, lumpsums, or redemptions) used to compute exact annualized XIRR.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <Input
            label="Transaction date"
            type="date"
            value={cfDate}
            onChange={(e) => setCfDate(e.target.value)}
          />
          <Select
            label="Type"
            value={cfType}
            onChange={(e) => setCfType(e.target.value as 'invest' | 'redeem')}
            options={[
              { value: 'invest', label: 'Investment (outflow)' },
              { value: 'redeem', label: 'Redemption (inflow)' },
            ]}
          />
          <Input
            label="Amount (₹)"
            type="number"
            min={1}
            placeholder="e.g. 10000"
            value={cfAmount}
            onChange={(e) => setCfAmount(e.target.value)}
          />
          <Input
            label="Note (optional)"
            placeholder="e.g. Monthly SIP"
            value={cfNote}
            onChange={(e) => setCfNote(e.target.value)}
          />
        </div>
        {cfError ? <p className="text-xs text-[#a63a2b] font-medium">{cfError}</p> : null}
        <Button variant="secondary" size="sm" onClick={handleAddCashFlow}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Cash Flow</span>
        </Button>

        {cashFlows.length > 0 ? (
          <div className="max-h-56 overflow-y-auto rounded-lg border border-border-warm">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-cream-subtle text-muted-strong border-b border-border-warm sticky top-0">
                <tr>
                  <th className="px-4 py-2">Date</th>
                  <th className="px-4 py-2">Note</th>
                  <th className="px-4 py-2 text-right">Cash Flow</th>
                  <th className="px-4 py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {[...cashFlows]
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((cf) => (
                    <tr key={cf.id}>
                      <td className="px-4 py-2 tabular-nums">{formatDisplayDate(cf.date)}</td>
                      <td className="px-4 py-2 text-muted">{cf.note || '—'}</td>
                      <td
                        className={
                          cf.amount < 0
                            ? 'px-4 py-2 text-right font-medium text-[#a63a2b] tabular-nums'
                            : 'px-4 py-2 text-right font-medium text-forest tabular-nums'
                        }
                      >
                        {formatINR(cf.amount)}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeCashFlow(cf.id)}
                          aria-label={`Remove cash flow ${cf.date}`}
                          className="text-muted hover:text-[#a63a2b]"
                        >
                          <Trash2 className="h-3.5 w-3.5 inline" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </div>
  );
}
