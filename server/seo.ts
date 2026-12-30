// Server-rendered <head> tags, robots.txt and sitemap.xml, so crawlers and link previews that don't run
// JavaScript still see each page's own title, description, canonical link, languages and Product data.
// The browser replaces the same tags as people move around (src/utils/headMeta.ts).
import { CATALOG_PRICES } from './catalogPrices.ts';
import {
  absoluteUrl,
  homeMeta,
  jsonLdText,
  langVariantPath,
  productMeta,
  siteJsonLd,
  type PageMeta,
} from '../src/utils/seo.ts';
import type { Language } from '../src/utils/translations.ts';

// Amharic names of the built-in catalog (copied from INITIAL_PRODUCTS in src/data/mockData.ts;
// tests/seo.test.ts checks they still match).
export const CATALOG_NAMES_AM: Readonly<Record<string, string>> = {
  prod_coffee_yirgacheffe: 'የኢትዮጵያ ኦርጋኒክ ይርጋጨፌ ደረጃ 1 ልዩ ቡና (500ግ)',
  prod_berbere_honey: 'የአዲስ አበባ ባህላዊ በርበሬ እና ንጹህ ነጭ የደጋ ማር ጥምረት',
  prod_smartphone_a55: 'ሳምሰንግ ጋላክሲ A55 5G ባለሁለት ሲም (256GB / 8GB RAM)',
  prod_earbuds_anc: 'ሶኒክፕሮ ገመድ አልባ ድምጽ የሚከላከል ብሉቱዝ ኢርባድስ',
  prod_solar_x1: 'ኤሮቮልት 100W ተንቀሳቃሽ የሶላር ኃይል ጣቢያ (USB-C PD)',
  prod_habesha_kemis: 'በእጅ የተሸመነ የንጉሣዊ ጥበብ የሀበሻ ቀሚስ ከነጠላ ጋር',
  prod_leather_bag: 'የአዲስ አበባ ንጹህ የኢትዮጵያ ቆዳ ላፕቶፕ ቦርሳ (15.6")',
  prod_purifier_m1: 'ኤሮፒዩር ጸጥተኛ የቤትና የቢሮ አየር ማጣሪያ (HEPA)',
  prod_superfood_m3: 'ዜንባዮ ኦርጋኒክ ማቻ እና የጤና እንጉዳይ ውህድ',
  prod_video_01: 'የዲጂታል ንግድ እና የመስመር ላይ ሽያጭ ማስተርክላስ (12 ክፍሎች)',
  prod_video_02: 'የማህበራዊ ሚዲያ ፈጣሪዎች 4K ሞሽን ግራፊክስ ጥቅል',
  prod_music_01: 'ጥልቅ ትኩረት፡ የስራ እና የንባብ Lo-Fi ድምጽ ጥቅል',
  prod_ticket_01: 'የአዲስ አበባ ቴክ እና ቀጥታ ንግድ ጉባኤ 2026 — VIP መግቢያ ቲኬት',
  prod_ticket_02: 'የፓን-አፍሪካ ፈጣሪዎች ጋላ እና የባህል ትርዒት መግቢያ ቲኬት',
};

/** Used until APP_URL is set to the real public address (see .env.example). */
export const PLACEHOLDER_SITE_URL = 'https://ter-ter.example';

export function resolveSiteUrl(raw: string | undefined): string {
  const value = raw?.trim();
  if (!value) return PLACEHOLDER_SITE_URL;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return PLACEHOLDER_SITE_URL;
    return url.origin;
  } catch {
    return PLACEHOLDER_SITE_URL;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function firstString(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  return undefined;
}

/** Meta for a request to the app shell: `/` with ?offering=<catalog id> and/or ?lang=am. */
export function metaForRequest(path: string, query: Record<string, unknown>, siteUrl: string): PageMeta {
  const lang: Language = firstString(query.lang) === 'am' ? 'am' : 'en';
  if (path !== '/' && path !== '/index.html') {
    // Views live in the URL hash, so any other path is not a page of its own.
    return { ...homeMeta(lang), robots: 'noindex,nofollow' };
  }
  const offering = firstString(query.offering);
  const catalogItem = offering && Object.hasOwn(CATALOG_PRICES, offering) ? CATALOG_PRICES[offering] : undefined;
  if (offering && catalogItem) {
    return productMeta(
      { id: offering, name: catalogItem.name, nameAm: CATALOG_NAMES_AM[offering], price: catalogItem.priceETB },
      lang,
      siteUrl,
    );
  }
  return homeMeta(lang);
}

export function renderHeadTags(meta: PageMeta, siteUrl: string): string {
  const canonical = absoluteUrl(siteUrl, meta.canonicalPath);
  const image = absoluteUrl(siteUrl, meta.image);
  const alt = (lang: Language) => absoluteUrl(siteUrl, langVariantPath(meta.canonicalPath, lang));
  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="robots" content="${meta.robots}" />`,
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    `<link rel="alternate" hreflang="en" href="${escapeHtml(alt('en'))}" />`,
    `<link rel="alternate" hreflang="am" href="${escapeHtml(alt('am'))}" />`,
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(alt('en'))}" />`,
    `<meta property="og:site_name" content="Ter-Ter" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:type" content="${meta.ogType}" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `<meta property="og:image" content="${escapeHtml(image)}" />`,
    `<meta property="og:locale" content="${meta.lang === 'am' ? 'am_ET' : 'en_US'}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`,
    `<script id="ld-json" type="application/ld+json">${jsonLdText(meta.jsonLd ?? siteJsonLd(siteUrl))}</script>`,
  ];
  return tags.map(tag => `    ${tag}`).join('\n');
}

// Tags in index.html that renderHeadTags replaces.
const REPLACED_TAGS = [
  /\s*<title>[\s\S]*?<\/title>/g,
  /\s*<meta\s+name="(?:description|robots|twitter:[a-z]+)"[^>]*>/g,
  /\s*<meta\s+property="og:[a-z_]+"[^>]*>/g,
  /\s*<link\s+rel="(?:canonical|alternate)"[^>]*>/g,
  /\s*<script\s+id="ld-json"[\s\S]*?<\/script>/g,
];

export function renderIndexHtml(template: string, meta: PageMeta, siteUrl: string): string {
  let html = template;
  for (const pattern of REPLACED_TAGS) html = html.replace(pattern, '');
  html = html.replace(/<html lang="[^"]*"/, `<html lang="${meta.lang}"`);
  return html.replace(/(<meta name="viewport"[^>]*>)/, `$1\n${renderHeadTags(meta, siteUrl)}`);
}

export function buildRobotsTxt(siteUrl: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    `Sitemap: ${absoluteUrl(siteUrl, '/sitemap.xml')}`,
    '',
  ].join('\n');
}

/** Home and every built-in catalog item, each in English and Amharic. Seller listings aren't listed yet. */
export function buildSitemapXml(siteUrl: string): string {
  const pages = ['/', ...Object.keys(CATALOG_PRICES).map(id => `/?offering=${encodeURIComponent(id)}`)];
  const entries = pages.flatMap(page =>
    (['en', 'am'] as const).map(lang => {
      const loc = absoluteUrl(siteUrl, langVariantPath(page, lang));
      const alternates = (['en', 'am'] as const)
        .map(alt => `    <xhtml:link rel="alternate" hreflang="${alt}" href="${escapeHtml(absoluteUrl(siteUrl, langVariantPath(page, alt)))}" />`)
        .join('\n');
      return `  <url>\n    <loc>${escapeHtml(loc)}</loc>\n${alternates}\n  </url>`;
    }),
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}
