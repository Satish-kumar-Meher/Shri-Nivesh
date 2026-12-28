import { useEffect } from 'react';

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

export function useDocumentTitle(title: string, description?: string): void {
  useEffect(() => {
    const fullTitle = title.includes('ShriNivesh') ? title : `${title} | ShriNivesh`;
    document.title = fullTitle;
    upsertMeta('meta[property="og:title"]', { property: 'og:title' }, fullTitle);
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, fullTitle);

    if (description) {
      upsertMeta('meta[name="description"]', { name: 'description' }, description);
      upsertMeta('meta[property="og:description"]', { property: 'og:description' }, description);
      upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description' }, description);
    }

    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    upsertCanonical(canonicalUrl);
    upsertMeta('meta[property="og:url"]', { property: 'og:url' }, canonicalUrl);
  }, [title, description]);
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
