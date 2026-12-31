// Content-Security-Policy for the app's pages (not /api), built in one place so it can be tested.
import { createHash } from 'node:crypto';

export interface CspOptions {
  /** Development (Vite dev server): allows eval and websocket hot reload. */
  isDev: boolean;
  /**
   * sha256 sources of the page's own inline scripts. When given, they replace 'unsafe-inline', so a
   * script injected into the page can't run. Empty: 'unsafe-inline' (dev, or the page couldn't be read).
   */
  inlineScriptHashes?: string[];
  /** Who may show the app in a frame. Defaults: dev allows Google AI Studio's preview; production only 'self'. */
  frameAncestors?: string[];
}

/** AI Studio shows the dev server in a frame on these hosts. */
export const AI_STUDIO_FRAME_ANCESTORS = [
  'https://aistudio.google.com',
  'https://*.google.com',
  'https://*.googleusercontent.com',
  'https://*.usercontent.goog',
];

const GOOGLE_SCRIPT_HOSTS = 'https://apis.google.com https://accounts.google.com https://www.gstatic.com https://www.google.com';

export function buildContentSecurityPolicy(options: CspOptions): string {
  const hashes = (options.inlineScriptHashes ?? []).map(h => `'${h}'`);
  const inline = hashes.length > 0 ? hashes.join(' ') : "'unsafe-inline'";
  const frameAncestors = options.frameAncestors && options.frameAncestors.length > 0
    ? options.frameAncestors
    : options.isDev ? AI_STUDIO_FRAME_ANCESTORS : [];
  return [
    "default-src 'self'",
    `script-src 'self' ${inline}${options.isDev ? " 'unsafe-eval'" : ''} ${GOOGLE_SCRIPT_HOSTS}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https:",
    `connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://apis.google.com https://accounts.google.com wss://*.firebaseio.com${options.isDev ? ' ws: wss:' : ''}`,
    "frame-src 'self' https://accounts.google.com https://*.firebaseapp.com https://*.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors 'self'${frameAncestors.length > 0 ? ` ${frameAncestors.join(' ')}` : ''}`,
  ].join('; ');
}

/**
 * sha256 CSP sources for every inline script in the page that a browser would run. JSON-LD and
 * other data blocks are skipped: browsers never run them, and CSP doesn't apply to them.
 */
export function inlineScriptHashes(html: string): string[] {
  const hashes: string[] = [];
  const scriptTag = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(scriptTag)) {
    const attrs = match[1] ?? '';
    if (/\ssrc\s*=/i.test(attrs)) continue;
    const type = attrs.match(/\stype\s*=\s*["']?([^"'\s>]+)/i)?.[1]?.toLowerCase();
    if (type && !['text/javascript', 'module', 'application/javascript'].includes(type)) continue;
    const body = match[2];
    if (!body.trim()) continue;
    hashes.push(`sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}`);
  }
  return hashes;
}

/** Parses FRAME_ANCESTORS (space- or comma-separated https origins, wildcards allowed). Invalid entries are dropped. */
export function parseFrameAncestors(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[\s,]+/)
    .map(s => s.trim())
    .filter(s => /^https:\/\/(\*\.)?[a-z0-9.-]+(:\d+)?$/i.test(s));
}
