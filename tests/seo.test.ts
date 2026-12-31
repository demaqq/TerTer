import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildRobotsTxt,
  buildSitemapXml,
  metaForRequest,
  PLACEHOLDER_SITE_URL,
  renderIndexHtml,
  resolveSiteUrl,
} from '../server/seo.ts';
import { CATALOG_PRICES } from '../server/catalogPrices.ts';
import { jsonLdText, productJsonLd, productMeta, tabMeta, langVariantPath } from '../src/utils/seo.ts';

const SITE = 'https://shop.example.et';
const template = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('APP_URL becomes the site address; anything else falls back to the placeholder', () => {
  assert.equal(resolveSiteUrl('https://shop.example.et/some/path'), SITE);
  assert.equal(resolveSiteUrl('MY_APP_URL'), PLACEHOLDER_SITE_URL);
  assert.equal(resolveSiteUrl('javascript:alert(1)'), PLACEHOLDER_SITE_URL);
  assert.equal(resolveSiteUrl(undefined), PLACEHOLDER_SITE_URL);
});

test('a catalog product link gets its own title, canonical, hreflang and Product data', () => {
  const html = renderIndexHtml(template, metaForRequest('/', { offering: 'prod_coffee_yirgacheffe' }, SITE), SITE);
  assert.match(html, /<title>Ethiopian Organic Yirgacheffe[^<]*· Ter-Ter<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/shop\.example\.et\/\?offering=prod_coffee_yirgacheffe" \/>/);
  assert.match(html, /hreflang="am" href="https:\/\/shop\.example\.et\/\?offering=prod_coffee_yirgacheffe&amp;lang=am"/);
  assert.match(html, /<meta property="og:type" content="product" \/>/);
  assert.equal((html.match(/<title>/g) || []).length, 1, 'one title');
  assert.equal((html.match(/name="description"/g) || []).length, 1, 'one description');
  assert.equal((html.match(/property="og:title"/g) || []).length, 1, 'one og:title');
  const ld = JSON.parse(html.match(/<script id="ld-json" type="application\/ld\+json">(.*?)<\/script>/)![1]);
  assert.equal(ld['@type'], 'Product');
  assert.equal(ld.offers.price, '2400.00');
  assert.equal(ld.offers.priceCurrency, 'ETB');
  assert.equal(ld.aggregateRating, undefined);
});

test('Amharic pages say so in <html lang> and keep lang=am in the canonical', () => {
  const html = renderIndexHtml(template, metaForRequest('/', { lang: 'am' }, SITE), SITE);
  assert.match(html, /<html lang="am"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/shop\.example\.et\/\?lang=am" \/>/);
  assert.match(html, /<title>የኢትዮጵያ ክፍት የገበያ መደብር · Ter-Ter<\/title>/);
});

test('unknown offerings and other paths fall back safely', () => {
  const unknown = metaForRequest('/', { offering: '<script>alert(1)</script>' }, SITE);
  assert.equal(unknown.canonicalPath, '/');
  const proto = metaForRequest('/', { offering: '__proto__' }, SITE);
  assert.equal(proto.canonicalPath, '/');
  const other = metaForRequest('/wp-admin', {}, SITE);
  assert.equal(other.robots, 'noindex,nofollow');
  const html = renderIndexHtml(template, other, SITE);
  assert.match(html, /<meta name="robots" content="noindex,nofollow" \/>/);
});

test('personal and partner views are noindex; the shop is indexable', () => {
  for (const tab of ['wallet', 'network', 'tracking', 'wishlist', 'compliance']) {
    assert.equal(tabMeta(tab, 'X', 'en').robots, 'noindex,nofollow', tab);
  }
  assert.equal(tabMeta('marketplace', 'Shop', 'en').robots, 'index,follow');
  assert.equal(tabMeta('delivery', 'Delivery', 'en').robots, 'index,follow');
});

test('product text cannot break out of the JSON-LD script or the tag attributes', () => {
  const product = { id: 'prod_1_aaaaaaaa', name: 'Pot </script><img src=x onerror=alert(1)>', price: 10, description: '"quoted" & <b>' };
  const text = jsonLdText(productJsonLd(product, 'en', SITE));
  assert.ok(!text.includes('</script>'));
  const html = renderIndexHtml(template, productMeta(product, 'en', SITE), SITE);
  assert.ok(!html.includes('<img src=x'));
  assert.ok(!html.includes('"quoted"'));
});

test('structured data and descriptions never mention earnings, commissions or PV', () => {
  for (const id of Object.keys(CATALOG_PRICES)) {
    const meta = metaForRequest('/', { offering: id }, SITE);
    const text = `${meta.title} ${meta.description} ${JSON.stringify(meta.jsonLd)}`.toLowerCase();
    for (const word of ['earn', 'commission', 'income', ' pv', 'downline', 'profit']) {
      assert.ok(!text.includes(word), `${id} mentions ${word}`);
    }
  }
});

test('robots.txt points to the sitemap; the sitemap lists each catalog item in both languages', () => {
  assert.match(buildRobotsTxt(SITE), /Disallow: \/api\//);
  assert.match(buildRobotsTxt(SITE), /Sitemap: https:\/\/shop\.example\.et\/sitemap\.xml/);
  const xml = buildSitemapXml(SITE);
  const locs = xml.match(/<loc>/g) || [];
  assert.equal(locs.length, (Object.keys(CATALOG_PRICES).length + 1) * 2);
  assert.match(xml, /<loc>https:\/\/shop\.example\.et\/\?offering=prod_ticket_02&amp;lang=am<\/loc>/);
  assert.equal(langVariantPath('/?offering=a&lang=am', 'en'), '/?offering=a');
});

test('the server keeps the same Amharic catalog names as the shop', async () => {
  const { CATALOG_NAMES_AM } = await import('../server/seo.ts');
  const source = readFileSync(new URL('../src/data/mockData.ts', import.meta.url), 'utf8');
  for (const id of Object.keys(CATALOG_PRICES)) {
    const match = source.match(new RegExp(`id: '${id}',\\s*\\n\\s*name: '(?:[^'\\\\]|\\\\.)*',\\s*\\n\\s*nameAm: '((?:[^'\\\\]|\\\\.)*)'`));
    assert.ok(match, `${id} has an Amharic name in mockData`);
    assert.equal(CATALOG_NAMES_AM[id], match[1], id);
  }
  const html = renderIndexHtml(template, metaForRequest('/', { offering: 'prod_habesha_kemis', lang: 'am' }, SITE), SITE);
  assert.match(html, /<title>በእጅ የተሸመነ/);
});
