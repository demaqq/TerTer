// Page titles, descriptions, canonical links and structured data for search engines and link previews.
// Pure functions, shared by the browser (applyHeadMeta) and the server (server/seo.ts), so a shared
// product link gets the same title whether a crawler runs JavaScript or not.
// Nothing here mentions earnings, commissions or PV: structured data describes the item and its price only.
import type { Language } from './translations';
import type { ProductItem } from '../types';

export const SITE_NAME = 'Ter-Ter · ተር ተር';
export const DEFAULT_OG_IMAGE_PATH = '/assets/aistudio/heritage-hero_6e2f7250.webp';

const HOME_TITLE: Record<Language, string> = {
  en: 'Ter-Ter · ተር ተር — Open P2P Marketplace in Ethiopia (demo)',
  am: 'የኢትዮጵያ ክፍት የገበያ መደብር · Ter-Ter',
};

const HOME_DESCRIPTION: Record<Language, string> = {
  en: 'Buy and sell across Ethiopia — electronics, coffee, traditional attire, leathercraft, home goods, digital products and tickets, priced in Birr. Demo marketplace: no real payments are taken.',
  am: 'ህጋዊ የሆኑ ማንኛውንም እቃዎች ይግዙ ወይም ይሽጡ፡ ኤሌክትሮኒክስ፣ ስማርትፎኖች፣ የሀበሻ አልባሳት፣ የይርጋጨፌ ቡና፣ የቆዳ ውጤቶች፣ የቤት እቃዎች፣ ሶፍትዌርና ትኬቶች።',
};

/** Views that show a signed-in person's own data or partner tools: never indexed. */
export const PRIVATE_TABS: ReadonlySet<string> = new Set([
  'tracking', 'reviews', 'wishlist', 'network', 'leads', 'dashboard', 'wallet', 'ranks', 'compliance',
]);

export type SeoProduct = Pick<ProductItem, 'id' | 'name' | 'price'> &
  Partial<Pick<ProductItem, 'nameAm' | 'description' | 'descriptionAm' | 'imageUrl' | 'inStock' | 'sellerName' | 'category'>>;

export interface PageMeta {
  title: string;
  description: string;
  /** Path and query of the page's own URL, e.g. `/?offering=prod_x`. */
  canonicalPath: string;
  lang: Language;
  robots: 'index,follow' | 'noindex,nofollow';
  /** Absolute or root-relative image for link previews. */
  image: string;
  ogType: 'website' | 'product';
  jsonLd: Record<string, unknown> | null;
}

const MAX_DESCRIPTION = 160;

export function clampText(text: string, max = MAX_DESCRIPTION): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

export function formatBirr(price: number): string {
  return `${price.toLocaleString('en-US', { maximumFractionDigits: 2 })} Br`;
}

/** Query for a page; Amharic pages carry lang=am so each language has its own URL (for hreflang). */
export function pagePath(params: { offering?: string; seller?: string }, lang: Language): string {
  const query = new URLSearchParams();
  if (params.offering) query.set('offering', params.offering);
  else if (params.seller) query.set('seller', params.seller);
  if (lang === 'am') query.set('lang', 'am');
  const text = query.toString();
  return text ? `/?${text}` : '/';
}

/** The same page's path in a language (lang=am marks Amharic; English has none). */
export function langVariantPath(path: string, lang: Language): string {
  const url = new URL(path, 'http://x');
  if (lang === 'am') url.searchParams.set('lang', 'am');
  else url.searchParams.delete('lang');
  const query = url.searchParams.toString();
  return `${url.pathname}${query ? `?${query}` : ''}`;
}

/** A crawlable image URL: only http(s) or root-relative paths, never data: or blob: URLs. */
export function shareableImage(url: string | undefined): string {
  if (typeof url !== 'string') return DEFAULT_OG_IMAGE_PATH;
  if (/^https?:\/\//i.test(url) || (url.startsWith('/') && !url.startsWith('//'))) return url;
  return DEFAULT_OG_IMAGE_PATH;
}

export function absoluteUrl(siteUrl: string, pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${siteUrl.replace(/\/+$/, '')}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

export function homeMeta(lang: Language): PageMeta {
  return {
    title: HOME_TITLE[lang],
    description: HOME_DESCRIPTION[lang],
    canonicalPath: pagePath({}, lang),
    lang,
    robots: 'index,follow',
    image: DEFAULT_OG_IMAGE_PATH,
    ogType: 'website',
    jsonLd: null,
  };
}

export function tabMeta(tab: string, tabLabel: string, lang: Language): PageMeta {
  if (tab === 'marketplace') return homeMeta(lang);
  return {
    ...homeMeta(lang),
    title: `${tabLabel} · Ter-Ter`,
    robots: PRIVATE_TABS.has(tab) ? 'noindex,nofollow' : 'index,follow',
  };
}

/** `sellerKey` is the seller's name as stored (the link's ?seller=), `sellerName` the name shown. */
export function sellerMeta(sellerKey: string, sellerName: string, lang: Language): PageMeta {
  return {
    ...homeMeta(lang),
    title: `${clampText(sellerName, 58)} · Ter-Ter`,
    description: clampText(
      lang === 'am'
        ? `${sellerName} · ${HOME_DESCRIPTION.am}`
        : `Offerings from ${sellerName} on Ter-Ter, an Ethiopian marketplace demo. Prices in Birr; no real payments are taken.`,
    ),
    canonicalPath: pagePath({ seller: sellerKey }, lang),
  };
}

export function productMeta(product: SeoProduct, lang: Language, siteUrl?: string): PageMeta {
  const name = (lang === 'am' && product.nameAm) || product.name;
  const body = (lang === 'am' && product.descriptionAm) || product.description || '';
  const description = clampText(
    lang === 'am'
      ? `${name} · ${formatBirr(product.price)}${body ? ` · ${body}` : ''}`
      : `${name} for ${formatBirr(product.price)} on Ter-Ter (demo marketplace, no real payments).${body ? ` ${body}` : ''}`,
  );
  const canonicalPath = pagePath({ offering: product.id }, lang);
  const image = shareableImage(product.imageUrl);
  return {
    title: `${clampText(name, 58)} · Ter-Ter`,
    description,
    canonicalPath,
    lang,
    robots: 'index,follow',
    image,
    ogType: 'product',
    jsonLd: siteUrl ? productJsonLd(product, lang, siteUrl) : null,
  };
}

/**
 * schema.org Product with one Offer in Birr. No aggregateRating: the built-in catalog's ratings are
 * sample data and seller listings start unrated, and fake reviews in structured data break Google's rules.
 */
export function productJsonLd(product: SeoProduct, lang: Language, siteUrl: string): Record<string, unknown> {
  const name = (lang === 'am' && product.nameAm) || product.name;
  const description = (lang === 'am' && product.descriptionAm) || product.description;
  const url = absoluteUrl(siteUrl, pagePath({ offering: product.id }, lang));
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    sku: product.id,
    url,
    image: [absoluteUrl(siteUrl, shareableImage(product.imageUrl))],
    offers: {
      '@type': 'Offer',
      url,
      price: product.price.toFixed(2),
      priceCurrency: 'ETB',
      availability:
        typeof product.inStock === 'number' && product.inStock <= 0
          ? 'https://schema.org/OutOfStock'
          : 'https://schema.org/InStock',
      ...(product.sellerName ? { seller: { '@type': 'Organization', name: product.sellerName } } : {}),
    },
  };
  if (description) data.description = clampText(description, 500);
  if (product.category) data.category = product.category;
  return data;
}

export function siteJsonLd(siteUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: absoluteUrl(siteUrl, '/'),
    inLanguage: ['en', 'am'],
  };
}

/** JSON for a <script type="application/ld+json"> block: `<` is escaped so text can't close the tag. */
export function jsonLdText(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
