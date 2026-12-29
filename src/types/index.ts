export type RankTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond';

export interface RankDefinition {
  name: RankTier;
  pvThreshold: number;
  gvThreshold: number;
  directCommissionRate: number;
  tierOverrides: number[];
  badgeColor: string;
  iconName: string;
  description: string;
}

export interface DownlineMember {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  tier: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  rank: RankTier;
  pvMonthly: number;
  gvMonthly: number;
  status: 'active' | 'top_performer' | 'inactive';
  sponsorId: string;
  sponsorName?: string;
  directReferralsCount: number;
  joinedDate: string;
  totalSalesCount: number;
  earningsContributedToYou: number;
  personalBio?: string;
  topOffering?: string;
}

export type KYCStatus = 'unverified' | 'pending_submission' | 'in_review' | 'verified' | 'rejected';

export interface KYCData {
  fullName: string;
  idType: 'passport' | 'national_id' | 'fayda_id' | 'kebele_id' | 'drivers_license';
  idNumber?: string;
  country: string;
  residentialAddress: string;
  taxIdOrTin?: string; // Ethiopian Ministry of Revenues (MoR) TIN
  tinNumber?: string;
  faydaFinNumber?: string; // Fayda Digital ID (FIN)
  faydaPhotoUrl?: string; // Fayda Digital National ID Photo
  dateOfBirth?: string;
  businessLicenseNumber?: string; // Trade Ministry Commercial Registration
  documentFrontUrl?: string;
  selfieUrl?: string;
  submittedAt?: string;
  verifiedAt?: string;
  complianceDigest?: string;
  complianceTier:
    | 'Tier 1 - Basic Affiliate'
    | 'Tier 2 - Full Verified Merchant & Global Payouts'
    | 'Details submitted; verification pending'
    | 'Verification not connected'
    | 'Demo details submitted; identity not verified';
}

export type CurrencyMode = 'ETB';

export interface AffiliateUser {
  id: string;
  name: string;
  handle: string;
  email: string;
  phone?: string;
  city?: string;
  avatar: string;
  refCode: string;
  refUrl: string;
  joinedDate: string;
  rank: RankTier;
  sponsorName: string;
  sponsorId: string;
  referredByCode?: string;
  personalVolumePV: number;
  groupVolumeGV: number;
  directReferralsCount: number;
  totalNetworkCount: number;
  // KYC & Merchant Verification Status
  kycStatus: KYCStatus;
  kycData?: KYCData;
  faydaPhotoUrl?: string;
  canSell: boolean;
  canWithdraw: boolean;
  hasSubmittedTinAndFayda?: boolean;
  nonCompliancePenaltyActive?: boolean;
  wallet: {
    availableCash: number;
    escrowCash: number;
    lifetimeEarned: number;
    autoPayoutEnabled: boolean;
    autoPayoutThreshold: number;
    defaultPayoutMethod: 'telebirr' | 'ebirr' | 'cbe_birr' | 'cbe_bank' | 'boa_bank' | 'awash_bank' | 'chapa';
    telebirrNumber?: string;
    ebirrNumber?: string;
    cbeAccountNumber?: string;
    boaAccountNumber?: string;
    awashAccountNumber?: string;
    tinNumber?: string;
    cryptoWalletAddress?: string;
    bankAccountEnding?: string;
    taxWithholdingRate?: number; // Illustrative rate only; no real withholding is performed
    taxWithheldYTD?: number; // Simulated withholding total; no funds are sent to a tax authority
    whtWithheldETB?: number;
  };
}

export type ProductType = 
  | 'physical' 
  | 'electronics'
  | 'fashion'
  | 'coffee_food'
  | 'home'
  | 'wellness'
  | 'handmade'
  | 'digital' 
  | 'service'
  | 'lecture' 
  | 'video' 
  | 'music' 
  | 'ticket' 
  | 'general';

export type ProductCategory = 
  | 'Electronics & Gadgets'
  | 'Fashion & Apparel'
  | 'Ethiopian Coffee & Spices'
  | 'Home & Living'
  | 'Wellness & Beauty'
  | 'Handmade & Crafts'
  | 'Digital & Software'
  | 'Services & Experiences'
  | 'Events & Tickets'
  | 'General Goods'
  | 'Tech & Solar'
  | 'Eco & Home'
  | 'Wellness & Superfoods'
  | 'Digital & Education'
  | 'Creative & Media'
  | 'Live Events';

export interface ProductItem {
  id: string;
  name: string;
  nameAm?: string;
  productType: ProductType;
  category: ProductCategory;
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  isNew?: boolean;
  addedAt?: string;
  pvPoints: number; // Volume points generated in ETB
  commissionRate: number; // Overall affiliate pool split e.g. 0.25 (25%)
  description: string;
  descriptionAm?: string;
  sellerId: string;
  sellerName: string;
  sellerAvatar?: string;
  sellerRank?: RankTier;
  imageUrl: string;
  images?: string[]; // Up to 3 product/media photos
  inStock: number;
  rating: number;
  reviewCount: number;
  salesCount: number;
  isP2P: boolean;
  deliveryOption: 'Instant Download' | 'Express Shipping' | 'Standard Freight' | 'Live Stream Access' | 'Digital Ticket Pass' | 'Addis Moto Express' | 'Same-Day Courier' | 'Free Delivery';
  freeDelivery?: boolean;
  // Managed Merchant of Record & Anonymous Verification fields:
  isAnonymous?: boolean;
  verificationStatus?: 'verified' | 'pending_review' | 'certified';
  curatorBadge?: string;
  escrowHoldPeriodDays?: number;
  fulfillmentType?: 'instant_digital' | 'live_stream' | 'escrow_physical' | 'ticket_pass';
  // Open Marketplace Safety & Customer-Wise Attributes:
  safetyCertified?: boolean; // Certified non-harmful, compliant item
  isHarmfulScreened?: boolean; // Passed banned weapons/toxins screening
  warrantyPeriod?: string; // e.g. "1 Year Warranty", "7-Day Return Guarantee"
  city?: string; // Normalized marketplace city for City Filter e.g. "Addis Ababa", "Yirgacheffe"
  origin?: string; // e.g. "Addis Ababa, Ethiopia", "Yirgacheffe, Sidama"
  originAm?: string;
  ethiopianMade?: boolean;
  // Specific media/event properties:
  eventDate?: string;
  duration?: string;
  seatsRemaining?: number;
  audioSampleTitle?: string;
  venueLocation?: string;
}

export interface CommissionTransaction {
  id: string;
  timestamp: string;
  type: 'direct_sale' | 'tier_override';
  amount: number;
  taxWithheld?: number;
  netAmount?: number;
  tierLevel?: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  productName?: string;
  downlineName?: string;
  buyerName?: string;
  status: 'completed' | 'escrow' | 'payout_sent';
  txHash: string;
  auditDigest?: string;
}

export interface PayoutRecord {
  id: string;
  timestamp: string;
  gateway: 'telebirr' | 'ebirr' | 'cbe_birr' | 'cbe_bank' | 'boa_bank' | 'awash_bank' | 'chapa';
  amount: number;
  destination: string;
  status: 'processing' | 'completed' | 'failed' | 'simulated';
  txHash: string;
  auditDigest: string;
}

export interface NotificationEvent {
  id: string;
  timestamp: string;
  type: 'lead_click' | 'new_downline' | 'commission_earned' | 'rank_up' | 'payout_processed' | 'order_status';
  title: string;
  message: string;
  /** Optional Amharic versions; fall back to title/message. */
  titleAm?: string;
  messageAm?: string;
  read: boolean;
  amount?: number;
}

export interface CartItem {
  product: ProductItem;
  quantity: number;
}

export interface LeadItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  source: 'LinkedIn' | 'TikTok Funnel' | 'Google Ads' | 'Referral Vanity Link' | 'Webinar Registration';
  score: number; // 0 - 100 lead intent
  status: 'new' | 'contacted' | 'webinar_attended' | 'qualified' | 'signed_up';
  interestedItem: string;
  lastActive: string;
  notes: string;
  suggestedAction: string;
}

export interface GlobalRankItem {
  rankPosition: number;
  name: string;
  avatar: string;
  country: string;
  countryFlag: string;
  rankTitle: string;
  annualEarnings: string;
  monthlyVolume: string;
  teamSize: string;
  momentumScore: number;
  change: '+1' | '+2' | '+3' | '0' | 'HOT';
}

export type UserMode = 'shopper' | 'partner';

export type CustomerOrderStatus = 
  | 'confirmed' 
  | 'processing' 
  | 'dispatched' 
  | 'out_for_delivery' 
  | 'delivered'
  | 'accepted'
  | 'disputed'
  | 'refunded';

export interface CustomerOrderItem {
  productId: string;
  name: string;
  productType: ProductType;
  quantity: number;
  priceETB: number;
  imageUrl?: string;
}

export interface OrderDisputeCase {
  id: string;
  orderId: string;
  reason: 'damaged_item' | 'wrong_item' | 'missing_units' | 'quality_mismatch' | 'delayed_delivery';
  notes: string;
  openedAt: string;
  status: 'open' | 'under_review' | 'resolved_partial_refund' | 'resolved_full_refund';
}

export interface RefundBreakdownSantim {
  orderId: string;
  unitsRefunded: number;
  totalUnitsBeforeRefund: number;
  isFinalUnitRefund: boolean;
  unitRefundSantim: number;
  discountClawbackSantim: number;
  deliveryFeeRefundSantim: number;
  totalCustomerRefundSantim: number;
  totalCustomerRefundETB: number;
  loyaltyPointsReversed: number;
  commissionClawbackETB: number;
  commissionClawbackTiers: Array<{ level: number; ratePercent: number; clawbackETB: number }>;
  sellerDebitETB: number;
  platformFeeReversedETB: number;
  explanationEn: string;
  explanationAm: string;
}

export interface CustomerOrder {
  id: string; // e.g. 'ORD-ET-849201'
  txHash: string;
  timestamp: string;
  customerName: string;
  customerPhone: string;
  deliveryCity: string;
  deliverySubcity?: string;
  deliveryAddress: string;
  deliveryMethod: 'express_moto' | 'instant_digital' | 'regional_express';
  paymentGateway: 'telebirr' | 'cbe_birr' | 'cbe_bank' | 'boa_bank' | 'awash_bank' | 'card';
  status: CustomerOrderStatus;
  items: CustomerOrderItem[];
  subtotalETB: number;
  deliveryFeeETB: number;
  discountETB: number;
  totalETB: number;
  loyaltyPointsEarned: number;
  estimatedDelivery: string;
  courierName?: string;
  courierPhone?: string;
  courierVehicle?: string;
  recommenderHandle?: string;
  /** Rank whose commission tiers were paid on this order; refunds reverse the same tiers. */
  commissionRank?: RankTier;
  disputeCase?: OrderDisputeCase;
  santimBreakdown?: {
    subtotalSantim: number;
    discountSantim: number;
    deliveryFeeSantim: number;
    totalSantim: number;
  };
}

export interface CustomerReview {
  id: string;
  productId: string;
  productName: string;
  orderId?: string;
  customerName: string;
  avatar?: string;
  location: string;
  rating: number; // 1 to 5
  date: string;
  verifiedPurchase: boolean;
  comment: string;
  helpfulCount: number;
}

export interface CircleProfile {
  optedIn: boolean;
  interests: string[];
  preferredCity: string;
  trustedSellers: string[];
  sharedRecommendationsEnabled: boolean;
}

export interface CircleRecommendation {
  productId: string;
  score: number;
  reasonEn: string;
  reasonAm: string;
  matchedSignals: string[];
  recommenderHandle?: string;
}

export type CheckoutSimulationResponse = {
  success: true;
  simulated: true;
  idempotentReplay?: boolean;
  orderId: string;
  totalAmount: number;
  totalPV: number;
  txHash: string;
  auditDigest?: string;
  subtotalETB?: number;
  deliveryFeeETB?: number;
  discountETB?: number;
  totalETB?: number;
  loyaltyPointsEarned?: number;
  appliedVoucher?: string | null;
  recommenderHandle?: string | null;
  santimBreakdown?: {
    subtotalSantim: number;
    discountSantim: number;
    deliveryFeeSantim: number;
    totalSantim: number;
  };
  commissionsDistributed: {
    platformFee: number;
    directAffiliate: number;
    tier2Sponsor: number;
    tier3Sponsor: number;
    tier4Sponsor: number;
    tier5Sponsor: number;
    tier6Sponsor: number;
    tier7Sponsor: number;
    sellerNetProceeds: number;
  };
  etbSplit?: {
    platformFeeETB: number;
    tier1CommissionETB: number;
    uplineOverridesETB: number;
    sellerNetETB: number;
    effectiveDirectPct: number;
    effectiveUplinePct: number;
    effectiveSellerPct: number;
  };
  commissionTiers: Array<{ level: number; amount: number }>;
  order?: CustomerOrder;
  message: string;
};

export interface CommissionSplit {
  totalCents: number;
  platformFeeCents: number;
  directCommissionCents: number;
  tierCommissionCents: number[];
  sellerProceedsCents: number;
}



