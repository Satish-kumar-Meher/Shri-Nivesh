import { useEffect } from 'react';
import { SITE_CONFIG } from '@/config/site';

const BASE_SITE_URL = SITE_CONFIG.domain;
const DEFAULT_OG_IMAGE = `${BASE_SITE_URL}/assets/aistudio/SHRINIVESH_38d10f4f.png`;

function upsertMeta(selector: string, attrs: Record<string, string>, content: string): void {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export interface DocumentTitleOptions {
  noindex?: boolean;
  ogType?: 'website' | 'article';
  image?: string;
}

export function useDocumentTitle(
  title: string,
  description?: string,
  options?: DocumentTitleOptions
): void {
  const noindex = options?.noindex ?? false;
  const ogType = options?.ogType ?? 'website';
  const image = options?.image ?? DEFAULT_OG_IMAGE;

  useEffect(() => {
    const fullTitle = title.includes('ShriNivesh') ? title : `${title} | ShriNivesh`;
    const normalizedPath = window.location.pathname || '/';
    const canonicalUrl = new URL(normalizedPath, BASE_SITE_URL).toString();
    const absoluteImage = /^https?:\/\//i.test(image)
      ? image
      : new URL(image, BASE_SITE_URL).toString();

    document.title = fullTitle;
    upsertMeta('meta[name="robots"]', { name: 'robots' }, noindex ? 'noindex, nofollow' : 'index, follow');
    upsertCanonical(canonicalUrl);

    upsertMeta('meta[property="og:title"]', { property: 'og:title' }, fullTitle);
    upsertMeta('meta[property="og:url"]', { property: 'og:url' }, canonicalUrl);
    upsertMeta('meta[property="og:type"]', { property: 'og:type' }, ogType);
    upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name' }, 'ShriNivesh');
    upsertMeta('meta[property="og:locale"]', { property: 'og:locale' }, 'en_IN');
    upsertMeta('meta[property="og:image"]', { property: 'og:image' }, absoluteImage);
    upsertMeta('meta[property="og:image:alt"]', { property: 'og:image:alt' }, fullTitle);

    upsertMeta('meta[name="twitter:card"]', { name: 'twitter:card' }, 'summary_large_image');
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, fullTitle);
    upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image' }, absoluteImage);
    upsertMeta('meta[name="twitter:image:alt"]', { name: 'twitter:image:alt' }, fullTitle);

    if (description) {
      upsertMeta('meta[name="description"]', { name: 'description' }, description);
      upsertMeta('meta[property="og:description"]', { property: 'og:description' }, description);
      upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description' }, description);
    }

    // Auto-inject core Schema.org JSON-LD (WebPage, BreadcrumbList, Organization, and WebSite on /)
    const schemas: Record<string, unknown>[] = [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: fullTitle,
        description: description ?? '',
        url: canonicalUrl,
      },
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'ShriNivesh',
        description: `${SITE_CONFIG.distributorRole} (${SITE_CONFIG.arn})`,
        url: BASE_SITE_URL,
        logo: DEFAULT_OG_IMAGE,
        email: SITE_CONFIG.email,
        telephone: SITE_CONFIG.phone,
      },
    ];

    const segments = normalizedPath.split('/').filter(Boolean);
    if (segments.length > 0) {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: segments.map((seg, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: seg.replace(/[-_]/g, ' '),
          item: new URL(`/${segments.slice(0, idx + 1).join('/')}`, BASE_SITE_URL).toString(),
        })),
      });
    } else {
      schemas.push({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'ShriNivesh',
        url: BASE_SITE_URL,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${BASE_SITE_URL}/mutual-funds?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      });
    }

    const autoScriptId = 'shrinivesh-jsonld-auto';
    const existingAuto = document.getElementById(autoScriptId);
    const scriptEl =
      existingAuto instanceof HTMLScriptElement
        ? existingAuto
        : document.createElement('script');
    scriptEl.id = autoScriptId;
    scriptEl.type = 'application/ld+json';
    scriptEl.text = JSON.stringify(schemas);
    if (!(existingAuto instanceof HTMLScriptElement)) {
      document.head.appendChild(scriptEl);
    }
  }, [title, description, noindex, ogType, image]);
}

/**
 * Injects or updates a Schema.org JSON-LD script block cleanly and removes it on unmount.
 */
export function useJsonLd(id: string, data: Record<string, unknown> | null): void {
  useEffect(() => {
    const scriptId = `shrinivesh-jsonld-${id}`;
    const existing = document.getElementById(scriptId);

    if (!data) {
      existing?.remove();
      return;
    }

    const script = existing instanceof HTMLScriptElement ? existing : document.createElement('script');
    script.id = scriptId;
    script.type = 'application/ld+json';
    script.text = JSON.stringify(data);
    if (!existing) {
      document.head.appendChild(script);
    }

    return () => {
      document.getElementById(scriptId)?.remove();
    };
  }, [id, data]);
}
