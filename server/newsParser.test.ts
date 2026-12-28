import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canonicalizeArticleUrl,
  deduplicateAndSortArticles,
  extractNewsFacets,
  normalizeFinnhubArticles,
  parseValueResearchRss,
  sanitizeHttpUrl,
  stripHtmlToText,
  type ParsedNewsArticle,
} from './newsParser';

const SAMPLE_RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <item>
      <title>Scheme name revision in Liquid Overnight ETF</title>
      <link>https://www.valueresearchonline.com/stories/230500/test-mf/</link>
      <pubDate>Fri, 11 Dec 2026 16:06:41 +0530</pubDate>
      <category>Fund News</category>
      <description>&lt;img src=&quot;https://www.valueresearchonline.com/content-assets/images/test.jpg&quot; width=&quot;320&quot;&gt;Mutual fund update &amp;amp; notice.</description>
    </item>
    <item>
      <title>New IPO analysis for Q4</title>
      <link>https://www.valueresearchonline.com/stories/230501/test-ipo/</link>
      <pubDate>Sat, 12 Dec 2026 10:00:00 +0530</pubDate>
      <category>IPO Analysis</category>
      <description><![CDATA[<script>alert(1)</script><p>Broader equity market brief.</p>]]></description>
    </item>
    <item>
      <title>Earlier MF article with enclosure image</title>
      <link>https://www.valueresearchonline.com/stories/230499/earlier/</link>
      <pubDate>Thu, 10 Dec 2026 09:00:00 +0530</pubDate>
      <category>Fundwire</category>
      <enclosure url="https://www.valueresearchonline.com/img/enclosure.jpg" type="image/jpeg" />
      <description>Earlier mutual fund note.</description>
    </item>
    <item>
      <title>Unsafe javascript link ignored</title>
      <link>javascript:alert(1)</link>
      <category>Fund News</category>
      <description>Should be dropped.</description>
    </item>
  </channel>
</rss>`;

test('parseValueResearchRss separates mutual fund and market categories safely', () => {
  const { mutualFundArticles, marketArticles } = parseValueResearchRss(SAMPLE_RSS);
  assert.equal(mutualFundArticles.length, 2);
  assert.equal(marketArticles.length, 1);

  // Newest-first sorting enforced regardless of XML order
  const mf = mutualFundArticles[0];
  assert.equal(mf.category, 'Fund News');
  assert.equal(mf.source, 'Value Research');
  assert.equal(mf.summary, 'Mutual fund update & notice.');
  assert.equal(mf.imageUrl, 'https://www.valueresearchonline.com/content-assets/images/test.jpg');
  assert.ok(mf.publishedAt?.startsWith('2026-12-11T'));

  assert.equal(
    mutualFundArticles[1].imageUrl,
    'https://www.valueresearchonline.com/img/enclosure.jpg'
  );

  const market = marketArticles[0];
  assert.equal(market.category, 'IPO Analysis');
  assert.equal(market.summary, 'Broader equity market brief.');
});

test('stripHtmlToText and sanitizeHttpUrl remove tags and unsafe protocols', () => {
  assert.equal(stripHtmlToText('<b>Hello</b> &amp; &#8377;100 &ldquo;World&rdquo;'), 'Hello & ₹100 \u201cWorld\u201d');
  assert.equal(sanitizeHttpUrl('https://example.com/news'), 'https://example.com/news');
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeHttpUrl('data:text/html,<svg>'), null);
});

test('canonicalizeArticleUrl strips tracking params and normalizes host/slash', () => {
  assert.equal(
    canonicalizeArticleUrl('https://www.Example.com/news/story/?utm_source=rss&utm_campaign=x#top'),
    canonicalizeArticleUrl('https://example.com/news/story')
  );
});

test('deduplicateAndSortArticles removes duplicates, keeps richest record, and sorts null dates last', () => {
  const items: ParsedNewsArticle[] = [
    {
      id: '1',
      title: 'RBI keeps policy repo rate unchanged',
      summary: 'Short.',
      url: 'https://example.com/rbi?utm_source=feed',
      source: 'Wire',
      category: 'Economy',
      publishedAt: '2026-12-10T08:00:00.000Z',
      imageUrl: null,
      feedType: 'financial',
    },
    {
      id: '2',
      title: 'RBI keeps policy repo rate unchanged',
      summary: 'Full detailed summary covering MPC stance and inflation projections for FY27.',
      url: 'https://www.example.com/rbi/',
      source: 'Wire',
      category: 'Economy',
      publishedAt: '2026-12-10T08:00:00.000Z',
      imageUrl: 'https://example.com/rbi.jpg',
      feedType: 'financial',
    },
    {
      id: '3',
      title: 'Undated editorial commentary',
      summary: 'No publish date available from source.',
      url: 'https://example.com/undated',
      source: 'Desk',
      category: 'Commentary',
      publishedAt: null,
      imageUrl: null,
      feedType: 'financial',
    },
    {
      id: '4',
      title: 'Latest equity closing bell update',
      summary: 'Nifty and Sensex end slightly higher led by banking stocks.',
      url: 'https://example.com/closing',
      source: 'Markets',
      category: 'Markets',
      publishedAt: '2026-12-12T10:30:00.000Z',
      imageUrl: null,
      feedType: 'financial',
    },
  ];

  const sorted = deduplicateAndSortArticles(items, 'newest');
  assert.equal(sorted.length, 3);
  assert.equal(sorted[0].id, '4');
  assert.equal(sorted[1].id, '2'); // Kept richer duplicate with imageUrl
  assert.equal(sorted[2].id, '3'); // Null publish date stays strictly last

  const facets = extractNewsFacets(sorted);
  assert.deepEqual(facets.categories, ['Commentary', 'Economy', 'Markets']);
  assert.deepEqual(facets.publishers, ['Desk', 'Markets', 'Wire']);
});

test('normalizeFinnhubArticles validates records, formats category, and drops invalid links', () => {
  const parsed = normalizeFinnhubArticles([
    {
      id: 42,
      headline: 'Market closes higher',
      summary: '<p>Index gains led by financials.</p>',
      url: 'https://example.com/article',
      source: 'Reuters',
      category: 'general',
      datetime: 1733990400,
      image: 'https://example.com/thumb.jpg',
    },
    {
      headline: 'Bad link',
      url: 'ftp://example.com/file',
    },
  ]);

  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].id, 'fh-42');
  assert.equal(parsed[0].source, 'Reuters');
  assert.equal(parsed[0].category, 'General');
  assert.equal(parsed[0].summary, 'Index gains led by financials.');
  assert.equal(parsed[0].imageUrl, 'https://example.com/thumb.jpg');
});
