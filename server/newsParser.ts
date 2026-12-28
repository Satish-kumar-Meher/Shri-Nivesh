export interface ParsedNewsArticle {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  category: string;
  publishedAt: string | null;
  imageUrl: string | null;
  feedType: 'financial' | 'mutual-fund';
}

const MUTUAL_FUND_CATEGORIES = new Set([
  'fund news',
  'fundwire',
  'the fund house',
  'the index investor',
  'mutual funds',
  'mutual fund',
  'etf',
  'sip',
]);

const ENTITY_MAP: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&#x27;': "'",
  '&#x2F;': '/',
  '&rsquo;': '\u2019',
  '&lsquo;': '\u2018',
  '&rdquo;': '\u201d',
  '&ldquo;': '\u201c',
  '&ndash;': '\u2013',
  '&mdash;': '\u2014',
  '&hellip;': '\u2026',
  '&rupee;': '₹',
  '&#8377;': '₹',
};

const TRACKING_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'ref',
  'fbclid',
  'gclid',
];

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_match, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&[a-zA-Z0-9#]+;/g, (entity) => ENTITY_MAP[entity] ?? entity);
}

export function stripHtmlToText(input: string): string {
  const decoded = decodeHtmlEntities(input);
  const stripped = decoded
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(stripped)
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = decodeHtmlEntities(raw).trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Strips common tracking query params, fragments, and trailing slashes
 * so duplicate syndicated articles map to a single canonical key.
 */
export function canonicalizeArticleUrl(raw: string): string {
  try {
    const parsed = new URL(raw.trim());
    parsed.hash = '';
    for (const key of TRACKING_PARAMS) {
      parsed.searchParams.delete(key);
    }
    parsed.hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const normalizedPath = parsed.pathname.replace(/\/+$/, '') || '/';
    parsed.pathname = normalizedPath;
    return parsed.toString();
  } catch {
    return raw.trim().toLowerCase();
  }
}

function normalizeHeadlineKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function richnessScore(article: ParsedNewsArticle): number {
  let score = 0;
  if (article.imageUrl) score += 3;
  if (article.publishedAt) score += 2;
  if (article.summary.length > 40) score += 2;
  if (article.summary.length > 100) score += 1;
  return score;
}

/**
 * Deduplicates articles by canonical URL and normalized headline, keeping
 * the richest record, then sorts strictly by publication timestamp descending.
 * Articles without a valid publication timestamp always sort after dated items
 * (we never substitute fetch time for a missing publication date).
 */
export function deduplicateAndSortArticles(
  articles: ParsedNewsArticle[],
  sort: 'newest' | 'oldest' = 'newest'
): ParsedNewsArticle[] {
  const byUrl = new Map<string, ParsedNewsArticle>();
  const byHeadline = new Map<string, string>();

  for (const item of articles) {
    const urlKey = canonicalizeArticleUrl(item.url);
    const titleKey = normalizeHeadlineKey(item.title);
    const existingUrlKey = byUrl.has(urlKey)
      ? urlKey
      : titleKey.length >= 16
        ? byHeadline.get(titleKey)
        : undefined;

    if (!existingUrlKey) {
      byUrl.set(urlKey, item);
      if (titleKey.length >= 16) {
        byHeadline.set(titleKey, urlKey);
      }
      continue;
    }

    const current = byUrl.get(existingUrlKey);
    if (current && richnessScore(item) > richnessScore(current)) {
      byUrl.set(existingUrlKey, item);
    }
  }

  return Array.from(byUrl.values()).sort((a, b) => {
    const tA = a.publishedAt ? Date.parse(a.publishedAt) : Number.NaN;
    const tB = b.publishedAt ? Date.parse(b.publishedAt) : Number.NaN;
    const validA = Number.isFinite(tA);
    const validB = Number.isFinite(tB);

    if (!validA && !validB) return a.title.localeCompare(b.title);
    if (!validA) return 1;
    if (!validB) return -1;
    return sort === 'oldest' ? tA - tB : tB - tA;
  });
}

export function extractNewsFacets(articles: ParsedNewsArticle[]): {
  categories: string[];
  publishers: string[];
} {
  const categories = new Set<string>();
  const publishers = new Set<string>();
  for (const item of articles) {
    if (item.category.trim()) categories.add(item.category.trim());
    if (item.source.trim()) publishers.add(item.source.trim());
  }
  return {
    categories: Array.from(categories).sort((a, b) => a.localeCompare(b)),
    publishers: Array.from(publishers).sort((a, b) => a.localeCompare(b)),
  };
}

function extractTagContent(block: string, tagName: string): string {
  const pattern = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = pattern.exec(block);
  return match?.[1] ?? '';
}

function extractImageUrl(itemXml: string, decodedDescription: string): string | null {
  const mediaMatch = /<media:(?:content|thumbnail)[^>]*url=["']([^"']+)["']/i.exec(itemXml);
  if (mediaMatch?.[1]) {
    return sanitizeHttpUrl(mediaMatch[1]);
  }
  const enclosureMatch = /<enclosure[^>]*type=["']image\/[^"']*["'][^>]*url=["']([^"']+)["']/i.exec(itemXml);
  if (enclosureMatch?.[1]) {
    return sanitizeHttpUrl(enclosureMatch[1]);
  }
  const enclosureUrlFirst = /<enclosure[^>]*url=["']([^"']+)["'][^>]*type=["']image\/[^"']*["']/i.exec(itemXml);
  if (enclosureUrlFirst?.[1]) {
    return sanitizeHttpUrl(enclosureUrlFirst[1]);
  }
  const imgMatch = /<img[^>]*src=["']([^"']+)["']/i.exec(decodedDescription);
  if (imgMatch?.[1]) {
    return sanitizeHttpUrl(imgMatch[1]);
  }
  return null;
}

function normalizePubDate(raw: string): string | null {
  const cleaned = stripHtmlToText(raw);
  if (!cleaned) return null;
  const parsed = Date.parse(cleaned);
  if (!Number.isFinite(parsed)) return null;
  // Guard against obviously broken epoch dates
  if (parsed < Date.UTC(1990, 0, 1)) return null;
  return new Date(parsed).toISOString();
}

function stableId(prefix: string, seed: string, index: number): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return `${prefix}-${Math.abs(hash).toString(36)}-${index}`;
}

export function isMutualFundRssCategory(category: string): boolean {
  return MUTUAL_FUND_CATEGORIES.has(category.trim().toLowerCase());
}

/**
 * Parses an RSS 2.0 XML payload into sanitized, deduplicated, timestamp-sorted
 * news articles. Never executes markup or returns unsafe non-http(s) URLs.
 */
export function parseValueResearchRss(xml: string): {
  mutualFundArticles: ParsedNewsArticle[];
  marketArticles: ParsedNewsArticle[];
} {
  const itemPattern = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  const mutualFundArticles: ParsedNewsArticle[] = [];
  const marketArticles: ParsedNewsArticle[] = [];

  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = itemPattern.exec(xml)) !== null) {
    const block = match[1] ?? '';
    const title = stripHtmlToText(extractTagContent(block, 'title'));
    const link = sanitizeHttpUrl(extractTagContent(block, 'link'));
    if (!title || !link) continue;

    const rawDescription = extractTagContent(block, 'description');
    const decodedDescription = decodeHtmlEntities(rawDescription);
    const summaryRaw = stripHtmlToText(rawDescription);
    const summary = summaryRaw.length > 260 ? `${summaryRaw.slice(0, 257).trimEnd()}...` : summaryRaw;

    const rawCategory = stripHtmlToText(extractTagContent(block, 'category'));
    const category = rawCategory || 'Mutual Funds';
    const imageUrl = extractImageUrl(block, decodedDescription);
    const publishedAt = normalizePubDate(extractTagContent(block, 'pubDate'));

    const isMf = isMutualFundRssCategory(category);
    const article: ParsedNewsArticle = {
      id: stableId(isMf ? 'vr-mf' : 'vr-mkt', canonicalizeArticleUrl(link), index),
      title,
      summary,
      url: link,
      source: 'Value Research',
      category,
      publishedAt,
      imageUrl,
      feedType: isMf ? 'mutual-fund' : 'financial',
    };

    if (isMf) {
      mutualFundArticles.push(article);
    } else if (category.trim().toLowerCase() !== 'videos') {
      marketArticles.push(article);
    }

    index += 1;
  }

  return {
    mutualFundArticles: deduplicateAndSortArticles(mutualFundArticles),
    marketArticles: deduplicateAndSortArticles(marketArticles),
  };
}

export interface FinnhubRawItem {
  id?: number;
  headline?: string;
  summary?: string;
  url?: string;
  source?: string;
  category?: string;
  datetime?: number;
  image?: string;
}

function formatFinnhubCategory(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return 'Markets';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}

export function normalizeFinnhubArticles(raw: unknown): ParsedNewsArticle[] {
  if (!Array.isArray(raw)) return [];
  const results: ParsedNewsArticle[] = [];

  raw.forEach((entry, index) => {
    const item = entry as FinnhubRawItem;
    const title = typeof item.headline === 'string' ? stripHtmlToText(item.headline) : '';
    const url = sanitizeHttpUrl(typeof item.url === 'string' ? item.url : null);
    if (!title || !url) return;

    const rawSummary = typeof item.summary === 'string' ? stripHtmlToText(item.summary) : '';
    const summary = rawSummary.length > 260 ? `${rawSummary.slice(0, 257).trimEnd()}...` : rawSummary;
    const source = typeof item.source === 'string' && item.source.trim() ? item.source.trim() : 'Market News';
    const category = typeof item.category === 'string' ? formatFinnhubCategory(item.category) : 'Markets';
    const publishedAt =
      typeof item.datetime === 'number' && Number.isFinite(item.datetime) && item.datetime > 631152000
        ? new Date(item.datetime * 1000).toISOString()
        : null;
    const imageUrl = sanitizeHttpUrl(typeof item.image === 'string' ? item.image : null);

    results.push({
      id: typeof item.id === 'number' ? `fh-${item.id}` : stableId('fh', canonicalizeArticleUrl(url), index),
      title,
      summary,
      url,
      source,
      category,
      publishedAt,
      imageUrl,
      feedType: 'financial',
    });
  });

  return deduplicateAndSortArticles(results);
}
