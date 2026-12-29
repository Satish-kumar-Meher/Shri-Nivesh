// server/createApp.ts
import express from "express";

// server/newsParser.ts
var MUTUAL_FUND_CATEGORIES = /* @__PURE__ */ new Set([
  "fund news",
  "fundwire",
  "the fund house",
  "the index investor",
  "mutual funds",
  "mutual fund",
  "etf",
  "sip"
]);
var ENTITY_MAP = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&#x27;": "'",
  "&#x2F;": "/",
  "&rsquo;": "\u2019",
  "&lsquo;": "\u2018",
  "&rdquo;": "\u201D",
  "&ldquo;": "\u201C",
  "&ndash;": "\u2013",
  "&mdash;": "\u2014",
  "&hellip;": "\u2026",
  "&rupee;": "\u20B9",
  "&#8377;": "\u20B9"
};
var TRACKING_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "ref",
  "fbclid",
  "gclid"
];
function decodeHtmlEntities(input) {
  return input.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&#(\d+);/g, (_match, dec) => {
    const code = Number.parseInt(dec, 10);
    return Number.isFinite(code) && code > 0 && code <= 1114111 ? String.fromCodePoint(code) : "";
  }).replace(/&#x([0-9a-fA-F]+);/g, (_match, hex) => {
    const code = Number.parseInt(hex, 16);
    return Number.isFinite(code) && code > 0 && code <= 1114111 ? String.fromCodePoint(code) : "";
  }).replace(/&[a-zA-Z0-9#]+;/g, (entity) => ENTITY_MAP[entity] ?? entity);
}
function stripHtmlToText(input) {
  const decoded = decodeHtmlEntities(input);
  const stripped = decoded.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ");
  return decodeHtmlEntities(stripped).replace(/\s+/g, " ").trim();
}
function sanitizeHttpUrl(raw) {
  if (!raw) return null;
  const trimmed = decodeHtmlEntities(raw).trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
function canonicalizeArticleUrl(raw) {
  try {
    const parsed = new URL(raw.trim());
    parsed.hash = "";
    for (const key of TRACKING_PARAMS) {
      parsed.searchParams.delete(key);
    }
    parsed.hostname = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const normalizedPath = parsed.pathname.replace(/\/+$/, "") || "/";
    parsed.pathname = normalizedPath;
    return parsed.toString();
  } catch {
    return raw.trim().toLowerCase();
  }
}
function normalizeHeadlineKey(title) {
  return title.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}
function richnessScore(article) {
  let score = 0;
  if (article.imageUrl) score += 3;
  if (article.publishedAt) score += 2;
  if (article.summary.length > 40) score += 2;
  if (article.summary.length > 100) score += 1;
  return score;
}
function deduplicateAndSortArticles(articles, sort = "newest") {
  const byUrl = /* @__PURE__ */ new Map();
  const byHeadline = /* @__PURE__ */ new Map();
  for (const item of articles) {
    const urlKey = canonicalizeArticleUrl(item.url);
    const titleKey = normalizeHeadlineKey(item.title);
    const existingUrlKey = byUrl.has(urlKey) ? urlKey : titleKey.length >= 16 ? byHeadline.get(titleKey) : void 0;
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
    return sort === "oldest" ? tA - tB : tB - tA;
  });
}
function extractNewsFacets(articles) {
  const categories = /* @__PURE__ */ new Set();
  const publishers = /* @__PURE__ */ new Set();
  for (const item of articles) {
    if (item.category.trim()) categories.add(item.category.trim());
    if (item.source.trim()) publishers.add(item.source.trim());
  }
  return {
    categories: Array.from(categories).sort((a, b) => a.localeCompare(b)),
    publishers: Array.from(publishers).sort((a, b) => a.localeCompare(b))
  };
}
function extractTagContent(block, tagName) {
  const pattern = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const match = pattern.exec(block);
  return match?.[1] ?? "";
}
function extractImageUrl(itemXml, decodedDescription) {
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
function normalizePubDate(raw) {
  const cleaned = stripHtmlToText(raw);
  if (!cleaned) return null;
  const parsed = Date.parse(cleaned);
  if (!Number.isFinite(parsed)) return null;
  if (parsed < Date.UTC(1990, 0, 1)) return null;
  return new Date(parsed).toISOString();
}
function stableId(prefix, seed, index) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = hash * 31 + seed.charCodeAt(i) | 0;
  }
  return `${prefix}-${Math.abs(hash).toString(36)}-${index}`;
}
function isMutualFundRssCategory(category) {
  return MUTUAL_FUND_CATEGORIES.has(category.trim().toLowerCase());
}
function parseValueResearchRss(xml) {
  const itemPattern = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  const mutualFundArticles = [];
  const marketArticles = [];
  let match;
  let index = 0;
  while ((match = itemPattern.exec(xml)) !== null) {
    const block = match[1] ?? "";
    const title = stripHtmlToText(extractTagContent(block, "title"));
    const link = sanitizeHttpUrl(extractTagContent(block, "link"));
    if (!title || !link) continue;
    const rawDescription = extractTagContent(block, "description");
    const decodedDescription = decodeHtmlEntities(rawDescription);
    const summaryRaw = stripHtmlToText(rawDescription);
    const summary = summaryRaw.length > 260 ? `${summaryRaw.slice(0, 257).trimEnd()}...` : summaryRaw;
    const rawCategory = stripHtmlToText(extractTagContent(block, "category"));
    const category = rawCategory || "Mutual Funds";
    const imageUrl = extractImageUrl(block, decodedDescription);
    const publishedAt = normalizePubDate(extractTagContent(block, "pubDate"));
    const isMf = isMutualFundRssCategory(category);
    const article = {
      id: stableId(isMf ? "vr-mf" : "vr-mkt", canonicalizeArticleUrl(link), index),
      title,
      summary,
      url: link,
      source: "Value Research",
      category,
      publishedAt,
      imageUrl,
      feedType: isMf ? "mutual-fund" : "financial"
    };
    if (isMf) {
      mutualFundArticles.push(article);
    } else if (category.trim().toLowerCase() !== "videos") {
      marketArticles.push(article);
    }
    index += 1;
  }
  return {
    mutualFundArticles: deduplicateAndSortArticles(mutualFundArticles),
    marketArticles: deduplicateAndSortArticles(marketArticles)
  };
}
function formatFinnhubCategory(raw) {
  const cleaned = raw.trim();
  if (!cleaned) return "Markets";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
}
function normalizeFinnhubArticles(raw) {
  if (!Array.isArray(raw)) return [];
  const results = [];
  raw.forEach((entry, index) => {
    const item = entry;
    const title = typeof item.headline === "string" ? stripHtmlToText(item.headline) : "";
    const url = sanitizeHttpUrl(typeof item.url === "string" ? item.url : null);
    if (!title || !url) return;
    const rawSummary = typeof item.summary === "string" ? stripHtmlToText(item.summary) : "";
    const summary = rawSummary.length > 260 ? `${rawSummary.slice(0, 257).trimEnd()}...` : rawSummary;
    const source = typeof item.source === "string" && item.source.trim() ? item.source.trim() : "Market News";
    const category = typeof item.category === "string" ? formatFinnhubCategory(item.category) : "Markets";
    const publishedAt = typeof item.datetime === "number" && Number.isFinite(item.datetime) && item.datetime > 631152e3 ? new Date(item.datetime * 1e3).toISOString() : null;
    const imageUrl = sanitizeHttpUrl(typeof item.image === "string" ? item.image : null);
    results.push({
      id: typeof item.id === "number" ? `fh-${item.id}` : stableId("fh", canonicalizeArticleUrl(url), index),
      title,
      summary,
      url,
      source,
      category,
      publishedAt,
      imageUrl,
      feedType: "financial"
    });
  });
  return deduplicateAndSortArticles(results);
}

// server/amfiParser.ts
var MONTH_MAP = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12"
};
function parseToIsoDate(raw) {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    }
    return null;
  }
  const dmyMatch = /^(\d{2})-(\d{2})-(\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
    }
    return null;
  }
  const textMatch = /^(\d{2})-([A-Za-z]{3})-(\d{4})$/.exec(trimmed);
  if (textMatch) {
    const monthStr = MONTH_MAP[textMatch[2].toLowerCase()];
    if (!monthStr) return null;
    const d = Number(textMatch[1]);
    const m = Number(monthStr);
    const y = Number(textMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      return `${textMatch[3]}-${monthStr}-${textMatch[1]}`;
    }
    return null;
  }
  return null;
}
function isValidCalendarDate(year, month, day) {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}
function normalizePlan(rawPlan, fallbackName = "") {
  const combined = `${rawPlan} ${fallbackName}`.toLowerCase();
  if (combined.includes("direct")) return "Direct";
  if (combined.includes("regular") || combined.includes("retail") || combined.includes("institutional")) {
    return "Regular";
  }
  return "Unknown";
}
function normalizeOption(rawOption, fallbackName = "") {
  const combined = `${rawOption} ${fallbackName}`.toLowerCase();
  if (combined.includes("growth")) return "Growth";
  if (combined.includes("idcw") || combined.includes("dividend") || combined.includes("payout")) {
    return "IDCW";
  }
  if (combined.includes("bonus")) return "Bonus";
  return "Unknown";
}
function classifyAssetAndSubCategory(schemeCategory, schemeName) {
  const catLower = schemeCategory.toLowerCase();
  const nameLower = schemeName.toLowerCase();
  let subCategory = schemeCategory.trim() || "Other";
  const dashIdx = subCategory.indexOf(" - ");
  if (dashIdx >= 0) {
    subCategory = subCategory.slice(dashIdx + 3).trim();
  } else {
    subCategory = subCategory.replace(/^open ended schemes\s*\(/i, "").replace(/^close ended schemes\s*\(/i, "").replace(/\)\s*$/, "").trim();
  }
  if (!subCategory) subCategory = "Uncategorised";
  if (catLower.includes("index fund") || catLower.includes("etf") || nameLower.includes("index fund") || nameLower.includes(" etf")) {
    if (catLower.includes("gold") || catLower.includes("silver") || nameLower.includes("gold") || nameLower.includes("silver")) {
      return { assetClass: "Commodities", subCategory };
    }
    return { assetClass: "Index & ETF", subCategory };
  }
  if (catLower.includes("gold") || catLower.includes("silver") || catLower.includes("commodit")) {
    return { assetClass: "Commodities", subCategory };
  }
  if (catLower.includes("solution") || catLower.includes("children") || catLower.includes("retirement")) {
    return { assetClass: "Solution-Oriented", subCategory };
  }
  if (catLower.includes("hybrid") || catLower.includes("arbitrage") || catLower.includes("balanced") || catLower.includes("multi asset")) {
    return { assetClass: "Hybrid", subCategory };
  }
  if (catLower.includes("debt") || catLower.includes("liquid") || catLower.includes("gilt") || catLower.includes("money market") || catLower.includes("overnight") || catLower.includes("bond")) {
    return { assetClass: "Debt", subCategory };
  }
  if (catLower.includes("equity") || catLower.includes("elss") || catLower.includes("flexi cap") || catLower.includes("large cap") || catLower.includes("mid cap") || catLower.includes("small cap")) {
    return { assetClass: "Equity", subCategory };
  }
  return { assetClass: "Other", subCategory };
}
function buildDisplayFullName(baseName, plan, option) {
  const parts = [baseName.trim()];
  const lowerBase = baseName.toLowerCase();
  if (plan && !lowerBase.includes(plan.toLowerCase())) {
    parts.push(plan.trim());
  }
  if (option && !lowerBase.includes(option.toLowerCase())) {
    parts.push(option.trim());
  }
  return parts.join(" - ");
}
function parseAmfiNavAllText(text) {
  const lines = text.split(/\r?\n/);
  const schemes = [];
  let currentType = "Open Ended Schemes";
  let currentCategory = "Other";
  let currentFundHouse = "Unknown AMC";
  let latestDate = null;
  let droppedRows = 0;
  const dateCounts = /* @__PURE__ */ new Map();
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("Scheme Code;")) continue;
    if (!line.includes(";")) {
      const catMatch = /^([^(]+)\((.+)\)\s*$/.exec(line);
      if (catMatch && /schemes/i.test(catMatch[1])) {
        currentType = catMatch[1].trim();
        currentCategory = catMatch[2].trim();
      } else {
        currentFundHouse = line;
      }
      continue;
    }
    const cols = line.split(";").map((c) => c.trim());
    let schemeCode = "";
    let isinGrowth = null;
    let isinDivReinvestment = null;
    let schemeName = "";
    let rawPlan = "";
    let rawOption = "";
    let rawNav = "";
    let rawDate = "";
    if (cols.length >= 8) {
      schemeCode = cols[0] ?? "";
      isinGrowth = cols[1] && cols[1] !== "-" ? cols[1] : null;
      isinDivReinvestment = cols[2] && cols[2] !== "-" ? cols[2] : null;
      schemeName = cols[3] ?? "";
      rawPlan = cols[4] ?? "";
      rawOption = cols[5] ?? "";
      rawNav = cols[6] ?? "";
      rawDate = cols[7] ?? "";
    } else if (cols.length >= 6) {
      schemeCode = cols[0] ?? "";
      isinGrowth = cols[1] && cols[1] !== "-" ? cols[1] : null;
      isinDivReinvestment = cols[2] && cols[2] !== "-" ? cols[2] : null;
      schemeName = cols[3] ?? "";
      rawNav = cols[4] ?? "";
      rawDate = cols[5] ?? "";
    } else {
      droppedRows += 1;
      continue;
    }
    if (!/^\d{4,8}$/.test(schemeCode) || !schemeName) {
      droppedRows += 1;
      continue;
    }
    const numericNav = Number.parseFloat(rawNav);
    const latestNav = Number.isFinite(numericNav) && numericNav > 0 ? numericNav : null;
    const isoDate = parseToIsoDate(rawDate);
    if (isoDate && latestNav !== null) {
      dateCounts.set(isoDate, (dateCounts.get(isoDate) ?? 0) + 1);
    }
    const plan = normalizePlan(rawPlan, schemeName);
    const option = normalizeOption(rawOption, schemeName);
    const { assetClass, subCategory } = classifyAssetAndSubCategory(currentCategory, schemeName);
    const fullName = cols.length >= 8 ? buildDisplayFullName(schemeName, rawPlan, rawOption) : schemeName;
    schemes.push({
      schemeCode,
      schemeName,
      fullName,
      fundHouse: currentFundHouse,
      schemeType: currentType,
      schemeCategory: currentCategory,
      subCategory,
      assetClass,
      plan,
      option,
      isinGrowth,
      isinDivReinvestment,
      latestNav,
      latestNavDate: isoDate,
      source: "AMFI_OFFICIAL"
    });
  }
  if (dateCounts.size > 0) {
    let bestCount = 0;
    for (const [date, count] of dateCounts.entries()) {
      if (count > bestCount || count === bestCount && (!latestDate || date > latestDate)) {
        bestCount = count;
        latestDate = date;
      }
    }
  }
  return { schemes, latestDate, droppedRows };
}
function normalizeMfapiNavSeries(rawData) {
  if (!Array.isArray(rawData)) {
    return { points: [], droppedRows: 0 };
  }
  const byDate = /* @__PURE__ */ new Map();
  let droppedRows = 0;
  for (const row of rawData) {
    if (!row || typeof row !== "object") {
      droppedRows += 1;
      continue;
    }
    const rec = row;
    const iso = parseToIsoDate(typeof rec.date === "string" ? rec.date : null);
    const navVal = typeof rec.nav === "string" || typeof rec.nav === "number" ? Number.parseFloat(String(rec.nav)) : Number.NaN;
    if (!iso || !Number.isFinite(navVal) || navVal <= 0) {
      droppedRows += 1;
      continue;
    }
    if (!byDate.has(iso)) {
      byDate.set(iso, navVal);
    }
  }
  const points = Array.from(byDate.entries()).map(([date, nav]) => ({ date, nav })).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  return { points, droppedRows };
}

// src/utils/mfReturns.ts
var MS_PER_DAY = 864e5;
function isoToUtcMs(iso) {
  const [y, m, d] = iso.split("-").map((n) => Number.parseInt(n, 10));
  return Date.UTC(y, m - 1, d);
}
function diffDaysIso(startIso, endIso) {
  return Math.round((isoToUtcMs(endIso) - isoToUtcMs(startIso)) / MS_PER_DAY);
}
function shiftIsoDate(iso, delta) {
  const [y, m, d] = iso.split("-").map((n) => Number.parseInt(n, 10));
  const targetYear = y + (delta.years ?? 0);
  const targetMonthIndex = m - 1 + (delta.months ?? 0);
  const normalized = new Date(Date.UTC(targetYear, targetMonthIndex, 1));
  const lastDayOfTargetMonth = new Date(
    Date.UTC(normalized.getUTCFullYear(), normalized.getUTCMonth() + 1, 0)
  ).getUTCDate();
  const safeDay = Math.min(d, lastDayOfTargetMonth);
  const yy = normalized.getUTCFullYear();
  const mm = String(normalized.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(safeDay).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}
function findNavOnOrBefore(points, targetIso) {
  if (points.length === 0) return null;
  let lo = 0;
  let hi = points.length - 1;
  let best = -1;
  while (lo <= hi) {
    const mid = lo + hi >> 1;
    if (points[mid].date <= targetIso) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return best >= 0 ? points[best] : null;
}
function findNavOnOrAfter(points, targetIso) {
  if (points.length === 0) return null;
  let lo = 0;
  let hi = points.length - 1;
  let best = -1;
  while (lo <= hi) {
    const mid = lo + hi >> 1;
    if (points[mid].date >= targetIso) {
      best = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  return best >= 0 ? points[best] : null;
}
function calculateAbsoluteReturn(startNav, endNav) {
  if (!Number.isFinite(startNav) || !Number.isFinite(endNav) || startNav <= 0 || endNav <= 0) {
    return null;
  }
  return (endNav / startNav - 1) * 100;
}
function calculateCagr(startNav, endNav, startIso, endIso) {
  if (!Number.isFinite(startNav) || !Number.isFinite(endNav) || startNav <= 0 || endNav <= 0) {
    return null;
  }
  const days = diffDaysIso(startIso, endIso);
  if (days < 1) return null;
  const years = days / 365.25;
  return (Math.pow(endNav / startNav, 1 / years) - 1) * 100;
}
function calculateTrailingReturns(points) {
  const configs = [
    { period: "1M", label: "1 Month", delta: { months: -1 }, annualize: false },
    { period: "3M", label: "3 Months", delta: { months: -3 }, annualize: false },
    { period: "6M", label: "6 Months", delta: { months: -6 }, annualize: false },
    { period: "YTD", label: "Year to Date", isYtd: true, annualize: false },
    { period: "1Y", label: "1 Year", delta: { years: -1 }, annualize: true },
    { period: "3Y", label: "3 Years", delta: { years: -3 }, annualize: true },
    { period: "5Y", label: "5 Years", delta: { years: -5 }, annualize: true },
    { period: "10Y", label: "10 Years", delta: { years: -10 }, annualize: true },
    { period: "ALL", label: "Since Inception", isAll: true, annualize: true }
  ];
  if (points.length < 2) {
    return configs.map((c) => ({
      period: c.period,
      label: c.label,
      startDate: null,
      endDate: null,
      startNav: null,
      endNav: null,
      absoluteReturnPct: null,
      cagrPct: null,
      isAnnualized: c.annualize
    }));
  }
  const latest = points[points.length - 1];
  const inception = points[0];
  return configs.map((cfg) => {
    let startPoint = null;
    if (cfg.isAll) {
      startPoint = inception;
    } else if (cfg.isYtd) {
      const ytdAnchor = `${latest.date.slice(0, 4)}-01-01`;
      startPoint = findNavOnOrBefore(points, `${Number(latest.date.slice(0, 4)) - 1}-12-31`) ?? findNavOnOrAfter(points, ytdAnchor);
    } else if (cfg.delta) {
      const target = shiftIsoDate(latest.date, cfg.delta);
      const before = findNavOnOrBefore(points, target);
      if (before) {
        startPoint = before;
      } else {
        const after = findNavOnOrAfter(points, target);
        if (after && diffDaysIso(target, after.date) <= 10) {
          startPoint = after;
        }
      }
    }
    if (!startPoint || startPoint.date >= latest.date) {
      return {
        period: cfg.period,
        label: cfg.label,
        startDate: null,
        endDate: null,
        startNav: null,
        endNav: null,
        absoluteReturnPct: null,
        cagrPct: null,
        isAnnualized: cfg.annualize
      };
    }
    const abs = calculateAbsoluteReturn(startPoint.nav, latest.nav);
    const cagr = cfg.annualize && diffDaysIso(startPoint.date, latest.date) >= 360 ? calculateCagr(startPoint.nav, latest.nav, startPoint.date, latest.date) : null;
    return {
      period: cfg.period,
      label: cfg.label,
      startDate: startPoint.date,
      endDate: latest.date,
      startNav: startPoint.nav,
      endNav: latest.nav,
      absoluteReturnPct: abs,
      cagrPct: cagr,
      isAnnualized: cfg.annualize
    };
  });
}
function calculateNavRiskMetrics(points) {
  if (points.length < 2) {
    return {
      observationDays: points.length,
      annualizedVolatilityPct: null,
      maxDrawdownPct: null,
      maxDrawdownPeakDate: null,
      maxDrawdownTroughDate: null,
      recoveredDate: null,
      drawdownSeries: []
    };
  }
  let peakNav = points[0].nav;
  let peakDate = points[0].date;
  let maxDrawdown = 0;
  let maxDdPeakDate = null;
  let maxDdTroughDate = null;
  const dailyReturns = [];
  const drawdownSeries = [];
  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i];
    if (i > 0) {
      const prev = points[i - 1].nav;
      if (prev > 0) {
        dailyReturns.push(pt.nav / prev - 1);
      }
    }
    if (pt.nav > peakNav) {
      peakNav = pt.nav;
      peakDate = pt.date;
    }
    const ddPct = peakNav > 0 ? (pt.nav / peakNav - 1) * 100 : 0;
    drawdownSeries.push({
      date: pt.date,
      drawdownPct: Number(ddPct.toFixed(2)),
      nav: pt.nav,
      peakNav
    });
    if (ddPct < maxDrawdown) {
      maxDrawdown = ddPct;
      maxDdPeakDate = peakDate;
      maxDdTroughDate = pt.date;
    }
  }
  let recoveredDate = null;
  if (maxDdPeakDate && maxDdTroughDate) {
    const peakPoint = points.find((p) => p.date === maxDdPeakDate);
    if (peakPoint) {
      const rec = points.find((p) => p.date > maxDdTroughDate && p.nav >= peakPoint.nav);
      recoveredDate = rec?.date ?? null;
    }
  }
  let annualizedVolatilityPct = null;
  if (dailyReturns.length >= 20) {
    const mean = dailyReturns.reduce((a, b) => a + b, 0) / dailyReturns.length;
    const variance = dailyReturns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / (dailyReturns.length - 1);
    annualizedVolatilityPct = Math.sqrt(variance) * Math.sqrt(252) * 100;
  }
  return {
    observationDays: points.length,
    annualizedVolatilityPct,
    maxDrawdownPct: maxDrawdown,
    maxDrawdownPeakDate: maxDdPeakDate,
    maxDrawdownTroughDate: maxDdTroughDate,
    recoveredDate,
    drawdownSeries
  };
}

// src/utils/researchMath.ts
function calculateRollingReturns(points, windowYears, targetPct = null, startIso, endIso) {
  if (!Number.isFinite(windowYears) || windowYears <= 0 || points.length < 2) return null;
  const minDate = startIso && startIso > points[0].date ? startIso : points[0].date;
  const maxDate = endIso && endIso < points[points.length - 1].date ? endIso : points[points.length - 1].date;
  const scoped = points.filter((p) => p.date >= minDate && p.date <= maxDate);
  if (scoped.length < 2) return null;
  const spanDays = diffDaysIso(scoped[0].date, scoped[scoped.length - 1].date);
  if (spanDays < windowYears * 365 - 10) return null;
  const step = scoped.length > 1500 ? Math.max(1, Math.floor(scoped.length / 700)) : 1;
  const windows = [];
  for (let i = 0; i < scoped.length; i += step) {
    const startPt = scoped[i];
    const targetEnd = shiftIsoDate(startPt.date, { years: windowYears });
    if (targetEnd > scoped[scoped.length - 1].date) break;
    const endPt = findNavOnOrAfter(scoped, targetEnd);
    if (!endPt) break;
    if (diffDaysIso(targetEnd, endPt.date) > 15) continue;
    const cagr = calculateCagr(startPt.nav, endPt.nav, startPt.date, endPt.date);
    if (cagr === null || !Number.isFinite(cagr)) continue;
    windows.push({
      startDate: startPt.date,
      endDate: endPt.date,
      startNav: startPt.nav,
      endNav: endPt.nav,
      cagrPct: cagr
    });
  }
  if (windows.length === 0) return null;
  const values = windows.map((w) => w.cagrPct).sort((a, b) => a - b);
  const n = values.length;
  const meanPct = values.reduce((a, b) => a + b, 0) / n;
  const medianPct = n % 2 === 1 ? values[(n - 1) / 2] : (values[n / 2 - 1] + values[n / 2]) / 2;
  const variance = n > 1 ? values.reduce((sum, v) => sum + Math.pow(v - meanPct, 2), 0) / (n - 1) : 0;
  const stdDevPct = Math.sqrt(variance);
  let bestWindow = windows[0];
  let worstWindow = windows[0];
  let positiveCount = 0;
  let aboveTargetCount = 0;
  for (const w of windows) {
    if (w.cagrPct > bestWindow.cagrPct) bestWindow = w;
    if (w.cagrPct < worstWindow.cagrPct) worstWindow = w;
    if (w.cagrPct > 0) positiveCount += 1;
    if (targetPct !== null && w.cagrPct >= targetPct) aboveTargetCount += 1;
  }
  const bucketEdges = [
    { label: "< 0%", min: -Infinity, max: 0 },
    { label: "0\u20135%", min: 0, max: 5 },
    { label: "5\u201310%", min: 5, max: 10 },
    { label: "10\u201315%", min: 10, max: 15 },
    { label: "15\u201320%", min: 15, max: 20 },
    { label: "20\u201330%", min: 20, max: 30 },
    { label: "30%+", min: 30, max: Infinity }
  ];
  const histogram = bucketEdges.map((edge) => {
    const count = values.filter((v) => v >= edge.min && v < edge.max).length;
    return {
      label: edge.label,
      min: edge.min,
      max: edge.max,
      count,
      sharePct: count / n * 100
    };
  });
  const tsStep = Math.max(1, Math.floor(windows.length / 260));
  const timeSeries = windows.filter((_, idx) => idx % tsStep === 0 || idx === windows.length - 1).map((w) => ({
    date: w.endDate,
    startDate: w.startDate,
    cagrPct: Number(w.cagrPct.toFixed(2))
  }));
  return {
    windowYears,
    observationCount: n,
    meanPct,
    medianPct,
    minPct: worstWindow.cagrPct,
    maxPct: bestWindow.cagrPct,
    stdDevPct,
    positivePct: positiveCount / n * 100,
    aboveTargetPct: targetPct !== null ? aboveTargetCount / n * 100 : null,
    targetPct,
    bestWindow,
    worstWindow,
    timeSeries,
    histogram
  };
}

// src/types/fundHouse.ts
var FUND_HOUSE_CATEGORY_ORDER = [
  "Equity",
  "Hybrid",
  "Debt",
  "Index & ETF",
  "Gold & Silver",
  "Solution-oriented",
  "SIF",
  "Other"
];

// src/utils/fundHouseMath.ts
function createEmptyCategoryCounts() {
  return {
    Equity: 0,
    Hybrid: 0,
    Debt: 0,
    "Index & ETF": 0,
    "Gold & Silver": 0,
    "Solution-oriented": 0,
    SIF: 0,
    Other: 0
  };
}
function createEmptyCategoryAum() {
  return {
    Equity: null,
    Hybrid: null,
    Debt: null,
    "Index & ETF": null,
    "Gold & Silver": null,
    "Solution-oriented": null,
    SIF: null,
    Other: null
  };
}
function isOpenEndedScheme(scheme) {
  const typeLower = (scheme.schemeType ?? "").toLowerCase();
  if (typeLower.includes("close ended") || typeLower.includes("interval")) {
    return false;
  }
  const nameLower = (scheme.schemeName ?? "").toLowerCase();
  if (/\bfmp\b|\bfixed maturity plan\b/i.test(nameLower)) {
    return false;
  }
  return true;
}
function stripAmcSuffix(amcName) {
  return amcName.trim().replace(
    /\s+(Mutual\s+Fund|Asset\s+Management(\s+Company|\s+Co\.?)?(\s+Ltd\.?|\s+Private\s+Limited|\s+Pvt\.?\s*Ltd\.?)?)$/i,
    ""
  ).replace(/\s+/g, " ").trim();
}
function slugifyAmcName(amcName) {
  const base = stripAmcSuffix(amcName) || amcName.trim();
  const slug = base.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug || "unknown-amc";
}
function cleanSubCategoryLabel(raw) {
  return raw.replace(/\s+/g, " ").replace(/\s*\/\s*/g, " / ").replace(/\bOther ETFs\b/i, "Other ETFs").trim();
}
function mapToFundHouseCategory(scheme) {
  const catLower = `${scheme.schemeCategory} ${scheme.schemeType}`.toLowerCase();
  const nameLower = scheme.schemeName.toLowerCase();
  if (/\bspecialized investment fund\b/i.test(catLower) || /\bsif\b/i.test(scheme.schemeCategory) || /\bsif\b/i.test(scheme.schemeType)) {
    return "SIF";
  }
  if (scheme.assetClass === "Commodities" || /\b(gold|silver)\b/i.test(catLower) || /\b(gold|silver)\s+(etf|fund|fof|exchange traded|saving|bees)\b/i.test(nameLower)) {
    return "Gold & Silver";
  }
  switch (scheme.assetClass) {
    case "Equity":
      return "Equity";
    case "Hybrid":
      return "Hybrid";
    case "Debt":
      return "Debt";
    case "Index & ETF":
      return "Index & ETF";
    case "Solution-Oriented":
      return "Solution-oriented";
    default:
      return "Other";
  }
}
function normalizeBaseSchemeName(rawName) {
  let cleaned = rawName.trim();
  const patterns = [
    /\s*-\s*(direct|regular|retail|institutional)\s*(plan)?\b/gi,
    /\s*\(\s*(direct|regular|retail|institutional)\s*(plan)?\s*\)/gi,
    /\s*-\s*(growth|idcw|dividend|bonus|payout|reinvestment)(\s*(option|plan|payout|reinvestment|monthly|quarterly|annual|yearly|daily|weekly|fortnightly|half\s*yearly))*$/gi,
    /\s*-\s*(monthly|quarterly|annual|yearly|daily|weekly|fortnightly|half\s*yearly)\s*(idcw|dividend|payout|reinvestment)?$/gi,
    /\s+(direct|regular)\s+plan$/gi,
    /\s+(growth|idcw|dividend)\s*(option)?$/gi,
    /\s+-\s*(option\s*[a-z0-9]+)$/gi
  ];
  for (let pass = 0; pass < 3; pass += 1) {
    const before = cleaned;
    for (const pattern of patterns) {
      cleaned = cleaned.replace(pattern, "");
    }
    cleaned = cleaned.replace(/[\s\-–]+$/g, "").replace(/\s+/g, " ").trim();
    if (cleaned === before) break;
  }
  return cleaned || rawName.trim();
}
function variantPriority(option) {
  switch (option) {
    case "Growth":
      return 3;
    case "Bonus":
      return 2;
    case "IDCW":
      return 1;
    default:
      return 0;
  }
}
function pickBetterVariant(existing, candidate) {
  if (!existing) return candidate;
  const exPrio = variantPriority(existing.option);
  const candPrio = variantPriority(candidate.option);
  if (candPrio !== exPrio) {
    return candPrio > exPrio ? candidate : existing;
  }
  const exHasNoise = /reinvest|payout|monthly|quarterly|weekly|daily/i.test(existing.fullName);
  const candHasNoise = /reinvest|payout|monthly|quarterly|weekly|daily/i.test(candidate.fullName);
  if (exHasNoise !== candHasNoise) {
    return candHasNoise ? existing : candidate;
  }
  if (candidate.latestNavDate && (!existing.latestNavDate || candidate.latestNavDate > existing.latestNavDate)) {
    return candidate;
  }
  return existing;
}
function toVariant(scheme) {
  return {
    schemeCode: scheme.schemeCode,
    fullName: scheme.fullName,
    latestNav: scheme.latestNav,
    latestNavDate: scheme.latestNavDate,
    option: scheme.option,
    isinGrowth: scheme.isinGrowth
  };
}
function groupSchemesIntoFamilies(amcSchemes, aumByScheme) {
  const familyMap = /* @__PURE__ */ new Map();
  for (const s of amcSchemes) {
    const baseName = normalizeBaseSchemeName(s.schemeName);
    const category = mapToFundHouseCategory(s);
    const key = `${category}::${baseName.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()}`;
    let family = familyMap.get(key);
    if (!family) {
      family = {
        familyId: key,
        schemeName: baseName,
        category,
        subCategory: cleanSubCategoryLabel(s.subCategory || category),
        rawCategory: s.schemeCategory || category,
        schemeType: s.schemeType || "",
        direct: null,
        regular: null,
        fallback: null,
        aumCr: null,
        aumDate: null,
        latestNavDate: null
      };
      familyMap.set(key, family);
    }
    const variant = toVariant(s);
    if (s.plan === "Direct") {
      family.direct = pickBetterVariant(family.direct, variant);
    } else if (s.plan === "Regular") {
      family.regular = pickBetterVariant(family.regular, variant);
    } else {
      family.fallback = pickBetterVariant(family.fallback, variant);
    }
    if (s.latestNavDate && (!family.latestNavDate || s.latestNavDate > family.latestNavDate)) {
      family.latestNavDate = s.latestNavDate;
    }
    if (aumByScheme) {
      const aum = aumByScheme.get(s.schemeCode);
      if (aum && Number.isFinite(aum.aumCr) && aum.aumCr > 0) {
        if (family.aumCr === null || aum.aumCr > family.aumCr) {
          family.aumCr = aum.aumCr;
          family.aumDate = aum.asOfDate;
        }
      }
    }
  }
  const rows = [];
  for (const f of familyMap.values()) {
    const direct = f.direct ?? (f.regular ? null : f.fallback);
    const regular = f.regular ?? null;
    const primary = direct ?? regular ?? f.fallback;
    if (!primary) continue;
    rows.push({
      familyId: f.familyId,
      schemeName: f.schemeName,
      category: f.category,
      subCategory: f.subCategory,
      rawCategory: f.rawCategory,
      schemeType: f.schemeType,
      aumCr: f.aumCr,
      aumDate: f.aumDate,
      direct,
      regular,
      primarySchemeCode: primary.schemeCode,
      latestNavDate: f.latestNavDate
    });
  }
  return rows;
}
function buildAvailabilityFlags(aumAvailable) {
  return {
    aumAvailable,
    aumNote: aumAvailable ? "AUM figures reflect verified scheme-level disclosures where reported." : "Scheme AUM is not included in the live AMFI NAVAll.txt or MFapi feeds. ShriNivesh displays live MFapi trailing returns, volatility, max drawdown, and cross-AMC category peer quartiles instead.",
    benchmarkAvailable: false,
    benchmarkNote: "Scheme-to-TRI benchmark return series are not provided by MFapi. Category comparisons measure each active fund against its live cross-AMC AMFI sub-category peer median and quartiles.",
    peerQuartilesAvailable: true,
    peerQuartilesNote: "Active funds are ranked inside their exact AMFI sub-category across all Indian AMCs using live MFapi trailing CAGR returns (minimum 4 peers required).",
    returnsSource: "MFapi historical NAV series (1Y / 3Y / 5Y CAGR, Volatility & Max Drawdown)",
    directorySource: "AMFI official daily NAVAll.txt feed"
  };
}
function buildFundHouseDirectory(allSchemes, options) {
  const aumByScheme = options?.aumByScheme;
  const verifiedWebsites = options?.verifiedWebsites;
  const includeClosedEnded = Boolean(options?.includeClosedEnded);
  const byAmc = /* @__PURE__ */ new Map();
  let totalClosedExcluded = 0;
  for (const s of allSchemes) {
    const amc = s.fundHouse?.trim();
    if (!amc || amc === "Unknown AMC") continue;
    let bucket = byAmc.get(amc);
    if (!bucket) {
      bucket = { active: [], excludedClosedCount: 0 };
      byAmc.set(amc, bucket);
    }
    if (!includeClosedEnded && !isOpenEndedScheme(s)) {
      bucket.excludedClosedCount += 1;
      totalClosedExcluded += 1;
    } else {
      bucket.active.push(s);
    }
  }
  const rows = [];
  let totalFunds = 0;
  let totalVariants = 0;
  let totalAumCrSum = 0;
  let aumCoveredAmcs = 0;
  let aumCoveredFunds = 0;
  let latestNavDate = options?.latestDate ?? null;
  let aumAsOfDate = null;
  for (const [name, bucket] of byAmc.entries()) {
    if (bucket.active.length === 0) continue;
    const slug = slugifyAmcName(name);
    const families = groupSchemesIntoFamilies(bucket.active, aumByScheme);
    const categoryCounts = createEmptyCategoryCounts();
    const categoryAumCr = createEmptyCategoryAum();
    let amcAumSum = 0;
    let amcAumCount = 0;
    let amcLatestNavDate = null;
    for (const f of families) {
      categoryCounts[f.category] += 1;
      if (f.latestNavDate && (!amcLatestNavDate || f.latestNavDate > amcLatestNavDate)) {
        amcLatestNavDate = f.latestNavDate;
      }
      if (f.aumCr !== null && Number.isFinite(f.aumCr) && f.aumCr > 0) {
        amcAumSum += f.aumCr;
        amcAumCount += 1;
        categoryAumCr[f.category] = (categoryAumCr[f.category] ?? 0) + f.aumCr;
        if (f.aumDate && (!aumAsOfDate || f.aumDate > aumAsOfDate)) {
          aumAsOfDate = f.aumDate;
        }
      }
    }
    if (amcLatestNavDate && (!latestNavDate || amcLatestNavDate > latestNavDate)) {
      latestNavDate = amcLatestNavDate;
    }
    totalFunds += families.length;
    totalVariants += bucket.active.length;
    if (amcAumCount > 0) {
      totalAumCrSum += amcAumSum;
      aumCoveredAmcs += 1;
      aumCoveredFunds += amcAumCount;
    }
    rows.push({
      slug,
      name,
      shortName: stripAmcSuffix(name) || name,
      totalAumCr: amcAumCount > 0 ? amcAumSum : null,
      aumSharePct: null,
      fundSharePct: 0,
      aumRank: null,
      lineupRank: 0,
      aumCoveredSchemes: amcAumCount,
      fundCount: families.length,
      variantCount: bucket.active.length,
      closedEndedExcluded: bucket.excludedClosedCount,
      categoryCounts,
      categoryAumCr,
      latestNavDate: amcLatestNavDate,
      hasVerifiedWebsite: verifiedWebsites ? verifiedWebsites.has(slug) : false
    });
  }
  const byFundCount = [...rows].sort((a, b) => b.fundCount - a.fundCount || a.name.localeCompare(b.name));
  byFundCount.forEach((r, idx) => {
    r.lineupRank = idx + 1;
    r.fundSharePct = totalFunds > 0 ? r.fundCount / totalFunds * 100 : 0;
  });
  const hasAnyAum = totalAumCrSum > 0;
  if (hasAnyAum) {
    const ranked = [...rows].filter((r) => r.totalAumCr !== null).sort((a, b) => (b.totalAumCr ?? 0) - (a.totalAumCr ?? 0));
    ranked.forEach((r, idx) => {
      r.aumRank = idx + 1;
      r.aumSharePct = (r.totalAumCr ?? 0) / totalAumCrSum * 100;
    });
    rows.sort((a, b) => (b.totalAumCr ?? -1) - (a.totalAumCr ?? -1) || b.fundCount - a.fundCount);
  } else {
    rows.sort((a, b) => b.fundCount - a.fundCount || a.name.localeCompare(b.name));
  }
  return {
    items: rows,
    summary: {
      totalAmcs: rows.length,
      totalFunds,
      totalVariants,
      closedEndedExcluded: totalClosedExcluded,
      includeClosedEnded,
      totalAumCr: hasAnyAum ? totalAumCrSum : null,
      aumCoveredAmcs,
      aumCoveredFunds,
      latestNavDate,
      aumAsOfDate
    },
    availability: buildAvailabilityFlags(hasAnyAum),
    fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
    isStale: Boolean(options?.isStale)
  };
}
function buildFundHouseDetail(amcSlug, allSchemes, options) {
  const includeClosedEnded = Boolean(options?.includeClosedEnded);
  const directory = buildFundHouseDirectory(allSchemes, {
    aumByScheme: options?.aumByScheme,
    latestDate: options?.latestDate,
    isStale: options?.isStale,
    includeClosedEnded
  });
  const dirRow = directory.items.find((item) => item.slug === amcSlug);
  if (!dirRow) return null;
  const amcSchemes = allSchemes.filter(
    (s) => s.fundHouse?.trim() === dirRow.name && (includeClosedEnded || isOpenEndedScheme(s))
  );
  const families = groupSchemesIntoFamilies(amcSchemes, options?.aumByScheme);
  const hasAmcAum = dirRow.totalAumCr !== null && dirRow.totalAumCr > 0;
  families.sort((a, b) => {
    if (hasAmcAum) {
      const diff = (b.aumCr ?? -1) - (a.aumCr ?? -1);
      if (diff !== 0) return diff;
    }
    return a.schemeName.localeCompare(b.schemeName);
  });
  const totalFunds = families.length;
  const categoryAllocation = FUND_HOUSE_CATEGORY_ORDER.map(
    (category) => {
      const fundCount = dirRow.categoryCounts[category];
      const aumCr = dirRow.categoryAumCr[category];
      return {
        category,
        fundCount,
        fundSharePct: totalFunds > 0 ? fundCount / totalFunds * 100 : 0,
        aumCr,
        aumSharePct: hasAmcAum && aumCr !== null ? aumCr / (dirRow.totalAumCr ?? 1) * 100 : null
      };
    }
  ).filter((c) => c.fundCount > 0);
  categoryAllocation.sort(
    (a, b) => hasAmcAum ? (b.aumCr ?? -1) - (a.aumCr ?? -1) : b.fundCount - a.fundCount
  );
  const subCatMap = /* @__PURE__ */ new Map();
  for (const f of families) {
    const key = f.subCategory || f.category;
    let entry = subCatMap.get(key);
    if (!entry) {
      entry = { subCategory: key, category: f.category, fundCount: 0, aumCr: null };
      subCatMap.set(key, entry);
    }
    entry.fundCount += 1;
    if (f.aumCr !== null && Number.isFinite(f.aumCr)) {
      entry.aumCr = (entry.aumCr ?? 0) + f.aumCr;
    }
  }
  const topSubCategories = Array.from(subCatMap.values()).map((item) => ({
    ...item,
    fundSharePct: totalFunds > 0 ? item.fundCount / totalFunds * 100 : 0,
    aumSharePct: hasAmcAum && item.aumCr !== null ? item.aumCr / (dirRow.totalAumCr ?? 1) * 100 : null
  })).sort(
    (a, b) => hasAmcAum ? (b.aumCr ?? -1) - (a.aumCr ?? -1) || b.fundCount - a.fundCount : b.fundCount - a.fundCount || a.subCategory.localeCompare(b.subCategory)
  ).slice(0, 5);
  let largestFund = null;
  if (hasAmcAum) {
    const topWithAum = families.filter((f) => f.aumCr !== null).sort((a, b) => b.aumCr - a.aumCr)[0];
    if (topWithAum) {
      largestFund = {
        schemeCode: topWithAum.primarySchemeCode,
        schemeName: topWithAum.schemeName,
        aumCr: topWithAum.aumCr,
        category: topWithAum.category
      };
    }
  }
  const biggestByFunds = [...categoryAllocation].sort((a, b) => b.fundCount - a.fundCount)[0];
  const biggestByAum = hasAmcAum ? [...categoryAllocation].filter(
    (c) => c.aumCr !== null && c.aumSharePct !== null
  ).sort((a, b) => b.aumCr - a.aumCr)[0] : void 0;
  const aumAsOfDate = families.reduce(
    (acc, f) => f.aumDate && (!acc || f.aumDate > acc) ? f.aumDate : acc,
    null
  );
  return {
    slug: dirRow.slug,
    name: dirRow.name,
    shortName: dirRow.shortName,
    summary: {
      totalAumCr: dirRow.totalAumCr,
      aumRank: dirRow.aumRank,
      lineupRank: dirRow.lineupRank,
      totalAmcs: directory.summary.totalAmcs,
      aumSharePct: dirRow.aumSharePct,
      fundSharePct: dirRow.fundSharePct,
      aumAsOfDate,
      aumCoveredFunds: dirRow.aumCoveredSchemes,
      totalFunds,
      totalVariants: dirRow.variantCount,
      closedEndedExcluded: dirRow.closedEndedExcluded,
      categoryCounts: dirRow.categoryCounts,
      largestFund,
      biggestCategoryByFunds: biggestByFunds ? {
        category: biggestByFunds.category,
        fundCount: biggestByFunds.fundCount,
        sharePct: biggestByFunds.fundSharePct
      } : null,
      biggestCategoryByAum: biggestByAum ? {
        category: biggestByAum.category,
        aumCr: biggestByAum.aumCr,
        sharePct: biggestByAum.aumSharePct
      } : null,
      latestNavDate: dirRow.latestNavDate
    },
    categoryAllocation,
    topSubCategories,
    schemes: families,
    officialLinks: options?.officialLinks ?? null,
    availability: buildAvailabilityFlags(hasAmcAum),
    fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
    isStale: Boolean(options?.isStale)
  };
}
function computeMedian(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}
function assignQuartileDescending(value, peerValues) {
  if (value === null || value === void 0 || !Number.isFinite(value) || peerValues.length < 4) {
    return null;
  }
  const sortedDesc = [...peerValues].sort((a, b) => b - a);
  const idx = sortedDesc.findIndex((v) => v <= value);
  const rank = idx === -1 ? sortedDesc.length - 1 : idx;
  const pct = rank / sortedDesc.length;
  if (pct < 0.25) return 1;
  if (pct < 0.5) return 2;
  if (pct < 0.75) return 3;
  return 4;
}
function computeCrossAmcPeerStats(amcSlug, allOpenEndedSchemes, metricsByCode, plan) {
  const byAmcMap = /* @__PURE__ */ new Map();
  for (const s of allOpenEndedSchemes) {
    const amc = s.fundHouse?.trim();
    if (!amc || amc === "Unknown AMC") continue;
    let list = byAmcMap.get(amc);
    if (!list) {
      list = [];
      byAmcMap.set(amc, list);
    }
    list.push(s);
  }
  const peerValues3Y = /* @__PURE__ */ new Map();
  const peerValues5Y = /* @__PURE__ */ new Map();
  const amcActiveFamilies = [];
  for (const [amcName, amcSchemes] of byAmcMap.entries()) {
    const slug = slugifyAmcName(amcName);
    const families = groupSchemesIntoFamilies(amcSchemes);
    for (const f of families) {
      if (f.category === "Index & ETF") continue;
      const code = getPlanSchemeCode(f, plan);
      if (!code) continue;
      if (slug === amcSlug) {
        amcActiveFamilies.push({ row: f, code });
      }
      const m = metricsByCode[code];
      if (!m) continue;
      const key = f.subCategory;
      if (typeof m.cagr3YPct === "number" && Number.isFinite(m.cagr3YPct)) {
        const arr = peerValues3Y.get(key) ?? [];
        arr.push(m.cagr3YPct);
        peerValues3Y.set(key, arr);
      }
      if (typeof m.cagr5YPct === "number" && Number.isFinite(m.cagr5YPct)) {
        const arr = peerValues5Y.get(key) ?? [];
        arr.push(m.cagr5YPct);
        peerValues5Y.set(key, arr);
      }
    }
  }
  const bySchemeCode = {};
  const q3Counts = [0, 0, 0, 0];
  const q5Counts = [0, 0, 0, 0];
  let beatMed3 = 0;
  let compMed3 = 0;
  let beatMed5 = 0;
  let compMed5 = 0;
  for (const { row, code } of amcActiveFamilies) {
    const m = metricsByCode[code];
    const peers3 = peerValues3Y.get(row.subCategory) ?? [];
    const peers5 = peerValues5Y.get(row.subCategory) ?? [];
    const med3 = peers3.length >= 4 ? computeMedian(peers3) : null;
    const med5 = peers5.length >= 4 ? computeMedian(peers5) : null;
    const q3 = assignQuartileDescending(m?.cagr3YPct ?? null, peers3);
    const q5 = assignQuartileDescending(m?.cagr5YPct ?? null, peers5);
    const vs3 = m?.cagr3YPct != null && med3 !== null ? m.cagr3YPct - med3 : null;
    const vs5 = m?.cagr5YPct != null && med5 !== null ? m.cagr5YPct - med5 : null;
    if (q3 !== null) q3Counts[q3 - 1] += 1;
    if (q5 !== null) q5Counts[q5 - 1] += 1;
    if (vs3 !== null) {
      compMed3 += 1;
      if (vs3 >= 0) beatMed3 += 1;
    }
    if (vs5 !== null) {
      compMed5 += 1;
      if (vs5 >= 0) beatMed5 += 1;
    }
    bySchemeCode[code] = {
      schemeCode: code,
      subCategory: row.subCategory,
      peerCount3Y: peers3.length,
      peerCount5Y: peers5.length,
      median3YPct: med3,
      median5YPct: med5,
      vsMedian3YPts: vs3,
      vsMedian5YPts: vs5,
      quartile3Y: q3,
      quartile5Y: q5
    };
  }
  const total3 = q3Counts[0] + q3Counts[1] + q3Counts[2] + q3Counts[3];
  const total5 = q5Counts[0] + q5Counts[1] + q5Counts[2] + q5Counts[3];
  const periods = [
    {
      period: "3Y",
      available: total3 > 0,
      quartileCounts: q3Counts,
      topHalfCount: q3Counts[0] + q3Counts[1],
      totalRanked: total3,
      beatMedianCount: beatMed3,
      totalComparedMedian: compMed3
    },
    {
      period: "5Y",
      available: total5 > 0,
      quartileCounts: q5Counts,
      topHalfCount: q5Counts[0] + q5Counts[1],
      totalRanked: total5,
      beatMedianCount: beatMed5,
      totalComparedMedian: compMed5
    }
  ];
  return { periods, bySchemeCode };
}
function getPlanSchemeCode(row, plan) {
  if (plan === "Direct") return row.direct?.schemeCode ?? null;
  return row.regular?.schemeCode ?? null;
}

// server/data/amcOfficialLinks.ts
var AMC_OFFICIAL_LINKS = {
  "360-one": {
    websiteUrl: "https://www.360.one/asset-management/mutualfund/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "aditya-birla-sun-life": {
    websiteUrl: "https://mutualfund.adityabirlacapital.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  axis: {
    websiteUrl: "https://www.axismf.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "bajaj-finserv": {
    websiteUrl: "https://www.bajajamc.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  bandhan: {
    websiteUrl: "https://bandhanmutual.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "bank-of-india": {
    websiteUrl: "https://www.boimf.in/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "baroda-bnp-paribas": {
    websiteUrl: "https://www.barodabnpparibasmf.in/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "canara-robeco": {
    websiteUrl: "https://www.canararobeco.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  dsp: {
    websiteUrl: "https://www.dspim.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  edelweiss: {
    websiteUrl: "https://www.edelweissmf.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "franklin-templeton": {
    websiteUrl: "https://www.franklintempletonindia.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  groww: {
    websiteUrl: "https://www.growwmf.in/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  hdfc: {
    websiteUrl: "https://www.hdfcfund.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "helios": {
    websiteUrl: "https://www.heliosmf.in/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  hsbc: {
    websiteUrl: "https://www.assetmanagement.hsbc.co.in/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "icici-prudential": {
    websiteUrl: "https://www.icicipruamc.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  invesco: {
    websiteUrl: "https://www.invescomutualfund.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  iti: {
    websiteUrl: "https://www.itiamc.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "jm-financial": {
    websiteUrl: "https://www.jmfinancialmf.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  kotak: {
    websiteUrl: "https://www.kotakmf.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "kotak-mahindra": {
    websiteUrl: "https://www.kotakmf.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  lic: {
    websiteUrl: "https://www.licmf.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "mahindra-manulife": {
    websiteUrl: "https://www.mahindramanulife.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "mirae-asset": {
    websiteUrl: "https://www.miraeassetmf.co.in/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "motilal-oswal": {
    websiteUrl: "https://www.motilaloswalmf.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  navi: {
    websiteUrl: "https://www.navi.com/mutual-fund",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "nippon-india": {
    websiteUrl: "https://mf.nipponindiaim.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  nj: {
    websiteUrl: "https://www.njmutualfund.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "old-bridge": {
    websiteUrl: "https://www.oldbridgemf.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  pgim: {
    websiteUrl: "https://www.pgimindiamf.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "pgim-india": {
    websiteUrl: "https://www.pgimindiamf.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  ppfas: {
    websiteUrl: "https://amc.ppfas.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  quant: {
    websiteUrl: "https://www.quantmutual.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  quantum: {
    websiteUrl: "https://www.quantumamc.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  samco: {
    websiteUrl: "https://www.samcomf.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  sbi: {
    websiteUrl: "https://www.sbimf.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  shriram: {
    websiteUrl: "https://www.shriramamc.in/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  sundaram: {
    websiteUrl: "https://www.sundarammutual.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  tata: {
    websiteUrl: "https://www.tatamutualfund.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  trust: {
    websiteUrl: "https://www.trustmf.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  union: {
    websiteUrl: "https://www.unionmf.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  uti: {
    websiteUrl: "https://www.utimf.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  whiteoak: {
    websiteUrl: "https://mf.whiteoakamc.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  "whiteoak-capital": {
    websiteUrl: "https://mf.whiteoakamc.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  },
  zerodha: {
    websiteUrl: "https://www.zerodhafundhouse.com/",
    factsheetUrl: null,
    portfolioDisclosureUrl: null,
    verifiedSourceNote: "Official AMC portal"
  }
};
var AMFI_PORTFOLIO_DISCLOSURE_URL = "https://www.amfiindia.com/online-center/portfolio-disclosure";
var VERIFIED_FACTSHEET_URLS = {
  sbi: "https://www.sbimf.com/factsheets"
};
function getVerifiedAmcOfficialLinks(slug) {
  const entry = AMC_OFFICIAL_LINKS[slug];
  if (!entry) return null;
  return {
    ...entry,
    factsheetUrl: VERIFIED_FACTSHEET_URLS[slug] ?? entry.factsheetUrl,
    portfolioDisclosureUrl: AMFI_PORTFOLIO_DISCLOSURE_URL
  };
}
function getVerifiedAmcSlugs() {
  return new Set(Object.keys(AMC_OFFICIAL_LINKS));
}

// server/createApp.ts
function computeFreshness(isoDate, thresholds = { freshDays: 35, agingDays: 65 }, nowMs = Date.now()) {
  if (!isoDate) return "unknown";
  const parsed = Date.parse(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return "unknown";
  const ageDays = (nowMs - parsed) / 864e5;
  if (ageDays < 0) return "fresh";
  if (ageDays <= thresholds.freshDays) return "fresh";
  if (ageDays <= thresholds.agingDays) return "aging";
  return "stale";
}
var DEFAULT_PORT = Number(process.env.PORT) || 3e3;
var CDN_CACHE = {
  amfiSixHours: "public, max-age=300, s-maxage=21600, stale-while-revalidate=43200",
  oneHour: "public, max-age=300, s-maxage=3600, stale-while-revalidate=21600",
  latestNavOneHour: "public, max-age=300, s-maxage=3600, stale-while-revalidate=7200",
  rssThirtyMinutes: "public, max-age=180, s-maxage=1800, stale-while-revalidate=3600",
  dataSourcesFifteenMinutes: "public, max-age=120, s-maxage=900, stale-while-revalidate=3600",
  staleFallback: "public, max-age=30, s-maxage=60, stale-while-revalidate=300",
  staticDaily: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400"
};
function getRequestOrigin(req) {
  const rawOrigin = (process.env.APP_URL ?? "").trim().replace(/\/+$/, "");
  if (rawOrigin && rawOrigin !== "MY_APP_URL") {
    return rawOrigin;
  }
  const forwardedProto = String(req.get("x-forwarded-proto") ?? "").split(",")[0].trim();
  const protocol = forwardedProto || req.protocol || "https";
  const forwardedHost = String(req.get("x-forwarded-host") ?? "").split(",")[0].trim();
  const host = forwardedHost || req.get("host") || `localhost:${DEFAULT_PORT}`;
  return `${protocol}://${host}`;
}
var VR_RSS_URL = "https://www.valueresearchonline.com/rss";
var VR_CACHE_TTL_MS = 30 * 60 * 1e3;
var FINNHUB_CACHE_TTL_MS = 15 * 60 * 1e3;
var AMFI_NAV_URL = "https://www.amfiindia.com/spages/NAVAll.txt";
var MFAPI_BASE_URL = "https://api.mfapi.in";
var AMFI_CACHE_TTL_MS = 6 * 60 * 60 * 1e3;
var MFAPI_DETAIL_TTL_MS = 6 * 60 * 60 * 1e3;
var MFAPI_LATEST_TTL_MS = 60 * 60 * 1e3;
var MFAPI_CACHE_MAX_ENTRIES = 200;
var rssCache = null;
var rssInFlight = null;
var finnhubCache = null;
var finnhubInFlight = null;
var amfiCache = null;
var amfiInFlight = null;
var mfapiDetailCache = /* @__PURE__ */ new Map();
var mfapiDetailInFlight = /* @__PURE__ */ new Map();
var mfapiLatestCache = /* @__PURE__ */ new Map();
var mfapiLatestInFlight = /* @__PURE__ */ new Map();
var UpstreamHttpError = class extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
};
function setBoundedCache(map, key, value, maxSize) {
  if (map.has(key)) {
    map.delete(key);
  } else if (map.size >= maxSize) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== void 0) {
      map.delete(oldestKey);
    }
  }
  map.set(key, value);
}
async function fetchWithTimeout(url, headers, timeoutMs = 12e3) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { headers, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}
async function fetchWithRetry(url, headers, options = {}) {
  const { timeoutMs = 8e3, retries = 1, backoffMs = 400 } = options;
  let lastError;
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
  throw lastError instanceof Error ? lastError : new Error("Upstream request failed");
}
async function fetchAmfiDirectory() {
  const now = Date.now();
  if (amfiCache && now - amfiCache.fetchedAt < AMFI_CACHE_TTL_MS) {
    return { entry: amfiCache, isStale: false };
  }
  if (amfiInFlight) {
    const entry2 = await amfiInFlight;
    return { entry: entry2, isStale: Date.now() - entry2.fetchedAt >= AMFI_CACHE_TTL_MS };
  }
  amfiInFlight = (async () => {
    try {
      const response = await fetchWithTimeout(
        AMFI_NAV_URL,
        {
          "User-Agent": "ShriNivesh-Research/1.0 (+https://www.shrinivesh.com)",
          Accept: "text/plain, */*"
        },
        15e3
      );
      if (!response.ok) {
        throw new UpstreamHttpError(`AMFI NAVAll responded with HTTP ${response.status}`, response.status);
      }
      const text = await response.text();
      const parsed = parseAmfiNavAllText(text);
      if (parsed.schemes.length === 0) {
        throw new UpstreamHttpError("AMFI NAVAll returned no valid scheme rows", 502);
      }
      const byCode = /* @__PURE__ */ new Map();
      const fundHouseSet = /* @__PURE__ */ new Set();
      const assetClassSet = /* @__PURE__ */ new Set();
      const categorySet = /* @__PURE__ */ new Set();
      const subCategorySet = /* @__PURE__ */ new Set();
      const planSet = /* @__PURE__ */ new Set();
      const optionSet = /* @__PURE__ */ new Set();
      for (const s of parsed.schemes) {
        byCode.set(s.schemeCode, s);
        if (s.fundHouse) fundHouseSet.add(s.fundHouse);
        assetClassSet.add(s.assetClass);
        if (s.schemeCategory) categorySet.add(s.schemeCategory);
        if (s.subCategory) subCategorySet.add(s.subCategory);
        if (s.plan !== "Unknown") planSet.add(s.plan);
        if (s.option !== "Unknown") optionSet.add(s.option);
      }
      const assetOrder = [
        "Equity",
        "Debt",
        "Hybrid",
        "Index & ETF",
        "Solution-Oriented",
        "Commodities",
        "Other"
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
        plans: ["Direct", "Regular"].filter((p) => planSet.has(p)),
        options: ["Growth", "IDCW", "Bonus"].filter((o) => optionSet.has(o))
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
function normalizeMfapiMeta(rawMeta, fallbackCode) {
  const m = rawMeta && typeof rawMeta === "object" ? rawMeta : {};
  const cleanStr = (v) => typeof v === "string" ? v.trim() : "";
  const cleanIsin = (v) => {
    if (typeof v !== "string") return null;
    const t = v.trim();
    return t && t !== "-" ? t : null;
  };
  return {
    fundHouse: cleanStr(m.fund_house),
    schemeType: cleanStr(m.scheme_type),
    schemeCategory: cleanStr(m.scheme_category),
    schemeCode: m.scheme_code ? String(m.scheme_code).trim() : fallbackCode,
    schemeName: cleanStr(m.scheme_name),
    isinGrowth: cleanIsin(m.isin_growth),
    isinDivReinvestment: cleanIsin(m.isin_div_reinvestment)
  };
}
async function fetchMfapiDetail(schemeCode) {
  const cached = mfapiDetailCache.get(schemeCode);
  const now = Date.now();
  if (cached && now - cached.fetchedAt < MFAPI_DETAIL_TTL_MS) {
    return { entry: cached, isStale: false };
  }
  const existingFlight = mfapiDetailInFlight.get(schemeCode);
  if (existingFlight) {
    const entry2 = await existingFlight;
    return { entry: entry2, isStale: Date.now() - entry2.fetchedAt >= MFAPI_DETAIL_TTL_MS };
  }
  const promise = (async () => {
    try {
      const response = await fetchWithTimeout(
        `${MFAPI_BASE_URL}/mf/${encodeURIComponent(schemeCode)}`,
        {
          "User-Agent": "ShriNivesh-Research/1.0 (+https://www.shrinivesh.com)",
          Accept: "application/json"
        },
        12e3
      );
      if (response.status === 404) {
        throw new UpstreamHttpError("Scheme not found on MFapi.", 404);
      }
      if (!response.ok) {
        throw new UpstreamHttpError(`MFapi responded with HTTP ${response.status}`, response.status);
      }
      const json = await response.json();
      const meta = normalizeMfapiMeta(json?.meta, schemeCode);
      const { points, droppedRows } = normalizeMfapiNavSeries(json?.data);
      if (!meta.schemeName && points.length === 0) {
        throw new UpstreamHttpError("Scheme data not found.", 404);
      }
      const entry2 = {
        fetchedAt: Date.now(),
        meta,
        points,
        droppedRows
      };
      setBoundedCache(mfapiDetailCache, schemeCode, entry2, MFAPI_CACHE_MAX_ENTRIES);
      return entry2;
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
async function fetchMfapiLatest(schemeCode) {
  const cached = mfapiLatestCache.get(schemeCode);
  const now = Date.now();
  if (cached && now - cached.fetchedAt < MFAPI_LATEST_TTL_MS) {
    return { entry: cached, isStale: false };
  }
  const existingFlight = mfapiLatestInFlight.get(schemeCode);
  if (existingFlight) {
    const entry2 = await existingFlight;
    return { entry: entry2, isStale: Date.now() - entry2.fetchedAt >= MFAPI_LATEST_TTL_MS };
  }
  const promise = (async () => {
    try {
      const response = await fetchWithTimeout(
        `${MFAPI_BASE_URL}/mf/${encodeURIComponent(schemeCode)}/latest`,
        {
          "User-Agent": "ShriNivesh-Research/1.0 (+https://www.shrinivesh.com)",
          Accept: "application/json"
        },
        1e4
      );
      if (response.status === 404) {
        throw new UpstreamHttpError("Scheme not found on MFapi.", 404);
      }
      if (!response.ok) {
        throw new UpstreamHttpError(`MFapi latest responded with HTTP ${response.status}`, response.status);
      }
      const json = await response.json();
      const meta = normalizeMfapiMeta(json?.meta, schemeCode);
      const { points } = normalizeMfapiNavSeries(json?.data);
      const latestPt = points.length > 0 ? points[points.length - 1] : null;
      if (!meta.schemeName && !latestPt) {
        throw new UpstreamHttpError("Scheme latest NAV not found.", 404);
      }
      const entry2 = {
        fetchedAt: Date.now(),
        date: latestPt?.date ?? null,
        nav: latestPt?.nav ?? null,
        schemeName: meta.schemeName,
        fundHouse: meta.fundHouse,
        schemeCategory: meta.schemeCategory,
        schemeType: meta.schemeType,
        isinGrowth: meta.isinGrowth,
        isinDivReinvestment: meta.isinDivReinvestment
      };
      setBoundedCache(mfapiLatestCache, schemeCode, entry2, MFAPI_CACHE_MAX_ENTRIES);
      return entry2;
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
function getQueryString(raw) {
  return typeof raw === "string" ? raw.trim() : "";
}
function scoreSchemeMatch(scheme, rawQuery, tokens) {
  const q = rawQuery.toLowerCase();
  if (scheme.schemeCode === q) return 1e3;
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
    if (fullLower.includes(token) || amcLower.includes(token) || catLower.includes(token) || scheme.schemeCode.includes(token)) {
      matchedTokens += 1;
      score += 40;
    }
  }
  if (tokens.length > 0 && matchedTokens < tokens.length) {
    return 0;
  }
  if (scheme.plan === "Direct") score += 8;
  if (scheme.option === "Growth") score += 6;
  if (scheme.latestNav !== null) score += 4;
  return score;
}
function findRelatedSchemes(target, allSchemes, limit = 6) {
  const siblings = [];
  const peers = [];
  const targetBaseLower = target.schemeName.toLowerCase().trim();
  for (const candidate of allSchemes) {
    if (candidate.schemeCode === target.schemeCode) continue;
    if (candidate.latestNav === null) continue;
    if (candidate.fundHouse === target.fundHouse && candidate.schemeName.toLowerCase().trim() === targetBaseLower) {
      siblings.push(candidate);
      continue;
    }
    if (peers.length < 40 && candidate.subCategory === target.subCategory && candidate.plan === target.plan && candidate.option === target.option) {
      peers.push(candidate);
    }
  }
  siblings.sort((a, b) => a.fullName.localeCompare(b.fullName));
  peers.sort((a, b) => {
    const aSameAmc = a.fundHouse === target.fundHouse ? 1 : 0;
    const bSameAmc = b.fundHouse === target.fundHouse ? 1 : 0;
    if (aSameAmc !== bSameAmc) return aSameAmc - bSameAmc;
    return a.fullName.localeCompare(b.fullName);
  });
  return [...siblings.slice(0, 3), ...peers].slice(0, limit);
}
async function fetchValueResearchFeed() {
  const now = Date.now();
  if (rssCache && now - rssCache.fetchedAt < VR_CACHE_TTL_MS) {
    return { entry: rssCache, isStale: false };
  }
  if (rssInFlight) {
    const entry2 = await rssInFlight;
    return { entry: entry2, isStale: Date.now() - entry2.fetchedAt >= VR_CACHE_TTL_MS };
  }
  rssInFlight = (async () => {
    try {
      const response = await fetchWithRetry(
        VR_RSS_URL,
        {
          "User-Agent": "ShriNivesh-News-Proxy/1.0 (+https://www.shrinivesh.com)",
          Accept: "application/rss+xml, application/xml, text/xml"
        },
        { timeoutMs: 8e3, retries: 1, backoffMs: 450 }
      );
      if (!response.ok) {
        throw new UpstreamHttpError(`Value Research RSS responded with HTTP ${response.status}`, response.status);
      }
      const xml = await response.text();
      const parsed = parseValueResearchRss(xml);
      rssCache = {
        fetchedAt: Date.now(),
        mutualFundArticles: parsed.mutualFundArticles,
        marketArticles: parsed.marketArticles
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
async function fetchFinnhubFeed(apiKey) {
  const now = Date.now();
  if (finnhubCache && now - finnhubCache.fetchedAt < FINNHUB_CACHE_TTL_MS) {
    return { entry: finnhubCache, isStale: false };
  }
  if (finnhubInFlight) {
    const entry2 = await finnhubInFlight;
    return { entry: entry2, isStale: Date.now() - entry2.fetchedAt >= FINNHUB_CACHE_TTL_MS };
  }
  finnhubInFlight = (async () => {
    try {
      const url = `https://finnhub.io/api/v1/news?category=general&token=${encodeURIComponent(apiKey)}`;
      const response = await fetchWithRetry(
        url,
        { Accept: "application/json" },
        { timeoutMs: 8e3, retries: 1, backoffMs: 450 }
      );
      if (!response.ok) {
        throw new UpstreamHttpError(`Finnhub responded with HTTP ${response.status}`, response.status);
      }
      const json = await response.json();
      finnhubCache = {
        fetchedAt: Date.now(),
        articles: normalizeFinnhubArticles(json)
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
function parseLimit(raw, fallback = 6, max = 50) {
  const parsed = Number.parseInt(String(raw ?? ""), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}
function createApiApp() {
  const app2 = express();
  app2.disable("x-powered-by");
  app2.use(express.json({ limit: "64kb" }));
  app2.get("/api/health", (_req, res) => {
    res.set("Cache-Control", "no-store");
    res.json({ status: "ok", service: "shrinivesh" });
  });
  app2.get("/api/mf/directory", async (req, res) => {
    const q = getQueryString(req.query.q);
    const fundHouse = getQueryString(req.query.fundHouse);
    const assetClass = getQueryString(req.query.assetClass);
    const category = getQueryString(req.query.category);
    const subCategory = getQueryString(req.query.subCategory);
    const plan = getQueryString(req.query.plan);
    const option = getQueryString(req.query.option);
    const sortBy = getQueryString(req.query.sortBy) || "schemeName";
    const sortDir = getQueryString(req.query.dir) === "desc" ? "desc" : "asc";
    const page = Math.max(1, Number.parseInt(getQueryString(req.query.page) || "1", 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(getQueryString(req.query.pageSize) || "20", 10) || 20));
    try {
      const { entry, isStale } = await fetchAmfiDirectory();
      const qLower = q.toLowerCase();
      const tokens = qLower.split(/\s+/).filter(Boolean);
      let filtered = entry.schemes.filter((s) => {
        if (fundHouse && fundHouse !== "All" && s.fundHouse !== fundHouse) return false;
        if (assetClass && assetClass !== "All" && s.assetClass !== assetClass) return false;
        if (category && category !== "All" && s.schemeCategory !== category) return false;
        if (subCategory && subCategory !== "All" && s.subCategory !== subCategory) return false;
        if (plan && plan !== "All" && s.plan !== plan) return false;
        if (option && option !== "All" && s.option !== option) return false;
        if (tokens.length > 0) {
          const hay = `${s.schemeCode} ${s.fullName} ${s.fundHouse} ${s.schemeCategory} ${s.subCategory}`.toLowerCase();
          for (const t of tokens) {
            if (!hay.includes(t)) return false;
          }
        }
        return true;
      });
      const scopedCategories = /* @__PURE__ */ new Set();
      const scopedSubCategories = /* @__PURE__ */ new Set();
      for (const s of entry.schemes) {
        if (assetClass && assetClass !== "All" && s.assetClass !== assetClass) continue;
        if (s.schemeCategory) scopedCategories.add(s.schemeCategory);
        if (category && category !== "All" && s.schemeCategory !== category) continue;
        if (s.subCategory) scopedSubCategories.add(s.subCategory);
      }
      const dir = sortDir === "desc" ? -1 : 1;
      filtered = [...filtered].sort((a, b) => {
        switch (sortBy) {
          case "schemeCode":
            return (Number(a.schemeCode) - Number(b.schemeCode)) * dir;
          case "fundHouse":
            return a.fundHouse.localeCompare(b.fundHouse) * dir;
          case "latestNav": {
            const av = a.latestNav ?? -1;
            const bv = b.latestNav ?? -1;
            if (av === -1 && bv !== -1) return 1;
            if (bv === -1 && av !== -1) return -1;
            return (av - bv) * dir;
          }
          case "latestNavDate": {
            const ad = a.latestNavDate ?? "";
            const bd = b.latestNavDate ?? "";
            if (!ad && bd) return 1;
            if (!bd && ad) return -1;
            return ad.localeCompare(bd) * dir;
          }
          case "schemeName":
          default:
            return a.fullName.localeCompare(b.fullName) * dir;
        }
      });
      const total = filtered.length;
      const maxPage = Math.max(1, Math.ceil(total / pageSize));
      const safePage = Math.min(page, maxPage);
      const start = (safePage - 1) * pageSize;
      const items = filtered.slice(start, start + pageSize);
      res.set("Cache-Control", isStale ? CDN_CACHE.staleFallback : CDN_CACHE.amfiSixHours);
      res.json({
        items,
        total,
        page: safePage,
        pageSize,
        latestDate: entry.latestDate,
        fetchedAt: new Date(entry.fetchedAt).toISOString(),
        isStale,
        droppedRows: entry.droppedRows,
        source: "AMFI_OFFICIAL",
        facets: {
          fundHouses: entry.fundHouses,
          assetClasses: entry.assetClasses,
          categories: Array.from(scopedCategories).sort((a, b) => a.localeCompare(b)),
          subCategories: Array.from(scopedSubCategories).sort((a, b) => a.localeCompare(b)),
          plans: entry.plans,
          options: entry.options
        }
      });
    } catch {
      res.status(502).json({
        error: "Mutual fund directory feed (AMFI NAVAll.txt) is temporarily unavailable. Please retry shortly."
      });
    }
  });
  app2.get("/api/mf/search", async (req, res) => {
    const q = getQueryString(req.query.q);
    const limit = parseLimit(req.query.limit, 10, 30);
    try {
      const { entry, isStale } = await fetchAmfiDirectory();
      if (!q) {
        const featuredCodes = ["140225", "147920", "152136", "105503", "154785", "139529"];
        const featured = featuredCodes.map((code) => entry.byCode.get(code)).filter((item) => Boolean(item)).slice(0, limit);
        res.set("Cache-Control", isStale ? CDN_CACHE.staleFallback : CDN_CACHE.oneHour);
        res.json({
          items: featured.length > 0 ? featured : entry.schemes.slice(0, limit),
          total: entry.schemes.length,
          latestDate: entry.latestDate,
          fetchedAt: new Date(entry.fetchedAt).toISOString(),
          isStale,
          source: "AMFI_OFFICIAL"
        });
        return;
      }
      const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
      const scored = [];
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
      res.set("Cache-Control", isStale ? CDN_CACHE.staleFallback : CDN_CACHE.oneHour);
      res.json({
        items: scored.slice(0, limit).map((s) => s.scheme),
        total: scored.length,
        latestDate: entry.latestDate,
        fetchedAt: new Date(entry.fetchedAt).toISOString(),
        isStale,
        source: "AMFI_OFFICIAL"
      });
    } catch {
      if (!q) {
        res.status(502).json({
          items: [],
          total: 0,
          error: "Mutual fund search service is temporarily unavailable."
        });
        return;
      }
      try {
        const response = await fetchWithTimeout(
          `${MFAPI_BASE_URL}/mf/search?q=${encodeURIComponent(q)}`,
          { Accept: "application/json" },
          8e3
        );
        if (!response.ok) {
          throw new UpstreamHttpError(`MFapi search HTTP ${response.status}`, response.status);
        }
        const raw = await response.json();
        const rows = Array.isArray(raw) ? raw : [];
        const items = rows.slice(0, limit).map((r) => {
          const rec = r;
          const code = String(rec.schemeCode ?? "").trim();
          const name = String(rec.schemeName ?? "").trim();
          const lower = name.toLowerCase();
          const plan = lower.includes("direct") ? "Direct" : lower.includes("regular") ? "Regular" : "Unknown";
          const option = lower.includes("growth") ? "Growth" : lower.includes("idcw") || lower.includes("dividend") ? "IDCW" : "Unknown";
          return {
            schemeCode: code,
            schemeName: name,
            fullName: name,
            fundHouse: "MFapi Lookup",
            schemeType: "Open Ended Schemes",
            schemeCategory: "Scheme lookup",
            subCategory: "Lookup",
            assetClass: "Other",
            plan,
            option,
            isinGrowth: null,
            isinDivReinvestment: null,
            latestNav: null,
            latestNavDate: null,
            source: "MFAPI"
          };
        }).filter((s) => Boolean(s.schemeCode && s.schemeName));
        res.set("Cache-Control", CDN_CACHE.staleFallback);
        res.json({
          items,
          total: rows.length,
          latestDate: null,
          fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
          isStale: false,
          source: "MFAPI"
        });
      } catch {
        res.status(502).json({
          items: [],
          total: 0,
          error: "Mutual fund search service is temporarily unavailable."
        });
      }
    }
  });
  app2.get("/api/mf/list", async (req, res) => {
    const limit = parseLimit(req.query.limit, 25, 100);
    const offset = Math.max(0, Number.parseInt(getQueryString(req.query.offset) || "0", 10) || 0);
    try {
      const response = await fetchWithTimeout(
        `${MFAPI_BASE_URL}/mf?limit=${limit}&offset=${offset}`,
        { Accept: "application/json" },
        1e4
      );
      if (!response.ok) {
        throw new UpstreamHttpError(`MFapi list HTTP ${response.status}`, response.status);
      }
      const data = await response.json();
      res.set("Cache-Control", CDN_CACHE.amfiSixHours);
      res.json({
        items: Array.isArray(data) ? data : [],
        limit,
        offset,
        source: "MFAPI",
        fetchedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    } catch {
      res.status(502).json({
        items: [],
        limit,
        offset,
        error: "Unable to fetch MFapi scheme list right now."
      });
    }
  });
  app2.get("/api/mf/:schemeCode/latest", async (req, res) => {
    const schemeCode = String(req.params.schemeCode ?? "").trim();
    if (!/^\d{4,8}$/.test(schemeCode)) {
      res.status(400).json({ error: "Invalid AMFI scheme code format." });
      return;
    }
    try {
      const [amfiResult, latestResult] = await Promise.allSettled([
        fetchAmfiDirectory(),
        fetchMfapiLatest(schemeCode)
      ]);
      const amfiScheme = amfiResult.status === "fulfilled" ? amfiResult.value.entry.byCode.get(schemeCode) ?? null : null;
      const mfLatest = latestResult.status === "fulfilled" ? latestResult.value.entry : null;
      if (!amfiScheme && !mfLatest) {
        const err = latestResult.status === "rejected" ? latestResult.reason : null;
        const status = err instanceof UpstreamHttpError && err.status === 404 ? 404 : 502;
        res.status(status).json({
          error: status === 404 ? "Scheme not found." : "Unable to fetch latest NAV right now."
        });
        return;
      }
      const useAmfiNav = amfiScheme && amfiScheme.latestNav !== null && amfiScheme.latestNavDate && (!mfLatest?.date || amfiScheme.latestNavDate >= mfLatest.date);
      const isStaleResponse = amfiResult.status === "fulfilled" && amfiResult.value.isStale || latestResult.status === "fulfilled" && latestResult.value.isStale;
      res.set("Cache-Control", isStaleResponse ? CDN_CACHE.staleFallback : CDN_CACHE.latestNavOneHour);
      res.json({
        schemeCode,
        schemeName: amfiScheme?.fullName || mfLatest?.schemeName || `Scheme ${schemeCode}`,
        fundHouse: amfiScheme?.fundHouse || mfLatest?.fundHouse || "Unknown AMC",
        schemeCategory: amfiScheme?.schemeCategory || mfLatest?.schemeCategory || "Mutual Fund",
        schemeType: amfiScheme?.schemeType || mfLatest?.schemeType || "Open Ended Schemes",
        isinGrowth: amfiScheme?.isinGrowth ?? mfLatest?.isinGrowth ?? null,
        isinDivReinvestment: amfiScheme?.isinDivReinvestment ?? mfLatest?.isinDivReinvestment ?? null,
        latestNav: useAmfiNav ? amfiScheme.latestNav : mfLatest?.nav ?? amfiScheme?.latestNav ?? null,
        latestNavDate: useAmfiNav ? amfiScheme.latestNavDate : mfLatest?.date ?? amfiScheme?.latestNavDate ?? null,
        source: useAmfiNav ? "AMFI_OFFICIAL" : "MFAPI",
        fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
        isStale: amfiResult.status === "fulfilled" && amfiResult.value.isStale || latestResult.status === "fulfilled" && latestResult.value.isStale
      });
    } catch {
      res.status(502).json({ error: "Unable to fetch latest NAV right now." });
    }
  });
  app2.get("/api/mf/:schemeCode", async (req, res) => {
    const schemeCode = String(req.params.schemeCode ?? "").trim();
    if (!/^\d{4,8}$/.test(schemeCode)) {
      res.status(400).json({ error: "Invalid AMFI scheme code format." });
      return;
    }
    try {
      const [amfiResult, mfResult] = await Promise.allSettled([
        fetchAmfiDirectory(),
        fetchMfapiDetail(schemeCode)
      ]);
      const amfiDir = amfiResult.status === "fulfilled" ? amfiResult.value.entry : null;
      const amfiScheme = amfiDir?.byCode.get(schemeCode) ?? null;
      const mfDetail = mfResult.status === "fulfilled" ? mfResult.value.entry : null;
      if (!amfiScheme && !mfDetail) {
        const err = mfResult.status === "rejected" ? mfResult.reason : null;
        const status = err instanceof UpstreamHttpError && err.status === 404 ? 404 : 502;
        res.status(status).json({
          error: status === 404 ? `AMFI scheme code "${schemeCode}" was not found.` : "Historical NAV service is temporarily unavailable. Please retry shortly."
        });
        return;
      }
      const points = mfDetail ? [...mfDetail.points] : [];
      if (amfiScheme && amfiScheme.latestNav !== null && amfiScheme.latestNavDate && (points.length === 0 || amfiScheme.latestNavDate > points[points.length - 1].date)) {
        points.push({ date: amfiScheme.latestNavDate, nav: amfiScheme.latestNav });
      }
      const latestPoint = points.length > 0 ? points[points.length - 1] : null;
      const inceptionPoint = points.length > 0 ? points[0] : null;
      const resolvedName = amfiScheme?.fullName || mfDetail?.meta.schemeName || `Scheme ${schemeCode}`;
      const baseName = amfiScheme?.schemeName || mfDetail?.meta.schemeName || resolvedName;
      const fallbackLower = resolvedName.toLowerCase();
      const scheme = amfiScheme ? {
        ...amfiScheme,
        isinGrowth: amfiScheme.isinGrowth ?? mfDetail?.meta.isinGrowth ?? null,
        isinDivReinvestment: amfiScheme.isinDivReinvestment ?? mfDetail?.meta.isinDivReinvestment ?? null,
        latestNav: latestPoint?.nav ?? amfiScheme.latestNav,
        latestNavDate: latestPoint?.date ?? amfiScheme.latestNavDate
      } : {
        schemeCode,
        schemeName: baseName,
        fullName: resolvedName,
        fundHouse: mfDetail?.meta.fundHouse || "Unknown AMC",
        schemeType: mfDetail?.meta.schemeType || "Open Ended Schemes",
        schemeCategory: mfDetail?.meta.schemeCategory || "Mutual Fund",
        subCategory: mfDetail?.meta.schemeCategory.includes(" - ") ? mfDetail.meta.schemeCategory.split(" - ").slice(1).join(" - ").trim() : mfDetail?.meta.schemeCategory || "Other",
        assetClass: "Other",
        plan: fallbackLower.includes("direct") ? "Direct" : fallbackLower.includes("regular") ? "Regular" : "Unknown",
        option: fallbackLower.includes("growth") ? "Growth" : fallbackLower.includes("idcw") || fallbackLower.includes("dividend") ? "IDCW" : "Unknown",
        isinGrowth: mfDetail?.meta.isinGrowth ?? null,
        isinDivReinvestment: mfDetail?.meta.isinDivReinvestment ?? null,
        latestNav: latestPoint?.nav ?? null,
        latestNavDate: latestPoint?.date ?? null,
        source: "MFAPI"
      };
      const relatedSchemes = amfiDir ? findRelatedSchemes(scheme, amfiDir.schemes, 6) : [];
      const sources = [];
      if (amfiScheme) sources.push("AMFI NAVAll.txt");
      if (mfDetail && mfDetail.points.length > 0) sources.push("MFapi.in Historical NAV");
      const isStaleResponse = amfiResult.status === "fulfilled" && amfiResult.value.isStale || mfResult.status === "fulfilled" && mfResult.value.isStale;
      res.set("Cache-Control", isStaleResponse ? CDN_CACHE.staleFallback : CDN_CACHE.amfiSixHours);
      res.json({
        scheme,
        meta: {
          fundHouse: scheme.fundHouse,
          schemeType: scheme.schemeType,
          schemeCategory: scheme.schemeCategory,
          schemeCode: scheme.schemeCode,
          schemeName: scheme.fullName,
          isinGrowth: scheme.isinGrowth,
          isinDivReinvestment: scheme.isinDivReinvestment
        },
        points,
        inceptionDate: inceptionPoint?.date ?? null,
        latestDate: latestPoint?.date ?? null,
        fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
        isStale: amfiResult.status === "fulfilled" && amfiResult.value.isStale || mfResult.status === "fulfilled" && mfResult.value.isStale,
        droppedRows: mfDetail?.droppedRows ?? 0,
        source: sources.join(" + ") || "MFapi.in",
        relatedSchemes
      });
    } catch {
      res.status(502).json({
        error: "Historical NAV service is temporarily unavailable. Please retry shortly."
      });
    }
  });
  const metricsCache = /* @__PURE__ */ new Map();
  async function runWithConcurrency(items, limit, worker) {
    const results = new Array(items.length);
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
  async function computeSchemeMetricSummary(schemeCode, amfiByCode) {
    const now = Date.now();
    const cached = metricsCache.get(schemeCode);
    if (cached && now - cached.fetchedAt < MFAPI_DETAIL_TTL_MS) {
      return cached.summary;
    }
    try {
      const { entry } = await fetchMfapiDetail(schemeCode);
      const pts = [...entry.points];
      const amfiScheme = amfiByCode?.get(schemeCode);
      if (amfiScheme && amfiScheme.latestNav !== null && amfiScheme.latestNavDate && (pts.length === 0 || amfiScheme.latestNavDate > pts[pts.length - 1].date)) {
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
          status: "unavailable"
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
        return1YPct: trailing.get("1Y")?.cagrPct ?? trailing.get("1Y")?.absoluteReturnPct ?? null,
        cagr3YPct: trailing.get("3Y")?.cagrPct ?? null,
        cagr5YPct: trailing.get("5Y")?.cagrPct ?? null,
        cagr10YPct: trailing.get("10Y")?.cagrPct ?? null,
        volatilityPct: risk.annualizedVolatilityPct,
        maxDrawdownPct: risk.maxDrawdownPct,
        consistency3YPosPct: rolling3?.positivePct ?? null,
        observationCount: pts.length,
        status: "ok"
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
        status: "unavailable"
      };
    }
  }
  app2.post("/api/mf/metrics", async (req, res) => {
    const rawCodes = req.body?.schemeCodes;
    if (!Array.isArray(rawCodes) || rawCodes.length === 0) {
      res.status(400).json({ error: "Provide a non-empty array of AMFI schemeCodes." });
      return;
    }
    const validCodes = Array.from(
      new Set(
        rawCodes.map((c) => String(c ?? "").trim()).filter((c) => /^\d{4,8}$/.test(c))
      )
    ).slice(0, 20);
    if (validCodes.length === 0) {
      res.status(400).json({ error: "No valid AMFI scheme codes provided." });
      return;
    }
    const amfiResult = await fetchAmfiDirectory().catch(() => null);
    const amfiByCode = amfiResult?.entry.byCode ?? null;
    const metrics = {};
    await runWithConcurrency(validCodes, 8, async (schemeCode) => {
      metrics[schemeCode] = await computeSchemeMetricSummary(schemeCode, amfiByCode);
    });
    res.set("Cache-Control", "no-store");
    res.json({
      metrics,
      fetchedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  const PEER_CACHE_TTL_MS = 60 * 60 * 1e3;
  const PEER_PARTIAL_TTL_MS = 15 * 1e3;
  const ESTABLISHED_AMC_ORDER = [
    "hdfc",
    "icici-prudential",
    "sbi",
    "nippon-india",
    "kotak-mahindra",
    "axis",
    "uti",
    "aditya-birla-sun-life",
    "mirae-asset",
    "dsp",
    "tata",
    "bandhan",
    "franklin-templeton",
    "canara-robeco",
    "invesco",
    "sundaram",
    "hsbc",
    "edelweiss",
    "parag-parikh",
    "ppfas",
    "quant",
    "motilal-oswal",
    "pgim-india",
    "baroda-bnp-paribas",
    "mahindra-manulife"
  ];
  const fundHousePeerCache = /* @__PURE__ */ new Map();
  const fundHousePeerInFlight = /* @__PURE__ */ new Map();
  app2.get("/api/fund-houses", async (req, res) => {
    const includeClosedEnded = String(req.query.includeClosedEnded ?? "") === "1";
    try {
      const { entry, isStale } = await fetchAmfiDirectory();
      const result = buildFundHouseDirectory(entry.schemes, {
        verifiedWebsites: getVerifiedAmcSlugs(),
        latestDate: entry.latestDate,
        isStale,
        includeClosedEnded
      });
      res.set("Cache-Control", isStale ? CDN_CACHE.staleFallback : CDN_CACHE.amfiSixHours);
      res.json(result);
    } catch (error) {
      console.error("Error building fund house directory:", error);
      res.status(503).json({
        error: "Unable to load the live AMFI fund house directory right now. Please try again shortly."
      });
    }
  });
  app2.get("/api/fund-houses/:amcSlug", async (req, res) => {
    const rawSlug = String(req.params.amcSlug ?? "").trim().toLowerCase();
    const includeClosedEnded = String(req.query.includeClosedEnded ?? "") === "1";
    if (!/^[a-z0-9-]+$/.test(rawSlug)) {
      res.status(400).json({ error: "Invalid fund house identifier." });
      return;
    }
    try {
      const { entry, isStale } = await fetchAmfiDirectory();
      const detail = buildFundHouseDetail(rawSlug, entry.schemes, {
        officialLinks: getVerifiedAmcOfficialLinks(rawSlug),
        latestDate: entry.latestDate,
        isStale,
        includeClosedEnded
      });
      if (!detail) {
        res.status(404).json({ error: `Fund house "${rawSlug}" was not found in the AMFI directory.` });
        return;
      }
      res.set("Cache-Control", isStale ? CDN_CACHE.staleFallback : CDN_CACHE.amfiSixHours);
      res.json(detail);
    } catch (error) {
      console.error(`Error building fund house detail for ${rawSlug}:`, error);
      res.status(503).json({
        error: "Unable to load fund house details right now. Please try again shortly."
      });
    }
  });
  app2.get("/api/fund-houses/:amcSlug/peers", async (req, res) => {
    const rawSlug = String(req.params.amcSlug ?? "").trim().toLowerCase();
    const plan = String(req.query.plan ?? "Direct") === "Regular" ? "Regular" : "Direct";
    if (!/^[a-z0-9-]+$/.test(rawSlug)) {
      res.status(400).json({ error: "Invalid fund house identifier." });
      return;
    }
    const cacheKey = `${rawSlug}:${plan}`;
    const cached = fundHousePeerCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < cached.ttlMs) {
      const cp = cached.payload;
      const cachedHasRanked = (cp?.periods ?? []).some((item) => (item.totalRanked ?? 0) > 0);
      res.set("Cache-Control", cachedHasRanked ? CDN_CACHE.oneHour : "no-store");
      res.json(cached.payload);
      return;
    }
    try {
      let pending = fundHousePeerInFlight.get(cacheKey);
      if (!pending) {
        pending = (async () => {
          const { entry } = await fetchAmfiDirectory();
          const openEnded = entry.schemes.filter((s) => isOpenEndedScheme(s));
          const byAmc = /* @__PURE__ */ new Map();
          for (const s of openEnded) {
            const amc = s.fundHouse?.trim();
            if (!amc || amc === "Unknown AMC") continue;
            let list = byAmc.get(amc);
            if (!list) {
              list = [];
              byAmc.set(amc, list);
            }
            list.push(s);
          }
          const targetAmcSchemes = openEnded.filter((s) => slugifyAmcName(s.fundHouse) === rawSlug);
          if (targetAmcSchemes.length === 0) {
            return null;
          }
          const targetFamilies = groupSchemesIntoFamilies(targetAmcSchemes).filter(
            (f) => f.category !== "Index & ETF"
          );
          const categoryPriority = {
            Equity: 0,
            Hybrid: 1,
            Debt: 2,
            "Gold & Silver": 3,
            "Solution-oriented": 4,
            SIF: 5,
            Other: 6
          };
          const targetSubCatPriority = /* @__PURE__ */ new Map();
          for (const f of targetFamilies) {
            const p2 = categoryPriority[f.category] ?? 9;
            const prev = targetSubCatPriority.get(f.subCategory);
            if (prev === void 0 || p2 < prev) {
              targetSubCatPriority.set(f.subCategory, p2);
            }
          }
          const candidatesBySubCat = /* @__PURE__ */ new Map();
          const alreadyCachedCodes = /* @__PURE__ */ new Set();
          const amcRank = (slug) => {
            const idx = ESTABLISHED_AMC_ORDER.indexOf(slug);
            return idx === -1 ? 999 : idx;
          };
          const now = Date.now();
          for (const [amcName, amcSchemes] of byAmc.entries()) {
            const slug = slugifyAmcName(amcName);
            const fams = groupSchemesIntoFamilies(amcSchemes);
            const seenInSubCat = /* @__PURE__ */ new Set();
            for (const f of fams) {
              if (f.category === "Index & ETF") continue;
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
          const TARGET_EXTERNAL_PER_SUBCAT = 6;
          const MAX_COLD_FETCHES = 46;
          const coldToFetch = [];
          const coldSet = /* @__PURE__ */ new Set();
          const addCold = (code) => {
            if (alreadyCachedCodes.has(code) || coldSet.has(code) || coldToFetch.length >= MAX_COLD_FETCHES) {
              return;
            }
            coldSet.add(code);
            coldToFetch.push(code);
          };
          const sortedSubCats = Array.from(targetSubCatPriority.entries()).sort((a, b) => a[1] - b[1]);
          for (const f of [...targetFamilies].sort((a, b) => (categoryPriority[a.category] ?? 9) - (categoryPriority[b.category] ?? 9))) {
            const code = getPlanSchemeCode(f, plan);
            if (code && f.category === "Equity") addCold(code);
          }
          for (let round = 0; round < TARGET_EXTERNAL_PER_SUBCAT; round += 1) {
            if (coldToFetch.length >= MAX_COLD_FETCHES) break;
            for (const [subCat] of sortedSubCats) {
              if (coldToFetch.length >= MAX_COLD_FETCHES) break;
              const list = candidatesBySubCat.get(subCat);
              if (!list || list.length === 0) continue;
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
          const metricsMap = {};
          const ingest = (code, m) => {
            if (m.status === "ok") {
              metricsMap[code] = {
                cagr3YPct: typeof m.cagr3YPct === "number" ? m.cagr3YPct : null,
                cagr5YPct: typeof m.cagr5YPct === "number" ? m.cagr5YPct : null
              };
            }
          };
          for (const code of alreadyCachedCodes) {
            const cachedEntry = metricsCache.get(code);
            if (cachedEntry) ingest(code, cachedEntry.summary);
          }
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
          const totalRanked3Y = periods.find((p2) => p2.period === "3Y")?.totalRanked ?? 0;
          const totalRanked5Y = periods.find((p2) => p2.period === "5Y")?.totalRanked ?? 0;
          const evaluated = Object.keys(metricsMap).length;
          const totalUniverse = alreadyCachedCodes.size + coldToFetch.length;
          const payload2 = {
            amcSlug: rawSlug,
            plan,
            periods,
            bySchemeCode,
            evaluatedPeers: evaluated,
            totalPeers: Math.max(evaluated, totalUniverse),
            computedAt: (/* @__PURE__ */ new Date()).toISOString(),
            source: "Live cross-AMC MFapi trailing NAV CAGR (stratified open-ended active peer cohort)"
          };
          const ttlMs = totalRanked3Y > 0 || totalRanked5Y > 0 ? PEER_CACHE_TTL_MS : PEER_PARTIAL_TTL_MS;
          setBoundedCache(fundHousePeerCache, cacheKey, { fetchedAt: Date.now(), ttlMs, payload: payload2 }, 120);
          return payload2;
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
      const p = payload;
      const hasRanked = (p.periods ?? []).some((item) => (item.totalRanked ?? 0) > 0);
      res.set("Cache-Control", hasRanked ? CDN_CACHE.oneHour : "no-store");
      res.json(payload);
    } catch (error) {
      console.error(`Error computing peer quartiles for ${rawSlug} (${plan}):`, error);
      res.status(503).json({
        error: "Unable to compute live cross-AMC category peer quartiles right now."
      });
    }
  });
  app2.get("/api/data/sources", (_req, res) => {
    const finnhubKey = (process.env.FINNHUB_API_KEY ?? "").trim();
    const hasFinnhub = Boolean(finnhubKey && finnhubKey !== "MY_FINNHUB_API_KEY");
    const sources = [
      {
        id: "amfi_navall",
        name: "AMFI Official NAVAll.txt",
        tier: "AMFI_OFFICIAL",
        baseUrl: "https://www.amfiindia.com/spages/NAVAll.txt",
        verificationStatus: "live_verified",
        refreshCadence: "Daily (6h server cache TTL)",
        capabilities: [
          "Complete scheme directory (Direct & Regular, Growth & IDCW)",
          "AMFI scheme codes & ISINs (Growth / Reinvestment)",
          "Fund house & SEBI category taxonomy",
          "Latest published daily NAV & NAV date"
        ],
        missingCapabilities: [
          "Historical daily NAV series",
          "AUM, TER (expense ratio), fund managers, benchmark TRI"
        ],
        termsAndRobotsNote: "Public daily download published by AMFI India. Cached server-side for 6h with request coalescing.",
        lastSyncedAt: amfiCache ? new Date(amfiCache.fetchedAt).toISOString() : null,
        latestDataDate: amfiCache?.latestDate ?? null,
        freshness: computeFreshness(amfiCache?.latestDate ?? null, { freshDays: 5, agingDays: 10 }),
        recordCount: amfiCache?.schemes.length ?? null,
        attributionText: "Association of Mutual Funds in India (AMFI)"
      },
      {
        id: "mfapi",
        name: "MFapi.in Historical NAV API",
        tier: "MFAPI",
        baseUrl: "https://www.mfapi.in/docs/",
        verificationStatus: "live_verified",
        refreshCadence: "Daily (6h LRU cache matching Cache-Control)",
        capabilities: [
          "Historical daily NAV series (/mf/{code})",
          "Scheme search fallback & latest NAV (/mf/{code}/latest)",
          "NAV-derived trailing returns, CAGR, rolling returns, SIP/SWP backtests, volatility & drawdown"
        ],
        missingCapabilities: [
          "AUM, TER, fund manager tenure, SEBI riskometer & benchmark TRI"
        ],
        termsAndRobotsNote: "Public free API (6h max-age header respected). Bounded LRU cache prevents unnecessary upstream polling.",
        lastSyncedAt: null,
        latestDataDate: null,
        freshness: "unknown",
        recordCount: mfapiDetailCache.size,
        attributionText: "MFapi.in"
      },
      {
        id: "amfi_portal",
        name: "AMFI Research & Data Portal",
        tier: "AMFI_OFFICIAL",
        baseUrl: "https://www.amfiindia.com/research-information/amfi-data",
        verificationStatus: "partial_portal",
        refreshCadence: "Monthly / Quarterly (official downloads)",
        capabilities: [
          "Monthly & quarterly AUM/AAUM industry reports",
          "Scheme classification & TER disclosure links",
          "Gateway index to AMC monthly portfolio disclosure portals"
        ],
        missingCapabilities: [
          "No stable unified public JSON API for scheme-level metadata",
          "Client-rendered SPA links change frequently across releases"
        ],
        termsAndRobotsNote: "Respect portal terms and robots policies; ShriNivesh uses AMFI NAVAll.txt directly for live scheme directory data.",
        lastSyncedAt: null,
        latestDataDate: null,
        freshness: "unknown",
        recordCount: null,
        attributionText: "AMFI Research & Information"
      },
      {
        id: "vr_rss",
        name: "Value Research Online RSS",
        tier: "RSS_NEWS",
        baseUrl: "https://www.valueresearchonline.com/rss",
        verificationStatus: "live_verified",
        refreshCadence: "30m server cache TTL",
        capabilities: [
          "Indian mutual fund updates & fund house announcements",
          "Broader market commentary & IPO analysis",
          "Publication timestamps, categories & publisher attribution"
        ],
        missingCapabilities: ["Full article bodies are never copied or hosted locally; outbound links only"],
        termsAndRobotsNote: "Server-proxied XML feed displaying headlines, brief excerpts, publisher attribution, and direct outbound links.",
        lastSyncedAt: rssCache ? new Date(rssCache.fetchedAt).toISOString() : null,
        latestDataDate: rssCache ? new Date(rssCache.fetchedAt).toISOString().slice(0, 10) : null,
        freshness: rssCache ? "fresh" : "unknown",
        recordCount: rssCache ? rssCache.mutualFundArticles.length + rssCache.marketArticles.length : null,
        attributionText: "Value Research Online"
      },
      {
        id: "finnhub",
        name: "Finnhub Market News API",
        tier: "API_NEWS",
        baseUrl: "https://finnhub.io/docs/api/market-news",
        verificationStatus: hasFinnhub ? "live_verified" : "optional_key",
        refreshCadence: "15m server cache TTL",
        capabilities: ["General financial & global market headlines (server-keyed proxy)"],
        missingCapabilities: ["Free tier leans toward global/US headlines; Indian coverage supplemented via Value Research RSS"],
        termsAndRobotsNote: "Authenticated server-side only. Private API keys are never exposed in frontend bundles.",
        lastSyncedAt: finnhubCache ? new Date(finnhubCache.fetchedAt).toISOString() : null,
        latestDataDate: finnhubCache ? new Date(finnhubCache.fetchedAt).toISOString().slice(0, 10) : null,
        freshness: finnhubCache ? "fresh" : "unknown",
        recordCount: finnhubCache?.articles.length ?? null,
        attributionText: "Finnhub"
      }
    ];
    res.set("Cache-Control", CDN_CACHE.dataSourcesFifteenMinutes);
    res.json({ sources, generatedAt: (/* @__PURE__ */ new Date()).toISOString() });
  });
  app2.get("/api/news/mutual-funds", async (req, res) => {
    const limit = parseLimit(req.query.limit, 12, 50);
    try {
      const { entry, isStale } = await fetchValueResearchFeed();
      const all = deduplicateAndSortArticles(entry.mutualFundArticles);
      const facets = extractNewsFacets(all);
      res.set("Cache-Control", isStale ? CDN_CACHE.staleFallback : CDN_CACHE.rssThirtyMinutes);
      res.json({
        articles: all.slice(0, limit),
        total: all.length,
        categories: facets.categories,
        publishers: facets.publishers,
        provider: "Value Research RSS",
        configured: true,
        isStale,
        fetchedAt: new Date(entry.fetchedAt).toISOString()
      });
    } catch {
      res.status(502).json({
        articles: [],
        total: 0,
        categories: [],
        publishers: [],
        provider: "Value Research RSS",
        configured: true,
        isStale: false,
        fetchedAt: null,
        error: "Mutual fund news feed is temporarily unavailable."
      });
    }
  });
  app2.get("/api/news/financial", async (req, res) => {
    const limit = parseLimit(req.query.limit, 12, 50);
    const finnhubKey = (process.env.FINNHUB_API_KEY ?? "").trim();
    const hasFinnhubKey = Boolean(finnhubKey && finnhubKey !== "MY_FINNHUB_API_KEY");
    if (hasFinnhubKey) {
      try {
        const { entry: fh, isStale } = await fetchFinnhubFeed(finnhubKey);
        if (fh.articles.length > 0) {
          const all = deduplicateAndSortArticles(fh.articles);
          const facets = extractNewsFacets(all);
          res.set("Cache-Control", isStale ? CDN_CACHE.staleFallback : CDN_CACHE.rssThirtyMinutes);
          res.json({
            articles: all.slice(0, limit),
            total: all.length,
            categories: facets.categories,
            publishers: facets.publishers,
            provider: "Finnhub Market News",
            configured: true,
            isStale,
            fetchedAt: new Date(fh.fetchedAt).toISOString()
          });
          return;
        }
      } catch {
      }
    }
    try {
      const { entry, isStale } = await fetchValueResearchFeed();
      const all = deduplicateAndSortArticles(entry.marketArticles);
      const facets = extractNewsFacets(all);
      res.set("Cache-Control", isStale ? CDN_CACHE.staleFallback : CDN_CACHE.rssThirtyMinutes);
      res.json({
        articles: all.slice(0, limit),
        total: all.length,
        categories: facets.categories,
        publishers: facets.publishers,
        provider: "Value Research (Market Commentary)",
        configured: hasFinnhubKey,
        isStale,
        fetchedAt: new Date(entry.fetchedAt).toISOString(),
        notice: hasFinnhubKey ? "External market wire is temporarily unreachable; showing live broader-market commentary from Value Research RSS." : "Showing live Indian broader-market commentary sourced from Value Research RSS."
      });
    } catch {
      res.status(502).json({
        articles: [],
        total: 0,
        categories: [],
        publishers: [],
        provider: "Market News",
        configured: hasFinnhubKey,
        isStale: false,
        fetchedAt: null,
        error: "Market news feed is temporarily unavailable."
      });
    }
  });
  app2.get("/api/news/all", async (req, res) => {
    const limit = parseLimit(req.query.limit, 30, 50);
    const finnhubKey = (process.env.FINNHUB_API_KEY ?? "").trim();
    const hasFinnhubKey = Boolean(finnhubKey && finnhubKey !== "MY_FINNHUB_API_KEY");
    const [vrResult, fhResult] = await Promise.allSettled([
      fetchValueResearchFeed(),
      hasFinnhubKey ? fetchFinnhubFeed(finnhubKey) : Promise.reject(new Error("not configured"))
    ]);
    if (vrResult.status === "rejected" && fhResult.status === "rejected") {
      res.status(502).json({
        articles: [],
        total: 0,
        categories: [],
        publishers: [],
        provider: "News Aggregator",
        configured: hasFinnhubKey,
        isStale: false,
        fetchedAt: null,
        error: "All upstream news feeds are temporarily unavailable."
      });
      return;
    }
    const pool = [];
    let isStale = false;
    let latestFetchMs = 0;
    const providers = [];
    if (fhResult.status === "fulfilled" && fhResult.value.entry.articles.length > 0) {
      pool.push(...fhResult.value.entry.articles);
      providers.push("Finnhub Market News");
      isStale = isStale || fhResult.value.isStale;
      latestFetchMs = Math.max(latestFetchMs, fhResult.value.entry.fetchedAt);
    }
    if (vrResult.status === "fulfilled") {
      pool.push(...vrResult.value.entry.mutualFundArticles);
      pool.push(...vrResult.value.entry.marketArticles);
      providers.push("Value Research RSS");
      isStale = isStale || vrResult.value.isStale;
      latestFetchMs = Math.max(latestFetchMs, vrResult.value.entry.fetchedAt);
    }
    const combined = deduplicateAndSortArticles(pool);
    const facets = extractNewsFacets(combined);
    res.set("Cache-Control", isStale ? CDN_CACHE.staleFallback : CDN_CACHE.rssThirtyMinutes);
    res.json({
      articles: combined.slice(0, limit),
      total: combined.length,
      categories: facets.categories,
      publishers: facets.publishers,
      provider: providers.join(" & ") || "Newsroom",
      configured: hasFinnhubKey,
      isStale,
      fetchedAt: latestFetchMs > 0 ? new Date(latestFetchMs).toISOString() : null,
      notice: hasFinnhubKey ? void 0 : "Showing live Indian mutual fund and market coverage from Value Research RSS."
    });
  });
  app2.get("/sitemap.xml", (req, res) => {
    const origin = getRequestOrigin(req);
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const paths = [
      "/",
      "/mutual-funds",
      "/research",
      "/research/compare",
      "/research/screener",
      "/research/sip-backtest",
      "/research/rolling-returns",
      "/research/swp-backtest",
      "/research/crash-recovery",
      "/research/point-to-point",
      "/research/performance",
      "/calculators",
      "/calculators/wealth-calculator",
      "/calculators/swp",
      "/calculators/emi",
      "/calculators/life-cover",
      "/calculators/cagr-xirr",
      "/calculators/npv",
      "/calculators/goal-planner",
      "/calculators/retirement-stress-test",
      "/calculators/swp-sustainability",
      "/calculators/asset-allocation",
      "/calculators/rebalancing",
      "/calculators/tax-estimator",
      "/portfolio-xray",
      "/data-sources",
      "/news",
      "/news/financial",
      "/news/mutual-funds",
      "/about",
      "/how-we-work",
      "/invest",
      "/contact",
      "/disclosures",
      "/privacy-policy",
      "/terms"
    ];
    const urlsXml = paths.map((p) => {
      const priority = p === "/" ? "1.0" : p.startsWith("/news") || p === "/mutual-funds" ? "0.9" : "0.7";
      return `  <url>
    <loc>${origin}${p}</loc>
    <lastmod>${today}</lastmod>
    <priority>${priority}</priority>
  </url>`;
    }).join("\n");
    res.set("Cache-Control", CDN_CACHE.staticDaily);
    res.type("application/xml").send(
      `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}
</urlset>`
    );
  });
  app2.get("/robots.txt", (req, res) => {
    const origin = getRequestOrigin(req);
    res.set("Cache-Control", CDN_CACHE.staticDaily);
    res.type("text/plain").send(`User-agent: *
Allow: /
Sitemap: ${origin}/sitemap.xml
`);
  });
  return app2;
}

// server/api-entry.ts
var config = {
  api: {
    bodyParser: false
  },
  maxDuration: 60
};
var app = createApiApp();
function handler(req, res) {
  const rawUrl = req.url ?? "/";
  const parsed = new URL(rawUrl, "http://localhost");
  const rewrittenPath = parsed.searchParams.get("__path");
  if (rewrittenPath) {
    parsed.searchParams.delete("__path");
    const normalizedPath = rewrittenPath.startsWith("/") ? rewrittenPath : `/${rewrittenPath}`;
    const query = parsed.searchParams.toString();
    req.url = query ? `${normalizedPath}?${query}` : normalizedPath;
  }
  app(req, res);
}
export {
  config,
  handler as default
};
