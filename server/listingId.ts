// Seller listings carry a server-issued id: prod_<millis>_<8 hex>. The Firestore rules for
// `products` only accept new listings with this id shape (see firestore.rules).
export const SELLER_LISTING_ID_PATTERN = /^prod_[0-9]{1,16}_[0-9a-f]{8}$/;

export function isSellerListingId(id: string): boolean {
  return SELLER_LISTING_ID_PATTERN.test(id);
}
