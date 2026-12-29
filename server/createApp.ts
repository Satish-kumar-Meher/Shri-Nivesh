import express, { type Request, type Response } from 'express';
import {
  deduplicateAndSortArticles,
  extractNewsFacets,
  normalizeFinnhubArticles,
  parseValueResearchRss,
  type ParsedNewsArticle,
} from './newsParser.js';
import {
  normalizeMfapiNavSeries,
  parseAmfiNavAllText,
  type AssetClass,
  type DirectoryScheme,
  type NavPoint,
  type OptionType,
  type PlanType,
} from './amfiParser.js';
import {
  calculateNavRiskMetrics,
  calculateTrailingReturns,
  diffDaysIso,
} from '../src/utils/mfReturns.js';
import { calculateRollingReturns } from '../src/utils/researchMath.js';
import {
  buildFundHouseDetail,
  buildFundHouseDirectory,
  computeCrossAmcPeerStats,
  getPlanSchemeCode,
  groupSchemesIntoFamilies,
  isOpenEndedScheme,
  slugifyAmcName,
} from '../src/utils/fundHouseMath.js';
import {
  getVerifiedAmcOfficialLinks,
  getVerifiedAmcSlugs,
} from './data/amcOfficialLinks.js';

function computeFreshness(
  isoDate: string | null | undefined,
  thresholds: { freshDays: number; agingDays: number } = { freshDays: 35, agingDays: 65 },
  nowMs = Date.now()
): 'fresh' | 'aging' | 'stale' | 'unknown' {
  if (!isoDate) return 'unknown';
  const parsed = Date.parse(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return 'unknown';
  const ageDays = (nowMs - parsed) / 86_400_000;
  if (ageDays < 0) return 'fresh';
  if (ageDays <= thresholds.freshDays) return 'fresh';
  if (ageDays <= thresholds.agingDays) return 'aging';
  return 'stale';
}

const DEFAULT_PORT = Number(process.env.PORT) || 3000;

const CDN_CACHE = {
  amfiSixHours: 'public, max-age=300, s-maxage=21600, stale-while-revalidate=43200',
  oneHour: 'public, max-age=300, s-maxage=3600, stale-while-revalidate=21600',
  latestNavOneHour: 'public, max-age=300, s-maxage=3600, stale-while-revalidate=7200',
  rssThirtyMinutes: 'public, max-age=180, s-maxage=1800, stale-while-revalidate=3600',
  dataSourcesFifteenMinutes: 'public, max-age=120, s-maxage=900, stale-while-revalidate=3600',
  staleFallback: 'public, max-age=30, s-maxage=60, stale-while-revalidate=300',
  staticDaily: 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
} as const;

function getRequestOrigin(req: Request): string {
  const rawOrigin = (process.env.APP_URL ?? '').trim().replace(/\/+$/, '');
  if (rawOrigin && rawOrigin !== 'MY_APP_URL') {
    return rawOrigin;
  }
  const forwardedProto = String(req.get('x-forwarded-proto') ?? '').split(',')[0].trim();
  const protocol = forwardedProto || req.protocol || 'https';
  const forwardedHost = String(req.get('x-forwarded-host') ?? '').split(',')[0].trim();
  const host = forwardedHost || req.get('host') || `localhost:${DEFAULT_PORT}`;
  return `${protocol}://${host}`;
}

const VR_RSS_URL = 'https://www.valueresearchonline.com/rss';
const VR_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const FINNHUB_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

const AMFI_NAV_URL = 'https://www.amfiindia.com/spages/NAVAll.txt';
const MFAPI_BASE_URL = 'https://api.mfapi.in';
const AMFI_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const MFAPI_DETAIL_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const MFAPI_LATEST_TTL_MS = 60 * 60 * 1000; // 1 hour
const MFAPI_CACHE_MAX_ENTRIES = 200;

interface RssCacheEntry {
  fetchedAt: number;
  mutualFundArticles: ParsedNewsArticle[];
  marketArticles: ParsedNewsArticle[];
}

interface FinnhubCacheEntry {
  fetchedAt: number;
  articles: ParsedNewsArticle[];
}

interface AmfiDirectoryCache {
  fetchedAt: number;
  latestDate: string | null;
  droppedRows: number;
  schemes: DirectoryScheme[];
  byCode: Map<string, DirectoryScheme>;
  fundHouses: string[];
  assetClasses: AssetClass[];
  categories: string[];
  subCategories: string[];
  plans: PlanType[];
  options: OptionType[];
}

interface MfapiDetailCacheEntry {
  fetchedAt: number;
  meta: {
    fundHouse: string;
    schemeType: string;
    schemeCategory: string;
    schemeCode: string;
    schemeName: string;
    isinGrowth: string | null;
    isinDivReinvestment: string | null;
  };
  points: NavPoint[];
  droppedRows: number;
}

interface MfapiLatestCacheEntry {
  fetchedAt: number;
  date: string | null;
  nav: number | null;
  schemeName: string;
  fundHouse: string;
  schemeCategory: string;
  schemeType: string;
  isinGrowth: string | null;
  isinDivReinvestment: string | null;
}

let rssCache: RssCacheEntry | null = null;
let rssInFlight: Promise<RssCacheEntry> | null = null;

let finnhubCache: FinnhubCacheEntry | null = null;
let finnhubInFlight: Promise<FinnhubCacheEntry> | null = null;

let amfiCache: AmfiDirectoryCache | null = null;
let amfiInFlight: Promise<AmfiDirectoryCache> | null = null;

const mfapiDetailCache = new Map<string, MfapiDetailCacheEntry>();
const mfapiDetailInFlight = new Map<string, Promise<MfapiDetailCacheEntry>>();

const mfapiLatestCache = new Map<string, MfapiLatestCacheEntry>();
const mfapiLatestInFlight = new Map<string, Promise<MfapiLatestCacheEntry>>();


class UpstreamHttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function setBoundedCache<T>(map: Map<string, T>, key: string, value: T, maxSize: number): void {
  if (map.has(key)) {
    map.delete(key);
  } else if (map.size >= maxSize) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) {
      map.delete(oldestKey);
    }
  }
  map.set(key, value);
}

async function fetchWithTimeout(url: string, headers: Record<string, string>, timeoutMs = 12000): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { headers, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Bounded retry wrapper for transient upstream failures (5xx / network errors).
 * Never retries 4xx client/auth errors.
 */
async function fetchWithRetry(
  url: string,
  headers: Record<string, string>,
  options: { timeoutMs?: number; retries?: number; backoffMs?: number } = {}
): Promise<globalThis.Response> {
  const { timeoutMs = 8000, retries = 1, backoffMs = 400 } = options;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetchWithTimeout(url, headers, timeoutMs);
      if (response.status >= 500 && attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, backoffMs * (attempt + 1)));
        continue;
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, backoffMs * (attempt + 1)));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Upstream request failed');
}

async function fetchAmfiDirectory(): Promise<{ entry: AmfiDirectoryCache; isStale: boolean }> {
  const now = Date.now();
  if (amfiCache && now - amfiCache.fetchedAt < AMFI_CACHE_TTL_MS) {
    return { entry: amfiCache, isStale: false };
  }
  if (amfiInFlight) {
    const entry = await amfiInFlight;
    return { entry, isStale: Date.now() - entry.fetchedAt >= AMFI_CACHE_TTL_MS };
  }

  amfiInFlight = (async () => {
    try {
      const response = await fetchWithTimeout(
        AMFI_NAV_URL,
        {
          'User-Agent': 'ShriNivesh-Research/1.0 (+https://www.shrinivesh.com)',
          Accept: 'text/plain, */*',
        },
        15000
      );

      if (!response.ok) {
        throw new UpstreamHttpError(`AMFI NAVAll responded with HTTP ${response.status}`, response.status);
      }

      const text = await response.text();
      const parsed = parseAmfiNavAllText(text);
      if (parsed.schemes.length === 0) {
        throw new UpstreamHttpError('AMFI NAVAll returned no valid scheme rows', 502);
      }

      const byCode = new Map<string, DirectoryScheme>();
      const fundHouseSet = new Set<string>();
      const assetClassSet = new Set<AssetClass>();
      const categorySet = new Set<string>();
      const subCategorySet = new Set<string>();
      const planSet = new Set<PlanType>();
      const optionSet = new Set<OptionType>();

      for (const s of parsed.schemes) {
        byCode.set(s.schemeCode, s);
        if (s.fundHouse) fundHouseSet.add(s.fundHouse);
        assetClassSet.add(s.assetClass);
        if (s.schemeCategory) categorySet.add(s.schemeCategory);
        if (s.subCategory) subCategorySet.add(s.subCategory);
        if (s.plan !== 'Unknown') planSet.add(s.plan);
        if (s.option !== 'Unknown') optionSet.add(s.option);
      }

      const assetOrder: AssetClass[] = [
        'Equity',
        'Debt',
        'Hybrid',
        'Index & ETF',
        'Solution-Oriented',
        'Commodities',
        'Other',
      ];

      amfiCache = {
        fetchedAt: Date.now(),
        latestDate: parsed.latestDate,
        droppedRows: parsed.droppedRows,
        schemes: parsed.schemes,
        byCode,
        fundHouses: Array.from(fundHouseSet).sort((a, b) => a.localeCompare(b)),
        assetClasses: assetOrder.filter((a) => assetClassSet.has(a)),
        categories: Array.from(categorySet).sort((a, b) => a.localeCompare(b)),
        subCategories: Array.from(subCategorySet).sort((a, b) => a.localeCompare(b)),
        plans: (['Direct', 'Regular'] as PlanType[]).filter((p) => planSet.has(p)),
        options: (['Growth', 'IDCW', 'Bonus'] as OptionType[]).filter((o) => optionSet.has(o)),
      };
      return amfiCache;
    } catch (error) {
      if (amfiCache) {
        return amfiCache;
      }
      throw error;
    } finally {
      amfiInFlight = null;
    }
  })();

  const entry = await amfiInFlight;
  return { entry, isStale: Date.now() - entry.fetchedAt >= AMFI_CACHE_TTL_MS };
}

function normalizeMfapiMeta(rawMeta: unknown, fallbackCode: string) {
  const m = (rawMeta && typeof rawMeta === 'object' ? rawMeta : {}) as Record<string, unknown>;
  const cleanStr = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
  const cleanIsin = (v: unknown): string | null => {
    if (typeof v !== 'string') return null;
    const t = v.trim();
    return t && t !== '-' ? t : null;
  };
  return {
    fundHouse: cleanStr(m.fund_house),
    schemeType: cleanStr(m.scheme_type),
    schemeCategory: cleanStr(m.scheme_category),
    schemeCode: m.scheme_code ? String(m.scheme_code).trim() : fallbackCode,
    schemeName: cleanStr(m.scheme_name),
    isinGrowth: cleanIsin(m.isin_growth),
    isinDivReinvestment: cleanIsin(m.isin_div_reinvestment),
  };
}

async function fetchMfapiDetail(schemeCode: string): Promise<{ entry: MfapiDetailCacheEntry; isStale: boolean }> {
  const cached = mfapiDetailCache.get(schemeCode);
  const now = Date.now();
  if (cached && now - cached.fetchedAt < MFAPI_DETAIL_TTL_MS) {
    return { entry: cached, isStale: false };
  }
  const existingFlight = mfapiDetailInFlight.get(schemeCode);
  if (existingFlight) {
    const entry = await existingFlight;
    return { entry, isStale: Date.now() - entry.fetchedAt >= MFAPI_DETAIL_TTL_MS };
  }

  const promise = (async () => {
    try {
      const response = await fetchWithTimeout(
        `${MFAPI_BASE_URL}/mf/${encodeURIComponent(schemeCode)}`,
        {
          'User-Agent': 'ShriNivesh-Research/1.0 (+https://www.shrinivesh.com)',
          Accept: 'application/json',
        },
        12000
      );

      if (response.status === 404) {
        throw new UpstreamHttpError('Scheme not found on MFapi.', 404);
      }
      if (!response.ok) {
        throw new UpstreamHttpError(`MFapi responded with HTTP ${response.status}`, response.status);
      }

      const json = (await response.json()) as { meta?: unknown; data?: unknown; status?: string };
      const meta = normalizeMfapiMeta(json?.meta, schemeCode);
      const { points, droppedRows } = normalizeMfapiNavSeries(json?.data);

      if (!meta.schemeName && points.length === 0) {
        throw new UpstreamHttpError('Scheme data not found.', 404);
      }

      const entry: MfapiDetailCacheEntry = {
        fetchedAt: Date.now(),
        meta,
        points,
        droppedRows,
      };
      setBoundedCache(mfapiDetailCache, schemeCode, entry, MFAPI_CACHE_MAX_ENTRIES);
      return entry;
    } catch (error) {
      if (cached) {
        return cached;
      }
      throw error;
    } finally {
      mfapiDetailInFlight.delete(schemeCode);
    }
  })();

  mfapiDetailInFlight.set(schemeCode, promise);
  const entry = await promise;
  return { entry, isStale: Date.now() - entry.fetchedAt >= MFAPI_DETAIL_TTL_MS };
}

async function fetchMfapiLatest(schemeCode: string): Promise<{ entry: MfapiLatestCacheEntry; isStale: boolean }> {
  const cached = mfapiLatestCache.get(schemeCode);
  const now = Date.now();
  if (cached && now - cached.fetchedAt < MFAPI_LATEST_TTL_MS) {
    return { entry: cached, isStale: false };
  }
  const existingFlight = mfapiLatestInFlight.get(schemeCode);
  if (existingFlight) {
    const entry = await existingFlight;
    return { entry, isStale: Date.now() - entry.fetchedAt >= MFAPI_LATEST_TTL_MS };
  }

  const promise = (async () => {
    try {
      const response = await fetchWithTimeout(
        `${MFAPI_BASE_URL}/mf/${encodeURIComponent(schemeCode)}/latest`,
        {
          'User-Agent': 'ShriNivesh-Research/1.0 (+https://www.shrinivesh.com)',
          Accept: 'application/json',
        },
        10000
      );

      if (response.status === 404) {
        throw new UpstreamHttpError('Scheme not found on MFapi.', 404);
      }
      if (!response.ok) {
        throw new UpstreamHttpError(`MFapi latest responded with HTTP ${response.status}`, response.status);
      }

      const json = (await response.json()) as { meta?: unknown; data?: unknown };
      const meta = normalizeMfapiMeta(json?.meta, schemeCode);
      const { points } = normalizeMfapiNavSeries(json?.data);
      const latestPt = points.length > 0 ? points[points.length - 1] : null;

      if (!meta.schemeName && !latestPt) {
        throw new UpstreamHttpError('Scheme latest NAV not found.', 404);
      }

      const entry: MfapiLatestCacheEntry = {
        fetchedAt: Date.now(),
        date: latestPt?.date ?? null,
        nav: latestPt?.nav ?? null,
        schemeName: meta.schemeName,
        fundHouse: meta.fundHouse,
        schemeCategory: meta.schemeCategory,
        schemeType: meta.schemeType,
        isinGrowth: meta.isinGrowth,
        isinDivReinvestment: meta.isinDivReinvestment,
      };
      setBoundedCache(mfapiLatestCache, schemeCode, entry, MFAPI_CACHE_MAX_ENTRIES);
      return entry;
    } catch (error) {
      if (cached) {
        return cached;
      }
      throw error;
    } finally {
      mfapiLatestInFlight.delete(schemeCode);
    }
  })();

  mfapiLatestInFlight.set(schemeCode, promise);
  const entry = await promise;
  return { entry, isStale: Date.now() - entry.fetchedAt >= MFAPI_LATEST_TTL_MS };
}

function getQueryString(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim() : '';
}

function scoreSchemeMatch(scheme: DirectoryScheme, rawQuery: string, tokens: string[]): number {
  const q = rawQuery.toLowerCase();
  if (scheme.schemeCode === q) return 1000;
  if (scheme.schemeCode.startsWith(q)) return 850;

  const fullLower = scheme.fullName.toLowerCase();
  const baseLower = scheme.schemeName.toLowerCase();
  const amcLower = scheme.fundHouse.toLowerCase();
  const catLower = `${scheme.schemeCategory} ${scheme.subCategory}`.toLowerCase();

  let score = 0;
  if (baseLower.startsWith(q)) score += 320;
  else if (baseLower.includes(q)) score += 220;
  else if (fullLower.includes(q)) score += 160;
  if (amcLower.includes(q)) score += 120;
  if (catLower.includes(q)) score += 60;

  let matchedTokens = 0;
  for (const token of tokens) {
    if (
      fullLower.includes(token) ||
      amcLower.includes(token) ||
      catLower.includes(token) ||
      scheme.schemeCode.includes(token)
    ) {
      matchedTokens += 1;
      score += 40;
    }
  }

  if (tokens.length > 0 && matchedTokens < tokens.length) {
    return 0;
  }

  // Gently prefer Direct Growth plans in tie-breaking for investor research clarity
  if (scheme.plan === 'Direct') score += 8;
  if (scheme.option === 'Growth') score += 6;
  if (scheme.latestNav !== null) score += 4;
  return score;
}

function findRelatedSchemes(
  target: DirectoryScheme,
  allSchemes: DirectoryScheme[],
  limit = 6
): DirectoryScheme[] {
  const siblings: DirectoryScheme[] = [];
  const peers: DirectoryScheme[] = [];
  const targetBaseLower = target.schemeName.toLowerCase().trim();

  for (const candidate of allSchemes) {
    if (candidate.schemeCode === target.schemeCode) continue;
    if (candidate.latestNav === null) continue;

    if (
      candidate.fundHouse === target.fundHouse &&
      candidate.schemeName.toLowerCase().trim() === targetBaseLower
    ) {
      siblings.push(candidate);
      continue;
    }

    if (
      peers.length < 40 &&
      candidate.subCategory === target.subCategory &&
      candidate.plan === target.plan &&
      candidate.option === target.option
    ) {
      peers.push(candidate);
    }
  }

  siblings.sort((a, b) => a.fullName.localeCompare(b.fullName));
  peers.sort((a, b) => {
    const aSameAmc = a.fundHouse === target.fundHouse ? 1 : 0;
    const bSameAmc = b.fundHouse === target.fundHouse ? 1 : 0;
    if (aSameAmc !== bSameAmc) return aSameAmc - bSameAmc; // Prefer diverse AMCs as peers
    return a.fullName.localeCompare(b.fullName);
  });

  return [...siblings.slice(0, 3), ...peers].slice(0, limit);
}

async function fetchValueResearchFeed(): Promise<{ entry: RssCacheEntry; isStale: boolean }> {
  const now = Date.now();
  if (rssCache && now - rssCache.fetchedAt < VR_CACHE_TTL_MS) {
    return { entry: rssCache, isStale: false };
  }
  if (rssInFlight) {
    const entry = await rssInFlight;
    return { entry, isStale: Date.now() - entry.fetchedAt >= VR_CACHE_TTL_MS };
  }

  rssInFlight = (async () => {
    try {
      const response = await fetchWithRetry(
        VR_RSS_URL,
        {
          'User-Agent': 'ShriNivesh-News-Proxy/1.0 (+https://www.shrinivesh.com)',
          Accept: 'application/rss+xml, application/xml, text/xml',
        },
        { timeoutMs: 8000, retries: 1, backoffMs: 450 }
      );

      if (!response.ok) {
        throw new UpstreamHttpError(`Value Research RSS responded with HTTP ${response.status}`, response.status);
      }

      const xml = await response.text();
      const parsed = parseValueResearchRss(xml);
      rssCache = {
        fetchedAt: Date.now(),
        mutualFundArticles: parsed.mutualFundArticles,
        marketArticles: parsed.marketArticles,
      };
      return rssCache;
    } catch (error) {
      if (rssCache) {
        return rssCache;
      }
      throw error;
    } finally {
      rssInFlight = null;
    }
  })();

  const entry = await rssInFlight;
  return { entry, isStale: Date.now() - entry.fetchedAt >= VR_CACHE_TTL_MS };
}

async function fetchFinnhubFeed(apiKey: string): Promise<{ entry: FinnhubCacheEntry; isStale: boolean }> {
  const now = Date.now();
  if (finnhubCache && now - finnhubCache.fetchedAt < FINNHUB_CACHE_TTL_MS) {
    return { entry: finnhubCache, isStale: false };
  }
  if (finnhubInFlight) {
    const entry = await finnhubInFlight;
    return { entry, isStale: Date.now() - entry.fetchedAt >= FINNHUB_CACHE_TTL_MS };
  }

  finnhubInFlight = (async () => {
    try {
      const url = `https://finnhub.io/api/v1/news?category=general&token=${encodeURIComponent(apiKey)}`;
      const response = await fetchWithRetry(
        url,
        { Accept: 'application/json' },
        { timeoutMs: 8000, retries: 1, backoffMs: 450 }
      );

      if (!response.ok) {
        throw new UpstreamHttpError(`Finnhub responded with HTTP ${response.status}`, response.status);
      }

      const json: unknown = await response.json();
      finnhubCache = {
        fetchedAt: Date.now(),
        articles: normalizeFinnhubArticles(json),
      };
      return finnhubCache;
    } catch (error) {
      if (finnhubCache) {
        return finnhubCache;
      }
      throw error;
    } finally {
      finnhubInFlight = null;
    }
  })();

  const entry = await finnhubInFlight;
  return { entry, isStale: Date.now() - entry.fetchedAt >= FINNHUB_CACHE_TTL_MS };
}

function parseLimit(raw: unknown, fallback = 6, max = 50): number {
  const parsed = Number.parseInt(String(raw ?? ''), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

export function createApiApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.set('Cache-Control', 'no-store');
    res.json({ status: 'ok', service: 'shrinivesh' });
  });

  app.get('/api/mf/directory', async (req: Request, res: Response) => {
    const q = getQueryString(req.query.q);
    const fundHouse = getQueryString(req.query.fundHouse);
    const assetClass = getQueryString(req.query.assetClass);
    const category = getQueryString(req.query.category);
    const subCategory = getQueryString(req.query.subCategory);
    const plan = getQueryString(req.query.plan);
    const option = getQueryString(req.query.option);
    const sortBy = getQueryString(req.query.sortBy) || 'schemeName';
    const sortDir = getQueryString(req.query.dir) === 'desc' ? 'desc' : 'asc';
    const page = Math.max(1, Number.parseInt(getQueryString(req.query.page) || '1', 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(getQueryString(req.query.pageSize) || '20', 10) || 20));

    try {
      const { entry, isStale } = await fetchAmfiDirectory();
      const qLower = q.toLowerCase();
      const tokens = qLower.split(/\s+/).filter(Boolean);

      let filtered = entry.schemes.filter((s) => {
        if (fundHouse && fundHouse !== 'All' && s.fundHouse !== fundHouse) return false;
        if (assetClass && assetClass !== 'All' && s.assetClass !== assetClass) return false;
        if (category && category !== 'All' && s.schemeCategory !== category) return false;
        if (subCategory && subCategory !== 'All' && s.subCategory !== subCategory) return false;
        if (plan && plan !== 'All' && s.plan !== plan) return false;
        if (option && option !== 'All' && s.option !== option) return false;
        if (tokens.length > 0) {
          const hay = `${s.schemeCode} ${s.fullName} ${s.fundHouse} ${s.schemeCategory} ${s.subCategory}`.toLowerCase();
          for (const t of tokens) {
            if (!hay.includes(t)) return false;
          }
        }
        return true;
      });

      // Dynamic scoped subcategories & categories so filters reflect real combinations
      const scopedCategories = new Set<string>();
      const scopedSubCategories = new Set<string>();
      for (const s of entry.schemes) {
        if (assetClass && assetClass !== 'All' && s.assetClass !== assetClass) continue;
        if (s.schemeCategory) scopedCategories.add(s.schemeCategory);
        if (category && category !== 'All' && s.schemeCategory !== category) continue;
        if (s.subCategory) scopedSubCategories.add(s.subCategory);
      }

      const dir = sortDir === 'desc' ? -1 : 1;
      filtered = [...filtered].sort((a, b) => {
        switch (sortBy) {
          case 'schemeCode':
            return (Number(a.schemeCode) - Number(b.schemeCode)) * dir;
          case 'fundHouse':
            return a.fundHouse.localeCompare(b.fundHouse) * dir;
          case 'latestNav': {
            const av = a.latestNav ?? -1;
            const bv = b.latestNav ?? -1;
            if (av === -1 && bv !== -1) return 1;
            if (bv === -1 && av !== -1) return -1;
            return (av - bv) * dir;
          }
          case 'latestNavDate': {
            const ad = a.latestNavDate ?? '';
            const bd = b.latestNavDate ?? '';
            if (!ad && bd) return 1;
            if (!bd && ad) return -1;
            return ad.localeCompare(bd) * dir;
          }
          case 'schemeName':
          default:
            return a.fullName.localeCompare(b.fullName) * dir;
        }
      });

      const total = filtered.length;
      const maxPage = Math.max(1, Math.ceil(total / pageSize));
      const safePage = Math.min(page, maxPage);
      const start = (safePage - 1) * pageSize;
      const items = filtered.slice(start, start + pageSize);

      res.set('Cache-Control', isStale ? CDN_CACHE.staleFallback : CDN_CACHE.amfiSixHours);
      res.json({
        items,
        total,
        page: safePage,
        pageSize,
        latestDate: entry.latestDate,
        fetchedAt: new Date(entry.fetchedAt).toISOString(),
        isStale,
        droppedRows: entry.droppedRows,
        source: 'AMFI_OFFICIAL',
        facets: {
          fundHouses: entry.fundHouses,
          assetClasses: entry.assetClasses,
          categories: Array.from(scopedCategories).sort((a, b) => a.localeCompare(b)),
          subCategories: Array.from(scopedSubCategories).sort((a, b) => a.localeCompare(b)),
          plans: entry.plans,
          options: entry.options,
        },
      });
    } catch {
      res.status(502).json({
        error: 'Mutual fund directory feed (AMFI NAVAll.txt) is temporarily unavailable. Please retry shortly.',
      });
    }
  });

  app.get('/api/mf/search', async (req: Request, res: Response) => {
    const q = getQueryString(req.query.q);
    const limit = parseLimit(req.query.limit, 10, 30);

    try {
      const { entry, isStale } = await fetchAmfiDirectory();
      if (!q) {
        const featuredCodes = ['140225', '147920', '152136', '105503', '154785', '139529'];
        const featured = featuredCodes
          .map((code) => entry.byCode.get(code))
          .filter((item): item is DirectoryScheme => Boolean(item))
          .slice(0, limit);
        res.set('Cache-Control', isStale ? CDN_CACHE.staleFallback : CDN_CACHE.oneHour);
        res.json({
          items: featured.length > 0 ? featured : entry.schemes.slice(0, limit),
          total: entry.schemes.length,
          latestDate: entry.latestDate,
          fetchedAt: new Date(entry.fetchedAt).toISOString(),
          isStale,
          source: 'AMFI_OFFICIAL',
        });
        return;
      }

      const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
      const scored: { scheme: DirectoryScheme; score: number }[] = [];
      for (const scheme of entry.schemes) {
        const score = scoreSchemeMatch(scheme, q, tokens);
        if (score > 0) {
          scored.push({ scheme, score });
        }
      }
      scored.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.scheme.fullName.localeCompare(b.scheme.fullName);
      });

      res.set('Cache-Control', isStale ? CDN_CACHE.staleFallback : CDN_CACHE.oneHour);
      res.json({
        items: scored.slice(0, limit).map((s) => s.scheme),
        total: scored.length,
        latestDate: entry.latestDate,
        fetchedAt: new Date(entry.fetchedAt).toISOString(),
        isStale,
        source: 'AMFI_OFFICIAL',
      });
    } catch {
      // Graceful fallback to MFapi search endpoint if AMFI NAVAll.txt is unreachable
      if (!q) {
        res.status(502).json({
          items: [],
          total: 0,
          error: 'Mutual fund search service is temporarily unavailable.',
        });
        return;
      }
      try {
        const response = await fetchWithTimeout(
          `${MFAPI_BASE_URL}/mf/search?q=${encodeURIComponent(q)}`,
          { Accept: 'application/json' },
          8000
        );
        if (!response.ok) {
          throw new UpstreamHttpError(`MFapi search HTTP ${response.status}`, response.status);
        }
        const raw = (await response.json()) as unknown;
        const rows = Array.isArray(raw) ? raw : [];
        const items: DirectoryScheme[] = rows
          .slice(0, limit)
          .map((r): DirectoryScheme => {
            const rec = r as { schemeCode?: unknown; schemeName?: unknown };
            const code = String(rec.schemeCode ?? '').trim();
            const name = String(rec.schemeName ?? '').trim();
            const lower = name.toLowerCase();
            const plan: PlanType = lower.includes('direct')
              ? 'Direct'
              : lower.includes('regular')
                ? 'Regular'
                : 'Unknown';
            const option: OptionType = lower.includes('growth')
              ? 'Growth'
              : lower.includes('idcw') || lower.includes('dividend')
                ? 'IDCW'
                : 'Unknown';
            return {
              schemeCode: code,
              schemeName: name,
              fullName: name,
              fundHouse: 'MFapi Lookup',
              schemeType: 'Open Ended Schemes',
              schemeCategory: 'Scheme lookup',
              subCategory: 'Lookup',
              assetClass: 'Other',
              plan,
              option,
              isinGrowth: null,
              isinDivReinvestment: null,
              latestNav: null,
              latestNavDate: null,
              source: 'MFAPI',
            };
          })
          .filter((s) => Boolean(s.schemeCode && s.schemeName));

        res.set('Cache-Control', CDN_CACHE.staleFallback);
        res.json({
          items,
          total: rows.length,
          latestDate: null,
          fetchedAt: new Date().toISOString(),
          isStale: false,
          source: 'MFAPI',
        });
      } catch {
        res.status(502).json({
          items: [],
          total: 0,
          error: 'Mutual fund search service is temporarily unavailable.',
        });
      }
    }
  });

  app.get('/api/mf/list', async (req: Request, res: Response) => {
    const limit = parseLimit(req.query.limit, 25, 100);
    const offset = Math.max(0, Number.parseInt(getQueryString(req.query.offset) || '0', 10) || 0);
    try {
      const response = await fetchWithTimeout(
        `${MFAPI_BASE_URL}/mf?limit=${limit}&offset=${offset}`,
        { Accept: 'application/json' },
        10000
      );
      if (!response.ok) {
        throw new UpstreamHttpError(`MFapi list HTTP ${response.status}`, response.status);
      }
      const data = (await response.json()) as unknown;
      res.set('Cache-Control', CDN_CACHE.amfiSixHours);
      res.json({
        items: Array.isArray(data) ? data : [],
        limit,
        offset,
        source: 'MFAPI',
        fetchedAt: new Date().toISOString(),
      });
    } catch {
      res.status(502).json({
        items: [],
        limit,
        offset,
        error: 'Unable to fetch MFapi scheme list right now.',
      });
    }
  });

  app.get('/api/mf/:schemeCode/latest', async (req: Request, res: Response) => {
    const schemeCode = String(req.params.schemeCode ?? '').trim();
    if (!/^\d{4,8}$/.test(schemeCode)) {
      res.status(400).json({ error: 'Invalid AMFI scheme code format.' });
      return;
    }

    try {
      const [amfiResult, latestResult] = await Promise.allSettled([
        fetchAmfiDirectory(),
        fetchMfapiLatest(schemeCode),
      ]);

      const amfiScheme =
        amfiResult.status === 'fulfilled' ? amfiResult.value.entry.byCode.get(schemeCode) ?? null : null;
      const mfLatest = latestResult.status === 'fulfilled' ? latestResult.value.entry : null;

      if (!amfiScheme && !mfLatest) {
        const err = latestResult.status === 'rejected' ? latestResult.reason : null;
        const status = err instanceof UpstreamHttpError && err.status === 404 ? 404 : 502;
        res.status(status).json({
          error: status === 404 ? 'Scheme not found.' : 'Unable to fetch latest NAV right now.',
        });
        return;
      }

      const useAmfiNav =
        amfiScheme &&
        amfiScheme.latestNav !== null &&
        amfiScheme.latestNavDate &&
        (!mfLatest?.date || amfiScheme.latestNavDate >= mfLatest.date);

      const isStaleResponse =
        (amfiResult.status === 'fulfilled' && amfiResult.value.isStale) ||
        (latestResult.status === 'fulfilled' && latestResult.value.isStale);
      res.set('Cache-Control', isStaleResponse ? CDN_CACHE.staleFallback : CDN_CACHE.latestNavOneHour);
      res.json({
        schemeCode,
        schemeName: amfiScheme?.fullName || mfLatest?.schemeName || `Scheme ${schemeCode}`,
        fundHouse: amfiScheme?.fundHouse || mfLatest?.fundHouse || 'Unknown AMC',
        schemeCategory: amfiScheme?.schemeCategory || mfLatest?.schemeCategory || 'Mutual Fund',
        schemeType: amfiScheme?.schemeType || mfLatest?.schemeType || 'Open Ended Schemes',
        isinGrowth: amfiScheme?.isinGrowth ?? mfLatest?.isinGrowth ?? null,
        isinDivReinvestment: amfiScheme?.isinDivReinvestment ?? mfLatest?.isinDivReinvestment ?? null,
        latestNav: useAmfiNav ? amfiScheme.latestNav : (mfLatest?.nav ?? amfiScheme?.latestNav ?? null),
        latestNavDate: useAmfiNav ? amfiScheme.latestNavDate : (mfLatest?.date ?? amfiScheme?.latestNavDate ?? null),
        source: useAmfiNav ? 'AMFI_OFFICIAL' : 'MFAPI',
        fetchedAt: new Date().toISOString(),
        isStale:
          (amfiResult.status === 'fulfilled' && amfiResult.value.isStale) ||
          (latestResult.status === 'fulfilled' && latestResult.value.isStale),
      });
    } catch {
      res.status(502).json({ error: 'Unable to fetch latest NAV right now.' });
    }
  });

  app.get('/api/mf/:schemeCode', async (req: Request, res: Response) => {
    const schemeCode = String(req.params.schemeCode ?? '').trim();
    if (!/^\d{4,8}$/.test(schemeCode)) {
      res.status(400).json({ error: 'Invalid AMFI scheme code format.' });
      return;
    }

    try {
      const [amfiResult, mfResult] = await Promise.allSettled([
        fetchAmfiDirectory(),
        fetchMfapiDetail(schemeCode),
      ]);

      const amfiDir = amfiResult.status === 'fulfilled' ? amfiResult.value.entry : null;
      const amfiScheme = amfiDir?.byCode.get(schemeCode) ?? null;
      const mfDetail = mfResult.status === 'fulfilled' ? mfResult.value.entry : null;

      if (!amfiScheme && !mfDetail) {
        const err = mfResult.status === 'rejected' ? mfResult.reason : null;
        const status = err instanceof UpstreamHttpError && err.status === 404 ? 404 : 502;
        res.status(status).json({
          error:
            status === 404
              ? `AMFI scheme code "${schemeCode}" was not found.`
              : 'Historical NAV service is temporarily unavailable. Please retry shortly.',
        });
        return;
      }

      const points: NavPoint[] = mfDetail ? [...mfDetail.points] : [];
      if (
        amfiScheme &&
        amfiScheme.latestNav !== null &&
        amfiScheme.latestNavDate &&
        (points.length === 0 || amfiScheme.latestNavDate > points[points.length - 1].date)
      ) {
        points.push({ date: amfiScheme.latestNavDate, nav: amfiScheme.latestNav });
      }

      const latestPoint = points.length > 0 ? points[points.length - 1] : null;
      const inceptionPoint = points.length > 0 ? points[0] : null;

      const resolvedName =
        amfiScheme?.fullName || mfDetail?.meta.schemeName || `Scheme ${schemeCode}`;
      const baseName =
        amfiScheme?.schemeName || mfDetail?.meta.schemeName || resolvedName;
      const fallbackLower = resolvedName.toLowerCase();

      const scheme: DirectoryScheme = amfiScheme
        ? {
            ...amfiScheme,
            isinGrowth: amfiScheme.isinGrowth ?? mfDetail?.meta.isinGrowth ?? null,
            isinDivReinvestment:
              amfiScheme.isinDivReinvestment ?? mfDetail?.meta.isinDivReinvestment ?? null,
            latestNav: latestPoint?.nav ?? amfiScheme.latestNav,
            latestNavDate: latestPoint?.date ?? amfiScheme.latestNavDate,
          }
        : {
            schemeCode,
            schemeName: baseName,
            fullName: resolvedName,
            fundHouse: mfDetail?.meta.fundHouse || 'Unknown AMC',
            schemeType: mfDetail?.meta.schemeType || 'Open Ended Schemes',
            schemeCategory: mfDetail?.meta.schemeCategory || 'Mutual Fund',
            subCategory:
              mfDetail?.meta.schemeCategory.includes(' - ')
                ? mfDetail.meta.schemeCategory.split(' - ').slice(1).join(' - ').trim()
                : mfDetail?.meta.schemeCategory || 'Other',
            assetClass: 'Other',
            plan: fallbackLower.includes('direct')
              ? 'Direct'
              : fallbackLower.includes('regular')
                ? 'Regular'
                : 'Unknown',
            option: fallbackLower.includes('growth')
              ? 'Growth'
              : fallbackLower.includes('idcw') || fallbackLower.includes('dividend')
                ? 'IDCW'
                : 'Unknown',
            isinGrowth: mfDetail?.meta.isinGrowth ?? null,
            isinDivReinvestment: mfDetail?.meta.isinDivReinvestment ?? null,
            latestNav: latestPoint?.nav ?? null,
            latestNavDate: latestPoint?.date ?? null,
            source: 'MFAPI',
          };

      const relatedSchemes = amfiDir ? findRelatedSchemes(scheme, amfiDir.schemes, 6) : [];
      const sources: string[] = [];
      if (amfiScheme) sources.push('AMFI NAVAll.txt');
      if (mfDetail && mfDetail.points.length > 0) sources.push('MFapi.in Historical NAV');

      const isStaleResponse =
        (amfiResult.status === 'fulfilled' && amfiResult.value.isStale) ||
        (mfResult.status === 'fulfilled' && mfResult.value.isStale);
      res.set('Cache-Control', isStaleResponse ? CDN_CACHE.staleFallback : CDN_CACHE.amfiSixHours);
      res.json({
        scheme,
        meta: {
          fundHouse: scheme.fundHouse,
          schemeType: scheme.schemeType,
          schemeCategory: scheme.schemeCategory,
          schemeCode: scheme.schemeCode,
          schemeName: scheme.fullName,
          isinGrowth: scheme.isinGrowth,
          isinDivReinvestment: scheme.isinDivReinvestment,
        },
        points,
        inceptionDate: inceptionPoint?.date ?? null,
        latestDate: latestPoint?.date ?? null,
        fetchedAt: new Date().toISOString(),
        isStale:
          (amfiResult.status === 'fulfilled' && amfiResult.value.isStale) ||
          (mfResult.status === 'fulfilled' && mfResult.value.isStale),
        droppedRows: mfDetail?.droppedRows ?? 0,
        source: sources.join(' + ') || 'MFapi.in',
        relatedSchemes,
      });
    } catch {
      res.status(502).json({
        error: 'Historical NAV service is temporarily unavailable. Please retry shortly.',
      });
    }
  });

  const metricsCache = new Map<
    string,
    { fetchedAt: number; summary: Record<string, unknown> }
  >();

  async function runWithConcurrency<T, R>(
    items: T[],
    limit: number,
    worker: (item: T) => Promise<R>
  ): Promise<R[]> {
    const results: R[] = new Array(items.length);
    let cursor = 0;
    const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (cursor < items.length) {
        const idx = cursor;
        cursor += 1;
        results[idx] = await worker(items[idx]);
      }
    });
    await Promise.all(runners);
    return results;
  }

  async function computeSchemeMetricSummary(
    schemeCode: string,
    amfiByCode: Map<string, DirectoryScheme> | null
  ): Promise<Record<string, unknown>> {
    const now = Date.now();
    const cached = metricsCache.get(schemeCode);
    if (cached && now - cached.fetchedAt < MFAPI_DETAIL_TTL_MS) {
      return cached.summary;
    }

    try {
      const { entry } = await fetchMfapiDetail(schemeCode);
      const pts: NavPoint[] = [...entry.points];
      const amfiScheme = amfiByCode?.get(schemeCode);
      if (
        amfiScheme &&
        amfiScheme.latestNav !== null &&
        amfiScheme.latestNavDate &&
        (pts.length === 0 || amfiScheme.latestNavDate > pts[pts.length - 1].date)
      ) {
        pts.push({ date: amfiScheme.latestNavDate, nav: amfiScheme.latestNav });
      }

      if (pts.length < 2) {
        return {
          schemeCode,
          inceptionDate: pts[0]?.date ?? null,
          latestDate: pts[pts.length - 1]?.date ?? null,
          trackRecordYears: null,
          return1YPct: null,
          cagr3YPct: null,
          cagr5YPct: null,
          cagr10YPct: null,
          volatilityPct: null,
          maxDrawdownPct: null,
          consistency3YPosPct: null,
          observationCount: pts.length,
          status: 'unavailable',
        };
      }

      const trailing = new Map(calculateTrailingReturns(pts).map((row) => [row.period, row]));
      const risk = calculateNavRiskMetrics(pts);
      const rolling3 = calculateRollingReturns(pts, 3);
      const spanDays = diffDaysIso(pts[0].date, pts[pts.length - 1].date);

      const summary = {
        schemeCode,
        inceptionDate: pts[0].date,
        latestDate: pts[pts.length - 1].date,
        trackRecordYears: Number((spanDays / 365.25).toFixed(2)),
        return1YPct: trailing.get('1Y')?.cagrPct ?? trailing.get('1Y')?.absoluteReturnPct ?? null,
        cagr3YPct: trailing.get('3Y')?.cagrPct ?? null,
        cagr5YPct: trailing.get('5Y')?.cagrPct ?? null,
        cagr10YPct: trailing.get('10Y')?.cagrPct ?? null,
        volatilityPct: risk.annualizedVolatilityPct,
        maxDrawdownPct: risk.maxDrawdownPct,
        consistency3YPosPct: rolling3?.positivePct ?? null,
        observationCount: pts.length,
        status: 'ok',
      };
      setBoundedCache(metricsCache, schemeCode, { fetchedAt: Date.now(), summary }, 2500);
      return summary;
    } catch {
      return {
        schemeCode,
        inceptionDate: null,
        latestDate: null,
        trackRecordYears: null,
        return1YPct: null,
        cagr3YPct: null,
        cagr5YPct: null,
        cagr10YPct: null,
        volatilityPct: null,
        maxDrawdownPct: null,
        consistency3YPosPct: null,
        observationCount: 0,
        status: 'unavailable',
      };
    }
  }

  app.post('/api/mf/metrics', async (req: Request, res: Response) => {
    const rawCodes = (req.body as { schemeCodes?: unknown })?.schemeCodes;
    if (!Array.isArray(rawCodes) || rawCodes.length === 0) {
      res.status(400).json({ error: 'Provide a non-empty array of AMFI schemeCodes.' });
      return;
    }

    const validCodes = Array.from(
      new Set(
        rawCodes
          .map((c) => String(c ?? '').trim())
          .filter((c) => /^\d{4,8}$/.test(c))
      )
    ).slice(0, 20);

    if (validCodes.length === 0) {
      res.status(400).json({ error: 'No valid AMFI scheme codes provided.' });
      return;
    }

    const amfiResult = await fetchAmfiDirectory().catch(() => null);
    const amfiByCode = amfiResult?.entry.byCode ?? null;
    const metrics: Record<string, Record<string, unknown>> = {};

    await runWithConcurrency(validCodes, 8, async (schemeCode) => {
      metrics[schemeCode] = await computeSchemeMetricSummary(schemeCode, amfiByCode);
    });

    res.set('Cache-Control', 'no-store');
    res.json({
      metrics,
      fetchedAt: new Date().toISOString(),
    });
  });

  // -------------------------------------------------------------------------
  // Fund House View — Live AMC Directory, Detail & Cross-AMC Peer Quartiles
  // -------------------------------------------------------------------------

  const PEER_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
  const PEER_PARTIAL_TTL_MS = 15 * 1000; // 15s when no schemes could be ranked yet
  const ESTABLISHED_AMC_ORDER = [
    'hdfc',
    'icici-prudential',
    'sbi',
    'nippon-india',
    'kotak-mahindra',
    'axis',
    'uti',
    'aditya-birla-sun-life',
    'mirae-asset',
    'dsp',
    'tata',
    'bandhan',
    'franklin-templeton',
    'canara-robeco',
    'invesco',
    'sundaram',
    'hsbc',
    'edelweiss',
    'parag-parikh',
    'ppfas',
    'quant',
    'motilal-oswal',
    'pgim-india',
    'baroda-bnp-paribas',
    'mahindra-manulife',
  ];

  const fundHousePeerCache = new Map<string, { fetchedAt: number; ttlMs: number; payload: unknown }>();
  const fundHousePeerInFlight = new Map<string, Promise<unknown>>();

  app.get('/api/fund-houses', async (req: Request, res: Response) => {
    const includeClosedEnded = String(req.query.includeClosedEnded ?? '') === '1';
    try {
      const { entry, isStale } = await fetchAmfiDirectory();
      const result = buildFundHouseDirectory(entry.schemes, {
        verifiedWebsites: getVerifiedAmcSlugs(),
        latestDate: entry.latestDate,
        isStale,
        includeClosedEnded,
      });
      res.set('Cache-Control', isStale ? CDN_CACHE.staleFallback : CDN_CACHE.amfiSixHours);
      res.json(result);
    } catch (error) {
      console.error('Error building fund house directory:', error);
      res.status(503).json({
        error: 'Unable to load the live AMFI fund house directory right now. Please try again shortly.',
      });
    }
  });

  app.get('/api/fund-houses/:amcSlug', async (req: Request, res: Response) => {
    const rawSlug = String(req.params.amcSlug ?? '').trim().toLowerCase();
    const includeClosedEnded = String(req.query.includeClosedEnded ?? '') === '1';
    if (!/^[a-z0-9-]+$/.test(rawSlug)) {
      res.status(400).json({ error: 'Invalid fund house identifier.' });
      return;
    }

    try {
      const { entry, isStale } = await fetchAmfiDirectory();
      const detail = buildFundHouseDetail(rawSlug, entry.schemes, {
        officialLinks: getVerifiedAmcOfficialLinks(rawSlug),
        latestDate: entry.latestDate,
        isStale,
        includeClosedEnded,
      });
      if (!detail) {
        res.status(404).json({ error: `Fund house "${rawSlug}" was not found in the AMFI directory.` });
        return;
      }
      res.set('Cache-Control', isStale ? CDN_CACHE.staleFallback : CDN_CACHE.amfiSixHours);
      res.json(detail);
    } catch (error) {
      console.error(`Error building fund house detail for ${rawSlug}:`, error);
      res.status(503).json({
        error: 'Unable to load fund house details right now. Please try again shortly.',
      });
    }
  });

  app.get('/api/fund-houses/:amcSlug/peers', async (req: Request, res: Response) => {
    const rawSlug = String(req.params.amcSlug ?? '').trim().toLowerCase();
    const plan: 'Direct' | 'Regular' = String(req.query.plan ?? 'Direct') === 'Regular' ? 'Regular' : 'Direct';
    if (!/^[a-z0-9-]+$/.test(rawSlug)) {
      res.status(400).json({ error: 'Invalid fund house identifier.' });
      return;
    }

    const cacheKey = `${rawSlug}:${plan}`;
    const cached = fundHousePeerCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < cached.ttlMs) {
      const cp = cached.payload as { periods?: Array<{ totalRanked?: number }> } | null;
      const cachedHasRanked = (cp?.periods ?? []).some((item) => (item.totalRanked ?? 0) > 0);
      res.set('Cache-Control', cachedHasRanked ? CDN_CACHE.oneHour : 'no-store');
      res.json(cached.payload);
      return;
    }

    try {
      let pending = fundHousePeerInFlight.get(cacheKey);
      if (!pending) {
        pending = (async () => {
          const { entry } = await fetchAmfiDirectory();
          const openEnded = entry.schemes.filter((s) => isOpenEndedScheme(s));

          // Group all open-ended schemes by AMC
          const byAmc = new Map<string, DirectoryScheme[]>();
          for (const s of openEnded) {
            const amc = s.fundHouse?.trim();
            if (!amc || amc === 'Unknown AMC') continue;
            let list = byAmc.get(amc);
            if (!list) {
              list = [];
              byAmc.set(amc, list);
            }
            list.push(s);
          }

          // Collect target AMC's active (non-Index/ETF) families and sub-categories by priority
          const targetAmcSchemes = openEnded.filter((s) => slugifyAmcName(s.fundHouse) === rawSlug);
          if (targetAmcSchemes.length === 0) {
            return null;
          }

          const targetFamilies = groupSchemesIntoFamilies(targetAmcSchemes).filter(
            (f) => f.category !== 'Index & ETF'
          );
          const categoryPriority: Record<string, number> = {
            Equity: 0,
            Hybrid: 1,
            Debt: 2,
            'Gold & Silver': 3,
            'Solution-oriented': 4,
            SIF: 5,
            Other: 6,
          };

          const targetSubCatPriority = new Map<string, number>();
          for (const f of targetFamilies) {
            const p = categoryPriority[f.category] ?? 9;
            const prev = targetSubCatPriority.get(f.subCategory);
            if (prev === undefined || p < prev) {
              targetSubCatPriority.set(f.subCategory, p);
            }
          }

          // Build per-sub-category peer candidate buckets across ALL established AMCs
          const candidatesBySubCat = new Map<string, Array<{ code: string; amcSlug: string; rank: number; cached: boolean }>>();
          const alreadyCachedCodes = new Set<string>();

          const amcRank = (slug: string) => {
            const idx = ESTABLISHED_AMC_ORDER.indexOf(slug);
            return idx === -1 ? 999 : idx;
          };

          const now = Date.now();
          for (const [amcName, amcSchemes] of byAmc.entries()) {
            const slug = slugifyAmcName(amcName);
            const fams = groupSchemesIntoFamilies(amcSchemes);
            const seenInSubCat = new Set<string>();
            for (const f of fams) {
              if (f.category === 'Index & ETF') continue;
              if (!targetSubCatPriority.has(f.subCategory)) continue;
              const code = getPlanSchemeCode(f, plan);
              if (!code) continue;

              const cachedEntry = metricsCache.get(code);
              const isCached = Boolean(cachedEntry && now - cachedEntry.fetchedAt < MFAPI_DETAIL_TTL_MS);
              if (isCached) {
                alreadyCachedCodes.add(code);
              }
              if (slug === rawSlug) {
                continue;
              }

              // Prefer at most 1 scheme per external AMC per sub-category for unbiased peer diversity
              const dedupeKey = `${slug}::${f.subCategory}`;
              if (seenInSubCat.has(dedupeKey)) continue;
              seenInSubCat.add(dedupeKey);

              let list = candidatesBySubCat.get(f.subCategory);
              if (!list) {
                list = [];
                candidatesBySubCat.set(f.subCategory, list);
              }
              list.push({ code, amcSlug: slug, rank: amcRank(slug), cached: isCached });
            }
          }

          // Stratified Equity-first selection: target 6 external peers per sub-category (plus AMC's own funds)
          // while staying comfortably inside api.mfapi.in's burst rate limit (~65 req/window).
          const TARGET_EXTERNAL_PER_SUBCAT = 6;
          const MAX_COLD_FETCHES = 46;
          const coldToFetch: string[] = [];
          const coldSet = new Set<string>();

          const addCold = (code: string) => {
            if (alreadyCachedCodes.has(code) || coldSet.has(code) || coldToFetch.length >= MAX_COLD_FETCHES) {
              return;
            }
            coldSet.add(code);
            coldToFetch.push(code);
          };

          const sortedSubCats = Array.from(targetSubCatPriority.entries()).sort((a, b) => a[1] - b[1]);

          // Pass 1: pull target AMC's own Equity schemes that aren't cached yet
          for (const f of [...targetFamilies].sort((a, b) => (categoryPriority[a.category] ?? 9) - (categoryPriority[b.category] ?? 9))) {
            const code = getPlanSchemeCode(f, plan);
            if (code && f.category === 'Equity') addCold(code);
          }

          // Pass 2: round-robin external peers per sub-category (Equity first, then Hybrid, then Debt)
          for (let round = 0; round < TARGET_EXTERNAL_PER_SUBCAT; round += 1) {
            if (coldToFetch.length >= MAX_COLD_FETCHES) break;
            for (const [subCat] of sortedSubCats) {
              if (coldToFetch.length >= MAX_COLD_FETCHES) break;
              const list = candidatesBySubCat.get(subCat);
              if (!list || list.length === 0) continue;
              // Sort once: cached first, then established AMCs first
              if (round === 0) {
                list.sort((a, b) => {
                  if (a.cached !== b.cached) return a.cached ? -1 : 1;
                  return a.rank - b.rank || a.amcSlug.localeCompare(b.amcSlug);
                });
              }
              const cachedCount = list.filter((x) => x.cached).length;
              const pick = list.filter((x) => !x.cached)[round - cachedCount] ?? list.filter((x) => !x.cached)[0];
              if (pick && round + 1 > cachedCount) {
                addCold(pick.code);
              }
            }
          }

          // Populate metricsMap instantly with ALL already-cached schemes across all AMCs
          const metricsMap: Record<string, { cagr3YPct: number | null; cagr5YPct: number | null }> = {};
          const ingest = (code: string, m: Record<string, unknown>) => {
            if (m.status === 'ok') {
              metricsMap[code] = {
                cagr3YPct: typeof m.cagr3YPct === 'number' ? m.cagr3YPct : null,
                cagr5YPct: typeof m.cagr5YPct === 'number' ? m.cagr5YPct : null,
              };
            }
          };

          for (const code of alreadyCachedCodes) {
            const cachedEntry = metricsCache.get(code);
            if (cachedEntry) ingest(code, cachedEntry.summary);
          }

          // Fetch selected cold peers politely at concurrency 4 to avoid tripping MFapi HTTP 429
          if (coldToFetch.length > 0) {
            await runWithConcurrency(coldToFetch, 4, async (code) => {
              const m = await computeSchemeMetricSummary(code, entry.byCode);
              ingest(code, m);
            });
          }

          const { periods, bySchemeCode } = computeCrossAmcPeerStats(
            rawSlug,
            openEnded,
            metricsMap,
            plan
          );

          const totalRanked3Y = periods.find((p) => p.period === '3Y')?.totalRanked ?? 0;
          const totalRanked5Y = periods.find((p) => p.period === '5Y')?.totalRanked ?? 0;
          const evaluated = Object.keys(metricsMap).length;
          const totalUniverse = alreadyCachedCodes.size + coldToFetch.length;

          const payload = {
            amcSlug: rawSlug,
            plan,
            periods,
            bySchemeCode,
            evaluatedPeers: evaluated,
            totalPeers: Math.max(evaluated, totalUniverse),
            computedAt: new Date().toISOString(),
            source: 'Live cross-AMC MFapi trailing NAV CAGR (stratified open-ended active peer cohort)',
          };

          const ttlMs = totalRanked3Y > 0 || totalRanked5Y > 0 ? PEER_CACHE_TTL_MS : PEER_PARTIAL_TTL_MS;
          setBoundedCache(fundHousePeerCache, cacheKey, { fetchedAt: Date.now(), ttlMs, payload }, 120);
          return payload;
        })().finally(() => {
          fundHousePeerInFlight.delete(cacheKey);
        });
        fundHousePeerInFlight.set(cacheKey, pending);
      }

      const payload = await pending;
      if (!payload) {
        res.status(404).json({ error: `Fund house "${rawSlug}" was not found.` });
        return;
      }
      const p = payload as { periods?: Array<{ totalRanked?: number }> };
      const hasRanked = (p.periods ?? []).some((item) => (item.totalRanked ?? 0) > 0);
      res.set('Cache-Control', hasRanked ? CDN_CACHE.oneHour : 'no-store');
      res.json(payload);
    } catch (error) {
      console.error(`Error computing peer quartiles for ${rawSlug} (${plan}):`, error);
      res.status(503).json({
        error: 'Unable to compute live cross-AMC category peer quartiles right now.',
      });
    }
  });

  // -------------------------------------------------------------------------
  // Official Data Sources Registry
  // -------------------------------------------------------------------------

  app.get('/api/data/sources', (_req: Request, res: Response) => {
    const finnhubKey = (process.env.FINNHUB_API_KEY ?? '').trim();
    const hasFinnhub = Boolean(finnhubKey && finnhubKey !== 'MY_FINNHUB_API_KEY');

    const sources = [
      {
        id: 'amfi_navall',
        name: 'AMFI Official NAVAll.txt',
        tier: 'AMFI_OFFICIAL',
        baseUrl: 'https://www.amfiindia.com/spages/NAVAll.txt',
        verificationStatus: 'live_verified',
        refreshCadence: 'Daily (6h server cache TTL)',
        capabilities: [
          'Complete scheme directory (Direct & Regular, Growth & IDCW)',
          'AMFI scheme codes & ISINs (Growth / Reinvestment)',
          'Fund house & SEBI category taxonomy',
          'Latest published daily NAV & NAV date',
        ],
        missingCapabilities: [
          'Historical daily NAV series',
          'AUM, TER (expense ratio), fund managers, benchmark TRI',
        ],
        termsAndRobotsNote:
          'Public daily download published by AMFI India. Cached server-side for 6h with request coalescing.',
        lastSyncedAt: amfiCache ? new Date(amfiCache.fetchedAt).toISOString() : null,
        latestDataDate: amfiCache?.latestDate ?? null,
        freshness: computeFreshness(amfiCache?.latestDate ?? null, { freshDays: 5, agingDays: 10 }),
        recordCount: amfiCache?.schemes.length ?? null,
        attributionText: 'Association of Mutual Funds in India (AMFI)',
      },
      {
        id: 'mfapi',
        name: 'MFapi.in Historical NAV API',
        tier: 'MFAPI',
        baseUrl: 'https://www.mfapi.in/docs/',
        verificationStatus: 'live_verified',
        refreshCadence: 'Daily (6h LRU cache matching Cache-Control)',
        capabilities: [
          'Historical daily NAV series (/mf/{code})',
          'Scheme search fallback & latest NAV (/mf/{code}/latest)',
          'NAV-derived trailing returns, CAGR, rolling returns, SIP/SWP backtests, volatility & drawdown',
        ],
        missingCapabilities: [
          'AUM, TER, fund manager tenure, SEBI riskometer & benchmark TRI',
        ],
        termsAndRobotsNote:
          'Public free API (6h max-age header respected). Bounded LRU cache prevents unnecessary upstream polling.',
        lastSyncedAt: null,
        latestDataDate: null,
        freshness: 'unknown',
        recordCount: mfapiDetailCache.size,
        attributionText: 'MFapi.in',
      },

      {
        id: 'amfi_portal',
        name: 'AMFI Research & Data Portal',
        tier: 'AMFI_OFFICIAL',
        baseUrl: 'https://www.amfiindia.com/research-information/amfi-data',
        verificationStatus: 'partial_portal',
        refreshCadence: 'Monthly / Quarterly (official downloads)',
        capabilities: [
          'Monthly & quarterly AUM/AAUM industry reports',
          'Scheme classification & TER disclosure links',
          'Gateway index to AMC monthly portfolio disclosure portals',
        ],
        missingCapabilities: [
          'No stable unified public JSON API for scheme-level metadata',
          'Client-rendered SPA links change frequently across releases',
        ],
        termsAndRobotsNote:
          'Respect portal terms and robots policies; ShriNivesh uses AMFI NAVAll.txt directly for live scheme directory data.',
        lastSyncedAt: null,
        latestDataDate: null,
        freshness: 'unknown',
        recordCount: null,
        attributionText: 'AMFI Research & Information',
      },
      {
        id: 'vr_rss',
        name: 'Value Research Online RSS',
        tier: 'RSS_NEWS',
        baseUrl: 'https://www.valueresearchonline.com/rss',
        verificationStatus: 'live_verified',
        refreshCadence: '30m server cache TTL',
        capabilities: [
          'Indian mutual fund updates & fund house announcements',
          'Broader market commentary & IPO analysis',
          'Publication timestamps, categories & publisher attribution',
        ],
        missingCapabilities: ['Full article bodies are never copied or hosted locally; outbound links only'],
        termsAndRobotsNote:
          'Server-proxied XML feed displaying headlines, brief excerpts, publisher attribution, and direct outbound links.',
        lastSyncedAt: rssCache ? new Date(rssCache.fetchedAt).toISOString() : null,
        latestDataDate: rssCache ? new Date(rssCache.fetchedAt).toISOString().slice(0, 10) : null,
        freshness: rssCache ? 'fresh' : 'unknown',
        recordCount: rssCache
          ? rssCache.mutualFundArticles.length + rssCache.marketArticles.length
          : null,
        attributionText: 'Value Research Online',
      },
      {
        id: 'finnhub',
        name: 'Finnhub Market News API',
        tier: 'API_NEWS',
        baseUrl: 'https://finnhub.io/docs/api/market-news',
        verificationStatus: hasFinnhub ? 'live_verified' : 'optional_key',
        refreshCadence: '15m server cache TTL',
        capabilities: ['General financial & global market headlines (server-keyed proxy)'],
        missingCapabilities: ['Free tier leans toward global/US headlines; Indian coverage supplemented via Value Research RSS'],
        termsAndRobotsNote: 'Authenticated server-side only. Private API keys are never exposed in frontend bundles.',
        lastSyncedAt: finnhubCache ? new Date(finnhubCache.fetchedAt).toISOString() : null,
        latestDataDate: finnhubCache ? new Date(finnhubCache.fetchedAt).toISOString().slice(0, 10) : null,
        freshness: finnhubCache ? 'fresh' : 'unknown',
        recordCount: finnhubCache?.articles.length ?? null,
        attributionText: 'Finnhub',
      },
    ];

    res.set('Cache-Control', CDN_CACHE.dataSourcesFifteenMinutes);
    res.json({ sources, generatedAt: new Date().toISOString() });
  });


  app.get('/api/news/mutual-funds', async (req: Request, res: Response) => {
    const limit = parseLimit(req.query.limit, 12, 50);
    try {
      const { entry, isStale } = await fetchValueResearchFeed();
      const all = deduplicateAndSortArticles(entry.mutualFundArticles);
      const facets = extractNewsFacets(all);
      res.set('Cache-Control', isStale ? CDN_CACHE.staleFallback : CDN_CACHE.rssThirtyMinutes);
      res.json({
        articles: all.slice(0, limit),
        total: all.length,
        categories: facets.categories,
        publishers: facets.publishers,
        provider: 'Value Research RSS',
        configured: true,
        isStale,
        fetchedAt: new Date(entry.fetchedAt).toISOString(),
      });
    } catch {
      res.status(502).json({
        articles: [],
        total: 0,
        categories: [],
        publishers: [],
        provider: 'Value Research RSS',
        configured: true,
        isStale: false,
        fetchedAt: null,
        error: 'Mutual fund news feed is temporarily unavailable.',
      });
    }
  });

  app.get('/api/news/financial', async (req: Request, res: Response) => {
    const limit = parseLimit(req.query.limit, 12, 50);
    const finnhubKey = (process.env.FINNHUB_API_KEY ?? '').trim();
    const hasFinnhubKey = Boolean(finnhubKey && finnhubKey !== 'MY_FINNHUB_API_KEY');

    if (hasFinnhubKey) {
      try {
        const { entry: fh, isStale } = await fetchFinnhubFeed(finnhubKey);
        if (fh.articles.length > 0) {
          const all = deduplicateAndSortArticles(fh.articles);
          const facets = extractNewsFacets(all);
          res.set('Cache-Control', isStale ? CDN_CACHE.staleFallback : CDN_CACHE.rssThirtyMinutes);
          res.json({
            articles: all.slice(0, limit),
            total: all.length,
            categories: facets.categories,
            publishers: facets.publishers,
            provider: 'Finnhub Market News',
            configured: true,
            isStale,
            fetchedAt: new Date(fh.fetchedAt).toISOString(),
          });
          return;
        }
      } catch {
        // Fall through to cached Value Research broader market stream below.
      }
    }

    try {
      const { entry, isStale } = await fetchValueResearchFeed();
      const all = deduplicateAndSortArticles(entry.marketArticles);
      const facets = extractNewsFacets(all);
      res.set('Cache-Control', isStale ? CDN_CACHE.staleFallback : CDN_CACHE.rssThirtyMinutes);
      res.json({
        articles: all.slice(0, limit),
        total: all.length,
        categories: facets.categories,
        publishers: facets.publishers,
        provider: 'Value Research (Market Commentary)',
        configured: hasFinnhubKey,
        isStale,
        fetchedAt: new Date(entry.fetchedAt).toISOString(),
        notice: hasFinnhubKey
          ? 'External market wire is temporarily unreachable; showing live broader-market commentary from Value Research RSS.'
          : 'Showing live Indian broader-market commentary sourced from Value Research RSS.',
      });
    } catch {
      res.status(502).json({
        articles: [],
        total: 0,
        categories: [],
        publishers: [],
        provider: 'Market News',
        configured: hasFinnhubKey,
        isStale: false,
        fetchedAt: null,
        error: 'Market news feed is temporarily unavailable.',
      });
    }
  });

  app.get('/api/news/all', async (req: Request, res: Response) => {
    const limit = parseLimit(req.query.limit, 30, 50);
    const finnhubKey = (process.env.FINNHUB_API_KEY ?? '').trim();
    const hasFinnhubKey = Boolean(finnhubKey && finnhubKey !== 'MY_FINNHUB_API_KEY');

    const [vrResult, fhResult] = await Promise.allSettled([
      fetchValueResearchFeed(),
      hasFinnhubKey ? fetchFinnhubFeed(finnhubKey) : Promise.reject(new Error('not configured')),
    ]);

    if (vrResult.status === 'rejected' && fhResult.status === 'rejected') {
      res.status(502).json({
        articles: [],
        total: 0,
        categories: [],
        publishers: [],
        provider: 'News Aggregator',
        configured: hasFinnhubKey,
        isStale: false,
        fetchedAt: null,
        error: 'All upstream news feeds are temporarily unavailable.',
      });
      return;
    }

    const pool: ParsedNewsArticle[] = [];
    let isStale = false;
    let latestFetchMs = 0;
    const providers: string[] = [];

    if (fhResult.status === 'fulfilled' && fhResult.value.entry.articles.length > 0) {
      pool.push(...fhResult.value.entry.articles);
      providers.push('Finnhub Market News');
      isStale = isStale || fhResult.value.isStale;
      latestFetchMs = Math.max(latestFetchMs, fhResult.value.entry.fetchedAt);
    }

    if (vrResult.status === 'fulfilled') {
      pool.push(...vrResult.value.entry.mutualFundArticles);
      // Include Value Research broader market items when Finnhub is absent or to enrich Indian market coverage
      pool.push(...vrResult.value.entry.marketArticles);
      providers.push('Value Research RSS');
      isStale = isStale || vrResult.value.isStale;
      latestFetchMs = Math.max(latestFetchMs, vrResult.value.entry.fetchedAt);
    }

    const combined = deduplicateAndSortArticles(pool);
    const facets = extractNewsFacets(combined);

    res.set('Cache-Control', isStale ? CDN_CACHE.staleFallback : CDN_CACHE.rssThirtyMinutes);
    res.json({
      articles: combined.slice(0, limit),
      total: combined.length,
      categories: facets.categories,
      publishers: facets.publishers,
      provider: providers.join(' & ') || 'Newsroom',
      configured: hasFinnhubKey,
      isStale,
      fetchedAt: latestFetchMs > 0 ? new Date(latestFetchMs).toISOString() : null,
      notice: hasFinnhubKey
        ? undefined
        : 'Showing live Indian mutual fund and market coverage from Value Research RSS.',
    });
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = getRequestOrigin(req);
    const today = new Date().toISOString().slice(0, 10);

    const paths = [
      '/',
      '/mutual-funds',
      '/research',
      '/research/compare',
      '/research/screener',
      '/research/sip-backtest',
      '/research/rolling-returns',
      '/research/swp-backtest',
      '/research/crash-recovery',
      '/research/point-to-point',
      '/research/performance',
      '/calculators',
      '/calculators/wealth-calculator',
      '/calculators/swp',
      '/calculators/emi',
      '/calculators/life-cover',
      '/calculators/cagr-xirr',
      '/calculators/npv',
      '/calculators/goal-planner',
      '/calculators/retirement-stress-test',
      '/calculators/swp-sustainability',
      '/calculators/asset-allocation',
      '/calculators/rebalancing',
      '/calculators/tax-estimator',
      '/portfolio-xray',
      '/data-sources',
      '/news',
      '/news/financial',
      '/news/mutual-funds',
      '/about',
      '/how-we-work',
      '/invest',
      '/contact',
      '/disclosures',
      '/privacy-policy',
      '/terms',
    ];

    const urlsXml = paths
      .map((p) => {
        const priority = p === '/' ? '1.0' : p.startsWith('/news') || p === '/mutual-funds' ? '0.9' : '0.7';
        return `  <url>\n    <loc>${origin}${p}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${priority}</priority>\n  </url>`;
      })
      .join('\n');

    res.set('Cache-Control', CDN_CACHE.staticDaily);
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>`
    );
  });

  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = getRequestOrigin(req);
    res.set('Cache-Control', CDN_CACHE.staticDaily);
    res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  });

  return app;
}
