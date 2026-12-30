// Server-side price list for the built-in catalog (mirrors INITIAL_PRODUCTS in src/data/mockData.ts).
// Checkout uses these prices instead of whatever price the browser sends.
// Keep in sync when editing the seeded catalog.
import type { ProductType } from '../src/types/index.ts';

export interface CatalogPriceEntry {
  name: string;
  productType: ProductType;
  priceETB: number;
  /** Physical items whose catalog entry promises free delivery. */
  freeDelivery?: boolean;
}

export const CATALOG_PRICES: Readonly<Record<string, CatalogPriceEntry>> = {
  prod_coffee_yirgacheffe: { name: 'Ethiopian Organic Yirgacheffe Grade 1 Specialty Coffee (500g)', productType: 'coffee_food', priceETB: 2400, freeDelivery: true },
  prod_berbere_honey: { name: 'Addis Artisanal Berbere Spice & Raw Highlands Forest Honey Set', productType: 'coffee_food', priceETB: 3200, freeDelivery: true },
  prod_smartphone_a55: { name: 'Samsung Galaxy A55 5G Dual SIM (256GB / 8GB RAM, Awesome Navy)', productType: 'electronics', priceETB: 58500 },
  prod_earbuds_anc: { name: 'SonicPro Wireless ANC Bluetooth Earbuds with Transparency Mode', productType: 'electronics', priceETB: 6800, freeDelivery: true },
  prod_solar_x1: { name: 'AeroVolt 100W Eco Solar Power Station with Fast USB-C PD', productType: 'physical', priceETB: 34500 },
  prod_habesha_kemis: { name: 'Handwoven Ethiopian Royal Tibeb Shema Kemis (Traditional Dress)', productType: 'fashion', priceETB: 14500, freeDelivery: true },
  prod_leather_bag: { name: 'Addis Full-Grain Ethiopian Leather Laptop Briefcase (15.6")', productType: 'handmade', priceETB: 11800 },
  prod_purifier_m1: { name: 'AeroPure Silent HEPA Desk Air Purifier', productType: 'home', priceETB: 18900 },
  prod_superfood_m3: { name: 'ZenBio Organic Matcha & Mushroom Elixir', productType: 'wellness', priceETB: 6900, freeDelivery: true },
  prod_video_01: { name: 'Digital Sales & Online Marketing Masterclass (12 modules)', productType: 'digital', priceETB: 12500 },
  prod_video_02: { name: 'Viral Motion Graphics & Social Media Creator Toolkit', productType: 'digital', priceETB: 8400 },
  prod_music_01: { name: 'Deep Focus: Binaural Waves & Ambient Lo-Fi Audio Pack', productType: 'digital', priceETB: 2800 },
  prod_ticket_01: { name: 'Addis Tech & Direct Trade Summit 2026 - Executive VIP Pass', productType: 'ticket', priceETB: 15000 },
  prod_ticket_02: { name: 'Pan-African Creative Gala & Cultural Showcase Ticket', productType: 'ticket', priceETB: 4900 },
};
