// Optional (CHECKOUT_TRUSTED_PROFILE=on): reads a signed-in buyer's own rank and referral code from
// their Firestore profile (users/{uid}), using their own ID token, so a modified browser can't pick
// a higher rank or hide its referral code to refer itself. The Firestore rules let only the owner
// read the profile and never let the browser change rank or refCode after the profile is created.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RankTier } from '../src/types/index.ts';

export interface TrustedProfile {
  rank: RankTier;
  refCode: string;
}

const VALID_RANKS: RankTier[] = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond'];
const TIMEOUT_MS = 4000;

type Target = { projectId: string; databaseId: string } | null;
let target: Target | undefined;

function getTarget(): Target {
  if (target !== undefined) return target;
  try {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const config = JSON.parse(readFileSync(path.join(here, '..', 'firebase-applet-config.json'), 'utf8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
    target = config.projectId ? { projectId: config.projectId, databaseId: config.firestoreDatabaseId || '(default)' } : null;
  } catch {
    target = null;
  }
  return target;
}

function stringField(fields: Record<string, unknown>, name: string): string | undefined {
  const f = fields[name];
  return f && typeof f === 'object' && typeof (f as { stringValue?: unknown }).stringValue === 'string'
    ? (f as { stringValue: string }).stringValue
    : undefined;
}

/** Parses a Firestore REST document into the two trusted fields, or null when they're missing or invalid. */
export function parseTrustedProfile(doc: unknown): TrustedProfile | null {
  const fields = (doc && typeof doc === 'object' ? (doc as { fields?: unknown }).fields : undefined) as
    | Record<string, unknown>
    | undefined;
  if (!fields) return null;
  const rank = stringField(fields, 'rank');
  const refCode = stringField(fields, 'refCode');
  if (!rank || !(VALID_RANKS as string[]).includes(rank) || !refCode) return null;
  return { rank: rank as RankTier, refCode: refCode.trim().slice(0, 40) };
}

/**
 * The buyer's profile, null when they have none yet (treated like a guest), or throws when Firestore
 * can't be reached (the checkout then answers 503 rather than trusting the browser).
 */
export async function loadTrustedProfile(
  uid: string,
  idToken: string,
  fetchImpl: typeof fetch = fetch
): Promise<TrustedProfile | null> {
  const t = getTarget();
  if (!t) throw new Error('Firebase project configuration is unavailable on the server.');
  const url =
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(t.projectId)}` +
    `/databases/${encodeURIComponent(t.databaseId)}/documents/users/${encodeURIComponent(uid)}`;
  const response = await fetchImpl(url, {
    headers: { Authorization: `Bearer ${idToken}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Profile lookup failed (${response.status})`);
  return parseTrustedProfile(await response.json());
}
