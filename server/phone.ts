export function isValidEthiopianPhone(rawPhone?: string): boolean {
  if (!rawPhone || !rawPhone.trim()) return true;
  const compact = rawPhone.replace(/[\s()-]/g, '');
  return /^(\+?251|0)?[79]\d{8}$/.test(compact);
}
