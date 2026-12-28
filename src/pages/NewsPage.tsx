import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  ExternalLink,
  Newspaper,
  RefreshCw,
} from 'lucide-react';
import {
  Breadcrumb,
  Button,
  EmptyState,
  ErrorState,
  LiveSearchDropdown,
  PageContainer,
  SectionHeading,
  Select,
  Tabs,
} from '@/components/ui';
import {
  ArticleImage,
  NewsArticleCard,
  NewsGridSkeleton,
  safeExternalUrl,
} from '@/features/news/NewsFeedPanel';
import { queryKeys } from '@/api/queryKeys';
import {
  fetchCombinedNews,
  fetchFinancialNews,
  fetchMutualFundNews,
} from '@/services/newsService';
import type { NewsArticle } from '@/types';
import { formatArticleDateTime } from '@/utils/date';
import { useDocumentTitle, useJsonLd } from '@/hooks/useDocumentTitle';

export interface NewsPageProps {
  feedType: 'all' | 'financial' | 'mutual-fund';
}

const PAGE_BATCH_SIZE = 9;
const FETCH_LIMIT = 40;

function FeaturedHeadline({ article }: { article: NewsArticle }) {
  const safeUrl = safeExternalUrl(article.url);
  if (!safeUrl) return null;
  const formattedTime = formatArticleDateTime(article.publishedAt);

  return (
    <article className="group grid grid-cols-1 overflow-hidden rounded-2xl border border-border-warm bg-surface transition-colors hover:border-forest/40 lg:grid-cols-12">
      <a
        href={safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        tabIndex={-1}
        aria-hidden="true"
        className="block aspect-[16/10] w-full overflow-hidden border-b border-border-warm bg-cream lg:col-span-5 lg:aspect-auto lg:h-[300px] lg:border-b-0 lg:border-r"
      >
        <ArticleImage src={article.imageUrl} category={article.category} />
      </a>
      <div className="flex flex-col justify-between p-6 lg:col-span-7 lg:p-7">
        <div>
          <p className="text-xs font-medium text-gold-ink">
            <span>Lead Story · {article.category}</span>
            <span className="font-normal text-muted">
              {' '}· {formattedTime ?? 'Date unavailable'}
            </span>
          </p>
          <h2 className="mt-2.5 text-xl font-semibold leading-snug tracking-tight text-ink group-hover:text-forest transition-colors sm:text-2xl">
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline underline-offset-2"
            >
              {article.title}
            </a>
          </h2>
          {article.summary ? (
            <p className="mt-3 text-sm leading-relaxed text-muted-strong line-clamp-4">
              {article.summary}
            </p>
          ) : null}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border-warm pt-4 text-xs">
          <span className="font-medium text-muted-strong">
            Published by <strong className="text-ink">{article.source}</strong>
          </span>
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3.5 py-2 text-xs font-medium text-surface transition-colors hover:bg-forest-hover"
          >
            <span>Read original article</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}

export function NewsPage({ feedType }: NewsPageProps) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedPublisher, setSelectedPublisher] = useState('All');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);

  // Reset filters cleanly when switching between Newsroom tabs
  useEffect(() => {
    setSelectedCategory('All');
    setSelectedPublisher('All');
    setSearch('');
    setVisibleCount(PAGE_BATCH_SIZE);
  }, [feedType]);

  const title =
    feedType === 'financial'
      ? 'Financial & Market News'
      : feedType === 'mutual-fund'
        ? 'Mutual Fund News'
        : 'ShriNivesh Newsroom';

  const description =
    feedType === 'financial'
      ? 'Curated financial market updates, IPO analysis, and equity commentary linking directly to original publishers.'
      : feedType === 'mutual-fund'
        ? 'Live Indian mutual fund news, fund house revisions, ETF updates, and index insights with full publisher attribution.'
        : 'Indian mutual fund updates and broader financial market coverage sorted by publication timestamp with direct publisher links.';

  useDocumentTitle(title, description);

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: queryKeys.news.feed(feedType, FETCH_LIMIT),
    queryFn: () => {
      if (feedType === 'mutual-fund') return fetchMutualFundNews(FETCH_LIMIT);
      if (feedType === 'financial') return fetchFinancialNews(FETCH_LIMIT);
      return fetchCombinedNews(FETCH_LIMIT);
    },
    staleTime: 1000 * 60 * 10,
    retry: 1,
  });

  const allArticles = data?.articles ?? [];

  const categoryOptions = useMemo(() => {
    const unique = new Set<string>(data?.categories ?? []);
    for (const item of allArticles) {
      if (item.category) unique.add(item.category);
    }
    return ['All', ...Array.from(unique).sort((a, b) => a.localeCompare(b))];
  }, [data?.categories, allArticles]);

  const publisherOptions = useMemo(() => {
    const unique = new Set<string>(data?.publishers ?? []);
    for (const item of allArticles) {
      if (item.source) unique.add(item.source);
    }
    return ['All', ...Array.from(unique).sort((a, b) => a.localeCompare(b))];
  }, [data?.publishers, allArticles]);

  const filteredArticles = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matches = allArticles.filter((article) => {
      if (selectedCategory !== 'All' && article.category !== selectedCategory) return false;
      if (selectedPublisher !== 'All' && article.source !== selectedPublisher) return false;
      if (q) {
        const hay = `${article.title} ${article.summary} ${article.source} ${article.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...matches].sort((a, b) => {
      const tA = a.publishedAt ? Date.parse(a.publishedAt) : Number.NaN;
      const tB = b.publishedAt ? Date.parse(b.publishedAt) : Number.NaN;
      const validA = Number.isFinite(tA);
      const validB = Number.isFinite(tB);
      if (!validA && !validB) return a.title.localeCompare(b.title);
      if (!validA) return 1;
      if (!validB) return -1;
      return sortOrder === 'oldest' ? tA - tB : tB - tA;
    });
  }, [allArticles, search, selectedCategory, selectedPublisher, sortOrder]);

  const hasActiveFilter =
    search.trim().length > 0 ||
    selectedCategory !== 'All' ||
    selectedPublisher !== 'All' ||
    sortOrder !== 'newest';

  const showLeadStory = feedType === 'all' && !hasActiveFilter && filteredArticles.length > 0;
  const leadArticle = showLeadStory ? filteredArticles[0] : null;
  const gridPool = showLeadStory ? filteredArticles.slice(1) : filteredArticles;
  const displayedArticles = gridPool.slice(0, visibleCount);
  const remainingCount = Math.max(0, gridPool.length - displayedArticles.length);

  // Structured data references external publisher canonical URLs (never claims third-party ownership)
  const jsonLd = useMemo(() => {
    if (allArticles.length === 0) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${title} | ShriNivesh`,
      description,
      url: `${window.location.origin}${window.location.pathname}`,
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: allArticles.slice(0, 10).map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: item.url,
          name: item.title,
        })),
      },
    };
  }, [title, description, allArticles]);

  useJsonLd('newsroom', jsonLd);

  const resetFilters = () => {
    setSearch('');
    setSelectedCategory('All');
    setSelectedPublisher('All');
    setSortOrder('newest');
    setVisibleCount(PAGE_BATCH_SIZE);
  };

  const refreshedLabel = formatArticleDateTime(data?.fetchedAt);

  return (
    <PageContainer className="py-6 sm:py-8 lg:py-10 space-y-6">
      <Breadcrumb
        items={[
          { label: 'Home', to: '/' },
          { label: 'News', to: '/news' },
          ...(feedType === 'all'
            ? []
            : [{ label: feedType === 'financial' ? 'Financial News' : 'Mutual Fund News' }]),
        ]}
      />

      <SectionHeading
        as="h1"
        eyebrow="Source-Attributed Newsroom"
        title={title}
        description={description}
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={isFetching}
              onClick={() => {
                void refetch();
              }}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isFetching ? 'Refreshing...' : 'Refresh feed'}</span>
            </Button>
          </div>
        }
      />

      <Tabs
        variant="underline"
        ariaLabel="News streams"
        value={feedType}
        onChange={(next) => {
          if (next === 'financial') navigate('/news/financial');
          else if (next === 'mutual-fund') navigate('/news/mutual-funds');
          else navigate('/news');
        }}
        options={[
          { value: 'all', label: 'All Updates' },
          { value: 'mutual-fund', label: 'Mutual Fund News' },
          { value: 'financial', label: 'Financial News' },
        ]}
      />

      {/* Filters Toolbar */}
      <div className="rounded-xl border border-border-warm bg-surface p-4 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-5">
            <LiveSearchDropdown<NewsArticle>
              label="Search headlines"
              placeholder="Search title, summary, or topic..."
              value={search}
              onChange={(val) => {
                setSearch(val);
                setVisibleCount(PAGE_BATCH_SIZE);
              }}
              items={filteredArticles.slice(0, 8)}
              isLoading={isLoading}
              loadingMessage="Loading headlines..."
              emptyMessage={`No headlines match “${search.trim()}”.`}
              getItemKey={(article) => article.id}
              getItemHref={(article) => safeExternalUrl(article.url)}
              onSelect={(article) => setSearch(article.title)}
              header={
                search.trim()
                  ? `${filteredArticles.length} matching headline${filteredArticles.length === 1 ? '' : 's'}`
                  : 'Latest headlines'
              }
              renderItem={(article) => (
                <>
                  <div className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink">
                      {article.title}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted">
                      {article.source} · {article.category}
                      {article.publishedAt ? ` · ${formatArticleDateTime(article.publishedAt) ?? ''}` : ''}
                    </span>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-forest" aria-hidden="true" />
                </>
              )}
            />
          </div>

          <div className="lg:col-span-3">
            <Select
              label="Category"
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setVisibleCount(PAGE_BATCH_SIZE);
              }}
              options={categoryOptions.map((c) => ({ value: c, label: c === 'All' ? 'All categories' : c }))}
            />
          </div>

          <div className="lg:col-span-2">
            <Select
              label="Publisher"
              value={selectedPublisher}
              onChange={(e) => {
                setSelectedPublisher(e.target.value);
                setVisibleCount(PAGE_BATCH_SIZE);
              }}
              options={publisherOptions.map((p) => ({ value: p, label: p === 'All' ? 'All publishers' : p }))}
            />
          </div>

          <div className="lg:col-span-2">
            <Select
              label="Sort by date"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value === 'oldest' ? 'oldest' : 'newest')}
              options={[
                { value: 'newest', label: 'Latest first' },
                { value: 'oldest', label: 'Oldest first' },
              ]}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-warm pt-3 text-xs text-muted">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              <strong className="font-semibold text-ink tabular-nums">{filteredArticles.length}</strong>{' '}
              {filteredArticles.length === 1 ? 'article' : 'articles'}
              {data?.provider ? ` · Source: ${data.provider}` : ''}
            </span>
            {refreshedLabel ? (
              <span>· Feed refreshed: {refreshedLabel}</span>
            ) : null}
            {data?.isStale ? (
              <span className="font-medium text-gold-ink">· Cached copy (retrying upstream)</span>
            ) : null}
          </div>

          {hasActiveFilter ? (
            <button
              type="button"
              onClick={resetFilters}
              className="font-medium text-forest hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          ) : null}
        </div>
      </div>

      {data?.notice ? (
        <p className="rounded-xl border border-border-warm bg-cream-subtle px-4 py-3 text-xs leading-relaxed text-muted-strong">
          {data.notice}
        </p>
      ) : null}

      {/* Content */}
      {isLoading ? (
        <NewsGridSkeleton count={6} columns={3} />
      ) : isError ? (
        <ErrorState
          message="Could not reach the live news feed right now. Please retry shortly."
          onRetry={() => {
            void refetch();
          }}
        />
      ) : filteredArticles.length === 0 ? (
        <EmptyState
          icon={<Newspaper className="h-5 w-5" />}
          title={hasActiveFilter ? 'No matching articles' : 'No articles available right now'}
          description={
            hasActiveFilter
              ? 'Try clearing your search keyword or switching category/publisher filters.'
              : 'Upstream publisher feeds returned no items. Please check back shortly.'
          }
          action={
            hasActiveFilter ? (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Reset filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-8">
          {leadArticle ? (
            <section aria-label="Featured headline">
              <FeaturedHeadline article={leadArticle} />
            </section>
          ) : null}

          <section aria-label="Articles grid" className="space-y-6">
            {leadArticle ? (
              <div className="flex items-center justify-between border-b border-border-warm pb-2.5">
                <h2 className="text-base font-semibold text-ink">Latest updates</h2>
                <span className="text-xs text-muted">Sorted by publication timestamp</span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {displayedArticles.map((article) => (
                <NewsArticleCard key={article.id} article={article} />
              ))}
            </div>

            {remainingCount > 0 ? (
              <div className="flex justify-center pt-2">
                <Button
                  variant="secondary"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH_SIZE)}
                >
                  Load more articles ({remainingCount} remaining)
                </Button>
              </div>
            ) : null}
          </section>
        </div>
      )}

      {/* Attribution & Licensing Notice */}
      <footer className="rounded-xl border border-border-warm bg-cream-subtle px-5 py-4 text-xs leading-relaxed text-muted-strong">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p>
            <strong className="text-ink">Source attribution:</strong> Headlines and brief excerpts are fetched from{' '}
            <a
              href="https://www.valueresearchonline.com/rss"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-forest hover:underline"
            >
              Value Research Online RSS
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>{' '}
            and, when configured server-side, Finnhub general market news. ShriNivesh never republishes full third-party articles; every link opens the original publisher directly.
          </p>
        </div>
      </footer>
    </PageContainer>
  );
}
