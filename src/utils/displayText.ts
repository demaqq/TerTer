import type { Language } from './translations';

// Amharic display text for fixed English values stored in catalog and delivery data.
// The stored values stay English (they are matched in code); only what is shown changes.

const DELIVERY_OPTIONS_AM: Record<string, string> = {
  'Instant Download': 'ወዲያውኑ ማውረድ',
  'Express Shipping': 'ፈጣን መላኪያ',
  'Standard Freight': 'መደበኛ ጭነት',
  'Live Stream Access': 'የቀጥታ ስርጭት መዳረሻ',
  'Digital Ticket Pass': 'ዲጂታል ትኬት',
  'Addis Moto Express': 'አዲስ ሞቶ ፈጣን መላኪያ',
  'Same-Day Courier': 'በዕለቱ መላኪያ',
  'Free Delivery': 'ነጻ መላኪያ',
};

const TRANSPORT_AM: Array<[RegExp, string]> = [
  [/Selam Bus/gi, 'ሰላም ባስ'],
  [/Express Shuttle/gi, 'ፈጣን ማመላለሻ'],
  [/Air Express/gi, 'በአየር'],
  [/\bBus\b/gi, 'አውቶቡስ'],
  [/\bTrain\b/gi, 'ባቡር'],
  [/\bPost\b/gi, 'ፖስታ'],
];

const CATEGORIES_AM: Record<string, string> = {
  'Electronics & Gadgets': 'ኤሌክትሮኒክስ',
  'Fashion & Apparel': 'ፋሽንና አልባሳት',
  'Ethiopian Coffee & Spices': 'የኢትዮጵያ ቡናና ቅመማቅመም',
  'Home & Living': 'የቤት እቃዎች',
  'Wellness & Beauty': 'ጤናና ውበት',
  'Handmade & Crafts': 'የእጅ ስራ',
  'Digital & Software': 'ዲጂታልና ሶፍትዌር',
  'Services & Experiences': 'አገልግሎቶች',
  'Events & Tickets': 'ዝግጅቶችና ትኬቶች',
  'General Goods': 'አጠቃላይ እቃዎች',
  'Tech & Solar': 'ቴክኖሎጂና ሶላር',
  'Eco & Home': 'የቤትና የአካባቢ እቃዎች',
  'Wellness & Superfoods': 'ጤናና ምግብ',
  'Digital & Education': 'ዲጂታልና ትምህርት',
  'Creative & Media': 'ፈጠራና ሚዲያ',
  'Live Events': 'ቀጥታ ዝግጅቶች',
};

export function localizeCategory(value: string | undefined, lang: Language): string {
  if (!value) return '';
  return lang === 'am' ? CATEGORIES_AM[value] ?? value : value;
}

export function localizeDeliveryOption(value: string | undefined, lang: Language): string {
  if (!value) return '';
  return lang === 'am' ? DELIVERY_OPTIONS_AM[value] ?? value : value;
}

export function localizeSellerName(value: string | undefined, lang: Language): string {
  if (!value) return '';
  if (lang !== 'am') return value;
  return value.replace(/\(Demo seller\)/g, '(የሙከራ ሻጭ)').replace(/\(Demo listing\)/g, '(የሙከራ ዝርዝር)');
}

/** "24 - 48 Hours (Selam Bus / Post)" → "24 - 48 ሰዓት (ሰላም ባስ / ፖስታ)" */
export function localizeEta(value: string | undefined, lang: Language): string {
  if (!value) return '';
  if (lang !== 'am') return value;
  let out = value
    .replace(/\bHours?\b/gi, 'ሰዓት')
    .replace(/\bMins?\b|\bMinutes?\b/gi, 'ደቂቃ')
    .replace(/\bDays?\b/gi, 'ቀን')
    .replace(/Instant Digital Access/gi, 'ወዲያውኑ ዲጂታል መዳረሻ');
  for (const [pattern, am] of TRANSPORT_AM) out = out.replace(pattern, am);
  return out;
}
