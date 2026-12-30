/** True when a listing promises free delivery. Shared, so the badge, the cart and the server agree. */
export function listingHasFreeDelivery(listing: { freeDelivery?: boolean; deliveryOption?: string }): boolean {
  return listing.freeDelivery === true ||
    ['Free Delivery', 'Instant Download', 'Digital Ticket Pass', 'Live Stream Access'].includes(listing.deliveryOption || '');
}
