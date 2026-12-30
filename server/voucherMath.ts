/** A voucher's terms. Pure data, so the cart and the server compute the same discount. */
export interface VoucherTerms {
  discountETB?: number;
  discountPercent?: number;
  maxDiscountETB?: number;
}

/** Discount in Birr for a subtotal; never more than the subtotal itself. */
export function calculateVoucherDiscountETB(terms: VoucherTerms, subtotalETB: number): number {
  const subtotal = Number.isFinite(subtotalETB) ? Math.max(0, subtotalETB) : 0;
  let discount = terms.discountETB ?? 0;
  if (terms.discountPercent && terms.discountPercent > 0) {
    discount = Number(((subtotal * terms.discountPercent) / 100).toFixed(2));
    if (terms.maxDiscountETB) discount = Math.min(discount, terms.maxDiscountETB);
  }
  return Math.min(discount, subtotal);
}
