import React, { useState, useEffect } from 'react';
import {
  X,
  ShoppingCart,
  ShieldCheck,
  Star,
  Calendar,
  Clock,
  Play,
  Pause,
  Zap,
  Check,
  Share2,
  Truck,
  TrendingUp,
  MessageCircle,
  MapPin
} from 'lucide-react';
import { ProductItem, UserMode } from '../types';
import { Language, translations } from '../utils/translations';
import { localizeDeliveryOption, localizeSellerName, localizeCategory } from '../utils/displayText';
import { copyText } from '../utils/clipboard';
import { apiFetch } from '../utils/apiClient';
import { SUPPORT_TELEGRAM_URL } from '../utils/support';

interface ProductPricingPreview {
  priceETB: number;
  pvPoints: number;
  loyaltyRewardETB: number;
  platformFeeETB: number;
  affiliatePoolETB: number;
  tier1ETB: number;
  tier2ETB: number;
  sellerNetETB: number;
  rates: {
    platformFeePercent: number;
    affiliatePoolPercent: number;
    sellerNetPercent: number;
    tier1Percent: number;
    tier2Percent: number;
  };
}

interface ProductDetailModalProps {
  product: ProductItem | null;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (product: ProductItem, quantity: number) => void;
  onBuyNow: (product: ProductItem, quantity: number) => void;
  isDark: boolean;
  lang: Language;
  userMode?: UserMode;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  isOpen,
  onClose,
  onAddToCart,
  onBuyNow,
  isDark,
  lang,
  userMode = 'shopper',
}) => {
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [pricingPreview, setPricingPreview] = useState<ProductPricingPreview | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Reset internal states when product changes
  useEffect(() => {
    if (product) {
      setSelectedImageIdx(0);
      setQuantity(1);
      setIsPlayingAudio(false);
      setCopiedLink(false);
      setJustAdded(false);
    }
  }, [product?.id]);

  // Fetch authoritative server-side pricing & commission preview
  useEffect(() => {
    if (!isOpen || !product || product.price <= 0) {
      setPricingPreview(null);
      return;
    }
    let active = true;
    apiFetch<ProductPricingPreview>('/api/commissions/product-preview', {
      method: 'POST',
      body: JSON.stringify({ priceETB: product.price }),
    })
      .then(data => {
        if (active) setPricingPreview(data);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isOpen, product?.id, product?.price]);

  if (!isOpen || !product) return null;

  const t = translations[lang];
  const localizedName = lang === 'am' && product.nameAm ? product.nameAm : product.name;
  const localizedDescription = lang === 'am' && product.descriptionAm ? product.descriptionAm : product.description;
  const localizedOrigin = lang === 'am' && product.originAm ? product.originAm : product.origin;

  const productImages = product.images && product.images.length > 0 
    ? product.images 
    : [product.imageUrl];
  const activeImage = productImages[selectedImageIdx] || product.imageUrl;

  const directEarnETB = (pricingPreview?.tier1ETB ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const tier2EarnETB = (pricingPreview?.tier2ETB ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sellerNetETB = (pricingPreview?.sellerNetETB ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const priceETB = (pricingPreview?.priceETB ?? product.price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const isOnSale = Boolean(product.originalPrice && product.originalPrice > product.price);
  const discountPct = product.discountPercent ?? (isOnSale && product.originalPrice ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100) : 0);

  const handleCopyLink = async () => {
    const copied = await copyText(`${window.location.origin}${window.location.pathname}?offering=${encodeURIComponent(product.id)}`);
    if (copied) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  return (
    <div 
      role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'የምርት ዝርዝሮች' : 'Product details'}
      className={`fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto animate-in fade-in duration-200 ${
        isDark ? 'bg-slate-950/80 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
      }`}
      onClick={onClose}
    >
      <div 
        className={`w-full max-w-[94vw] sm:max-w-lg md:max-w-2xl max-h-[86vh] sm:max-h-[84vh] overflow-y-auto rounded-2xl border shadow-2xl flex flex-col relative transition-all duration-300 animate-in zoom-in-95 ${
          isDark 
            ? 'bg-slate-900 border-slate-800 text-white shadow-indigo-950/60' 
            : 'bg-white border-slate-300 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Floating Close Button */}
        <button
          onClick={onClose}
          className={`absolute top-2.5 right-2.5 z-20 w-8 h-8 rounded-full border flex items-center justify-center transition-all cursor-pointer ${
            isDark 
              ? 'bg-slate-950/80 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800' 
              : 'bg-white border-slate-300 text-slate-700 hover:text-slate-950 hover:bg-slate-100 shadow-sm'
          }`}
          aria-label="Close product popup"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Content Layout: 2 Columns on Tablet/Desktop */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-0 flex-1">
          
          {/* Left Column: Visual Media & Gallery */}
          <div className={`p-3 sm:p-4 flex flex-col justify-between border-b md:border-b-0 md:border-r ${
            isDark ? 'border-slate-800 bg-slate-950/50' : 'border-slate-200 bg-slate-50'
          }`}>
            <div className="space-y-2.5">
              {/* Main Image Showcase */}
              <div className={`relative aspect-[4/3] md:aspect-square w-full rounded-xl overflow-hidden border group shadow-md ${
                isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-300'
              }`}>
                <img 
                  src={activeImage} 
                  alt={localizedName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />

                {/* Product Type Floating Badge */}
                <div className="absolute top-2 left-2 z-10 flex flex-col gap-1">
                  <span className={`backdrop-blur-md text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md border shadow-sm ${
                    product.productType === 'lecture' ? 'bg-purple-600/90 border-purple-400/40' :
                    product.productType === 'video' ? 'bg-purple-600/90 border-purple-400/40' :
                    product.productType === 'music' ? 'bg-pink-600/90 border-pink-400/40' :
                    product.productType === 'ticket' ? 'bg-amber-600/90 border-amber-400/40' :
                    'bg-indigo-600/90 border-indigo-400/40'
                  }`}>
                    {product.productType === 'lecture' ? (lang === 'am' ? '🎓 የቀጥታ ትምህርት' : '🎓 Live Master Lecture') :
                     product.productType === 'video' ? (lang === 'am' ? '🎬 ቪዲዮ ማስተርክላስ' : '🎬 Video Masterclass') :
                     product.productType === 'music' ? (lang === 'am' ? '🎵 ሙዚቃ / ኦዲዮ' : '🎵 Audio Track Release') :
                     product.productType === 'ticket' ? (lang === 'am' ? '🎟️ የመግቢያ ቲኬት' : '🎟️ Event Access Ticket') : 
                     (lang === 'am' ? '📦 አካላዊ እቃ' : '📦 Physical Product')}
                  </span>

                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="backdrop-blur-md bg-slate-950/80 border border-slate-700/80 text-indigo-400 font-mono text-[10px] font-bold px-2 py-0.5 rounded w-fit">
                      +{product.pvPoints.toLocaleString()} PV
                    </span>
                    {product.isNew && (
                      <span className="bg-emerald-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded shadow-sm">
                        {lang === 'am' ? 'አዲስ' : 'NEW'}
                      </span>
                    )}
                    {discountPct > 0 && (
                      <span className="bg-rose-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded shadow-sm">
                        -{discountPct}%
                      </span>
                    )}
                  </div>
                </div>

                {/* Audio Preview Overlay if Music */}
                {product.productType === 'music' && (
                  <button
                    onClick={() => setIsPlayingAudio(!isPlayingAudio)}
                    className="absolute inset-0 bg-black/40 flex items-center justify-center group/play transition-opacity cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-full bg-pink-500 text-white flex items-center justify-center shadow-xl group-hover/play:scale-110 transition-transform">
                      {isPlayingAudio ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 fill-white ml-0.5" />}
                    </div>
                  </button>
                )}
              </div>

              {/* Multi-Photo Thumbnails */}
              {productImages.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  {productImages.map((imgUrl, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedImageIdx(idx)}
                      className={`relative w-11 h-11 rounded-lg overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                        selectedImageIdx === idx 
                          ? 'border-indigo-500 scale-105 shadow-sm' 
                          : 'border-transparent opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img src={imgUrl} alt={`Thumbnail ${idx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Badges at bottom of column */}
            <div className={`mt-2.5 p-2.5 rounded-xl border text-xs space-y-1 ${
              isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-300'
            }`}>
              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-500">
                  <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                  <span>
                    {product.reviewCount > 0
                      ? `${product.rating} (${product.reviewCount} ${lang === 'am' ? 'ምሳሌያዊ ግምገማዎች' : 'sample reviews'})`
                      : (lang === 'am' ? 'ገና ግምገማ የለም' : 'No reviews yet')}
                  </span>
                </div>
                <span className={`font-mono text-[10px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {product.salesCount > 0
                    ? `${product.salesCount}+ ${lang === 'am' ? 'ምሳሌያዊ ሽያጮች' : 'sample sales'}`
                    : (lang === 'am' ? 'ገና ሽያጭ የለም' : 'No sales yet')}
                </span>
              </div>
              <div className={`flex items-center gap-1.5 text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                <Truck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-500 shrink-0" />
                <span>{product.deliveryOption
                  ? `${lang === 'am' ? 'ምሳሌ፡ ' : 'Sample option: '}${localizeDeliveryOption(product.deliveryOption, lang)}`
                  : t.demoOnly}</span>
              </div>
            </div>
          </div>

          {/* Right Column: Title, Metadata, Splits, & Checkout Actions */}
          <div className="p-3.5 sm:p-4 flex flex-col justify-between space-y-3">
            <div className="space-y-2.5">
              
              {/* Seller Header (right padding keeps clear of the floating close button) */}
              <div className={`flex items-center justify-between gap-2 pb-2 pr-10 border-b text-xs ${
                isDark ? 'border-slate-800' : 'border-slate-200'
              }`}>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold font-mono">
                    <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <span className={`text-[10px] block font-semibold leading-none ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {lang === 'am' ? 'የሙከራ ሻጭ' : 'Demo seller'}
                    </span>
                    <span className="font-extrabold text-xs text-indigo-700 dark:text-indigo-400">
                      {localizeSellerName(product.sellerName, lang)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                    {t.demoOnly}
                  </span>
                  <button
                    onClick={handleCopyLink}
                    className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                      isDark
                        ? 'border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white'
                        : 'border-slate-300 hover:bg-slate-100 text-slate-600 hover:text-slate-950'
                    }`}
                    title="Share Offering Link"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" /> : <Share2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Title, Category & Safety Badges */}
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-600 dark:text-indigo-400 font-bold bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-800">
                    {localizeCategory(product.category, lang)}
                  </span>
                  <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-800 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" />
                    <span>{lang === 'am' ? 'ሻጩ ያስታወቀው' : 'Seller-declared'}</span>
                  </span>
                  {product.ethiopianMade && (
                    <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800">
                      🇪🇹 {lang === 'am' ? 'በኢትዮጵያ የተመረተ' : 'Ethiopian Made'}
                    </span>
                  )}
                  {(product.freeDelivery || product.deliveryOption === 'Free Delivery' || product.deliveryOption === 'Instant Download' || product.deliveryOption === 'Digital Ticket Pass' || product.deliveryOption === 'Live Stream Access') && (
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                      <Truck className="w-3 h-3" />
                      <span>{t.filterFreeDelivery}</span>
                    </span>
                  )}
                </div>
                <h2 className={`text-lg sm:text-xl font-black font-display leading-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {localizedName}
                </h2>
                {localizedOrigin && (
                  <p className={`text-[11px] mt-1 flex items-center gap-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    <MapPin className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                    <span>{lang === 'am' ? 'መነሻ:' : 'Origin:'} <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{localizedOrigin}</strong></span>
                    {product.warrantyPeriod && (
                      <span className="ml-2 pl-2 border-l border-slate-300 dark:border-slate-700 text-indigo-700 dark:text-indigo-400 font-semibold">
                        {product.warrantyPeriod}
                      </span>
                    )}
                  </p>
                )}
              </div>

              {/* Event / Session Schedule metadata if applicable */}
              {(product.eventDate || product.duration || product.venueLocation) && (
                <div className={`p-2.5 rounded-xl border flex flex-wrap gap-2 text-xs ${
                  isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-300'
                }`}>
                  {product.eventDate && (
                    <div className="flex items-center gap-1 text-purple-700 dark:text-purple-400 font-semibold text-[11px]">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{product.eventDate}</span>
                    </div>
                  )}
                  {product.duration && (
                    <div className="flex items-center gap-1 text-purple-700 dark:text-purple-400 font-semibold text-[11px]">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{product.duration}</span>
                    </div>
                  )}
                  {product.venueLocation && (
                    <div className="text-[11px] text-amber-700 dark:text-amber-400 font-semibold">
                      📍 {product.venueLocation}
                    </div>
                  )}
                </div>
              )}

              {/* Price Banner */}
              <div className={`p-2.5 sm:p-3 rounded-xl border flex items-center justify-between ${
                isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-indigo-50 border-indigo-200'
              }`}>
                <div>
                  <span className={`text-[9px] uppercase font-bold tracking-wider block ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {lang === 'am' ? 'የዋጋ መጠን' : 'Offering Price'}
                  </span>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <div className={`text-xl sm:text-2xl font-black font-mono tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      <span className="text-sm text-indigo-700 dark:text-indigo-400 mr-1 font-bold">Br</span>
                      {priceETB}
                    </div>
                    {isOnSale && product.originalPrice && (
                      <span className={`text-xs font-mono line-through ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        Br {product.originalPrice.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <div className={`text-[10px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {discountPct > 0
                      ? (lang === 'am' ? `${discountPct}% ቅናሽ • የኢትዮጵያ ብር (ETB)` : `${discountPct}% off • Ethiopian Birr (ETB)`)
                      : (lang === 'am' ? 'የኢትዮጵያ ብር (ETB)' : 'Ethiopian Birr (ETB)')}
                  </div>
                </div>

                <div className="text-right">
                  <span className={`text-[9px] uppercase font-bold block ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {userMode === 'shopper'
                      ? (lang === 'am' ? 'የደንበኛ ነጥቦች (ምሳሌ)' : 'Customer Loyalty (Sample)')
                      : t.personalSalesVolume}
                  </span>
                  <span className="text-xs sm:text-sm font-black font-mono text-indigo-700 dark:text-indigo-400">
                    {userMode === 'shopper' 
                      ? `+${(pricingPreview?.loyaltyRewardETB ?? 0).toLocaleString()} ${lang === 'am' ? 'ነጥብ' : 'pts'}`
                      : `+${pricingPreview?.pvPoints ?? product.pvPoints} PV`
                    }
                  </span>
                </div>
              </div>

              {/* Full Description */}
              <div>
                <h4 className={`text-[10px] font-bold uppercase tracking-wider mb-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {lang === 'am' ? 'የምርት ማብራሪያ' : 'Product Details'}
                </h4>
                <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  {localizedDescription}
                </p>
              </div>

              {/* Customer Buyer Protection & Ethiopian Delivery Box (Shopper Mode) */}
              {userMode === 'shopper' ? (
                <div className={`p-2.5 sm:p-3 rounded-xl border space-y-1.5 text-xs ${
                  isDark ? 'bg-slate-950/70 border-indigo-500/20' : 'bg-indigo-50 border-indigo-300'
                }`}>
                  <div className="flex items-center justify-between font-bold text-[11px] text-indigo-700 dark:text-indigo-400">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      <span>{t.demoOnly}</span>
                    </span>
                    <span className={`text-[10px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{lang === 'am' ? 'ምሳሌያዊ ማድረሻ' : 'Sample logistics'}</span>
                  </div>
                  <p className="text-[10px] leading-relaxed text-amber-700 dark:text-amber-300 font-medium">{t.noPaymentProcessed}</p>

                  <div className={`space-y-1.5 text-[11px] pt-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    <div className="flex items-center gap-2">
                      <Truck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>
                        {!['digital', 'lecture', 'video', 'music', 'ticket', 'service'].includes(product.productType)
                          ? (lang === 'am'
                              ? '🛵 አካላዊ እቃ (ምሳሌያዊ የአዲስ አበባ መልእክተኛ አማራጭ — አልተገናኘም)'
                              : '🛵 Physical item (example courier option only — not connected)')
                          : (lang === 'am'
                              ? '⚡ ዲጂታል / ትምህርት / ቲኬት (ምሳሌያዊ መዳረሻ — አልተገናኘም)'
                              : '⚡ Digital / session access (sample description only — not connected)')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>
                        {lang === 'am'
                          ? 'እውነተኛ ክፍያ፣ ኤስክሮው ወይም የተመላሽ ዋስትና በዚህ ሙከራ አልተገናኘም።'
                          : 'No payment, escrow, or refund protection is active in this demo.'}
                      </span>
                    </div>
                  </div>

                  {SUPPORT_TELEGRAM_URL && (
                  <div className="pt-2 border-t border-slate-300 dark:border-slate-800 flex items-center justify-between">
                    <span className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {lang === 'am' ? 'ጥያቄ አለዎት?' : 'Have a question before buying?'}
                    </span>
                    {(
                      <a
                        href={SUPPORT_TELEGRAM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-400 hover:underline"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>{lang === 'am' ? 'በቴሌግራም ያውሩ' : 'Chat on Telegram'}</span>
                      </a>
                    )}
                  </div>
                  )}
                </div>
              ) : (
                /* 7-Level Affiliate Reward Breakdown Preview (Partner Mode) */
                <div className={`p-3.5 rounded-2xl border space-y-2 text-xs ${
                  isDark ? 'bg-indigo-950/20 border-indigo-500/20' : 'bg-indigo-50 border-indigo-300'
                }`}>
                  <div className="flex items-center justify-between font-bold text-[11px] text-indigo-700 dark:text-indigo-400">
                    <span className="flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>{t.commissionPlanTitle}</span>
                    </span>
                    <span className="text-[10px] font-mono text-indigo-700 dark:text-indigo-400 font-extrabold">
                      {(pricingPreview?.rates.affiliatePoolPercent ?? 0).toFixed(2)}% {t.affiliatePool}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-mono pt-1">
                    <div className={`p-2 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-300'}`}>
                      <span className="text-slate-600 dark:text-slate-400 block text-[9px]">{t.tier1}</span>
                      <strong className="text-indigo-700 dark:text-indigo-400 font-extrabold block text-xs">
                        Br {directEarnETB}
                      </strong>
                      <span className="text-[8px] text-slate-500 dark:text-slate-400">({(pricingPreview?.rates.tier1Percent ?? 0).toFixed(2)}%)</span>
                    </div>
                    <div className={`p-2 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-300'}`}>
                      <span className="text-slate-600 dark:text-slate-400 block text-[9px]">{t.tier2}</span>
                      <strong className="text-indigo-700 dark:text-indigo-400 font-extrabold block text-xs">
                        Br {tier2EarnETB}
                      </strong>
                      <span className="text-[8px] text-slate-500 dark:text-slate-400">({(pricingPreview?.rates.tier2Percent ?? 0).toFixed(2)}%)</span>
                    </div>
                    <div className={`p-2 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-300'}`}>
                      <span className="text-slate-600 dark:text-slate-400 block text-[9px]">{t.sellerNet}</span>
                      <strong className={`font-extrabold block text-xs ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                        Br {sellerNetETB}
                      </strong>
                      <span className="text-[8px] text-slate-500 dark:text-slate-400">({(pricingPreview?.rates.sellerNetPercent ?? 0).toFixed(2)}%)</span>
                    </div>
                  </div>
                </div>
              )}

            </div>

            {/* Bottom Actions: Quantity + Add To Cart + Buy Now */}
            <div className="space-y-2.5 pt-2.5 border-t border-slate-200 dark:border-slate-800">
              
              {/* Quantity selector */}
              <div className="flex items-center justify-between text-xs">
                <span className={`font-bold text-xs ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>
                  {lang === 'am' ? 'የብዛት መጠን:' : 'Quantity to Order:'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className={`w-7 h-7 rounded-lg font-bold flex items-center justify-center border transition-all cursor-pointer ${
                      isDark 
                        ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white' 
                        : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                    }`}
                  >
                    -
                  </button>
                  <span className="font-mono font-extrabold text-xs w-5 text-center text-slate-900 dark:text-white">
                    {quantity}
                  </span>
                  <button
                    onClick={() => setQuantity(Math.min(1000, quantity + 1))}
                    className={`w-7 h-7 rounded-lg font-bold flex items-center justify-center border transition-all cursor-pointer ${
                      isDark 
                        ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white' 
                        : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                    }`}
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                <button
                  onClick={() => {
                    onAddToCart(product, quantity);
                    setJustAdded(true);
                    setTimeout(() => setJustAdded(false), 2000);
                  }}
                  className={`min-h-[38px] sm:min-h-[40px] py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 border transition-all cursor-pointer active:scale-95 ${
                    justAdded
                      ? isDark
                        ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                        : 'bg-indigo-100 border-indigo-400 text-indigo-800'
                      : isDark 
                        ? 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700 shadow-sm' 
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-900 border-slate-300 shadow-xs'
                  }`}
                >
                  {justAdded ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-300" />
                      <span className="text-indigo-800 dark:text-indigo-300 font-extrabold">{lang === 'am' ? 'ተጨምሯል!' : 'Added to Cart!'}</span>
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="w-3.5 h-3.5 text-indigo-500" />
                      <span>{lang === 'am' ? 'ወደ ጋሪ ጨምር' : 'Add to Cart'}</span>
                    </>
                  )}
                </button>

                <button
                  onClick={() => {
                    onBuyNow(product, quantity);
                    onClose();
                  }}
                  className="min-h-[38px] sm:min-h-[40px] py-2 px-3 rounded-xl font-black text-xs bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-400 hover:to-purple-400 text-slate-950 shadow-md shadow-indigo-500/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-95"
                >
                  <Zap className="w-3.5 h-3.5 fill-slate-950" />
                  <span>{lang === 'am' ? 'አሁን ግዛ' : 'Instant Checkout'}</span>
                </button>
              </div>

            </div>

          </div>

        </div>

      </div>
    </div>
  );
};


