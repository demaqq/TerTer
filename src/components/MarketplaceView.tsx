import React, { useState, useEffect, useRef } from 'react';
import {
  ShoppingBag,
  Search,
  Plus,
  Star,
  ShoppingCart,
  Zap,
  ShieldCheck,
  Truck,
  Check,
  X,
  Tag,
  Sparkles,
  Info,
  Calendar,
  Clock,
  Play,
  Pause,
  Ticket,
  Package,
  CheckCircle2,
  Download,
  FileCheck,
  Eye,
  ArrowRight,
  Trash2,
  ChevronUp,
  ChevronDown,
  Maximize2,
  Minimize2,
  Phone,
  Heart,
  MapPin,
  Smartphone,
  Coffee,
  Shirt,
  AlertTriangle,
  Users,
  RotateCcw,
} from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { ProductItem, CartItem, AffiliateUser, ProductType, UserMode, CustomerOrder, CheckoutSimulationResponse, CircleProfile, CircleRecommendation } from '../types';
import { Language, translations } from '../utils/translations';
import { localizeDeliveryOption, localizeEta, localizeSellerName } from '../utils/displayText';
import { applyHeadMeta } from '../utils/headMeta';
import { homeMeta, productMeta, sellerMeta } from '../utils/seo';
import { LOCAL_PRODUCT_IMAGE_BY_TYPE } from '../data/mockData';
import { useCommerceConfig } from '../hooks/useCommerceConfig';
import { ApiError, apiFetch } from '../utils/apiClient';
import { listingHasFreeDelivery } from '../../server/freeDelivery';
import { calculateVoucherDiscountETB, type VoucherTerms } from '../../server/voucherMath';
import { sanitizeSafeMediaUrl } from '../utils/guards';

const ProductDetailModal = React.lazy(() =>
  import('./ProductDetailModal').then(module => ({ default: module.ProductDetailModal }))
);

const isPhysicalProductType = (type: ProductType): boolean =>
  !['digital', 'lecture', 'video', 'music', 'ticket', 'service'].includes(type);

const KNOWN_ETHIOPIAN_CITIES = [
  'Addis Ababa',
  'Yirgacheffe',
  'Gonder',
  'Hawassa',
  'Adama',
  'Bahir Dar',
  'Dire Dawa',
  'Jimma',
  'Mekelle',
] as const;

const extractProductCity = (p: ProductItem): string => {
  if (p.city && p.city.trim()) return p.city.trim();
  const source = `${p.origin || ''} ${p.venueLocation || ''}`.trim();
  if (source) {
    const lower = source.toLowerCase();
    const matched = KNOWN_ETHIOPIAN_CITIES.find(city => lower.includes(city.toLowerCase()));
    if (matched) return matched;
    const firstSegment = source.split(',')[0]?.trim();
    if (firstSegment) return firstSegment;
  }
  return 'Addis Ababa';
};

const hasFreeDelivery = listingHasFreeDelivery;

const isOnSaleProduct = (p: ProductItem): boolean =>
  Boolean(
    (typeof p.discountPercent === 'number' && p.discountPercent > 0) ||
    (typeof p.originalPrice === 'number' && p.originalPrice > p.price)
  );

const getProductDiscountPercent = (p: ProductItem): number => {
  if (typeof p.discountPercent === 'number' && p.discountPercent > 0) return p.discountPercent;
  if (typeof p.originalPrice === 'number' && p.originalPrice > p.price && p.originalPrice > 0) {
    return Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100);
  }
  return 0;
};

const DEFAULT_CIRCLE_PROFILE: CircleProfile = {
  optedIn: false,
  interests: ['Coffee & Spices', 'Handmade & Crafts'],
  preferredCity: 'Addis Ababa',
  trustedSellers: [],
  sharedRecommendationsEnabled: true,
};

const HERO_SLIDES = [
  {
    src: `${import.meta.env.BASE_URL}assets/aistudio/heritage-hero_6e2f7250.webp`,
    objectPosition: 'object-right',
  },
  {
    src: `${import.meta.env.BASE_URL}assets/aistudio/market-house_acd1e82c.webp`,
    objectPosition: 'object-center',
  },
  {
    src: `${import.meta.env.BASE_URL}assets/aistudio/patterns_87e91ed5.webp`,
    objectPosition: 'object-center',
  },
] as const;

interface CheckoutPayload {
  buyerName: string;
  buyerPhone?: string;
  deliverySubcity?: string;
  deliveryAddress?: string;
  paymentGateway?: CustomerOrder['paymentGateway'];
  voucherCode?: string;
  idempotencyKey?: string;
  recommenderHandle?: string;
}

interface MarketplaceViewProps {
  products: ProductItem[];
  currentUser: AffiliateUser;
  cart: CartItem[];
  addToCart: (product: ProductItem, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  onAddNewProduct: (product: ProductItem) => void;
  onOpenAddOfferingModal?: () => void;
  onSimulateCheckout: (payload: CheckoutPayload | string) => Promise<CheckoutSimulationResponse>;
  isDark: boolean;
  lang: Language;
  userMode?: UserMode;
  wishlist?: string[];
  onToggleWishlist?: (productId: string) => void;
  onOrderCreated?: (order: CustomerOrder) => void;
  onNavigateToTracking?: (orderId?: string) => void;
}

const createIdempotencyKey = (): string =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  products,
  currentUser,
  cart,
  addToCart,
  removeFromCart,
  clearCart,
  onAddNewProduct,
  onOpenAddOfferingModal,
  onSimulateCheckout,
  isDark,
  lang,
  userMode = 'shopper',
  wishlist = [],
  onToggleWishlist,
  onOrderCreated,
  onNavigateToTracking,
}) => {
  const t = translations[lang];
  const { config: commerceConfig } = useCommerceConfig();

  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedSeller, setSelectedSeller] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isMiniCheckoutOpen, setIsMiniCheckoutOpen] = useState(false);
  const [isMiniCheckoutMinimized, setIsMiniCheckoutMinimized] = useState(false);
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [isNewListingOpen, setIsNewListingOpen] = useState(false);
  const [buyerName, setBuyerName] = useState('Yonas T. (Customer - Addis Ababa)');
  const [buyerPhone, setBuyerPhone] = useState('+251 91 123 4567');
  const [selectedSubcity, setSelectedSubcity] = useState('Bole (ቦሌ)');
  const [deliveryAddress, setDeliveryAddress] = useState('Cameroon St., House 402');
  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<{ code: string; terms: VoucherTerms; label: string; minOrderETB: number } | null>(null);
  const [voucherMsg, setVoucherMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  // feeETB is null when the fee could not be looked up; `key` says which cart and area it is for.
  const [deliveryQuote, setDeliveryQuote] = useState<{ key: string; feeETB: number | null } | null>(null);
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [cartSplitPreview, setCartSplitPreview] = useState<{
    sellerNetETB: number;
    affiliatePoolETB: number;
    affiliatePoolPercent: number;
  } | null>(null);
  const [listingError, setListingError] = useState<string | null>(null);
  const [isCreatingListing, setIsCreatingListing] = useState(false);
  const [paymentGateway, setPaymentGateway] = useState<'telebirr' | 'cbe_birr' | 'cbe_bank' | 'boa_bank' | 'awash_bank' | 'card'>('telebirr');
  const [recommenderHandle, setRecommenderHandle] = useState('');
  const [checkoutIdempotencyKey, setCheckoutIdempotencyKey] = useState<string>(createIdempotencyKey);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [orderReceipt, setOrderReceipt] = useState<{
    orderId: string;
    txHash: string;
    idempotentReplay?: boolean;
    recommenderHandle?: string | null;
    santimBreakdown?: {
      subtotalSantim: number;
      discountSantim: number;
      deliveryFeeSantim: number;
      totalSantim: number;
    };
    buyerName: string;
    buyerPhone: string;
    deliverySubcity: string;
    deliveryAddress: string;
    paymentGateway: string;
    items: { name: string; quantity: number; priceETB: number }[];
    subtotalETB: number;
    deliveryFeeETB: number;
    discountETB: number;
    totalETB: number;
    loyaltyPointsEarned: number;
    platformFeeETB: number;
    tier1CommissionETB: number;
    uplineOverridesETB: number;
    sellerNetETB: number;
    effectiveDirectPct: number;
    effectiveUplinePct: number;
    effectiveSellerPct: number;
    timestamp: string;
  } | null>(null);

  // Audio player mock state
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  // Active photo index per product for up to 3 images
  const [activeImageIndexes, setActiveImageIndexes] = useState<Record<string, number>>({});
  // Hero banner slide rotation
  const [activeHeroSlide, setActiveHeroSlide] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveHeroSlide(prev => (prev + 1) % HERO_SLIDES.length);
    }, 5500);
    return () => clearInterval(interval);
  }, []);

  // Single Item View Popup Card State
  const [selectedProductForDetail, setSelectedProductForDetail] = useState<ProductItem | null>(null);

  // Opens the product from a copied link (?offering=<id>), once it has loaded.
  const sharedProductIdRef = useRef(new URLSearchParams(window.location.search).get('offering'));
  useEffect(() => {
    if (!sharedProductIdRef.current) return;
    const shared = products.find(p => p.id === sharedProductIdRef.current);
    if (!shared) return;
    sharedProductIdRef.current = null;
    setSelectedProductForDetail(shared);
  }, [products]);

  // A seller's page (?seller=<name>) shows the shop filtered to that seller, once their items have loaded.
  const sharedSellerRef = useRef(new URLSearchParams(window.location.search).get('seller'));
  useEffect(() => {
    if (!sharedSellerRef.current) return;
    if (!products.some(p => p.sellerName === sharedSellerRef.current)) return;
    setSelectedSeller(sharedSellerRef.current);
    sharedSellerRef.current = null;
  }, [products]);

  // The address names the open product or the chosen seller, so it can be shared and has its own
  // title, description and structured data for search engines and link previews.
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete('offering');
    url.searchParams.delete('seller');
    if (selectedProductForDetail) url.searchParams.set('offering', selectedProductForDetail.id);
    else if (selectedSeller !== 'all') url.searchParams.set('seller', selectedSeller);
    // Keep the link's own offering/seller until it has been opened, in case products are still loading.
    if (!selectedProductForDetail && sharedProductIdRef.current) url.searchParams.set('offering', sharedProductIdRef.current);
    if (selectedSeller === 'all' && sharedSellerRef.current) url.searchParams.set('seller', sharedSellerRef.current);
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);

    if (selectedProductForDetail) {
      applyHeadMeta(productMeta(selectedProductForDetail, lang, window.location.origin));
    } else if (selectedSeller !== 'all') {
      applyHeadMeta(sellerMeta(selectedSeller, localizeSellerName(selectedSeller, lang), lang));
    } else {
      applyHeadMeta(homeMeta(lang));
    }
  }, [selectedProductForDetail, selectedSeller, lang]);

  // Cart Popup Toast Notification State
  const [cartToast, setCartToast] = useState<{
    product: ProductItem;
    quantity: number;
    timestamp: number;
  } | null>(null);

  // Auto-dismiss cart toast after 3.8 seconds
  useEffect(() => {
    if (cartToast) {
      const timer = setTimeout(() => {
        setCartToast(null);
      }, 3800);
      return () => clearTimeout(timer);
    }
  }, [cartToast]);

  const handleAddToCartWithToast = (product: ProductItem, quantity: number = 1) => {
    addToCart(product, quantity);
    setCartToast({
      product,
      quantity,
      timestamp: Date.now(),
    });
    // Show the quick-checkout panel. On phones it starts as the compact pill so it
    // doesn't cover the catalog; one tap expands it.
    const isSmallScreen = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 639px)').matches;
    setIsMiniCheckoutOpen(true);
    setIsMiniCheckoutMinimized(Boolean(isSmallScreen));
  };

  const [receiptDownloaded, setReceiptDownloaded] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<ProductType>('lecture');
  const [newCategory, setNewCategory] = useState<'Tech & Solar' | 'Eco & Home' | 'Wellness & Superfoods' | 'Digital & Education' | 'Creative & Media' | 'Live Events'>('Digital & Education');
  const [newPrice, setNewPrice] = useState('3500'); // 3,500 Birr default
  const [newDescription, setNewDescription] = useState('');
  const [newEventDate, setNewEventDate] = useState('Nov 10, 2026 • 7:00 PM EST');
  const [newDuration] = useState('2 Hours');
  const [newVenue] = useState('Live Zoom Webinar');
  const [newSeats, setNewSeats] = useState('50');

  // Customer filter toggles
  const [newerOnly, setNewerOnly] = useState(false);
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [freeDeliveryOnly, setFreeDeliveryOnly] = useState(false);
  const [selectedCity, setSelectedCity] = useState<string>('all');
  const [safetyCertifiedOnly, setSafetyCertifiedOnly] = useState(false);
  const [isSafetyPolicyModalOpen, setIsSafetyPolicyModalOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'newest' | 'rating' | 'price_asc' | 'price_desc'>('featured');

  // Customer-First Circle Opt-In Discovery State (collapsed by default)
  const [isCircleOpen, setIsCircleOpen] = useState(false);
  const [circleProfile, setCircleProfile] = useState<CircleProfile>(() => {
    try {
      const saved = localStorage.getItem('nexus_circle_profile');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          optedIn: Boolean(parsed.optedIn),
          interests: Array.isArray(parsed.interests) ? parsed.interests : DEFAULT_CIRCLE_PROFILE.interests,
          preferredCity: typeof parsed.preferredCity === 'string' ? parsed.preferredCity : DEFAULT_CIRCLE_PROFILE.preferredCity,
          trustedSellers: Array.isArray(parsed.trustedSellers) ? parsed.trustedSellers : [],
          sharedRecommendationsEnabled: parsed.sharedRecommendationsEnabled !== false,
        };
      }
    } catch {
      // Fallback to default opt-out Circle profile
    }
    return DEFAULT_CIRCLE_PROFILE;
  });
  const [circleRecommendations, setCircleRecommendations] = useState<CircleRecommendation[]>([]);
  const [isLoadingCircle, setIsLoadingCircle] = useState(false);
  const [circleError, setCircleError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('nexus_circle_profile', JSON.stringify(circleProfile));
    } catch {
      // Ignore storage quota issues
    }
  }, [circleProfile]);

  useEffect(() => {
    if (!isCircleOpen || !circleProfile.optedIn) {
      if (!circleProfile.optedIn) {
        setCircleRecommendations([]);
      }
      return;
    }
    let cancelled = false;
    setIsLoadingCircle(true);
    setCircleError(null);
    apiFetch<{ success: boolean; recommendations: CircleRecommendation[] }>('/api/circle/recommendations', {
      method: 'POST',
      body: JSON.stringify({
        // Send only the fields the scorer reads; full products can carry large base64 images.
        products: products.slice(0, 100).map(p => ({
          id: p.id,
          name: p.name,
          description: (p.description || '').slice(0, 500),
          category: p.category,
          sellerName: p.sellerName,
          origin: p.origin,
          rating: p.rating,
          reviewCount: p.reviewCount,
          safetyCertified: p.safetyCertified,
          ethiopianMade: p.ethiopianMade,
        })),
        profile: circleProfile,
        limit: 4,
      }),
    })
      .then((res) => {
        if (!cancelled) {
          setCircleRecommendations(Array.isArray(res.recommendations) ? res.recommendations : []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setCircleError(err instanceof Error ? err.message : 'Unable to load Circle recommendations.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingCircle(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isCircleOpen, circleProfile, products]);

  const handleToggleCircleInterest = (interest: string) => {
    setCircleProfile(prev => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : [...prev.interests, interest],
    }));
  };

  const handleToggleTrustedSeller = (seller: string) => {
    setCircleProfile(prev => ({
      ...prev,
      trustedSellers: prev.trustedSellers.includes(seller)
        ? prev.trustedSellers.filter(s => s !== seller)
        : [...prev.trustedSellers, seller],
    }));
  };

  const handleClearCircleData = () => {
    setCircleProfile(DEFAULT_CIRCLE_PROFILE);
    setCircleRecommendations([]);
    setCircleError(null);
    try {
      localStorage.removeItem('nexus_circle_profile');
    } catch {
      // Ignore storage removal errors
    }
  };

  // Unique sellers & cities derived from catalog
  const uniqueSellers = Array.from(new Set(products.map(p => p.sellerName))).sort((a, b) => a.localeCompare(b));
  const uniqueCities = Array.from(new Set(products.map(extractProductCity))).sort((a, b) => {
    if (a === 'Addis Ababa') return -1;
    if (b === 'Addis Ababa') return 1;
    return a.localeCompare(b);
  });

  // Relative recency cutoff: within 21 days of latest catalog/current timestamp
  const latestCatalogTime = products.reduce((max, p) => {
    const tMs = p.addedAt ? Date.parse(p.addedAt) : 0;
    return Number.isFinite(tMs) && tMs > max ? tMs : max;
  }, Date.now());
  const newerCutoffMs = latestCatalogTime - 21 * 24 * 60 * 60 * 1000;

  const isNewerProduct = (p: ProductItem): boolean => {
    if (p.isNew) return true;
    if (!p.addedAt) return false;
    const addedTime = Date.parse(p.addedAt);
    return Number.isFinite(addedTime) && addedTime >= newerCutoffMs;
  };

  const trimmedSearch = searchTerm.trim().toLowerCase();

  const activeFilterCount = [
    selectedType !== 'all',
    selectedSeller !== 'all',
    selectedCity !== 'all',
    trimmedSearch.length > 0,
    newerOnly,
    onSaleOnly,
    freeDeliveryOnly,
    safetyCertifiedOnly,
  ].filter(Boolean).length;

  const hasActiveFilters = activeFilterCount > 0 || sortBy !== 'featured';

  const handleResetFilters = () => {
    setSelectedType('all');
    setSelectedSeller('all');
    setSelectedCity('all');
    setSearchTerm('');
    setNewerOnly(false);
    setOnSaleOnly(false);
    setFreeDeliveryOnly(false);
    setSafetyCertifiedOnly(false);
    setSortBy('featured');
  };

  const filteredProducts = products.filter(p => {
    const matchesType = selectedType === 'all' ||
                        p.productType === selectedType ||
                        (selectedType === 'electronics' && (p.category === 'Electronics & Gadgets' || p.category === 'Tech & Solar')) ||
                        (selectedType === 'coffee_food' && p.category === 'Ethiopian Coffee & Spices') ||
                        (selectedType === 'fashion' && p.category === 'Fashion & Apparel') ||
                        (selectedType === 'handmade' && (p.category === 'Handmade & Crafts' || p.productType === 'handmade')) ||
                        (selectedType === 'home' && (p.category === 'Home & Living' || p.category === 'Eco & Home')) ||
                        (selectedType === 'wellness' && (p.category === 'Wellness & Beauty' || p.category === 'Wellness & Superfoods')) ||
                        (selectedType === 'digital' && (p.category === 'Digital & Software' || p.category === 'Digital & Education' || p.category === 'Creative & Media' || p.category === 'Services & Experiences' || p.productType === 'video' || p.productType === 'music' || p.productType === 'lecture' || p.productType === 'service')) ||
                        (selectedType === 'ticket' && (p.category === 'Events & Tickets' || p.category === 'Live Events' || p.productType === 'ticket')) ||
                        (selectedType === 'physical' && (p.productType === 'physical' || p.productType === 'general' || p.category === 'General Goods'));

    const matchesSeller = selectedSeller === 'all' || p.sellerName === selectedSeller;

    const productCity = extractProductCity(p).toLowerCase();
    const matchesCity = selectedCity === 'all' ||
                        productCity === selectedCity.toLowerCase() ||
                        (p.origin || '').toLowerCase().includes(selectedCity.toLowerCase()) ||
                        (p.venueLocation || '').toLowerCase().includes(selectedCity.toLowerCase());

    const matchesSearch = trimmedSearch.length === 0 ||
                          p.name.toLowerCase().includes(trimmedSearch) ||
                          (p.nameAm && p.nameAm.toLowerCase().includes(trimmedSearch)) ||
                          p.description.toLowerCase().includes(trimmedSearch) ||
                          (p.descriptionAm && p.descriptionAm.toLowerCase().includes(trimmedSearch)) ||
                          p.sellerName.toLowerCase().includes(trimmedSearch) ||
                          p.category.toLowerCase().includes(trimmedSearch) ||
                          productCity.includes(trimmedSearch) ||
                          (p.origin && p.origin.toLowerCase().includes(trimmedSearch)) ||
                          (p.originAm && p.originAm.toLowerCase().includes(trimmedSearch)) ||
                          (p.venueLocation && p.venueLocation.toLowerCase().includes(trimmedSearch)) ||
                          (p.deliveryOption && p.deliveryOption.toLowerCase().includes(trimmedSearch)) ||
                          (trimmedSearch.includes('free') && hasFreeDelivery(p));

    const matchesNewer = !newerOnly || isNewerProduct(p);
    const matchesOnSale = !onSaleOnly || isOnSaleProduct(p);
    const matchesFreeDelivery = !freeDeliveryOnly || hasFreeDelivery(p);
    const matchesSafety = !safetyCertifiedOnly || Boolean(p.safetyCertified);

    return matchesType && matchesSeller && matchesCity && matchesSearch && matchesNewer && matchesOnSale && matchesFreeDelivery && matchesSafety;
  }).sort((a, b) => {
    if (sortBy === 'newest' || (newerOnly && sortBy === 'featured')) {
      const parsedA = a.addedAt ? Date.parse(a.addedAt) : 0;
      const parsedB = b.addedAt ? Date.parse(b.addedAt) : 0;
      const aTime = Number.isFinite(parsedA) ? parsedA : 0;
      const bTime = Number.isFinite(parsedB) ? parsedB : 0;
      const aNew = isNewerProduct(a) ? 1 : 0;
      const bNew = isNewerProduct(b) ? 1 : 0;
      if (bNew !== aNew) return bNew - aNew;
      if (bTime !== aTime) return bTime - aTime;
      return (b.salesCount || 0) - (a.salesCount || 0);
    }
    if (onSaleOnly && sortBy === 'featured') {
      const discountDiff = getProductDiscountPercent(b) - getProductDiscountPercent(a);
      if (discountDiff !== 0) return discountDiff;
    }
    if (sortBy === 'rating') {
      const ratingDiff = (b.rating || 0) - (a.rating || 0);
      if (ratingDiff !== 0) return ratingDiff;
      return (b.reviewCount || 0) - (a.reviewCount || 0);
    }
    if (sortBy === 'price_asc') return a.price - b.price;
    if (sortBy === 'price_desc') return b.price - a.price;
    return (b.salesCount || 0) - (a.salesCount || 0);
  });

  // "/" jumps to the product search, unless the user is already typing somewhere.
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (!searchInputRef.current) return;
      e.preventDefault();
      searchInputRef.current.focus();
      searchInputRef.current.select();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Escape closes whichever overlay is on top.
  useEscapeKey(isSafetyPolicyModalOpen, () => setIsSafetyPolicyModalOpen(false));
  useEscapeKey(isNewListingOpen && !isSafetyPolicyModalOpen, () => setIsNewListingOpen(false));
  useEscapeKey(isCartOpen && !isCheckingOut && !isSafetyPolicyModalOpen, () => setIsCartOpen(false));

  const cartTotal = cart.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  const cartTotalPV = cart.reduce((sum, item) => sum + (item.product.pvPoints * item.quantity), 0);
  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const cartSubtotalETB = cartTotal;
  const hasPhysicalItems = cart.some(i => isPhysicalProductType(i.product.productType));
  // Recomputed from the voucher's terms, so it stays right when quantities change.
  const voucherDiscountETB = appliedVoucher ? calculateVoucherDiscountETB(appliedVoucher.terms, cartSubtotalETB) : 0;
  const sellerPaysDelivery = hasPhysicalItems &&
    cart.filter(i => isPhysicalProductType(i.product.productType)).every(i => hasFreeDelivery(i.product));
  const quoteKey = `${selectedSubcity}|${cartSubtotalETB}|${sellerPaysDelivery}`;
  const deliveryStatus: 'ready' | 'loading' | 'failed' =
    !hasPhysicalItems ? 'ready'
    : deliveryQuote?.key !== quoteKey ? 'loading'
    : deliveryQuote.feeETB === null ? 'failed' : 'ready';
  const deliveryFeeETB = hasPhysicalItems && deliveryStatus === 'ready' ? deliveryQuote?.feeETB ?? 0 : 0;
  const deliveryLabel =
    deliveryStatus === 'loading' ? '…'
    : deliveryStatus === 'failed' ? (lang === 'am' ? 'አልታወቀም' : 'Unavailable')
    : deliveryFeeETB === 0 ? (lang === 'am' ? 'ነፃ' : 'FREE')
    : `Br ${deliveryFeeETB}`;
  const finalCartTotalETB = Math.max(0, cartSubtotalETB + deliveryFeeETB - voucherDiscountETB);
  // Matches the server: loyalty is earned on merchandise after discounts, excluding delivery.
  const customerLoyaltyPoints = Math.round(Math.max(0, cartSubtotalETB - voucherDiscountETB) * (commerceConfig.loyaltyRate || 0));

  useEffect(() => {
    if (commerceConfig.addisSubcities.length > 0 &&
      ![...commerceConfig.addisSubcities, ...commerceConfig.regionalCities].some(s => s.name === selectedSubcity)) {
      setSelectedSubcity(commerceConfig.addisSubcities[0].name);
    }
  }, [commerceConfig.addisSubcities, commerceConfig.regionalCities, selectedSubcity]);

  useEffect(() => {
    if (!hasPhysicalItems) return;
    let cancelled = false;
    apiFetch<{ deliveryFeeETB: number }>('/api/delivery/quote', {
      method: 'POST',
      body: JSON.stringify({
        zoneId: selectedSubcity,
        subtotalETB: cartSubtotalETB,
        hasPhysicalItems,
        sellerPaysDelivery,
      }),
    })
      .then(quote => {
        if (!cancelled) setDeliveryQuote({ key: quoteKey, feeETB: quote.deliveryFeeETB });
      })
      .catch(() => {
        if (!cancelled) setDeliveryQuote({ key: quoteKey, feeETB: null });
      });
    return () => {
      cancelled = true;
    };
  }, [quoteKey, cartSubtotalETB, hasPhysicalItems, selectedSubcity, sellerPaysDelivery, quoteAttempt]);

  useEffect(() => {
    if (!isCartOpen || cartSubtotalETB <= 0) {
      return;
    }
    let cancelled = false;
    apiFetch<{
      sellerBaseProceedsETB: number;
      totalUplinePoolETB: number;
      affiliatePoolPercent: number;
    }>('/api/commissions/preview', {
      method: 'POST',
      body: JSON.stringify({
        saleAmountETB: Math.max(1, cartSubtotalETB),
        taxWithholdingRate: 0,
        rank: currentUser.rank,
      }),
    })
      .then(res => {
        if (!cancelled) {
          setCartSplitPreview({
            sellerNetETB: res.sellerBaseProceedsETB,
            affiliatePoolETB: res.totalUplinePoolETB,
            affiliatePoolPercent: res.affiliatePoolPercent,
          });
        }
      })
      .catch(() => {
        if (!cancelled) setCartSplitPreview(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isCartOpen, cartSubtotalETB, currentUser.rank]);

  // Clear applied voucher if cart empties or subtotal drops below voucher minimum
  useEffect(() => {
    if (!appliedVoucher) return;
    if (cart.length === 0) {
      setAppliedVoucher(null);
      setVoucherMsg(null);
    } else if (cartSubtotalETB < appliedVoucher.minOrderETB) {
      const minOrd = appliedVoucher.minOrderETB;
      setAppliedVoucher(null);
      setVoucherMsg({
        type: 'error',
        text: lang === 'am'
          ? `ኩፖኑ ተነስቷል፡ ቢያንስ Br ${minOrd.toLocaleString()} ትዕዛዝ ያስፈልጋል`
          : `Voucher removed: requires min order of Br ${minOrd.toLocaleString()}`
      });
    }
  }, [cart.length, cartSubtotalETB, appliedVoucher, lang]);

  const handleApplyVoucher = async () => {
    const code = voucherInput.trim().toUpperCase();
    if (!code) return;

    try {
      const result = await apiFetch<
        | { valid: true; code: string; discountETB: number; terms: VoucherTerms; minOrderETB: number; label: string }
        | { valid: false; reason: 'invalid_code' | 'min_order_not_met'; minOrderETB?: number }
      >('/api/vouchers/validate', {
        method: 'POST',
        body: JSON.stringify({ code, subtotalETB: cartSubtotalETB }),
      });

      if (result.valid) {
        setAppliedVoucher({
          code: result.code,
          terms: result.terms,
          label: result.label,
          minOrderETB: result.minOrderETB,
        });
        setVoucherMsg({
          type: 'success',
          text: lang === 'am' ? 'ኩፖኑ ተተግብሯል!' : 'Voucher applied!'
        });
      } else if (result.reason === 'min_order_not_met' && typeof result.minOrderETB === 'number') {
        setVoucherMsg({
          type: 'error',
          text: lang === 'am'
            ? `ቢያንስ Br ${result.minOrderETB.toLocaleString()} ትዕዛዝ ያስፈልጋል`
            : `Requires min order of Br ${result.minOrderETB.toLocaleString()}`
        });
      } else {
        setVoucherMsg({
          type: 'error',
          text: lang === 'am' ? 'ልክ ያልሆነ የቅናሽ ኮድ' : 'Invalid or expired voucher code'
        });
      }
    } catch (err) {
      setVoucherMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to validate voucher.'
      });
    }
  };

  // Blocks double-submits synchronously; state updates land too late for fast clicks.
  const listingInFlightRef = useRef(false);

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || isCreatingListing) return;
    setListingError(null);

    const parsedPrice = parseFloat(newPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 1) {
      setListingError(lang === 'am' ? 'እባክዎ ቢያንስ 1 ብር የሆነ ትክክለኛ ዋጋ ያስገቡ።' : 'Enter a valid price of at least 1 Br.');
      return;
    }
    if (listingInFlightRef.current) return;
    listingInFlightRef.current = true;
    setIsCreatingListing(true);
    const priceInBirr = Math.round(parsedPrice * 100) / 100;
    const resolvedImage = LOCAL_PRODUCT_IMAGE_BY_TYPE[newType] || LOCAL_PRODUCT_IMAGE_BY_TYPE.physical;

    const parsedSeatsRaw = parseInt(newSeats, 10);
    const parsedSeats = Number.isFinite(parsedSeatsRaw) && parsedSeatsRaw >= 0 ? parsedSeatsRaw : 50;

    try {
      const validation = await apiFetch<{
        valid: true;
        listingId: string;
        pvPoints: number;
        commissionRate: number;
        isHarmfulScreened: boolean;
        verificationStatus: 'pending_review';
      }>('/api/marketplace/listings/validate', {
        method: 'POST',
        body: JSON.stringify({
          name: newTitle,
          description: newDescription,
          priceETB: priceInBirr,
          productType: newType,
          category: newCategory,
          inStock: parsedSeats,
          safetyCertified: true,
          freeDelivery: !isPhysicalProductType(newType),
        }),
      });

      const newProduct: ProductItem = {
        id: validation.listingId,
        name: newTitle,
        productType: newType,
        category: newCategory,
        price: priceInBirr,
        pvPoints: validation.pvPoints,
        commissionRate: validation.commissionRate,
        description: newDescription || 'Demo listing. Seller, payment, and delivery information has not been independently verified.',
        sellerId: currentUser.id,
        sellerName: `Ter-Ter Partner (#${currentUser.refCode.split('-')[1] || '77'})`,
        sellerAvatar: currentUser.avatar,
        sellerRank: currentUser.rank,
        imageUrl: resolvedImage,
        inStock: parsedSeats,
        rating: 0,
        reviewCount: 0,
        salesCount: 0,
        isNew: true,
        addedAt: new Date().toISOString(),
        isP2P: true,
        isAnonymous: true,
        safetyCertified: validation.isHarmfulScreened,
        verificationStatus: validation.verificationStatus,
        curatorBadge: 'Demo listing',
        deliveryOption: newType === 'lecture' ? 'Live Stream Access' : 
                        newType === 'ticket' ? 'Digital Ticket Pass' :
                        isPhysicalProductType(newType) ? 'Addis Moto Express' : 'Instant Download',
        freeDelivery: !isPhysicalProductType(newType),
        city: 'Addis Ababa',
        origin: 'Addis Ababa, Ethiopia',
        eventDate: newType === 'lecture' || newType === 'ticket' ? newEventDate : undefined,
        duration: newType === 'lecture' || newType === 'video' || newType === 'music' ? newDuration : undefined,
        venueLocation: newType === 'ticket' ? newVenue : undefined,
        seatsRemaining: newType === 'lecture' || newType === 'ticket' ? parsedSeats : undefined
      };

      onAddNewProduct(newProduct);
      setIsNewListingOpen(false);
      setNewTitle('');
      setNewDescription('');
    } catch (err) {
      setListingError(err instanceof Error ? err.message : 'Unable to validate listing.');
    } finally {
      listingInFlightRef.current = false;
      setIsCreatingListing(false);
    }
  };

  // Synchronous guard: React state updates are async, so a fast double-click could
  // otherwise send several checkout requests before the button disables.
  const checkoutInFlightRef = useRef(false);

  const handleCheckoutSubmit = async () => {
    if (cart.length === 0 || checkoutInFlightRef.current || deliveryStatus === 'loading') return;
    // Never place an order whose delivery fee the shopper hasn't seen.
    if (deliveryStatus === 'failed') {
      setDeliveryQuote(null);
      setQuoteAttempt(n => n + 1);
      return;
    }
    const missing =
      !buyerName.trim() ? (lang === 'am' ? 'እባክዎ ስምዎን ያስገቡ።' : 'Enter your name.')
      : !buyerPhone.trim() ? (lang === 'am' ? 'እባክዎ ስልክ ቁጥርዎን ያስገቡ።' : 'Enter your phone number.')
      : hasPhysicalItems && !deliveryAddress.trim() ? (lang === 'am' ? 'እባክዎ የማድረሻ አድራሻ ያስገቡ።' : 'Enter a delivery address.')
      : null;
    if (missing) {
      setCheckoutError(missing);
      if (!isCartOpen) {
        setIsMiniCheckoutOpen(true);
        setIsMiniCheckoutMinimized(false);
        setIsEditingPhone(true);
      }
      return;
    }
    checkoutInFlightRef.current = true;
    setIsCheckingOut(true);
    setCheckoutError(null);

    try {
      const result = await onSimulateCheckout({
        buyerName: buyerName.trim(),
        buyerPhone: buyerPhone.trim(),
        deliverySubcity: selectedSubcity,
        deliveryAddress: deliveryAddress.trim(),
        paymentGateway,
        voucherCode: appliedVoucher?.code,
        idempotencyKey: checkoutIdempotencyKey,
        recommenderHandle: recommenderHandle.trim() || undefined,
      });

      const serverSplit = result.etbSplit ?? {
        platformFeeETB: 0,
        tier1CommissionETB: 0,
        uplineOverridesETB: 0,
        sellerNetETB: 0,
        effectiveDirectPct: 0,
        effectiveUplinePct: 0,
        effectiveSellerPct: 0,
      };
      const serverSubtotalETB = result.subtotalETB ?? cartSubtotalETB;
      const serverDeliveryFeeETB = result.deliveryFeeETB ?? deliveryFeeETB;
      const serverDiscountETB = result.discountETB ?? voucherDiscountETB;
      const serverTotalETB = result.totalETB ?? finalCartTotalETB;
      const serverLoyalty = result.loyaltyPointsEarned ?? customerLoyaltyPoints;

      // Also on a replay: the first reply may have been lost before the order was saved here.
      if (result.order) onOrderCreated?.(result.order);

      const receipt = {
        orderId: result.orderId,
        txHash: result.txHash,
        idempotentReplay: result.idempotentReplay,
        recommenderHandle: result.recommenderHandle ?? (recommenderHandle.trim() || null),
        santimBreakdown: result.santimBreakdown,
        buyerName: result.order?.customerName || buyerName,
        buyerPhone: result.order?.customerPhone || buyerPhone,
        deliverySubcity: result.order?.deliverySubcity || selectedSubcity,
        deliveryAddress: result.order?.deliveryAddress || deliveryAddress,
        paymentGateway: (result.order?.paymentGateway || paymentGateway).toUpperCase(),
        items: result.order
          ? result.order.items.map(i => ({ name: i.name, quantity: i.quantity, priceETB: i.priceETB }))
          : cart.map(i => ({ name: i.product.name, quantity: i.quantity, priceETB: i.product.price })),
        subtotalETB: serverSubtotalETB,
        deliveryFeeETB: serverDeliveryFeeETB,
        discountETB: serverDiscountETB,
        totalETB: serverTotalETB,
        loyaltyPointsEarned: serverLoyalty,
        platformFeeETB: serverSplit.platformFeeETB,
        tier1CommissionETB: serverSplit.tier1CommissionETB,
        uplineOverridesETB: serverSplit.uplineOverridesETB,
        sellerNetETB: serverSplit.sellerNetETB,
        effectiveDirectPct: serverSplit.effectiveDirectPct,
        effectiveUplinePct: serverSplit.effectiveUplinePct,
        effectiveSellerPct: serverSplit.effectiveSellerPct,
        timestamp: new Date().toLocaleString()
      };

      setIsCartOpen(false);
      setIsMiniCheckoutOpen(false);
      setAppliedVoucher(null);
      setVoucherInput('');
      setVoucherMsg(null);
      setRecommenderHandle('');
      setCheckoutIdempotencyKey(createIdempotencyKey());
      setOrderReceipt(receipt);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        // An earlier attempt reached the server but its reply was lost, and the order was edited since.
        // The old key can never succeed now, so issue a new one and let the shopper decide.
        setCheckoutIdempotencyKey(createIdempotencyKey());
        setCheckoutError(lang === 'am'
          ? 'የቀድሞው ሙከራዎ ትዕዛዝ ፈጥሮ ሊሆን ይችላል። የተስተካከለውን እንደ አዲስ ትዕዛዝ ለመላክ እንደገና ይጫኑ።'
          : 'Your earlier attempt may already have created an order. Press again to place this updated cart as a new order.');
      } else {
        setCheckoutError(error instanceof Error ? error.message : 'Checkout simulation failed.');
      }
    } finally {
      checkoutInFlightRef.current = false;
      setIsCheckingOut(false);
    }
  };

  const updateQuantity = (product: ProductItem, delta: number) => {
    addToCart(product, delta);
  };

  const togglePlayAudio = (id: string) => {
    if (playingAudioId === id) {
      setPlayingAudioId(null);
    } else {
      setPlayingAudioId(id);
    }
  };

  // Used by both the quick checkout and the full cart.
  const deliveryFieldClass = `w-full text-xs font-semibold px-2.5 py-1.5 rounded-xl border focus:outline-none focus:border-indigo-500 ${
    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
  }`;
  const deliveryAreaSelect = (
    <select
      aria-label={lang === 'am' ? 'የማድረሻ ቦታ' : 'Delivery area'}
      value={selectedSubcity}
      onChange={(e) => setSelectedSubcity(e.target.value)}
      className={deliveryFieldClass}
    >
      <optgroup label={lang === 'am' ? 'አዲስ አበባ' : 'Addis Ababa'}>
        {commerceConfig.addisSubcities.map(s => (
          <option key={s.id} value={s.name}>📍 {s.name} ({localizeEta(s.eta, lang)})</option>
        ))}
      </optgroup>
      {commerceConfig.regionalCities.length > 0 && (
        <optgroup label={lang === 'am' ? 'የክልል ከተሞች' : 'Regional cities'}>
          {commerceConfig.regionalCities.map(s => (
            <option key={s.id} value={s.name}>📍 {s.name} ({localizeEta(s.eta, lang)})</option>
          ))}
        </optgroup>
      )}
    </select>
  );
  const deliveryAddressInput = (
    <input
      type="text"
      aria-label={lang === 'am' ? 'የማድረሻ አድራሻ' : 'Delivery address'}
      placeholder={lang === 'am' ? 'መንገድ፣ ሰፈር፣ የቤት ቁጥር' : 'Street, neighbourhood, house number'}
      value={deliveryAddress}
      maxLength={200}
      onChange={(e) => setDeliveryAddress(e.target.value)}
      className={deliveryFieldClass}
    />
  );
  const checkoutButtonLabel =
    deliveryStatus === 'failed'
      ? (lang === 'am' ? 'የማድረሻ ዋጋ አልተገኘም · እንደገና ይሞክሩ' : 'Delivery fee unavailable · Try again')
      : deliveryStatus === 'loading'
        ? (lang === 'am' ? 'የማድረሻ ዋጋ በማስላት ላይ…' : 'Working out delivery…')
        : `${lang === 'am' ? 'የሙከራ ትዕዛዝ' : 'Simulate demo order'} · Br ${finalCartTotalETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const handleDownloadReceipt = () => {
    if (!orderReceipt) return;
    const br = (n: number) => `Br ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const L = (en: string, am: string) => (lang === 'am' ? am : en);
    const text = [
      L('Ter-Ter demo receipt', 'የTer-Ter የሙከራ ደረሰኝ'),
      L('Not a tax receipt. No payment was processed.', 'የታክስ ደረሰኝ አይደለም። ምንም ክፍያ አልተፈጸመም።'),
      '',
      `${L('Order', 'ትዕዛዝ')}: ${orderReceipt.orderId}`,
      `${L('Date', 'ቀን')}: ${orderReceipt.timestamp}`,
      `${L('Buyer', 'ገዢ')}: ${orderReceipt.buyerName}, ${orderReceipt.buyerPhone}`,
      `${L('Deliver to', 'ማድረሻ')}: ${orderReceipt.deliveryAddress}, ${orderReceipt.deliverySubcity}`,
      '',
      ...orderReceipt.items.map(i => `${i.quantity} x ${i.name}: ${br(i.priceETB * i.quantity)}`),
      '',
      `${L('Subtotal', 'የእቃዎች ድምር')}: ${br(orderReceipt.subtotalETB)}`,
      `${L('Delivery', 'ማድረሻ')}: ${br(orderReceipt.deliveryFeeETB)}`,
      ...(orderReceipt.discountETB > 0 ? [`${L('Voucher', 'ኩፖን')}: -${br(orderReceipt.discountETB)}`] : []),
      `${L('Total', 'ጠቅላላ')}: ${br(orderReceipt.totalETB)}`,
    ].join('\r\n');
    // The leading BOM makes Notepad and similar apps read the Amharic correctly.
    const url = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `ter-ter-receipt-${orderReceipt.orderId}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setReceiptDownloaded(true);
    setTimeout(() => setReceiptDownloaded(false), 3500);
  };

  // Category filter controls - Broad & open for any legitimate item
  const productTypeTabs = [
    { id: 'all', label: lang === 'am' ? 'ሁሉም' : 'All items', icon: ShoppingBag },
    { id: 'electronics', label: lang === 'am' ? 'ኤሌክትሮኒክስና ሞባይል' : 'Electronics & mobile', icon: Smartphone },
    { id: 'coffee_food', label: lang === 'am' ? 'ቡናና ቅመማቅመም' : 'Coffee & spices', icon: Coffee },
    { id: 'fashion', label: lang === 'am' ? 'ፋሽንና የሀበሻ ልብስ' : 'Fashion & apparel', icon: Shirt },
    { id: 'handmade', label: lang === 'am' ? 'የቆዳና የእጅ ስራ' : 'Leather & crafts', icon: ShoppingBag },
    { id: 'home', label: lang === 'am' ? 'የቤት እቃዎች' : 'Home & living', icon: Package },
    { id: 'wellness', label: lang === 'am' ? 'ጤናና ውበት' : 'Health & beauty', icon: Sparkles },
    { id: 'digital', label: lang === 'am' ? 'ዲጂታልና ሶፍትዌር' : 'Digital & software', icon: FileCheck },
    { id: 'ticket', label: lang === 'am' ? 'ትኬትና ዝግጅት' : 'Events & tickets', icon: Ticket },
    { id: 'physical', label: lang === 'am' ? 'አጠቃላይ እቃዎች' : 'General goods', icon: Tag },
  ];

  return (
    <div className="space-y-6">
      
      {/* Marketplace Hero & Overview — pulled up behind the translucent Navbar */}
      <section className={`relative overflow-hidden border-b -mt-[65px] sm:-mt-[73px] md:-mt-[114px] pt-[84px] sm:pt-[96px] md:pt-[138px] pb-7 sm:pb-8 transition-colors ${
        isDark 
          ? 'bg-slate-950 border-slate-800' 
          : 'bg-[#f7f4ec] border-slate-200'
      }`}>
        {/* Rotating Heritage Hero Banners */}
        <div className={`pointer-events-none absolute inset-0 ${isDark ? 'opacity-80' : 'opacity-90'}`} aria-hidden="true">
          {HERO_SLIDES.map((slide, idx) => (
            <img
              key={slide.src}
              src={slide.src}
              alt=""
              referrerPolicy="no-referrer"
              loading={idx === 0 ? 'eager' : 'lazy'}
              decoding="async"
              fetchPriority={idx === 0 ? 'high' : 'low'}
              className={`absolute inset-0 w-full h-full object-cover ${slide.objectPosition} transition-opacity duration-1000 ease-in-out ${
                idx === activeHeroSlide ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ))}
          <div className={`absolute inset-0 transition-opacity duration-700 ${
            isDark ? 'hero-scrim-dark' : 'hero-scrim-light'
          }`} />
        </div>

        <div className="relative z-10 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
          <div className="max-w-2xl">
            <p className={`inline-flex items-start gap-1.5 rounded-2xl border border-current/20 bg-white/70 px-3 py-1.5 text-[11px] font-medium shadow-sm backdrop-blur-md dark:bg-slate-950/60 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
              <Info className="w-3.5 h-3.5 mt-px shrink-0" aria-hidden="true" />
              <span>{t.demoOnly} · {t.noPaymentProcessed}</span>
            </p>

            <h1 className={`mt-4 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-balance leading-[1.08] ${isDark ? 'text-white' : 'text-slate-950'}`}>
              {userMode === 'shopper' 
                ? (lang === 'am' ? 'የኢትዮጵያ ክፍት የገበያ መደብር' : 'Open P2P Marketplace')
                : (lang === 'am' ? 'የሙከራ ፈጣሪዎች ካታሎግ' : 'Creator Catalog')
              }
            </h1>

            <p className={`mt-4 max-w-xl text-sm sm:text-base leading-7 ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
              {userMode === 'shopper'
                ? (lang === 'am' 
                    ? 'ህጋዊ የሆኑ ማንኛውንም እቃዎች ይግዙ ወይም ይሽጡ፡ ኤሌክትሮኒክስ፣ ስማርትፎኖች፣ የሀበሻ አልባሳት፣ የይርጋጨፌ ቡና፣ የቆዳ ውጤቶች፣ የቤት እቃዎች፣ ሶፍትዌርና ትኬቶች።'
                    : 'Buy and sell across Ethiopia — electronics, coffee, traditional attire, leathercraft, home goods, digital products and tickets.')
                : (lang === 'am'
                    ? 'ይህ የሙከራ ካታሎግ ነው። ሻጮች፣ ምርቶች፣ ክፍያዎች እና ማድረሻዎች አልተረጋገጡም።'
                    : 'A demo catalog. Sellers, products, payments and delivery are not verified.')
              }
            </p>

            <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-2">
              <button
                onClick={() => setIsSafetyPolicyModalOpen(true)}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  isDark ? 'text-slate-200 hover:text-white' : 'text-slate-900 hover:text-indigo-700'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {lang === 'am' ? 'የደህንነት መመሪያ' : 'Safe goods policy'}
                <Info className="w-3 h-3 opacity-60" />
              </button>

              {onNavigateToTracking && (
                <button
                  onClick={() => onNavigateToTracking()}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    isDark ? 'text-slate-200 hover:text-white' : 'text-slate-900 hover:text-indigo-700'
                  }`}
                >
                  <Truck className="w-3.5 h-3.5" />
                  {lang === 'am' ? 'ትዕዛዝ ይከታተሉ' : 'Track an order'}
                </button>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                onClick={() => onOpenAddOfferingModal ? onOpenAddOfferingModal() : setIsNewListingOpen(true)}
                className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm rounded-xl shadow-md transition-colors flex items-center gap-2 min-h-[46px] cursor-pointer"
              >
                <Plus className="w-4 h-4" /> {lang === 'am' ? 'እቃ ይሽጡ' : 'Sell an item'}
              </button>

              <button
                onClick={() => {
                  // "Cart" always opens the full cart; the mini panel is only a shortcut after adding.
                  setIsMiniCheckoutOpen(false);
                  setIsCartOpen(true);
                }}
                aria-haspopup="dialog"
                className={`relative px-4 py-2 rounded-lg border text-sm font-medium shadow-sm backdrop-blur-sm transition-colors flex items-center gap-2 min-h-[40px] cursor-pointer ${
                  isDark 
                    ? 'bg-slate-950/90 hover:bg-slate-900 text-white border-slate-700' 
                    : 'bg-white hover:bg-slate-100 text-slate-950 border-slate-300'
                }`}
              >
                <ShoppingCart className="w-4 h-4" />
                <span>{t.cart}</span>
                {cartItemCount > 0 && (
                  <span className="bg-indigo-600 text-white font-semibold text-[10px] min-w-[18px] px-1 py-0.5 rounded-full">
                    {cartItemCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Subtle Banner Slide Indicators */}
          <div className="mt-4 flex items-center gap-1.5 sm:mt-0 sm:justify-end" role="tablist" aria-label={lang === 'am' ? 'የዋና ምስል መቀየሪያ' : 'Hero banner slides'}>
            {HERO_SLIDES.map((slide, idx) => (
              <button
                key={slide.src}
                type="button"
                role="tab"
                aria-selected={idx === activeHeroSlide}
                aria-label={`${lang === 'am' ? 'ምስል' : 'Slide'} ${idx + 1}`}
                onClick={() => setActiveHeroSlide(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === activeHeroSlide
                    ? 'w-5 bg-indigo-600 dark:bg-indigo-400'
                    : isDark
                      ? 'w-2 bg-white/35 hover:bg-white/60'
                      : 'w-2 bg-slate-900/25 hover:bg-slate-900/50'
                }`}
              />
            ))}
          </div>
        </div>
      </section>

      <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 space-y-6">
      {/* Search & Filters */}
      <div className={`rounded-2xl border p-4 sm:p-5 space-y-4 transition-colors shadow-sm ${
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-300 shadow-sm'
      }`}>
        
        {/* Search Bar Input */}
        <div className="relative w-full">
          <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${isDark ? 'text-slate-400' : 'text-slate-600'}`} />
          <input
            ref={searchInputRef}
            type="search"
            aria-label={lang === 'am' ? 'ምርቶችን ይፈልጉ' : 'Search products'}
            aria-keyshortcuts="/"
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchTerm) {
                e.preventDefault();
                setSearchTerm('');
              }
            }}
            placeholder={lang === 'am' ? 'በስም፣ በምድብ፣ በሻጭ ወይም በከተማ ይፈልጉ...' : 'Search products, categories, sellers or cities...'}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full min-h-12 border rounded-xl pl-11 pr-9 py-3 text-sm transition-colors focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 ${
              isDark 
                ? 'bg-slate-950 border-slate-800 text-white placeholder-slate-500' 
                : 'bg-slate-50 border-slate-300 text-slate-950 placeholder-slate-500'
            }`}
          />
          {searchTerm.length > 0 && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label={lang === 'am' ? 'ፍለጋን አጽዳ' : 'Clear search'}
              className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md transition-colors cursor-pointer ${
                isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Category Chips */}
        <div aria-label={lang === 'am' ? 'ምድቦች' : 'Product categories'} className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {productTypeTabs.map((tab) => {
            const isActive = selectedType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedType(tab.id)}
                aria-pressed={isActive}
                className={`inline-flex min-h-10 items-center gap-1.5 px-3.5 py-2 text-xs rounded-xl whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-indigo-600 text-white font-semibold shadow-sm'
                    : isDark 
                    ? 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-white font-medium' 
                    : 'bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 font-medium'
                }`}
              >
                <tab.icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Quick Filters & Sort */}
        <div className={`flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
          
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setNewerOnly(prev => !prev)}
              aria-pressed={newerOnly}
              className={`px-2.5 py-1.5 rounded-lg text-xs border transition-colors flex items-center gap-1.5 cursor-pointer ${
                newerOnly
                  ? 'bg-emerald-600 text-white border-emerald-600 font-semibold'
                  : isDark ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white font-medium' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 font-medium'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.filterNewer}</span>
            </button>

            <button
              type="button"
              onClick={() => setOnSaleOnly(prev => !prev)}
              aria-pressed={onSaleOnly}
              className={`px-2.5 py-1.5 rounded-lg text-xs border transition-colors flex items-center gap-1.5 cursor-pointer ${
                onSaleOnly
                  ? 'bg-rose-600 text-white border-rose-600 font-semibold'
                  : isDark ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white font-medium' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 font-medium'
              }`}
            >
              <Tag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.filterOnSale}</span>
            </button>

            <button
              type="button"
              onClick={() => setFreeDeliveryOnly(prev => !prev)}
              aria-pressed={freeDeliveryOnly}
              className={`px-2.5 py-1.5 rounded-lg text-xs border transition-colors flex items-center gap-1.5 cursor-pointer ${
                freeDeliveryOnly
                  ? 'bg-indigo-600 text-white border-indigo-600 font-semibold'
                  : isDark ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white font-medium' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 font-medium'
              }`}
            >
              <Truck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.filterFreeDelivery}</span>
            </button>

            {/* City Filter */}
            <div className="relative inline-flex items-center">
              <MapPin
                className={`w-3.5 h-3.5 absolute left-2.5 pointer-events-none ${
                  selectedCity !== 'all' ? 'text-white' : isDark ? 'text-slate-400' : 'text-slate-500'
                }`}
                aria-hidden="true"
              />
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                aria-label={lang === 'am' ? 'በከተማ አጣራ' : 'Filter by city'}
                className={`pl-7 pr-2.5 py-1.5 rounded-lg text-xs border transition-colors focus:outline-none focus:border-amber-500 cursor-pointer ${
                  selectedCity !== 'all'
                    ? 'bg-amber-600 text-white border-amber-600 font-semibold'
                    : isDark ? 'bg-slate-950 border-slate-800 text-slate-300 font-medium' : 'bg-white border-slate-200 text-slate-600 font-medium'
                }`}
              >
                <option value="all" className={isDark ? 'bg-slate-950 text-slate-200' : 'bg-white text-slate-900'}>
                  {t.filterAllCities} ({uniqueCities.length})
                </option>
                {uniqueCities.map((city) => (
                  <option key={city} value={city} className={isDark ? 'bg-slate-950 text-slate-200' : 'bg-white text-slate-900'}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setSafetyCertifiedOnly(prev => !prev)}
              aria-pressed={safetyCertifiedOnly}
              className={`px-2.5 py-1.5 rounded-lg text-xs border transition-colors flex items-center gap-1.5 cursor-pointer ${
                safetyCertifiedOnly
                  ? 'bg-indigo-600 text-white border-indigo-600 font-semibold'
                  : isDark ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white font-medium' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 font-medium'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'am' ? 'ሻጩ ያስታወቀው' : 'Seller-declared'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCircleOpen(prev => !prev)}
              aria-expanded={isCircleOpen}
              className={`px-2.5 py-1.5 rounded-lg text-xs border transition-colors flex items-center gap-1.5 cursor-pointer ${
                isCircleOpen || circleProfile.optedIn
                  ? 'bg-emerald-600 text-white border-emerald-600 font-semibold'
                  : isDark ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white font-medium' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 font-medium'
              }`}
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.circleToggle}</span>
            </button>
          </div>

          {/* Sort By & Seller Filter */}
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'featured' | 'newest' | 'rating' | 'price_asc' | 'price_desc')}
              aria-label={lang === 'am' ? 'ምርቶችን ደርድር' : 'Sort products'}
              className={`border rounded-lg px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:border-indigo-500 cursor-pointer ${
                isDark ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              <option value="featured">{lang === 'am' ? 'ተመራጭ' : 'Featured'}</option>
              <option value="newest">{t.sortNewestFirst}</option>
              <option value="rating">{lang === 'am' ? 'ከፍተኛ ደረጃ' : 'Top rated'}</option>
              <option value="price_asc">{lang === 'am' ? 'ዋጋ: ከዝቅተኛ ወደ ከፍተኛ' : 'Price: low to high'}</option>
              <option value="price_desc">{lang === 'am' ? 'ዋጋ: ከከፍተኛ ወደ ዝቅተኛ' : 'Price: high to low'}</option>
            </select>

            {/* Seller Filter */}
            <select
              value={selectedSeller}
              onChange={(e) => setSelectedSeller(e.target.value)}
              aria-label="Filter by seller"
              className={`border rounded-lg px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:border-indigo-500 cursor-pointer ${
                selectedSeller !== 'all'
                  ? 'bg-indigo-600 border-indigo-600 text-white font-semibold'
                  : isDark ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              <option value="all" className={isDark ? 'bg-slate-950 text-slate-200' : 'bg-white text-slate-900'}>
                {t.allCreators} ({uniqueSellers.length})
              </option>
              {uniqueSellers.map((seller) => (
                <option key={seller} value={seller} className={isDark ? 'bg-slate-950 text-slate-200' : 'bg-white text-slate-900'}>
                  {localizeSellerName(seller, lang)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active Filters Summary & Reset Bar */}
        {hasActiveFilters && (
          <div className={`flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t text-xs ${
            isDark ? 'border-slate-800/80 text-slate-300' : 'border-slate-100 text-slate-600'
          }`}>
            <span className="font-medium">
              {lang === 'am'
                ? `${products.length} ውስጥ ${filteredProducts.length} ምርቶች ታይተዋል`
                : `Showing ${filteredProducts.length} of ${products.length} offerings`}
            </span>
            <button
              type="button"
              onClick={handleResetFilters}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                isDark
                  ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
              }`}
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>{t.resetFilters}</span>
            </button>
          </div>
        )}

      </div>

      {/* Collapsible Customer-First Circle Opt-In Discovery Panel (collapsed by default) */}
      {isCircleOpen && (
        <section className={`rounded-2xl border p-4 sm:p-5 space-y-4 transition-colors ${
          isDark ? 'bg-slate-900 border-emerald-500/30 text-white' : 'bg-white border-emerald-200 text-slate-900'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-500 shrink-0" />
                <h2 className="text-sm sm:text-base font-bold font-display">{t.circleTitle}</h2>
              </div>
              <p className={`text-xs mt-1 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {t.circleSubtitle}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <label className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                circleProfile.optedIn
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : isDark ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}>
                <input
                  type="checkbox"
                  checked={circleProfile.optedIn}
                  onChange={(e) => setCircleProfile(prev => ({ ...prev, optedIn: e.target.checked }))}
                  className="accent-emerald-500 cursor-pointer"
                />
                <span>{t.circleJoinOptIn}</span>
              </label>

              <button
                type="button"
                onClick={handleClearCircleData}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                  isDark ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-rose-400' : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-rose-600'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.circleClearData}</span>
              </button>
            </div>
          </div>

          {circleProfile.optedIn && (
            <div className="space-y-4 pt-3 border-t border-slate-200/60 dark:border-slate-800">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-400">
                    {lang === 'am' ? 'የፍላጎት መስኮች' : 'Your Interests'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {['Coffee & Spices', 'Handmade & Crafts', 'Electronics & Gadgets', 'Fashion & Apparel', 'Digital & Software', 'Wellness & Beauty'].map(interest => {
                      const active = circleProfile.interests.includes(interest);
                      return (
                        <button
                          key={interest}
                          type="button"
                          onClick={() => handleToggleCircleInterest(interest)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                            active
                              ? 'bg-emerald-600 text-white border-emerald-600 font-semibold'
                              : isDark ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white' : 'bg-slate-50 border-slate-200 text-slate-600'
                          }`}
                        >
                          {interest}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-400">
                      {lang === 'am' ? 'የታመኑ ሻጮች እና ከተማ' : 'Preferred City & Trusted Shops'}
                    </span>
                    <select
                      value={circleProfile.preferredCity}
                      onChange={(e) => setCircleProfile(prev => ({ ...prev, preferredCity: e.target.value }))}
                      aria-label="Preferred Circle City"
                      className={`border rounded-lg px-2 py-1 text-[11px] ${
                        isDark ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
                      }`}
                    >
                      {['Addis Ababa', 'Yirgacheffe', 'Adama', 'Bahir Dar', 'Hawassa', 'Jimma'].map(city => (
                        <option key={city} value={city}>{city}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {uniqueSellers.slice(0, 6).map(seller => {
                      const active = circleProfile.trustedSellers.includes(seller);
                      return (
                        <button
                          key={seller}
                          type="button"
                          onClick={() => handleToggleTrustedSeller(seller)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600 font-semibold'
                              : isDark ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white' : 'bg-slate-50 border-slate-200 text-slate-600'
                          }`}
                        >
                          {seller}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {circleError && (
                <p role="alert" className="text-xs text-rose-500">{circleError}</p>
              )}

              {isLoadingCircle ? (
                <p className="text-xs text-slate-400">
                  {lang === 'am' ? 'የCircle ምርጥ ምርቶችን በማስላት ላይ...' : 'Scoring organic Circle recommendations...'}
                </p>
              ) : circleRecommendations.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {circleRecommendations.map((rec) => {
                    const matchedProduct = products.find(p => p.id === rec.productId);
                    if (!matchedProduct) return null;
                    const recTitle = lang === 'am' && matchedProduct.nameAm ? matchedProduct.nameAm : matchedProduct.name;
                    return (
                      <button
                        key={rec.productId}
                        type="button"
                        onClick={() => setSelectedProductForDetail(matchedProduct)}
                        className={`text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-start gap-2.5 ${
                          isDark ? 'bg-slate-950 border-slate-800 hover:border-emerald-500/50' : 'bg-slate-50 border-slate-200 hover:border-emerald-400'
                        }`}
                      >
                        <img
                          src={matchedProduct.imageUrl}
                          alt={recTitle}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          className="w-12 h-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold truncate">{recTitle}</span>
                            <span className="text-[10px] font-mono text-emerald-500 shrink-0">{rec.score}%</span>
                          </div>
                          <p className="text-[11px] text-slate-400 line-clamp-2">
                            {lang === 'am' ? rec.reasonAm : rec.reasonEn}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  {lang === 'am'
                    ? 'ከመረጡት ፍላጎቶች ጋር የሚዛመዱ ምርቶችን ለማየት ከላይ ያሉትን መለያዎች ይምረጡ።'
                    : 'Select interests or trusted shops above to see matching Circle picks.'}
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Product Catalog Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 lg:gap-5">
        {filteredProducts.map((product) => {
          const isPlayingThis = playingAudioId === product.id;

          return (
            <div 
              key={product.id}
              onClick={() => setSelectedProductForDetail(product)}
              className={`border rounded-xl sm:rounded-2xl overflow-hidden flex flex-col justify-between group transition-all duration-200 cursor-pointer hover:-translate-y-0.5 ${
                isDark 
                  ? 'bg-slate-900 border-slate-800 shadow-md shadow-black/40 hover:border-slate-700 hover:bg-slate-900/70 hover:shadow-lg hover:shadow-black/50' 
                  : 'bg-white border-slate-200 shadow-xs hover:border-slate-300 hover:shadow-lg hover:shadow-slate-900/10'
              }`}
            >
              <div>
                {/* Media Image Container with Multi-Photo Switcher */}
                {(() => {
                  const productImages = product.images && product.images.length > 0 ? product.images : [product.imageUrl];
                  const currentImgIdx = activeImageIndexes[product.id] || 0;
                  const fallbackImg = LOCAL_PRODUCT_IMAGE_BY_TYPE[product.productType] || LOCAL_PRODUCT_IMAGE_BY_TYPE.physical;
                  const currentDisplayImg = sanitizeSafeMediaUrl(productImages[currentImgIdx] || product.imageUrl, fallbackImg);

                  return (
                    <div className={`relative aspect-[4/3] overflow-hidden group/img ${
                      isDark ? 'bg-slate-950' : 'bg-slate-50'
                    }`}>
                      <img 
                        src={currentDisplayImg} 
                        alt={lang === 'am' && product.nameAm ? product.nameAm : product.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                      />

                      {/* Wishlist Heart Floating Button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onToggleWishlist) onToggleWishlist(product.id);
                        }}
                        className={`absolute top-1.5 right-8 sm:top-2 sm:right-9.5 z-10 w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                          wishlist.includes(product.id)
                            ? 'bg-rose-500 text-white'
                            : 'bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-sm'
                        }`}
                        title={wishlist.includes(product.id) ? 'Remove from Wishlist' : 'Add to Wishlist'}
                        aria-label="Toggle Wishlist"
                      >
                        <Heart className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${wishlist.includes(product.id) ? 'fill-white' : ''}`} />
                      </button>

                      {/* Quick View Floating Button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedProductForDetail(product);
                        }}
                        className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 z-10 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-sm flex items-center justify-center transition-colors cursor-pointer"
                        title={lang === 'am' ? 'ዝርዝር እይ' : 'Quick View Item'}
                        aria-label="Quick View"
                      >
                        <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      </button>
                      
                      {/* Multiple Images Selector Dots */}
                      {productImages.length > 1 && (
                        <div className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 flex items-center gap-1 bg-slate-900/70 backdrop-blur-sm px-1.5 py-0.5 rounded-full z-10">
                          {productImages.map((_, dotIdx) => (
                            <button
                              key={dotIdx}
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveImageIndexes(prev => ({ ...prev, [product.id]: dotIdx }));
                              }}
                              className={`h-1 rounded-full transition-all ${
                                currentImgIdx === dotIdx ? 'bg-white w-2.5' : 'bg-white/50 w-1 hover:bg-white/80'
                              }`}
                              title={`Photo ${dotIdx + 1}`}
                              aria-label={`Show photo ${dotIdx + 1}`}
                            />
                          ))}
                        </div>
                      )}

                      {/* Category + Newer / On Sale badges */}
                      <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 z-10 flex items-center gap-1 flex-wrap max-w-[65%]">
                        <span className="bg-white/95 dark:bg-slate-950/85 backdrop-blur-sm text-slate-900 dark:text-slate-200 border border-slate-300/80 dark:border-slate-700/80 text-[9px] sm:text-[10px] font-semibold px-1.5 py-0.5 rounded shadow-sm">
                          {product.productType === 'electronics' ? (lang === 'am' ? 'ኤሌክትሮኒክስ' : 'Electronics') :
                           product.productType === 'coffee_food' ? (lang === 'am' ? 'ቡናና ቅመም' : 'Coffee & Spices') :
                           product.productType === 'fashion' ? (lang === 'am' ? 'ፋሽንና ልብስ' : 'Fashion') :
                           product.productType === 'handmade' ? (lang === 'am' ? 'የቆዳ ስራ' : 'Handcrafted') :
                           product.productType === 'home' ? (lang === 'am' ? 'የቤት እቃ' : 'Home') :
                           product.productType === 'wellness' ? (lang === 'am' ? 'ጤናና ውበት' : 'Wellness') :
                           product.productType === 'ticket' ? (lang === 'am' ? 'ትኬት' : 'Tickets') :
                           product.productType === 'digital' ? (lang === 'am' ? 'ዲጂታል' : 'Digital') :
                           product.productType === 'lecture' ? (lang === 'am' ? 'ትምህርት' : 'Masterclass') :
                           product.productType === 'video' ? (lang === 'am' ? 'ቪዲዮ' : 'Video') :
                           product.productType === 'music' ? (lang === 'am' ? 'ሙዚቃ' : 'Audio') :
                           (lang === 'am' ? 'አጠቃላይ እቃ' : 'General')}
                        </span>
                        {product.isNew && (
                          <span className="bg-emerald-700 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-sm">
                            {lang === 'am' ? 'አዲስ' : 'NEW'}
                          </span>
                        )}
                        {(product.discountPercent || (product.originalPrice && product.originalPrice > product.price)) && (
                          <span className="bg-rose-700 text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-sm">
                            -{product.discountPercent ?? Math.round((((product.originalPrice || product.price) - product.price) / (product.originalPrice || product.price)) * 100)}%
                          </span>
                        )}
                      </div>

                      {/* FB Marketplace-style price badge on image */}
                      <div className="absolute bottom-1.5 left-1.5 sm:bottom-2 sm:left-2 z-10">
                        <span className={`px-1.5 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold font-mono shadow-sm backdrop-blur-sm ${
                          isDark
                            ? 'bg-slate-950/85 text-white border border-slate-700/60'
                            : 'bg-white text-slate-950 border border-slate-300'
                        }`}>
                          Br {product.price.toLocaleString()}
                        </span>
                      </div>

                      {/* Audio preview play overlay if product is music */}
                      {product.productType === 'music' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            togglePlayAudio(product.id);
                          }}
                          className="absolute inset-0 bg-black/40 flex items-center justify-center group/play transition-opacity z-10 cursor-pointer"
                        >
                          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-pink-500 text-white flex items-center justify-center shadow-lg group-hover/play:scale-110 transition-transform">
                            {isPlayingThis ? <Pause className="w-4 h-4 sm:w-5 sm:h-5" /> : <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-white ml-0.5" />}
                          </div>
                        </button>
                      )}
                    </div>
                  );
                })()}

                {/* Content */}
                <div className="p-2.5 sm:p-3 space-y-1 sm:space-y-1.5">
                  
                  {/* Seller Header */}
                  <div className="flex items-center gap-1 text-[10px]">
                    <div className="w-4 h-4 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-2.5 h-2.5 text-slate-600 dark:text-slate-400" />
                    </div>
                    <span className={`font-medium truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {localizeSellerName(product.sellerName, lang)}
                    </span>
                    {product.safetyCertified && (
                      <span className={`hidden sm:inline ml-auto shrink-0 text-[9px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {lang === 'am' ? 'ሻጩ ያስታወቀው' : 'Seller-declared'}
                      </span>
                    )}
                  </div>

                  {/* FB Marketplace-style location meta */}
                  {product.origin && (
                    <div className={`hidden sm:flex items-center gap-1 text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      <MapPin className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{lang === 'am' && product.originAm ? product.originAm : product.origin}</span>
                    </div>
                  )}

                  {/* Specific Type Badges / Meta */}
                  {(product.eventDate || product.duration) && (
                    <div className="flex items-center gap-2 text-[10px] text-purple-600 dark:text-purple-400 font-semibold truncate">
                      {product.eventDate && (
                        <span className="inline-flex items-center gap-1 truncate">
                          <Calendar className="w-3 h-3 shrink-0" />
                          <span className="truncate">{product.eventDate}</span>
                        </span>
                      )}
                      {product.duration && (
                        <span className="inline-flex items-center gap-1 truncate">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span className="truncate">{product.duration}</span>
                        </span>
                      )}
                    </div>
                  )}

                  {product.venueLocation && (
                    <div className="hidden sm:block text-[10px] text-amber-600 dark:text-amber-500 font-medium truncate">
                      📍 {product.venueLocation}
                    </div>
                  )}

                  <h2 className={`text-xs sm:text-[13px] font-semibold font-display line-clamp-1 sm:line-clamp-2 leading-snug group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}>
                    {lang === 'am' && product.nameAm ? product.nameAm : product.name}
                  </h2>

                  {/* Description hidden on ultra-compact mobile cards, 1 line on tablet/desktop */}
                  <p className={`hidden sm:line-clamp-1 text-[11px] leading-snug ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {lang === 'am' && product.descriptionAm ? product.descriptionAm : product.description}
                  </p>

                  {/* Customer Rating & Delivery Badge */}
                  <div className="flex items-center justify-between gap-1.5 text-[10px] pt-0.5">
                    <div className="flex items-center gap-0.5 font-medium">
                      <Star className="w-3 h-3 fill-amber-600 text-amber-600" />
                      {product.reviewCount > 0 ? (
                        <>
                          <span className={isDark ? 'text-slate-200' : 'text-slate-800'}>{product.rating}</span>
                          <span className={`text-[9px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>({product.reviewCount})</span>
                        </>
                      ) : (
                        <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>{lang === 'am' ? 'ገና ግምገማ የለም' : 'No reviews yet'}</span>
                      )}
                    </div>

                    <div className={`hidden sm:flex items-center gap-1 text-[10px] truncate max-w-[58%] ${
                      hasFreeDelivery(product)
                        ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                        : isDark ? 'text-slate-400' : 'text-slate-600'
                    }`}>
                      <Truck className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">
                        {hasFreeDelivery(product)
                          ? (lang === 'am' ? 'ነፃ ማድረሻ' : 'Free delivery')
                          : (localizeDeliveryOption(product.deliveryOption, lang) || t.demoOnly)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Price & Add to Cart */}
              <div className={`px-2.5 py-2 sm:px-3 sm:py-2.5 border-t flex items-center justify-between gap-1.5 ${
                isDark ? 'border-slate-800' : 'border-slate-200'
              }`}>
                <div className="min-w-0">
                  <div className={`text-xs sm:text-sm font-semibold font-mono tabular-nums truncate ${
                    isDark ? 'text-white' : 'text-slate-900'
                  }`}>
                    <span className={`text-[10px] font-medium mr-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Br</span>
                    {product.price.toLocaleString()}
                  </div>
                  {product.originalPrice && product.originalPrice > product.price && (
                    <div className={`hidden sm:block text-[9px] line-through font-mono truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      Br {product.originalPrice.toLocaleString()}
                    </div>
                  )}
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAddToCartWithToast(product, 1);
                  }}
                  aria-label={lang === 'am' ? `${product.nameAm || product.name} ወደ ጋሪ ጨምር` : `Add ${product.name} to cart`}
                  className="px-2 py-1.5 sm:px-2.5 sm:py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-[10px] sm:text-[11px] rounded-md sm:rounded-lg transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <ShoppingCart className="w-3 h-3" />
                  <span className="hidden sm:inline">{t.getOffering}</span>
                  <span className="sm:hidden">{lang === 'am' ? 'ግዛ' : 'Add'}</span>
                </button>
              </div>

            </div>
          );
        })}
      </div>

      {/* Empty State When Filters Match 0 Products */}
      {filteredProducts.length === 0 && (
        <div className={`rounded-2xl border p-8 text-center space-y-3 ${
          isDark ? 'bg-slate-900/70 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-700'
        }`}>
          <div className="w-11 h-11 rounded-full bg-indigo-500/10 text-indigo-500 flex items-center justify-center mx-auto">
            <Search className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {lang === 'am' ? 'ከተመረጡት ማጣሪያዎች ጋር የሚዛመድ ምርት አልተገኘም' : 'No matching offerings found'}
            </h3>
            <p className="text-xs text-slate-400">
              {lang === 'am'
                ? 'ሌላ ከተማ፣ ምድብ ወይም ማጣሪያ ይሞክሩ ወይም ሁሉንም ማጣሪያዎች ያጽዱ።'
                : 'Try adjusting your city, category, or quick filters — or reset filters to view all items.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.resetFilters}</span>
          </button>
        </div>
      )}

      {/* Slide-out Instant Checkout Mini-Cart Drawer */}
      {isCartOpen && (
        <div 
          role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'የግዢ ጋሪ' : 'Shopping cart'}
          className={`fixed inset-0 z-50 flex justify-end animate-in fade-in duration-200 ${
            isDark ? 'bg-slate-950/80 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
          }`}
          onClick={() => setIsCartOpen(false)}
        >
          <div 
            className={`w-full max-w-[90vw] sm:max-w-sm md:max-w-[420px] h-full flex flex-col justify-between shadow-2xl relative overflow-hidden border-l transition-all animate-in slide-in-from-right duration-300 ${
              isDark ? 'bg-slate-900 border-slate-800 text-white shadow-indigo-950/60' : 'bg-white border-slate-300 text-slate-900 shadow-slate-900/20'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            
            {/* Drawer Header */}
            <div className={`p-3 sm:p-4 border-b flex items-center justify-between shrink-0 ${
              isDark ? 'border-slate-800 bg-slate-950/50' : 'border-slate-200 bg-slate-50'
            }`}>
              <div className="flex items-center gap-2">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold ${
                  isDark ? 'bg-indigo-500/10 text-indigo-400' : 'bg-indigo-100 text-indigo-700 border border-indigo-200'
                }`}>
                  <ShoppingCart className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold font-display leading-tight">
                    {lang === 'am' ? 'የግዢ ጋሪና ፈጣን ክፍያ' : 'Cart & Instant Checkout'}
                  </h2>
                  <span className="text-[10px] text-slate-600 dark:text-slate-400 font-mono">
                    {cartItemCount} {lang === 'am' ? 'እቃዎች ተመርጠዋል' : cartItemCount === 1 ? 'item selected' : 'items selected'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {cart.length > 0 && (
                  <>
                    <button
                      onClick={clearCart}
                      className="text-[10px] font-bold text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-500/10 px-1.5 py-1 rounded-lg transition-colors cursor-pointer"
                    >
                      {lang === 'am' ? 'ሁሉንም አጽዳ' : 'Clear All'}
                    </button>
                    <button
                      onClick={() => {
                        setIsCartOpen(false);
                        setIsMiniCheckoutOpen(true);
                        setIsMiniCheckoutMinimized(false);
                      }}
                      className="w-8 h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 hover:text-slate-950 hover:bg-slate-200 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                      title={lang === 'am' ? 'ወደ አነስተኛ ፖፕአፕ አሳንስ' : 'Minimize to sliding popup'}
                      aria-label="Minimize to sliding popup"
                    >
                      <Minimize2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
                <button 
                  onClick={() => setIsCartOpen(false)}
                  className="w-8 h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 hover:text-slate-950 hover:bg-slate-200 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                  aria-label="Close drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Drawer Body */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
              {cart.length === 0 ? (
                <div className="py-12 text-center text-slate-600 dark:text-slate-500 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto text-slate-500 dark:text-slate-400">
                    <ShoppingBag className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      {lang === 'am' ? 'የእርስዎ ጋሪ ባዶ ነው።' : 'Your cart is empty'}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-xs mx-auto">
                      {lang === 'am' ? 'የሙከራ ክፍፍሎችን ለማየት ምርቶችን ወደ ጋሪዎ ያክሉ።' : 'Add demo products to preview illustrative affiliate commission splits.'}
                    </p>
                  </div>
                  <button
                    onClick={() => setIsCartOpen(false)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
                  >
                    {lang === 'am' ? 'ምርቶችን እይ' : 'Browse Marketplace'}
                  </button>
                </div>
              ) : (
                <>
                  {/* Order Items List */}
                  <div className="space-y-2">
                    <div className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider flex items-center justify-between">
                      <span>{lang === 'am' ? 'የተመረጡ እቃዎች' : 'Order Items Summary'}</span>
                      <span className="font-mono">{cart.length} {lang === 'am' ? 'ዓይነቶች' : 'items'}</span>
                    </div>

                    {cart.map((item) => (
                      <div key={item.product.id} className={`p-2 sm:p-2.5 rounded-xl border flex items-center justify-between gap-2.5 transition-all ${
                        isDark ? 'bg-slate-950/80 border-slate-800 hover:border-slate-700' : 'bg-slate-50 border-slate-300 hover:border-slate-400'
                      }`}>
                        <img 
                          src={item.product.imageUrl} 
                          alt={lang === 'am' && item.product.nameAm ? item.product.nameAm : item.product.name} 
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          className="w-11 h-11 rounded-lg object-cover shrink-0 border border-slate-300 dark:border-slate-800" 
                        />
                        
                        <div className="flex-1 min-w-0">
                          <div className={`text-xs font-bold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            {lang === 'am' && item.product.nameAm ? item.product.nameAm : item.product.name}
                          </div>
                          
                          {/* Price in Birr */}
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-xs font-mono font-black text-indigo-700 dark:text-indigo-400">
                              Br {item.product.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 text-[10px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                            <span>{lang === 'am' ? 'ሻጭ:' : 'Seller:'}</span>
                            <span className="font-semibold text-indigo-700 dark:text-indigo-400 truncate">{localizeSellerName(item.product.sellerName, lang)}</span>
                          </div>
                        </div>

                        {/* Quantity Controls & Delete */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className={`flex items-center border rounded-xl overflow-hidden p-0.5 ${
                            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-300'
                          }`}>
                            <button 
                              onClick={() => updateQuantity(item.product, -1)}
                              className={`w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs transition-colors cursor-pointer ${
                                isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-800'
                              }`}
                              aria-label="Decrease quantity"
                            >
                              -
                            </button>
                            <span className="font-mono text-xs font-bold w-6 text-center text-slate-900 dark:text-white">
                              {item.quantity}
                            </span>
                            <button 
                              onClick={() => updateQuantity(item.product, 1)}
                              className={`w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs transition-colors cursor-pointer ${
                                isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-800'
                              }`}
                              aria-label="Increase quantity"
                            >
                              +
                            </button>
                          </div>

                          <button 
                            onClick={() => removeFromCart(item.product.id)}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-rose-600 dark:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            aria-label="Remove item"
                            title="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Instant Ethiopian Payment Rails Selector */}
                  <div className="space-y-2 pt-1">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                      {lang === 'am' ? 'የክፍያ ዘዴ ይምረጡ' : 'Payment method'}
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'telebirr', label: '🟢 ቴሌብር', sub: 'Telebirr' },
                        { id: 'cbe_birr', label: '🟣 ሲቢኢ ብር', sub: 'CBE Birr' },
                        { id: 'cbe_bank', label: '🏦 የንግድ ባንክ', sub: 'CBE Bank' },
                        { id: 'boa_bank', label: '🦁 አቢሲኒያ', sub: 'BOA Apollo' },
                        { id: 'awash_bank', label: '🟡 አዋሽ', sub: 'Awash Bank' },
                        { id: 'card', label: '💳 ቻፓ', sub: 'Chapa Card' },
                      ].map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setPaymentGateway(p.id as any)}
                          className={`p-2 rounded-xl border text-[11px] font-bold text-center transition-all cursor-pointer ${
                            paymentGateway === p.id 
                              ? 'bg-indigo-600 text-slate-950 border-indigo-500 shadow-md ring-2 ring-indigo-500/20'
                              : isDark ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700' : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200 hover:text-slate-950'
                          }`}
                        >
                          <span className="block truncate">{p.label}</span>
                          <span className="block text-[9px] font-normal opacity-80">{p.sub}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Buyer Contact Details (Compact & Prefilled) */}
                  <div className={`p-3 rounded-2xl border space-y-2.5 ${
                    isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-300'
                  }`}>
                    <div className="text-[10px] uppercase font-bold text-slate-600 dark:text-slate-400 tracking-wider">
                      {lang === 'am' ? 'የደንበኛ አድራሻ (ለቴሌብር USSD)' : 'Payer Contact & USSD Push Details'}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-semibold mb-0.5 text-slate-600 dark:text-slate-400">
                          {lang === 'am' ? 'የገዢው ስም' : 'Buyer Name'}
                        </label>
                        <input
                          type="text"
                          value={buyerName}
                          onChange={(e) => setBuyerName(e.target.value)}
                          className={`w-full min-h-[36px] border rounded-xl px-3 py-1 text-xs focus:outline-none focus:border-indigo-500 ${
                            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold mb-0.5 text-slate-600 dark:text-slate-400">
                          {lang === 'am' ? 'ሞባይል ስልክ' : 'Mobile / Telebirr Phone'}
                        </label>
                        <input
                          type="text"
                          value={buyerPhone}
                          onChange={(e) => setBuyerPhone(e.target.value)}
                          placeholder="+251 91 123 4567"
                          className={`w-full min-h-[36px] border rounded-xl px-3 py-1 text-xs font-mono focus:outline-none focus:border-indigo-500 ${
                            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        />
                      </div>
                    </div>

                    {hasPhysicalItems && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {deliveryAreaSelect}
                        {deliveryAddressInput}
                      </div>
                    )}

                    <div>
                      <label className="block text-[10px] font-semibold mb-0.5 text-slate-600 dark:text-slate-400">
                        {lang === 'am' ? 'የመከረዎ አጋር መለያ (አማራጭ)' : 'Recommender Handle (Optional)'}
                      </label>
                      <input
                        type="text"
                        value={recommenderHandle}
                        onChange={(e) => setRecommenderHandle(e.target.value)}
                        placeholder="@handle"
                        className={`w-full min-h-[34px] border rounded-xl px-3 py-1 text-xs font-mono focus:outline-none focus:border-indigo-500 ${
                          isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Promo Voucher Code Input (Full Cart Drawer) */}
                  <div className={`p-3 rounded-2xl border space-y-1.5 ${
                    isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-300'
                  }`}>
                    <div className="flex items-center justify-between text-[10px] uppercase font-bold text-slate-600 dark:text-slate-400 tracking-wider">
                      <span>{lang === 'am' ? 'የቅናሽ ኩፖን ኮድ' : 'Promo Voucher Code'}</span>
                      <span className="font-mono">ADDIS50 · TER10 · TERFREE</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        placeholder={lang === 'am' ? 'የቅናሽ ኮድ ያስገቡ' : 'Enter promo voucher code'}
                        value={voucherInput}
                        onChange={(e) => setVoucherInput(e.target.value)}
                        className={`flex-1 text-xs uppercase font-mono px-2.5 py-1.5 rounded-xl border focus:outline-none focus:border-indigo-500 ${
                          isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                      {appliedVoucher ? (
                        <button
                          type="button"
                          onClick={() => {
                            setAppliedVoucher(null);
                            setVoucherInput('');
                            setVoucherMsg(null);
                          }}
                          className="px-3 py-1.5 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                        >
                          {lang === 'am' ? 'አንሳ' : 'Remove'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleApplyVoucher}
                          className="px-3 py-1.5 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                        >
                          {lang === 'am' ? 'ተግብር' : 'Apply'}
                        </button>
                      )}
                    </div>
                    {voucherMsg && (
                      <p className={`text-[11px] font-semibold ${voucherMsg.type === 'success' ? 'text-indigo-700 dark:text-indigo-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {voucherMsg.text}
                      </p>
                    )}
                  </div>

                  {/* Demo split illustration */}
                  <div className={`p-3 rounded-2xl border space-y-1.5 text-xs ${
                    isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-indigo-50 border-indigo-200'
                  }`}>
                    <div className="flex items-center justify-between text-[11px] font-bold text-indigo-700 dark:text-indigo-400">
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.demoOnly} • {t.noPaymentProcessed}</span>
                      </span>
                      <span className="font-mono font-bold text-[10px]">+{cartTotalPV} PV</span>
                    </div>

                    <div className="flex justify-between text-[11px] text-slate-700 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800/80">
                      <span>{t.sellerNet}:</span>
                      <span className="font-mono text-slate-900 dark:text-slate-200 font-bold">
                        {cartSplitPreview
                          ? `Br ${cartSplitPreview.sellerNetETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                          : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-700 dark:text-slate-400">
                      <span>
                        {t.affiliatePool} ({(cartSplitPreview?.affiliatePoolPercent ?? commerceConfig.rateSummary.affiliatePoolPercent).toFixed(2)}%):
                      </span>
                      <span className="font-mono text-indigo-700 dark:text-indigo-400 font-bold">
                        {cartSplitPreview
                          ? `+Br ${cartSplitPreview.affiliatePoolETB.toFixed(2)}`
                          : '—'}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Sticky Drawer Footer: Total in Birr + Instant Pay Button */}
            {cart.length > 0 && (
              <div className={`p-3 sm:p-4 border-t space-y-2.5 shrink-0 ${
                isDark ? 'border-slate-800 bg-slate-950/95' : 'border-slate-200 bg-slate-50'
              }`}>
                {(hasPhysicalItems || voucherDiscountETB > 0) && (
                  <div className="space-y-0.5 text-[11px] pb-1.5 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>{lang === 'am' ? 'የእቃዎች ድምር:' : 'Items Subtotal:'}</span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">Br {cartSubtotalETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                    </div>
                    {hasPhysicalItems && (
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>{lang === 'am' ? 'ማድረሻ (ምሳሌ):' : 'Delivery:'}</span>
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{deliveryLabel}</span>
                      </div>
                    )}
                    {voucherDiscountETB > 0 && (
                      <div className="flex justify-between text-indigo-700 dark:text-indigo-400 font-bold">
                        <span>{lang === 'am' ? `ኩፖን (${appliedVoucher?.code}):` : `Voucher (${appliedVoucher?.code}):`}</span>
                        <span className="font-mono">-Br {voucherDiscountETB}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Prominent Total Price in Ethiopian Birr */}
                <div className="flex items-end justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-600 dark:text-slate-400 tracking-wider block">
                      {lang === 'am' ? 'ጠቅላላ የሚከፈል (በብር)' : 'Total Price in Birr'}
                    </span>
                    <div className="text-xl sm:text-2xl font-black font-mono tracking-tight text-indigo-700 dark:text-indigo-400">
                      <span className="text-xs font-bold mr-1">Br</span>
                      {finalCartTotalETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-600 dark:text-slate-400 font-mono block">
                      {lang === 'am' ? 'የኢትዮጵያ ብር' : 'ETB (ብር)'}
                    </span>
                    <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-500">
                      +{customerLoyaltyPoints} {lang === 'am' ? 'ነጥቦች' : 'Pts'}
                    </span>
                  </div>
                </div>

                {/* Demo checkout action */}
                <div className="space-y-1.5 pt-0.5">
                  {checkoutError && (
                    <p role="alert" className="rounded-lg border border-rose-300 dark:border-red-500/30 bg-rose-50 dark:bg-red-500/10 px-3 py-1.5 text-xs text-rose-700 dark:text-red-400">
                      {checkoutError}
                    </p>
                  )}
                  <button
                    onClick={handleCheckoutSubmit}
                    disabled={isCheckingOut || deliveryStatus === 'loading'}
                    aria-busy={isCheckingOut}
                    className="disabled:opacity-60 disabled:cursor-wait w-full min-h-[40px] py-2.5 px-4 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-400 hover:from-indigo-400 hover:to-purple-300 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-md shadow-indigo-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                  >
                    {isCheckingOut ? (
                      <span className="flex items-center gap-2">
                        <span className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                        <span>{lang === 'am' ? 'የሙከራ ትዕዛዙን በማጠናቀቅ ላይ...' : 'Completing demo checkout...'}</span>
                      </span>
                    ) : (
                      <>
                        <Zap className="w-4 h-4 fill-slate-950" />
                        <span>
                          {checkoutButtonLabel}
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={() => setIsCartOpen(false)}
                    className={`w-full py-1.5 rounded-xl font-bold text-[11px] text-center transition-all cursor-pointer ${
                      isDark ? 'text-slate-400 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                    }`}
                  >
                    {lang === 'am' ? '← ተጨማሪ እቃዎችን እይ (ግዢ ቀጥል)' : '← Continue Shopping (Keep Browsing)'}
                  </button>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* Minified Sliding Checkout Popup (Appears on Add to Cart, non-modal & non-blocking) */}
      {isMiniCheckoutOpen && cart.length > 0 && !isCartOpen && (
        /* Layered under the sticky header (z-40), so its height is capped to end below the header and
           above the bottom nav (shown below md); otherwise the close button ends up covered. */
        <div className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-5 right-3 sm:right-5 z-30 w-[calc(100%-1.5rem)] max-w-[330px] sm:w-[350px] max-h-[calc(100dvh-10rem-env(safe-area-inset-bottom))] md:max-h-[calc(100dvh-6.25rem)] flex flex-col pointer-events-auto transition-all duration-300">
          {isMiniCheckoutMinimized ? (
            /* Minimized Floating Pill Mode */
            <div 
              onClick={() => setIsMiniCheckoutMinimized(false)}
              className={`p-2.5 rounded-xl border shadow-xl flex items-center justify-between gap-2.5 cursor-pointer transition-all hover:scale-[1.02] active:scale-98 animate-in slide-in-from-bottom-4 duration-200 ${
                isDark 
                  ? 'bg-slate-900/95 border-indigo-500/40 text-white shadow-indigo-950/50 backdrop-blur-xl' 
                  : 'bg-white border-indigo-300 text-slate-900 shadow-slate-900/20'
              }`}
            >
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-500 text-slate-950 flex items-center justify-center font-black text-xs shadow-sm">
                  <ShoppingCart className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-[11px]">
                      {lang === 'am' ? 'የፈጣን ክፍያ ጋሪ' : 'Instant Checkout'}
                    </span>
                    <span className={`font-mono text-[9px] px-1.5 rounded-full font-bold ${
                      isDark ? 'bg-indigo-500/20 text-indigo-400' : 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                    }`}>
                      {cartItemCount}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono font-black text-indigo-700 dark:text-indigo-400">
                    Br {finalCartTotalETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCheckoutSubmit();
                  }}
                  disabled={isCheckingOut}
                  className="px-2.5 py-1 bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-400 hover:to-purple-400 text-slate-950 font-black text-[11px] rounded-lg shadow-sm flex items-center gap-1 cursor-pointer active:scale-95"
                >
                  <Zap className="w-3 h-3 fill-slate-950" />
                  <span>{lang === 'am' ? 'ክፈል' : 'Pay'}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMiniCheckoutMinimized(false);
                  }}
                  className={`w-6 h-6 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                    isDark ? 'text-slate-400 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                  }`}
                  title="Expand"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            /* Full Minified Sliding Checkout Popup Card */
            <div 
              className={`rounded-xl border shadow-2xl overflow-y-auto overscroll-contain min-h-0 flex flex-col transition-all duration-300 animate-in slide-in-from-bottom-5 sm:slide-in-from-right-5 duration-300 ${
                isDark 
                  ? 'bg-slate-900/95 border-slate-700/80 text-white shadow-indigo-950/40 backdrop-blur-xl' 
                  : 'bg-white border-slate-300 text-slate-900 shadow-slate-900/20'
              }`}
            >
              {/* Card Header (sticky so close/minimize stay reachable while the body scrolls) */}
              <div className={`sticky top-0 z-10 p-2.5 sm:p-3 border-b flex items-center justify-between shrink-0 ${
                isDark ? 'border-slate-800 bg-slate-950/50' : 'border-slate-200 bg-slate-50'
              }`}>
                <div className="flex items-center gap-2">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold ${
                    isDark ? 'bg-indigo-500/15 text-indigo-400' : 'bg-indigo-100 text-indigo-700 border border-indigo-200'
                  }`}>
                    <Zap className="w-4 h-4 fill-current" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-extrabold text-xs sm:text-sm font-display leading-tight">
                        {lang === 'am' ? 'ፈጣን ክፍያ' : 'Instant Checkout'}
                      </h3>
                      <span className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-full ${
                        isDark ? 'bg-indigo-500/20 text-indigo-400' : 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                      }`}>
                        {cartItemCount} {lang === 'am' ? 'እቃዎች' : 'items'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {/* Minimize button */}
                  <button
                    type="button"
                    onClick={() => setIsMiniCheckoutMinimized(true)}
                    className="w-7 h-7 rounded-lg text-slate-600 hover:text-slate-950 hover:bg-slate-200 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                    title={lang === 'am' ? 'አሳንስ' : 'Minimize'}
                    aria-label={lang === 'am' ? 'አሳንስ' : 'Minimize'}
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>

                  {/* Expand to Full Drawer button */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(true);
                      setIsMiniCheckoutOpen(false);
                    }}
                    className="w-7 h-7 rounded-lg text-slate-600 hover:text-slate-950 hover:bg-slate-200 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                    title={lang === 'am' ? 'ሙሉ ዝርዝር' : 'Expand full drawer'}
                    aria-label={lang === 'am' ? 'ሙሉ ጋሪውን ክፈት' : 'Open full cart'}
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>

                  {/* Close button */}
                  <button
                    type="button"
                    onClick={() => setIsMiniCheckoutOpen(false)}
                    className="w-7 h-7 rounded-lg text-slate-600 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                    title={lang === 'am' ? 'ዝጋ' : 'Close'}
                    aria-label={lang === 'am' ? 'ዝጋ' : 'Close'}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Just Added Feedback Notification Banner (if cartToast active) */}
              {cartToast && (
                <div className={`px-3.5 py-1.5 border-b flex items-center justify-between text-[11px] font-semibold animate-in fade-in ${
                  isDark ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400' : 'bg-indigo-50 border-indigo-200 text-indigo-800'
                }`}>
                  <span className="flex items-center gap-1 truncate">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <span className="truncate">
                      {lang === 'am' ? 'ተጨምሯል:' : 'Added:'}{' '}
                      {lang === 'am' && cartToast.product.nameAm ? cartToast.product.nameAm : cartToast.product.name} ({cartToast.quantity}x)
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] font-mono font-bold">
                    +Br {(cartToast.product.price * cartToast.quantity).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
              )}

              {/* Cart Items List Preview (Scrollable compact stack) */}
              <div className="shrink-0 p-3.5 space-y-2 max-h-40 overflow-y-auto no-scrollbar">
                {cart.map((item) => (
                  <div 
                    key={item.product.id}
                    className={`p-2 rounded-xl border flex items-center justify-between gap-2.5 transition-all ${
                      isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-300'
                    }`}
                  >
                    <img 
                      src={item.product.imageUrl} 
                      alt={lang === 'am' && item.product.nameAm ? item.product.nameAm : item.product.name}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="w-10 h-10 rounded-lg object-cover shrink-0 border border-slate-300 dark:border-slate-800"
                    />

                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold truncate text-slate-900 dark:text-white">
                        {lang === 'am' && item.product.nameAm ? item.product.nameAm : item.product.name}
                      </div>
                      <div className="text-[11px] font-mono font-extrabold text-indigo-700 dark:text-indigo-400">
                        Br {item.product.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>

                    {/* Quantity controls */}
                    <div className="flex items-center gap-1 shrink-0">
                      <div className={`flex items-center border rounded-lg overflow-hidden ${
                        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-300'
                      }`}>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product, -1)}
                          className="w-5 h-5 flex items-center justify-center font-bold text-xs text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          -
                        </button>
                        <span className="font-mono text-xs font-bold w-5 text-center">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product, 1)}
                          className="w-5 h-5 flex items-center justify-center font-bold text-xs text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.product.id)}
                        className="w-6 h-6 rounded-lg text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center cursor-pointer"
                        title="Remove"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Payment Rail Selector (Compact 4-column) */}
              <div className="px-3.5 pt-1 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] uppercase font-bold text-slate-600 dark:text-slate-400 tracking-wider">
                  <span>{lang === 'am' ? 'የክፍያ ዘዴ' : 'Payment Rail'}</span>
                  <span className="font-mono text-amber-700 dark:text-amber-500">{t.demoOnly}</span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {[
                    { id: 'telebirr', label: '🟢 Telebirr', name: 'ቴሌብር' },
                    { id: 'cbe_birr', label: '🟣 CBE Birr', name: 'ሲቢኢ' },
                    { id: 'cbe_bank', label: '🏦 Bank', name: 'ባንክ' },
                    { id: 'card', label: '💳 Card', name: 'ቻፓ' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPaymentGateway(p.id as any)}
                      className={`py-1.5 px-1 rounded-xl border text-[10px] font-bold text-center transition-all cursor-pointer truncate ${
                        paymentGateway === p.id
                          ? 'bg-indigo-600 text-slate-950 border-indigo-500 shadow-sm ring-2 ring-indigo-500/20'
                          : isDark ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white' : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200 hover:text-slate-950'
                      }`}
                    >
                      {lang === 'am' ? p.name : p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Addis Delivery Area Selector */}
              {hasPhysicalItems && (
                <div className="px-3.5 pt-1.5 space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-rose-600 dark:text-rose-500" />
                      <span>{lang === 'am' ? 'የማድረሻ ቦታ' : 'Delivery Area'}</span>
                    </span>
                    <span className="text-purple-700 dark:text-purple-400 font-bold font-mono">
                      {deliveryLabel}
                    </span>
                  </div>
                  {deliveryAreaSelect}
                  {deliveryAddressInput}
                </div>
              )}

              {/* Compact Promo Voucher Code Input */}
              <div className="px-3.5 pt-1.5">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    placeholder={lang === 'am' ? 'የቅናሽ ኮድ ያስገቡ' : 'Enter promo voucher code'}
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value)}
                    className={`flex-1 text-[11px] uppercase font-mono px-2 py-1 rounded-lg border focus:outline-none ${
                      isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                  {appliedVoucher ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedVoucher(null);
                        setVoucherInput('');
                        setVoucherMsg(null);
                      }}
                      className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                    >
                      {lang === 'am' ? 'አንሳ' : 'Remove'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleApplyVoucher}
                      className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                    >
                      {lang === 'am' ? 'ተግብር' : 'Apply'}
                    </button>
                  )}
                </div>
                {voucherMsg && (
                  <p className={`text-[10px] mt-0.5 font-semibold ${voucherMsg.type === 'success' ? 'text-indigo-700 dark:text-indigo-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {voucherMsg.text}
                  </p>
                )}
                <p className="text-[10px] text-slate-600 dark:text-slate-400 mt-0.5 font-mono">
                  ADDIS50 · TER10 · TERFREE
                </p>
              </div>

              {/* Compact Payer USSD Phone Preview & Edit Toggle */}
              <div className="px-3.5 pt-1.5 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] text-slate-600 dark:text-slate-400">
                  <span className="flex items-center gap-1 truncate font-mono">
                    <Phone className="w-3 h-3 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span>USSD: {buyerPhone}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditingPhone(!isEditingPhone)}
                    className="text-indigo-700 hover:text-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-300 font-bold text-[10px] cursor-pointer shrink-0"
                  >
                    {isEditingPhone ? (lang === 'am' ? 'እሺ' : 'Done') : (lang === 'am' ? 'ቀይር' : 'Change')}
                  </button>
                </div>

                {isEditingPhone && (
                  <div className={`mt-1.5 p-2 rounded-xl border space-y-1.5 animate-in fade-in ${
                    isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-100 border-slate-300'
                  }`}>
                    <input
                      type="text"
                      aria-label={lang === 'am' ? 'የገዢው ስም' : 'Buyer name'}
                      placeholder={lang === 'am' ? 'የገዢው ስም' : 'Buyer name'}
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      className={`w-full text-xs px-2 py-1 rounded-lg border focus:outline-none focus:border-indigo-500 ${
                        isDark ? 'border-slate-700 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-900'
                      }`}
                    />
                    <div>
                      <input
                        type="text"
                        aria-label={lang === 'am' ? 'ሞባይል ስልክ' : 'Mobile phone'}
                        value={buyerPhone}
                        onChange={(e) => setBuyerPhone(e.target.value)}
                        placeholder="+251 91 123 4567"
                        className={`w-full text-xs font-mono px-2 py-1 rounded-lg border focus:outline-none focus:border-indigo-500 ${
                          isDark ? 'border-slate-700 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-900'
                        }`}
                      />
                    </div>
                  </div>
                )}

                <input
                  type="text"
                  value={recommenderHandle}
                  onChange={(e) => setRecommenderHandle(e.target.value)}
                  placeholder={lang === 'am' ? 'የመከረዎ @handle (አማራጭ)' : 'Recommender @handle (optional)'}
                  className={`w-full text-[11px] font-mono px-2 py-1 rounded-lg border focus:outline-none ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              {/* Sticky Action Footer */}
              <div className={`p-3.5 mt-2 border-t space-y-2 shrink-0 ${
                isDark ? 'border-slate-800 bg-slate-950/80' : 'border-slate-200 bg-slate-50'
              }`}>
                {/* Transparent Price Breakdown */}
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400 text-[11px]">
                    <span>{lang === 'am' ? 'የእቃዎች ድምር:' : 'Items Subtotal:'}</span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">Br {cartSubtotalETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                  {hasPhysicalItems && (
                    <div className="flex justify-between text-slate-600 dark:text-slate-400 text-[11px]">
                      <span>{lang === 'am' ? 'ማድረሻ (ምሳሌ):' : 'Delivery:'}</span>
                      <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{deliveryLabel}</span>
                    </div>
                  )}
                  {voucherDiscountETB > 0 && (
                    <div className="flex justify-between text-indigo-700 dark:text-indigo-400 text-[11px] font-bold">
                      <span>{lang === 'am' ? `ኩፖን (${appliedVoucher?.code}):` : `Voucher (${appliedVoucher?.code}):`}</span>
                      <span className="font-mono">-Br {voucherDiscountETB}</span>
                    </div>
                  )}
                </div>

                {/* Total in Birr */}
                <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-800">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-600 dark:text-slate-400 tracking-wider block leading-none">
                      {lang === 'am' ? 'ጠቅላላ ዋጋ (በብር)' : 'Total To Pay'}
                    </span>
                    <span className="text-[10px] text-amber-700 dark:text-amber-500 font-bold">
                      +{customerLoyaltyPoints} {lang === 'am' ? 'የደንበኛ ነጥቦች' : 'Rewards Points'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-lg sm:text-xl font-black font-mono tracking-tight text-indigo-700 dark:text-indigo-400">
                      Br {finalCartTotalETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                {/* Instant 1-Click Pay Button */}
                {checkoutError && (
                  <p role="alert" className="rounded-lg border border-rose-300 dark:border-red-500/30 bg-rose-50 dark:bg-red-500/10 px-3 py-2 text-xs text-rose-700 dark:text-red-400">
                    {checkoutError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={handleCheckoutSubmit}
                  disabled={isCheckingOut || deliveryStatus === 'loading'}
                  className="disabled:opacity-60 w-full min-h-[44px] py-2.5 px-3 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-400 hover:from-indigo-400 hover:to-purple-300 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-indigo-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                >
                  {isCheckingOut ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                      <span>{lang === 'am' ? 'የሙከራ ትዕዛዙን በማጠናቀቅ ላይ...' : 'Completing demo checkout...'}</span>
                    </span>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 fill-slate-950" />
                      <span>
                        {checkoutButtonLabel}
                      </span>
                    </>
                  )}
                </button>

                {/* Footer links: Expand details & Continue shopping */}
                <div className="flex items-center justify-between text-[11px] pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(true);
                      setIsMiniCheckoutOpen(false);
                    }}
                    className="text-indigo-700 hover:text-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-300 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <span>{lang === 'am' ? 'ሙሉ ዝርዝርና ኤስክሮው' : 'Full details & overrides'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsMiniCheckoutOpen(false)}
                    className="text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-300 font-medium cursor-pointer"
                  >
                    {lang === 'am' ? 'ግዢ ቀጥል' : 'Keep Browsing'}
                  </button>
                </div>
              </div>

            </div>
          )}
        </div>
      )}

      {/* P2P New Listing Modal (Physical, Lecture, Video, Music, Ticket) */}
      {isNewListingOpen && (
        <div role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'እቃ ይሽጡ' : 'Sell an item'} className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-3 transition-all ${
          isDark ? 'bg-slate-950/75 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
        }`}>
          <div className={`w-full max-w-[96vw] sm:max-w-md max-h-[86vh] sm:max-h-[82vh] rounded-t-2xl sm:rounded-2xl border shadow-2xl flex flex-col overflow-hidden transition-colors mx-auto ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900 shadow-slate-900/20'
          }`}>
            {/* Mobile Drag Indicator */}
            <div className="w-9 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto my-2 sm:hidden shrink-0" />

            <div className={`px-4 py-3 border-b flex items-center justify-between shrink-0 ${
              isDark ? 'border-slate-800 bg-slate-950/50' : 'border-slate-200 bg-slate-50'
            }`}>
              <div>
                <h3 className="text-sm sm:text-base font-bold font-display">
                  {t.addOffering}
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  {lang === 'am' 
                    ? 'እያንዳንዱ አባል የራሱን ምርቶች፣ ትምህርቶች፣ ቪዲዮዎች ወይም ቲኬቶች መሸጥና ገቢ ማግኘት ይችላል።'
                    : 'Publish your offering into the multi-tier affiliate catalog.'}
                </p>
              </div>

              <button
                onClick={() => setIsNewListingOpen(false)}
                className="w-8 h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 hover:text-slate-950 hover:bg-slate-200 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateListing} className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 text-xs">
              
              {/* Demo listing and transaction notice */}
              <div className={`p-3.5 rounded-xl border flex items-start gap-2.5 ${
                isDark ? 'bg-indigo-950/30 border-indigo-500/30 text-slate-300' : 'bg-indigo-50 border-indigo-300 text-slate-800'
              }`}>
                <ShieldCheck className="w-5 h-5 text-indigo-700 dark:text-indigo-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-xs text-indigo-800 dark:text-indigo-400 flex items-center gap-1.5">{t.anonymousNoticeTitle}</div>
                  <p className="text-[11px] leading-relaxed">{t.anonymousNoticeDesc}</p>
                </div>
              </div>

              {/* Product Type Selector */}
              <div>
                <label className={`block font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  {lang === 'am' ? 'የአገልግሎቱ / ምርቱ ዓይነት' : 'Offering Type'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'lecture', label: t.typeLecture },
                    { id: 'physical', label: t.typePhysical },
                    { id: 'video', label: t.typeVideo },
                    { id: 'music', label: t.typeMusic },
                    { id: 'ticket', label: t.typeTicket },
                    { id: 'digital', label: '💻 Digital Asset' },
                  ].map((tItem) => (
                    <button
                      key={tItem.id}
                      type="button"
                      onClick={() => setNewType(tItem.id as any)}
                      className={`min-h-[44px] p-2 rounded-xl border text-center font-bold transition-all cursor-pointer ${
                        newType === tItem.id 
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' 
                          : isDark ? 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700' : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200'
                      }`}
                    >
                      {tItem.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className={`block font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  {lang === 'am' ? 'የርዕስ ስም' : 'Title of Offering'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    newType === 'lecture' ? 'e.g. Live Masterclass: Pricing Handmade Goods' :
                    newType === 'ticket' ? 'e.g. VIP Gala & Direct Selling Summit Pass' :
                    newType === 'music' ? 'e.g. Binaural Gamma Focus Audio Album' :
                    'e.g. Portable Solar USB Charger'
                  }
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className={`w-full min-h-[44px] border rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`block font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    {lang === 'am' ? 'ዋጋ በብር (Price in Br)' : 'Price in Birr (Br)'}
                  </label>
                  <input
                    type="number"
                    step="1"
                    required
                    placeholder="e.g. 3500"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className={`w-full min-h-[44px] border rounded-xl px-3 py-2 font-mono focus:outline-none focus:border-indigo-500 ${
                      isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className={`block font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    {lang === 'am' ? 'ዘርፍ / ካቴጎሪ' : 'Category'}
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e: any) => setNewCategory(e.target.value)}
                    className={`w-full min-h-[44px] border rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 ${
                      isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  >
                    <option value="Digital & Education">Digital & Education</option>
                    <option value="Creative & Media">Creative & Media</option>
                    <option value="Live Events">Live Events</option>
                    <option value="Tech & Solar">Tech & Solar</option>
                    <option value="Eco & Home">Eco & Home</option>
                    <option value="Wellness & Superfoods">Wellness & Superfoods</option>
                  </select>
                </div>
              </div>

              {/* Dynamic inputs for Lectures / Tickets */}
              {(newType === 'lecture' || newType === 'ticket') && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={`block font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      {lang === 'am' ? 'ቀን እና ሰዓት' : 'Date & Time'}
                    </label>
                    <input
                      type="text"
                      value={newEventDate}
                      onChange={(e) => setNewEventDate(e.target.value)}
                      placeholder="e.g. Nov 15, 2026 • 7:00 PM EST"
                      className={`w-full min-h-[44px] border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 ${
                        isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                  <div>
                    <label className={`block font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      {lang === 'am' ? 'የተዘጋጁ ቦታዎች / ቲኬቶች' : 'Available Seats / Passes'}
                    </label>
                    <input
                      type="number"
                      value={newSeats}
                      onChange={(e) => setNewSeats(e.target.value)}
                      className={`w-full min-h-[44px] border rounded-xl px-3 py-2 font-mono text-xs focus:outline-none focus:border-indigo-500 ${
                        isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className={`block font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  {lang === 'am' ? 'መግለጫና ጠቀሜታዎች' : 'Description & Value Proposition'}
                </label>
                <textarea
                  rows={2}
                  placeholder="Detail key takeaways, attendee benefits, or file details..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className={`w-full border rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              {listingError && (
                <p role="alert" className="rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
                  {listingError}
                </p>
              )}

              <div className="pt-2 flex flex-col sm:flex-row justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewListingOpen(false)}
                  className={`w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-xl border font-semibold transition-colors cursor-pointer ${isDark ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300' : 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-800'}`}
                >
                  {lang === 'am' ? 'ተወው' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isCreatingListing}
                  className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold rounded-xl shadow-lg transition-all cursor-pointer"
                >
                  {isCreatingListing
                    ? (lang === 'am' ? 'በማረጋገጥ ላይ...' : 'Validating...')
                    : (lang === 'am' ? 'ወደ መደብሬ አትም' : 'Publish to Storefront')}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Simulated order summary */}
      {orderReceipt && (
        <div role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'የትዕዛዝ ማጠቃለያ' : 'Order summary'} className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-3 transition-all ${
          isDark ? 'bg-slate-950/80 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
        }`}>
          <div className={`w-full max-w-[96vw] sm:max-w-md max-h-[86vh] sm:max-h-[82vh] rounded-t-2xl sm:rounded-2xl border shadow-2xl flex flex-col overflow-hidden transition-colors mx-auto ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900 shadow-slate-900/20'
          }`}>
            
            {/* Header */}
            <div className={`px-4 py-3 border-b flex items-center justify-between shrink-0 ${
              isDark ? 'border-slate-800 bg-slate-950/50' : 'border-slate-200 bg-slate-50'
            }`}>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-slate-950 shadow-sm shrink-0">
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold font-display flex items-center gap-1.5 flex-wrap">
                    <span>{t.tableSalesOrderTotal}</span>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/30">
                      {t.demoOnly}
                    </span>
                    {orderReceipt.idempotentReplay && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-500/30">
                        {lang === 'am' ? 'ተደጋጋሚ ትዕዛዝ ተከላክሏል' : 'Idempotent Replay'}
                      </span>
                    )}
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                    {lang === 'am' ? 'የትዕዛዝ መለያ' : 'Order ID'}: {orderReceipt.orderId} • {orderReceipt.paymentGateway}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setOrderReceipt(null)}
                className="w-8 h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 hover:text-slate-950 hover:bg-slate-200 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Receipt Body */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 text-xs font-mono">
              
              {/* Buyer & Payment Meta Box */}
              <div className={`p-3.5 rounded-xl border space-y-1.5 ${
                isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-300'
              }`}>
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400 font-sans">{lang === 'am' ? 'የደንበኛ ስም:' : 'Customer Name:'}</span>
                  <span className="font-bold font-sans">{orderReceipt.buyerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400 font-sans">{lang === 'am' ? 'የUSSD / ክፍያ ስልክ:' : 'USSD/Payment Phone:'}</span>
                  <span className="font-bold">{orderReceipt.buyerPhone}</span>
                </div>
                {orderReceipt.recommenderHandle && (
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400 font-sans">{lang === 'am' ? 'የመከረ አጋር:' : 'Recommender:'}</span>
                    <span className="font-bold text-indigo-700 dark:text-indigo-400">{orderReceipt.recommenderHandle}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400 font-sans">{lang === 'am' ? 'የግብይት ሰዓት:' : 'Transaction Time:'}</span>
                  <span>{orderReceipt.timestamp}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400 font-sans">{lang === 'am' ? 'የሙከራ ማጣቀሻ ኮድ:' : 'Sample Reference Hash:'}</span>
                  <span className="text-[10px] text-indigo-700 dark:text-indigo-400 truncate max-w-[200px]">{orderReceipt.txHash}</span>
                </div>
                {orderReceipt.santimBreakdown && (
                  <div className="flex justify-between pt-1 border-t border-slate-200 dark:border-slate-800/80">
                    <span className="text-slate-600 dark:text-slate-400 font-sans">{lang === 'am' ? 'የሳንቲም ትክክኛ ስሌት:' : 'Integer Santim Ledger:'}</span>
                    <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">
                      {orderReceipt.santimBreakdown.totalSantim.toLocaleString()} santim
                    </span>
                  </div>
                )}
              </div>

              {/* Items Table */}
              <div>
                <span className="block font-bold text-[11px] font-sans uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  {lang === 'am' ? 'የተመረጡ ምርቶችና አገልግሎቶች' : 'Purchased Offerings'}
                </span>
                <div className={`divide-y rounded-xl border overflow-hidden ${
                  isDark ? 'bg-slate-950/60 divide-slate-800 border-slate-800' : 'bg-white divide-slate-200 border-slate-300'
                }`}>
                  {orderReceipt.items.map((it, idx) => (
                    <div key={idx} className="p-3 flex items-center justify-between">
                      <div className="font-sans">
                        <div className="font-bold text-xs">{it.name}</div>
                        <div className="text-[10px] text-slate-600 dark:text-slate-400">{lang === 'am' ? 'ብዛት:' : 'Qty:'} {it.quantity}</div>
                      </div>
                      <div className="font-bold text-xs">
                        Br {(it.priceETB * it.quantity).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Customer Clean Invoice (Shopper Mode) vs Multi-Tier Split (Partner Mode) */}
              {userMode === 'shopper' ? (
                <div className={`p-4 rounded-xl border space-y-2 ${
                  isDark ? 'bg-slate-950/90 border-indigo-500/20' : 'bg-indigo-50 border-indigo-300'
                }`}>
                  <div className="flex justify-between font-black text-sm pb-1.5 border-b border-slate-200 dark:border-slate-800/60">
                    <span className="font-sans">{t.tableSalesOrderTotal} ({orderReceipt.paymentGateway}):</span>
                    <span className="text-indigo-700 dark:text-indigo-400">Br {orderReceipt.totalETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>

                  <div className="flex justify-between text-slate-700 dark:text-slate-400 text-xs">
                    <span className="font-sans">{lang === 'am' ? 'የእቃዎች ድምር:' : 'Items Subtotal:'}</span>
                    <span>Br {orderReceipt.subtotalETB.toLocaleString()}</span>
                  </div>

                  <div className="flex justify-between text-slate-700 dark:text-slate-400 text-xs">
                    <span className="font-sans">{lang === 'am' ? `ምሳሌያዊ መልእክተኛ (${orderReceipt.deliverySubcity || 'Addis Ababa'}):` : `Delivery (${orderReceipt.deliverySubcity || 'Addis Ababa'}):`}</span>
                    <span>{orderReceipt.deliveryFeeETB === 0 ? (lang === 'am' ? 'ነፃ' : 'FREE') : `Br ${orderReceipt.deliveryFeeETB}`}</span>
                  </div>

                  {orderReceipt.discountETB > 0 && (
                    <div className="flex justify-between text-indigo-700 dark:text-indigo-400 text-xs font-bold">
                      <span className="font-sans">{lang === 'am' ? 'የኩፖን ቅናሽ:' : 'Promotional Voucher Discount:'}</span>
                      <span>-Br {orderReceipt.discountETB}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-amber-800 dark:text-amber-400 text-xs font-bold pt-1.5 border-t border-slate-200 dark:border-slate-800/60">
                    <span className="font-sans">🎁 {lang === 'am' ? 'የተገኙ የደንበኛ ነጥቦች (ምሳሌ):' : 'Customer Loyalty Points Earned:'}</span>
                    <span>+{orderReceipt.loyaltyPointsEarned} {lang === 'am' ? 'ነጥቦች' : 'Points'}</span>
                  </div>
                </div>
              ) : (
                <div className={`p-3.5 rounded-xl border space-y-1.5 ${
                  isDark ? 'bg-slate-950/90 border-indigo-500/20' : 'bg-indigo-50 border-indigo-300'
                }`}>
                  <div className="flex justify-between font-black text-sm pb-1.5 border-b border-slate-200 dark:border-slate-800/60">
                    <span className="font-sans">{lang === 'am' ? 'የእቃዎች ድምር (Br):' : 'Merchandise subtotal (Br):'}</span>
                    <span className="text-indigo-700 dark:text-indigo-400">Br {orderReceipt.subtotalETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>

                  <div className="flex justify-between text-amber-800 dark:text-amber-400 text-[11px]">
                    <span className="font-sans">{t.platformFee}</span>
                    <span>Br {orderReceipt.platformFeeETB.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between text-indigo-700 dark:text-indigo-400 font-bold text-[11px]">
                    <span className="font-sans">{t.directCommission} ({orderReceipt.effectiveDirectPct.toFixed(2)}%):</span>
                    <span>+Br {orderReceipt.tier1CommissionETB.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between text-indigo-700 dark:text-indigo-400 text-[11px]">
                    <span className="font-sans">{t.downlineOverride} ({orderReceipt.effectiveUplinePct.toFixed(2)}%):</span>
                    <span>+Br {orderReceipt.uplineOverridesETB.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between text-purple-700 dark:text-purple-400 font-extrabold text-xs pt-1.5 border-t border-slate-200 dark:border-slate-800/60">
                    <span className="font-sans">{t.sellerShareTitle} ({orderReceipt.effectiveSellerPct.toFixed(2)}%):</span>
                    <span>Br {orderReceipt.sellerNetETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                </div>
              )}

              <div className={`p-3 rounded-xl border flex items-start gap-2 text-[10px] font-sans ${
                isDark ? 'bg-amber-950/30 border-amber-500/20 text-amber-200' : 'bg-amber-50 border-amber-300 text-amber-900'
              }`}>
                <FileCheck className="w-4 h-4 text-amber-700 dark:text-indigo-400 shrink-0 mt-0.5" />
                <span>{t.noPaymentProcessed}</span>
              </div>

            </div>

            {/* Modal Actions */}
            <div className={`p-4 border-t flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0 ${
              isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
            }`}>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  onClick={handleDownloadReceipt}
                  className={`w-full sm:w-auto px-4 py-2.5 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                  }`}
                >
                  <Download className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
                  <span>{receiptDownloaded ? (lang === 'am' ? 'ደረሰኙ ወርዷል' : 'Receipt downloaded') : (lang === 'am' ? 'ደረሰኝ አውርድ' : 'Download receipt')}</span>
                </button>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                {onNavigateToTracking && (
                  <button
                    onClick={() => {
                      const oid = orderReceipt.orderId;
                      setOrderReceipt(null);
                      onNavigateToTracking(oid);
                    }}
                    className="w-full sm:w-auto px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Package className="w-4 h-4" />
                    <span>{lang === 'am' ? 'ማድረሻውን ይከታተሉ' : 'Track Delivery'}</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    setOrderReceipt(null);
                    setReceiptDownloaded(false);
                  }}
                  className="w-full sm:w-auto px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all cursor-pointer text-center"
                >
                  {lang === 'am' ? 'እሺ (ተጠናቋል)' : 'Done'}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Interactive Floating Add-To-Cart Popup Notification Toast (Only when checkout popup is closed) */}
      {cartToast && !isMiniCheckoutOpen && !isCartOpen && !orderReceipt && (
        <div role="status" aria-live="polite" className="fixed top-[76px] sm:top-[84px] left-1/2 -translate-x-1/2 sm:left-auto sm:right-6 sm:translate-x-0 z-50 w-[calc(100%-2rem)] sm:w-96 pointer-events-auto animate-in fade-in slide-in-from-top-4 duration-300">
          <div className={`p-3.5 sm:p-4 rounded-2xl border shadow-2xl flex items-center justify-between gap-3.5 backdrop-blur-xl ${
            isDark 
              ? 'bg-slate-900/95 border-indigo-500/40 text-white shadow-indigo-950/40' 
              : 'bg-white border-indigo-300 text-slate-900 shadow-slate-900/15'
          }`}>
            {/* Thumbnail */}
            <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-indigo-400 dark:border-indigo-500/30 bg-slate-100 dark:bg-slate-950">
              <img
                src={cartToast.product.imageUrl}
                alt={lang === 'am' && cartToast.product.nameAm ? cartToast.product.nameAm : cartToast.product.name}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
              />
              <div className="absolute top-0 right-0 w-3.5 h-3.5 bg-indigo-500 rounded-bl-lg flex items-center justify-center">
                <Check className="w-2.5 h-2.5 text-slate-950 stroke-[3]" />
              </div>
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0 text-left">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-indigo-700 dark:text-indigo-400">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'am' ? 'ወደ ጋሪ ተጨምሯል!' : 'Added to Cart!'}</span>
                {cartToast.quantity > 1 && (
                  <span className="px-1.5 py-0.2 rounded bg-indigo-100 dark:bg-indigo-500/10 text-indigo-800 dark:text-indigo-400 text-[10px] font-mono font-bold">
                    {cartToast.quantity}x
                  </span>
                )}
              </div>
              <div className="font-extrabold text-xs truncate mt-0.5">
                {lang === 'am' && cartToast.product.nameAm ? cartToast.product.nameAm : cartToast.product.name}
              </div>
              <div className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-400">
                Br {(cartToast.product.price * cartToast.quantity).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => {
                  setIsMiniCheckoutOpen(true);
                  setIsMiniCheckoutMinimized(false);
                  setCartToast(null);
                }}
                className="px-3 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-400 hover:to-purple-400 text-slate-950 font-black text-xs shadow-md transition-all flex items-center gap-1 cursor-pointer active:scale-95 shrink-0"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{lang === 'am' ? 'ክፈል' : 'Checkout'}</span>
              </button>
              <button
                onClick={() => setCartToast(null)}
                className="w-7 h-7 rounded-lg text-slate-600 hover:text-slate-950 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Safe Marketplace & Prohibited Items Policy Modal */}
      {isSafetyPolicyModalOpen && (
        <div role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'የደህንነት ፖሊሲ' : 'Safe goods policy'} className={`fixed inset-0 z-50 flex items-center justify-center p-3 transition-all ${
          isDark ? 'bg-slate-950/85 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
        }`}>
          <div className={`w-full max-w-[94vw] sm:max-w-lg max-h-[84vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden transition-all ${
            isDark ? 'bg-slate-900 border-slate-800 text-white shadow-indigo-950/60' : 'bg-white border-slate-300 text-slate-900 shadow-slate-900/20'
          }`}>
            {/* Header */}
            <div className={`px-4 py-3 border-b flex items-center justify-between ${
              isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-slate-950 font-bold shadow-sm shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm font-display">
                    {lang === 'am' ? '🛡️ የደህንነት እና የተከለከሉ እቃዎች መመሪያ' : '🛡️ Safe & Open Marketplace Policy'}
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {lang === 'am' ? 'ከአደገኛ ውጪ ማንኛውም ህጋዊ እቃ ይፈቀዳል' : 'Unless Harmful, Anything Legitimate Can Be Sold'}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsSafetyPolicyModalOpen(false)}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                  isDark ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white' : 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-950'
                }`}
                aria-label="Close policy modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 overflow-y-auto space-y-3.5 text-xs leading-relaxed">
              
              {/* Highlight Box */}
              <div className={`p-4 rounded-2xl border flex items-start gap-3 ${
                isDark ? 'bg-indigo-950/30 border-indigo-500/30 text-indigo-300' : 'bg-indigo-50 border-indigo-300 text-slate-900'
              }`}>
                <ShieldCheck className="w-5 h-5 text-indigo-700 dark:text-indigo-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-extrabold text-sm block text-indigo-900 dark:text-indigo-300">
                    {lang === 'am' ? 'የገበያው መሰረታዊ መርህ፡' : 'Core Marketplace Policy:'}
                  </span>
                  <p className="text-xs leading-relaxed">
                    {lang === 'am'
                      ? 'ይህ ገበያ ለሁሉም ህጋዊ ሸቀጦች ክፍት ነው! ስማርትፎን፣ አልባሳት፣ ቡና፣ የቆዳ ውጤቶች፣ ኤሌክትሮኒክስ፣ የቤት እቃዎች ወይም ዲጂታል ፈጠራዎች መሸጥ ይቻላል። የተከለከሉት ለህብረተሰቡ አደገኛ ወይም ጎጂ የሆኑ እቃዎች ብቻ ናቸው።'
                      : 'Our peer-to-peer and merchant marketplace is open to all legitimate commerce. Anything can be sold — electronics, Ethiopian specialty coffee, fashion, handcrafted leather, cosmetics, books, digital tools, and events. Only dangerous or harmful items are strictly prohibited.'}
                  </p>
                </div>
              </div>

              {/* What Can Be Sold (Green Grid) */}
              <div className="space-y-2">
                <h4 className="font-extrabold text-sm text-indigo-700 dark:text-indigo-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{lang === 'am' ? '✅ ምን መሸጥ ይቻላል? (ማንኛውም ህጋዊ እቃ)' : '✅ What Can Be Sold? (Anything Legitimate)'}</span>
                </h4>
                <div className={`p-3.5 rounded-2xl border grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] ${
                  isDark ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-300 text-slate-800'
                }`}>
                  <div className="flex items-center gap-2">📱 {lang === 'am' ? 'ስማርትፎኖችና ኤሌክትሮኒክስ' : 'Smartphones & Electronics'}</div>
                  <div className="flex items-center gap-2">☕ {lang === 'am' ? 'የኢትዮጵያ ቡናና ቅመማቅመም' : 'Ethiopian Coffee & Spices'}</div>
                  <div className="flex items-center gap-2">👗 {lang === 'am' ? 'የሀበሻ አልባሳትና ዘመናዊ ፋሽን' : 'Habesha Wear & Modern Fashion'}</div>
                  <div className="flex items-center gap-2">👜 {lang === 'am' ? 'የቆዳ ውጤቶችና የእጅ ስራዎች' : 'Handcrafted Leather & Crafts'}</div>
                  <div className="flex items-center gap-2">☀️ {lang === 'am' ? 'ሶላር ፓወር እና የቤት እቃዎች' : 'Solar Stations & Home Goods'}</div>
                  <div className="flex items-center gap-2">🌿 {lang === 'am' ? 'የጤና፣ የውበትና የተፈጥሮ ምርቶች' : 'Health, Beauty & Wellness'}</div>
                  <div className="flex items-center gap-2">💻 {lang === 'am' ? 'ሶፍትዌርና ዲጂታል ሀብቶች' : 'Software & Digital Assets'}</div>
                  <div className="flex items-center gap-2">🎟️ {lang === 'am' ? 'የዝግጅት ቲኬቶችና ትምህርቶች' : 'Event Passes & Masterclasses'}</div>
                </div>
              </div>

              {/* What Is Strictly Prohibited (Red Grid) */}
              <div className="space-y-2">
                <h4 className="font-extrabold text-sm text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>{lang === 'am' ? '🚫 በጭራሽ የተከለከሉ ጎጂ እቃዎች (Zero-Tolerance)' : '🚫 Strictly Prohibited (Harmful Goods Only)'}</span>
                </h4>
                <div className={`p-3.5 rounded-2xl border grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] ${
                  isDark ? 'bg-rose-950/20 border-rose-500/20 text-rose-300' : 'bg-rose-50 border-rose-300 text-rose-900'
                }`}>
                  <div className="flex items-center gap-2">❌ {lang === 'am' ? 'የጦር መሳሪያዎች እና ጥይቶች' : 'Firearms, weapons, & ammunition'}</div>
                  <div className="flex items-center gap-2">❌ {lang === 'am' ? 'ፈንጂዎችና አደገኛ ኬሚካሎች' : 'Explosives & hazardous chemicals'}</div>
                  <div className="flex items-center gap-2">❌ {lang === 'am' ? 'ህገ-ወጥ አደንዛዥ ዕጾች' : 'Illicit drugs & controlled toxins'}</div>
                  <div className="flex items-center gap-2">❌ {lang === 'am' ? 'መርዛማ ወይም ለምግብነት የማይውሉ ጎጂ ነገሮች' : 'Toxic or unsafe consumable poisons'}</div>
                  <div className="flex items-center gap-2">❌ {lang === 'am' ? 'ሀሰተኛ ገንዘብ ወይም የተሰረቁ እቃዎች' : 'Counterfeit currency or stolen items'}</div>
                  <div className="flex items-center gap-2">❌ {lang === 'am' ? 'አካላዊ ጉዳት የሚያስከትል ማንኛውም እቃ' : 'Any item causing physical harm'}</div>
                </div>
              </div>

              {/* Buyer Escrow Guarantee */}
              <div className={`p-4 rounded-2xl border space-y-1.5 text-xs ${
                isDark ? 'bg-indigo-950/30 border-indigo-500/30 text-slate-300' : 'bg-indigo-50 border-indigo-300 text-slate-800'
              }`}>
                <div className="font-bold text-indigo-800 dark:text-indigo-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
                  <span>{lang === 'am' ? 'የሙከራ ገበያ ማስታወቂያ' : 'Marketplace demo notice'}</span>
                </div>
                <p className="text-[11px] text-slate-700 dark:text-slate-400 leading-relaxed">
                  {lang === 'am'
                    ? 'ይህ መተግበሪያ እውነተኛ ክፍያ አያስኬድም፣ ኤስክሮው ወይም የተመላሽ ክፍያ አያቀርብም። እቃዎችንና ሻጮችን ከማመንዎ በፊት በተናጠል ያረጋግጡ።'
                    : 'This app does not process payments, provide escrow, or issue refunds. Independently verify listings and sellers before relying on them.'}
                </p>
              </div>

            </div>

            {/* Modal Footer */}
            <div className={`px-4 py-3 border-t flex justify-end ${
              isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <button
                type="button"
                onClick={() => setIsSafetyPolicyModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
              >
                {lang === 'am' ? 'ተረድቻለሁ • ገበያውን ቀጥል' : 'Understood • Continue Shopping'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Single Item View Popup Card Modal */}
      {selectedProductForDetail && (
        <React.Suspense fallback={null}>
          <ProductDetailModal
            product={selectedProductForDetail}
            isOpen={Boolean(selectedProductForDetail)}
            onClose={() => setSelectedProductForDetail(null)}
            onAddToCart={(prod, qty) => handleAddToCartWithToast(prod, qty)}
            onBuyNow={(prod, qty) => {
              handleAddToCartWithToast(prod, qty);
              setIsCartOpen(true);
            }}
            isDark={isDark}
            lang={lang}
            userMode={userMode}
          />
        </React.Suspense>
      )}

      </div>
    </div>
  );
};


