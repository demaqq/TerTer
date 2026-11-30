import type { Language } from './translations';

const UNITS: Array<[RegExp, string]> = [
  [/^(\d+)\s*(?:min|mins|minute|minutes)\s+ago$/i, 'ደቂቃ'],
  [/^(\d+)\s*(?:hr|hrs|hour|hours)\s+ago$/i, 'ሰዓት'],
  [/^(\d+)\s*(?:day|days)\s+ago$/i, 'ቀን'],
  [/^(\d+)\s*(?:week|weeks)\s+ago$/i, 'ሳምንት'],
  [/^(\d+)\s*(?:month|months)\s+ago$/i, 'ወር'],
];

/**
 * Renders the English relative-time labels used in sample data ("12 mins ago",
 * "Yesterday, 3:40 PM", "Just now") in the active language.
 */
export function localizeRelativeTime(value: string | undefined, lang: Language): string {
  if (!value || lang !== 'am') return value ?? '';
  const trimmed = value.trim();
  if (/^just now$/i.test(trimmed)) return 'አሁን';
  for (const [pattern, unit] of UNITS) {
    const match = trimmed.match(pattern);
    if (match) return `ከ${match[1]} ${unit} በፊት`;
  }
  if (/^1\s+week\s+ago$/i.test(trimmed)) return 'ከ1 ሳምንት በፊት';
  return trimmed
    .replace(/^Today\b/i, 'ዛሬ')
    .replace(/^Yesterday\b/i, 'ትናንት');
}
