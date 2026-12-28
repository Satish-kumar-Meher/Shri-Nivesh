import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Newspaper } from 'lucide-react';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { queryKeys } from '@/api/queryKeys';
import { fetchCombinedNews, fetchFinancialNews, fetchMutualFundNews } from '@/services/newsService';
import type { NewsArticle } from '@/types';
import { formatArticleDateTime } from '@/utils/date';
import { cn } from '@/utils/cn';

export interface NewsFeedPanelProps {
  feedType: 'all' | 'financial' | 'mutual-fund';
  limit?: number;
  columns?: 2 | 3;
  showNotice?: boolean;
}

export function safeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function ArticleImage({
  src,
  category,
  className,
}: {
  src: string | null;
  category: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const validSrc = safeExternalUrl(src);

  if (validSrc && !failed) {
    return (
      <img
        src={validSrc}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={cn('h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]', className)}
      />
    );
  }

  return (
    <div
      className={cn(
        'flex h-full w-full flex-col items-center justify-center gap-1.5 bg-cream-subtle text-forest/55 px-4 text-center',
        className
      )}
    >
      <Newspaper className="h-6 w-6 stroke-[1.5]" aria-hidden="true" />
      <span className="text-[11px] font-medium tracking-wide uppercase text-muted line-clamp-1">
        {category}
      </span>
    </div>
  );
}

export function NewsArticleCard({ article }: { article: NewsArticle }) {
  const safeUrl = safeExternalUrl(article.url);
  if (!safeUrl) return null;
  const formattedTime = formatArticleDateTime(article.publishedAt);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-border-warm bg-surface transition-colors hover:border-forest/40">
      <a
        href={safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        tabIndex={-1}
        aria-hidden="true"
        className="block aspect-[16/9] w-full overflow-hidden border-b border-border-warm bg-cream"
      >
        <ArticleImage src={article.imageUrl} category={article.category} />
      </a>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <p className="text-[11px] font-medium text-gold-ink">
            <span>{article.category}</span>
            <span className="font-normal text-muted">
              {' '}· {formattedTime ?? 'Date unavailable'}
            </span>
          </p>
          <h3 className="mt-1.5 text-[15px] font-semibold leading-snug text-ink group-hover:text-forest transition-colors line-clamp-2">
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline underline-offset-2"
            >
              {article.title}
            </a>
          </h3>
          {article.summary ? (
            <p className="mt-2 text-xs sm:text-[13px] leading-relaxed text-muted-strong line-clamp-3">
              {article.summary}
            </p>
          ) : null}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border-warm pt-3 text-xs text-muted">
          <span className="truncate font-medium text-muted-strong">{article.source}</span>
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-forest hover:underline whitespace-nowrap shrink-0"
          >
            <span>Read original</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}

export function NewsGridSkeleton({ count, columns }: { count: number; columns: 2 | 3 }) {
  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-5',
        columns === 3 ? 'md:grid-cols-2 lg:grid-cols-3' : 'md:grid-cols-2'
      )}
    >
      {Array.from({ length: count }, (_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-xl border border-border-warm bg-surface"
        >
          <Skeleton className="aspect-[16/9] w-full rounded-none" />
          <div className="space-y-2.5 p-5">
            <Skeleton className="h-3 w-36" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function NewsFeedPanel({
  feedType,
  limit = 6,
  columns = 2,
  showNotice = true,
}: NewsFeedPanelProps) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.news.feed(feedType, limit),
    queryFn: () => {
      if (feedType === 'mutual-fund') return fetchMutualFundNews(limit);
      if (feedType === 'financial') return fetchFinancialNews(limit);
      return fetchCombinedNews(limit);
    },
    staleTime: 1000 * 60 * 10,
    retry: 1,
  });

  if (isLoading) return <NewsGridSkeleton count={Math.min(limit, columns === 3 ? 3 : 4)} columns={columns} />;

  if (isError) {
    return (
      <ErrorState
        message="Could not reach the live news feed right now."
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  const items = data?.articles ?? [];
  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Newspaper className="h-5 w-5" />}
        title="No articles available right now"
        description="Upstream publisher feeds returned no items. Please check back shortly."
      />
    );
  }

  return (
    <div className="space-y-4">
      {showNotice && data?.notice ? (
        <p className="text-xs leading-relaxed text-muted">
          {data.notice}
        </p>
      ) : null}

      <div
        className={cn(
          'grid grid-cols-1 gap-5',
          columns === 3 ? 'md:grid-cols-2 lg:grid-cols-3' : 'md:grid-cols-2'
        )}
      >
        {items.map((item) => (
          <NewsArticleCard key={item.id} article={item} />
        ))}
      </div>
    </div>
  );
}
