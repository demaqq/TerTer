import { absoluteUrl, jsonLdText, langVariantPath, siteJsonLd, type PageMeta } from './seo';

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(selector: string, attrs: Record<string, string>) {
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement('link');
    document.head.appendChild(el);
  }
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
}

/** Puts a page's title, description, canonical, hreflang, Open Graph and JSON-LD into <head>. */
export function applyHeadMeta(meta: PageMeta): void {
  if (typeof document === 'undefined') return;
  const siteUrl = window.location.origin;
  const canonical = absoluteUrl(siteUrl, meta.canonicalPath);
  const image = absoluteUrl(siteUrl, meta.image);

  document.title = meta.title;
  document.documentElement.lang = meta.lang;
  upsertMeta('name', 'description', meta.description);
  upsertMeta('name', 'robots', meta.robots);
  upsertMeta('property', 'og:site_name', 'Ter-Ter');
  upsertMeta('property', 'og:title', meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('property', 'og:type', meta.ogType);
  upsertMeta('property', 'og:url', canonical);
  upsertMeta('property', 'og:image', image);
  upsertMeta('property', 'og:locale', meta.lang === 'am' ? 'am_ET' : 'en_US');
  upsertMeta('name', 'twitter:title', meta.title);
  upsertMeta('name', 'twitter:description', meta.description);
  upsertMeta('name', 'twitter:image', image);
  upsertLink('link[rel="canonical"]', { rel: 'canonical', href: canonical });
  upsertLink('link[rel="alternate"][hreflang="en"]', { rel: 'alternate', hreflang: 'en', href: absoluteUrl(siteUrl, langVariantPath(meta.canonicalPath, 'en')) });
  upsertLink('link[rel="alternate"][hreflang="am"]', { rel: 'alternate', hreflang: 'am', href: absoluteUrl(siteUrl, langVariantPath(meta.canonicalPath, 'am')) });
  upsertLink('link[rel="alternate"][hreflang="x-default"]', { rel: 'alternate', hreflang: 'x-default', href: absoluteUrl(siteUrl, langVariantPath(meta.canonicalPath, 'en')) });

  let script = document.getElementById('ld-json') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'ld-json';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = jsonLdText(meta.jsonLd ?? siteJsonLd(siteUrl));
}
