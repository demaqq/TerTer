// Run with: npm test
// There's no Firestore emulator here, so these tests read the checks out of firestore.rules and run
// them in JavaScript (same RE2-compatible patterns), against what the app and the server really write.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createApiRoutes, type ApiResponse } from '../server/apiRoutes.ts';
import { validateAndScreenListing } from '../server/commerceEngine.ts';

const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
const engineSource = readFileSync(new URL('../server/commerceEngine.ts', import.meta.url), 'utf8');

/** The regex string inside `<fnName>(...)`'s n-th .matches('...') call, unescaped like the rules language does. */
function rulesPattern(fnName: string, index = 0): RegExp {
  const body = rules.slice(rules.indexOf(`function ${fnName}(`));
  const end = body.indexOf('\n    }');
  const found = [...body.slice(0, end).matchAll(/\.matches\('((?:[^'\\]|\\.)*)'\)/g)];
  assert.ok(found[index], `${fnName} has a matches() call #${index}`);
  const source = found[index][1].replace(/\\\\/g, '\\');
  const dotAll = source.startsWith('(?s)');
  return new RegExp(`^(?:${dotAll ? source.slice(4) : source})$`, dotAll ? 's' : '');
}

function screenedByServer(text: string): boolean {
  return !validateAndScreenListing({
    name: text, priceETB: 100, productType: 'physical', category: 'General Goods', inStock: 1, safetyCertified: true,
  }).valid;
}

const prohibited = rulesPattern('hasProhibitedText');
const refusedByRules = (text: string) => prohibited.test(text.toLowerCase());

test('the rules refuse the same prohibited words as the server screening', () => {
  const words = (src: string) =>
    new Set([...src.matchAll(/\\\\?b\(([^)]*)\)\\\\?b/g)].flatMap(m => m[1].split('|')).map(w => w.replace(/\\\\?s\+/g, ' ')));
  const serverWords = words(engineSource.slice(engineSource.indexOf('PROHIBITED_LISTING_PATTERNS'), engineSource.indexOf('PHYSICAL_PRODUCT_EXCLUDE')));
  const rulesWords = words(rules.slice(rules.indexOf('function hasProhibitedText'), rules.indexOf('function isImpersonatingName')));
  assert.ok(serverWords.size >= 20);
  assert.deepEqual([...rulesWords].sort(), [...serverWords].sort());

  const corpus = [
    'Brand new HANDGUN, cash only', 'rifle scope', 'Pure Cocaine', 'illicit   drug', 'credit card dump fresh',
    'counterfeit currency notes', 'Stolen card numbers', 'C4 blocks', 'LSD tabs',
    // allowed by both
    'Yirgacheffe coffee 500g', 'Rifleman novel (used)', 'Habesha kemis', 'Ecstatic dance class ticket',
    'ቡና ከይርጋጨፌ', 'Smartphone case', 'Explosively good berbere', 'card holder, leather',
  ];
  for (const text of corpus) {
    assert.equal(refusedByRules(text), screenedByServer(text), `same answer for "${text}"`);
  }
  assert.equal(refusedByRules('Line one\nAmmunition below'), true, 'a word on a later line is found too');
});

test('seller names cannot pose as the marketplace, a moderator or a verified seller', () => {
  const first = rulesPattern('isImpersonatingName', 0);
  const second = rulesPattern('isImpersonatingName', 1);
  const refused = (name: string) => first.test(name.toLowerCase()) || second.test(name.toLowerCase());
  // What the app itself writes stays allowed.
  for (const ok of ['Ter-Ter Partner (#77) (Demo seller)', 'Ter-Ter Partner (#ABC123)', 'Abebe Kebede', 'ሰላም ሱቅ', 'Administrative Supplies PLC']) {
    assert.equal(refused(ok), false, ok);
  }
  for (const bad of ['Ter-Ter Official Store', 'ADMIN', 'Verified Seller ✓', 'Ter Ter Support', 'Terter team', 'moderator desk']) {
    assert.equal(refused(bad), true, bad);
  }
});

test('a payout the server simulates passes the payout rules; a self-made "completed" one does not', async () => {
  const route = createApiRoutes({
    async resolveProductPrice() { return null; },
    registerListingPrice() {},
    environment: 'test',
    uptimeSeconds: () => 0,
  }).find(r => r.path === '/api/payouts/process')!;
  let payload: any;
  const res: ApiResponse = { status() { return res; }, json(v) { payload = v; return v; } };
  await route.handler({ body: { amount: 1250.5, gateway: 'telebirr', destination: '0911234567' }, authUser: { uid: 'u1' } }, res);

  const block = rules.slice(rules.indexOf('function isValidPayout'), rules.indexOf('function isValidLead'));
  const pattern = (field: string) => {
    const m = block.match(new RegExp(`data\\.${field}(?: is string && data\\.${field})?\\.matches\\('([^']+)'\\)`));
    assert.ok(m, `rules check ${field}`);
    return new RegExp(m[1]);
  };
  const gateways = [...block.match(/data\.gateway in \[([^\]]+)\]/)![1].matchAll(/'([a-z_]+)'/g)].map(m => m[1]);
  const passes = (p: Record<string, any>) =>
    pattern('id').test(p.payoutId ?? p.id) && pattern('txHash').test(p.txHash) && pattern('auditDigest').test(p.auditDigest) &&
    gateways.includes(p.gateway) && p.status === 'simulated' && p.amount >= 1 && p.amount <= 50_000_000;

  assert.ok(passes(payload), 'the server payout is accepted');
  assert.match(block, /data\.status == 'simulated'/);
  assert.equal(passes({ ...payload, status: 'completed' }), false);
  assert.equal(passes({ ...payload, gateway: 'paypal' }), false);
  assert.equal(passes({ ...payload, txHash: 'made-up' }), false);
  assert.equal(passes({ ...payload, auditDigest: 'HMAC-SHA256:fake' }), false);
});

test('browsers cannot write their own earnings history', () => {
  const block = rules.slice(rules.indexOf('match /transactions/{transactionId}'), rules.indexOf('match /payouts/{payoutId}'));
  assert.match(block, /allow create, update, delete: if false;/);
  assert.doesNotMatch(block, /allow create: if/);
  // The app only reads it.
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /setDoc\([^)]*'transactions'/);
});

test('Storage is closed: no rule opens any file', () => {
  const storage = readFileSync(new URL('../storage.rules', import.meta.url), 'utf8');
  assert.match(storage, /allow read, write: if false;/);
  assert.doesNotMatch(storage, /if true|request\.auth != null/);
  const firebaseJson = JSON.parse(readFileSync(new URL('../firebase.json', import.meta.url), 'utf8'));
  assert.equal(firebaseJson.storage.rules, 'storage.rules');
});

test('a new profile must use its own referral code, not anyone else\'s', () => {
  // src/data/mockData.ts imports images, so its formula is read and checked here instead of imported.
  const mock = readFileSync(new URL('../src/data/mockData.ts', import.meta.url), 'utf8');
  assert.match(mock, /const refCode = user\?\.refCode \|\| `TER-\$\{uid\.substring\(0, 6\)\.toUpperCase\(\)\}`;/);
  assert.match(mock, /refUrl: `https:\/\/terter\.io\/ref\/\$\{refCode\}`,/);
  const createEmptyAffiliateUser = ({ uid }: { uid: string }) => {
    const refCode = `TER-${uid.substring(0, 6).toUpperCase()}`;
    return { refCode, refUrl: `https://terter.io/ref/${refCode}` };
  };
  const block = rules.slice(rules.indexOf('function isOwnReferralCode'), rules.indexOf('function isValidUser'));
  const codeShape = new RegExp(block.match(/data\.refCode\.matches\('([^']+)'\)/)![1]);
  assert.match(block, /userId\.upper\(\)\.matches\('\^' \+ data\.refCode\.split\('-'\)\[1\] \+ '\.\*'\)/);
  assert.match(block, /data\.refUrl\.matches\('\^https:\/\/\[a-z0-9\.-\]\+\/ref\/' \+ data\.refCode \+ '\$'\)/);
  const ownCode = (uid: string, refCode: string, refUrl: string) =>
    (uid.length >= 6
      ? codeShape.test(refCode) && new RegExp(`^${refCode.split('-')[1]}.*`).test(uid.toUpperCase())
      : refCode === `TER-${uid.toUpperCase()}`) &&
    new RegExp(`^https://[a-z0-9.-]+/ref/${refCode}$`).test(refUrl);

  for (const uid of ['aB3dE9fGhIjKlMnOpQrStUvWxYz1', 'q1w2e3r4t5y6u7i8o9p0asdfghjk', 'abc']) {
    const user = createEmptyAffiliateUser({ uid });
    assert.ok(ownCode(uid, user.refCode, user.refUrl), `the app's code for ${uid} passes`);
  }
  const uid = 'aB3dE9fGhIjKlMnOpQrStUvWxYz1';
  assert.equal(ownCode(uid, 'TER-ZZZZZZ', 'https://terter.io/ref/TER-ZZZZZZ'), false, 'someone else\'s code');
  assert.equal(ownCode(uid, 'TER-AB3DE9', 'https://evil.example/ref/TER-OTHER1'), false, 'link to another code');
  assert.equal(ownCode(uid, 'TER-AB-DE9', 'https://terter.io/ref/TER-AB-DE9'), false, 'dashes inside the code');
  assert.equal(ownCode(uid, 'TER-AB3DE9', 'javascript:alert(1)//ref/TER-AB3DE9'), false, 'not a web link');
});
