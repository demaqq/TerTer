export function readStoredArray<T>(key: string, fallback: T[] = [], isValidItem?: (item: unknown) => boolean): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    // Drop entries saved in an older or damaged shape instead of crashing the screen that shows them.
    return (isValidItem ? parsed.filter(isValidItem) : parsed) as T[];
  } catch {
    return fallback;
  }
}

let uniqueSeq = 0;

export function createUniqueId(prefix = 'id'): string {
  uniqueSeq = (uniqueSeq + 1) % 100000;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now()}_${uniqueSeq}_${Math.random().toString(36).slice(2, 6)}`;
}

export function sanitizeSafeMediaUrl(url: unknown, fallback = ''): string {
  if (typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 500_000) return fallback;
  if (/unsplash\.com|picsum\.photos/i.test(trimmed)) return fallback;

  if (
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('./assets/') ||
    trimmed.startsWith('blob:')
  ) {
    // Bundled catalog photos moved from hashed .jpg to .webp; URLs saved in a
    // browser before that change no longer exist, so use the fallback instead.
    if (/^\.?\/assets\/[a-z0-9_]+_\d{10,}-[\w-]{6,}\.jpg$/i.test(trimmed) && fallback) {
      return fallback;
    }
    return trimmed;
  }

  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }

  return fallback;
}