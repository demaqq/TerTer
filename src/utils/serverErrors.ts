// Amharic versions of the server's user-facing error messages. The server answers in
// English; the client shows these instead when the interface is in Amharic.
const AM: Record<string, string> = {
  'A listing title is required.': 'የምርቱ ርዕስ ያስፈልጋል።',
  'A valid payout destination is required.': 'ትክክለኛ የክፍያ መቀበያ ቁጥር ያስፈልጋል።',
  'A valid price in Br (at least 1 Br) is required.': 'ትክክለኛ ዋጋ (ቢያንስ 1 ብር) ያስፈልጋል።',
  'Authentication required. Please sign in with Google to simulate payouts.': 'ክፍያ ለመሞከር በGoogle ይግቡ።',
  'Authentication required. Please sign in with Google to submit compliance details.': 'የማንነት ዝርዝሮችን ለማስገባት በGoogle ይግቡ።',
  'Authentication required. Please sign in with Google.': 'እባክዎ በGoogle ይግቡ።',
  'Cart contains an invalid product or quantity.': 'ጋሪው ልክ ያልሆነ ምርት ወይም ብዛት ይዟል።',
  'Cart must contain between 1 and 100 items.': 'ጋሪው ከ1 እስከ 100 እቃዎች መያዝ አለበት።',
  'Cart total is invalid.': 'የጋሪው ድምር ልክ አይደለም።',
  'Could not confirm item prices right now. Please try again shortly.': 'የእቃዎቹን ዋጋ አሁን ማረጋገጥ አልተቻለም። እባክዎ ትንሽ ቆይተው ይሞክሩ።',
  'Full legal name is required.': 'ሙሉ ህጋዊ ስም ያስፈልጋል።',
  'Invalid payout amount.': 'ልክ ያልሆነ የክፍያ መጠን።',
  'Inventory quantity is out of range.': 'የክምችት ብዛቱ ከሚፈቀደው ውጭ ነው።',
  'Legal name and country are required.': 'ህጋዊ ስምና ሀገር ያስፈልጋሉ።',
  'Listing rejected by safety screening: prohibited or hazardous items are not permitted.': 'ምርቱ በደህንነት ፍተሻ ተቀባይነት አላገኘም፤ የተከለከሉ ወይም አደገኛ እቃዎች አይፈቀዱም።',
  'One of the items in your cart is no longer available. Please remove it and try again.': 'በጋሪዎ ውስጥ ካሉት እቃዎች አንዱ አሁን አይገኝም። እባክዎ አስወግደው እንደገና ይሞክሩ።',
  'Payout amount must be between 1 Br and 50,000,000 Br.': 'የክፍያ መጠኑ ከ1 እስከ 50,000,000 ብር መሆን አለበት።',
  'Phone number must be a valid Ethiopian mobile number (e.g. +251 91 123 4567 or 0911234567).': 'ስልክ ቁጥሩ ትክክለኛ የኢትዮጵያ ሞባይል ቁጥር መሆን አለበት (ምሳሌ: +251 91 123 4567 ወይም 0911234567)።',
  'Price must be between 1 Br and 10,000,000 Br.': 'ዋጋው ከ1 እስከ 10,000,000 ብር መሆን አለበት።',
  'Safety certification confirmation is required.': 'የደህንነት ማረጋገጫ ያስፈልጋል።',
  'Something went wrong on our side. Please try again.': 'በእኛ በኩል ችግር ተፈጥሯል። እባክዎ እንደገና ይሞክሩ።',
  'The request could not be processed.': 'ጥያቄው ሊስተናገድ አልቻለም።',
  'Too many requests. Please try again shortly.': 'በጣም ብዙ ጥያቄዎች ተልከዋል። እባክዎ ትንሽ ቆይተው ይሞክሩ።',
  'Unsupported payout gateway.': 'ይህ የክፍያ መንገድ አይደገፍም።',
  'This voucher is no longer valid. Remove the voucher and try again.': 'ይህ ኩፖን ከእንግዲህ አይሰራም። ኩፖኑን አንስተው እንደገና ይሞክሩ።',
  'Your order is below the minimum for this voucher. Remove the voucher and try again.': 'ትዕዛዝዎ ለዚህ ኩፖን ከሚያስፈልገው ዝቅተኛ መጠን በታች ነው። ኩፖኑን አንስተው እንደገና ይሞክሩ።',
  'Choose how many units to refund, up to the number ordered.': 'የሚመለሰውን ብዛት ይምረጡ፤ ከታዘዘው ብዛት መብለጥ የለበትም።',
  'Choose which item to refund.': 'የሚመለሰውን እቃ ይምረጡ።',
  'Voucher code is required.': 'የቅናሽ ኮድ ያስፈልጋል።',
};

export const NETWORK_ERROR_EN = 'Can’t reach the server. Check your connection and try again.';
const NETWORK_ERROR_AM = 'ከአገልጋዩ ጋር መገናኘት አልተቻለም። ግንኙነትዎን አረጋግጠው እንደገና ይሞክሩ።';

/** Returns the message in the language currently shown (read from <html lang>). */
export function localizeServerError(message: string): string {
  const lang = typeof document !== 'undefined' ? document.documentElement.lang : 'en';
  if (lang !== 'am') return message;
  if (message === NETWORK_ERROR_EN) return NETWORK_ERROR_AM;
  const status = message.match(/^Request failed \((\d+)\)$/);
  if (status) return `ጥያቄው አልተሳካም (${status[1]})`;
  return AM[message] ?? message;
}
