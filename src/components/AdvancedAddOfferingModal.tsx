import React, { useEffect, useState, useRef } from 'react';
import {
  X,
  Upload,
  Camera,
  Sparkles,
  ShieldCheck,
  Calendar,
  MapPin,
  Check,
  Film,
  Music,
  GraduationCap,
  Package,
  Ticket,
  FileCode,
  Zap,
  Trash2,
  Smartphone,
  Coffee,
  Shirt,
  ShoppingBag,
  AlertTriangle
} from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { ProductItem, ProductType, AffiliateUser } from '../types';
import { Language, translations } from '../utils/translations';
import { compressImageFile, MAX_PRODUCT_IMAGES } from '../utils/image';
import { apiFetch } from '../utils/apiClient';
import { LOCAL_PRODUCT_IMAGE_BY_TYPE } from '../data/mockData';

interface ListingPricingPreview {
  priceETB: number;
  pvPoints: number;
  platformFeeETB: number;
  affiliatePoolETB: number;
  sellerNetETB: number;
}

interface ValidateListingResponse {
  valid: true;
  listingId: string;
  pvPoints: number;
  commissionRate: number;
  isHarmfulScreened: boolean;
  verificationStatus: 'pending_review';
  pricing: ListingPricingPreview;
}

interface AdvancedAddOfferingModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AffiliateUser;
  onAddNewProduct: (product: ProductItem) => void | Promise<void>;
  onOpenKYCModal?: () => void;
  isDark?: boolean;
  lang?: Language;
}

const DEFAULT_TYPE_IMAGES: Record<ProductType, string> = LOCAL_PRODUCT_IMAGE_BY_TYPE;

export const AdvancedAddOfferingModal: React.FC<AdvancedAddOfferingModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onAddNewProduct,
  onOpenKYCModal,
  isDark = true,
  lang = 'en',
}) => {
  useEscapeKey(isOpen, onClose);
  const t = translations[lang];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [imagesList, setImagesList] = useState<string[]>([]);
  const [activeUploadIndex, setActiveUploadIndex] = useState<number>(0);
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [productType, setProductType] = useState<ProductType>('physical');
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('3500');
  const [category, setCategory] = useState<any>('Electronics & Gadgets');
  const [description, setDescription] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [warranty, setWarranty] = useState('Demo listing; configure a return policy before launch');
  const [origin, setOrigin] = useState('Addis Ababa, Ethiopia');
  const [ethiopianMade] = useState(true);
  
  // Non-Harmful Safety Screening Guarantee Checkbox
  const [safetyCertified, setSafetyCertified] = useState(true);
  const [safetyError, setSafetyError] = useState('');

  // Type specific fields
  const [eventDate, setEventDate] = useState('Nov 15, 2026 • 7:00 PM EST');
  const [seats, setSeats] = useState('30');
  const [venue, setVenue] = useState('Millennium Hall, Bole, Addis Ababa');
  const [duration] = useState('2.5 Hours');
  const [audioTrackTitle] = useState('01 - Cyberflow Horizon');
  const [deliveryOption, setDeliveryOption] = useState<'Instant Download' | 'Express Shipping' | 'Standard Freight' | 'Live Stream Access' | 'Digital Ticket Pass' | 'Addis Moto Express' | 'Same-Day Courier' | 'Free Delivery'>('Addis Moto Express');
  const [freeDelivery, setFreeDelivery] = useState(false);

  const [pricingPreview, setPricingPreview] = useState<ListingPricingPreview | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSubmitError('');
    setSafetyError('');
    const parsed = parseFloat(price);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setPricingPreview(null);
      return;
    }
    let active = true;
    apiFetch<ListingPricingPreview>('/api/commissions/product-preview', {
      method: 'POST',
      body: JSON.stringify({ priceETB: parsed }),
    })
      .then(data => {
        if (active) setPricingPreview(data);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isOpen, price]);

  if (!isOpen) return null;

  const pvPoints = pricingPreview?.pvPoints ?? 0;
  const platformFee = (pricingPreview?.platformFeeETB ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const uplineCommissionPool = (pricingPreview?.affiliatePoolETB ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sellerNetProceeds = (pricingPreview?.sellerNetETB ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const compressed = await compressImageFile(file);
      setImagesList(prev => {
        const updated = [...prev];
        updated[activeUploadIndex] = compressed;
        return updated.slice(0, MAX_PRODUCT_IMAGES);
      });
      setSubmitError('');
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Unable to process the selected image.');
    } finally {
      e.target.value = '';
    }
  };

  const triggerUploadForSlot = (index: number, mode: 'file' | 'camera') => {
    setActiveUploadIndex(index);
    if (mode === 'file') {
      fileInputRef.current?.click();
    } else {
      cameraInputRef.current?.click();
    }
  };

  const handleRemoveImageSlot = (index: number) => {
    setImagesList(prev => prev.filter((_, i) => i !== index));
  };

  // Blocks double-submits synchronously; state updates land too late for fast clicks.
  const submitInFlightRef = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isSubmitting) return;

    const parsedPrice = parseFloat(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 1) {
      setSubmitError(lang === 'am' ? 'እባክዎ ቢያንስ 1 ብር የሆነ ትክክለኛ ዋጋ ያስገቡ።' : 'Enter a valid price of at least 1 Br.');
      return;
    }
    const parsedSeats = parseInt(seats);
    if (!Number.isFinite(parsedSeats) || parsedSeats < 0) {
      setSubmitError(lang === 'am' ? 'እባክዎ ትክክለኛ የክምችት ብዛት ያስገቡ።' : 'Enter a valid inventory quantity.');
      return;
    }

    if (!safetyCertified) {
      setSafetyError(lang === 'am' ? 'እባክዎ እቃው ምንም ዓይነት አደገኛ ወይም ጎጂ ይዘት እንደሌለው ያረጋግጡ።' : 'Please certify that this item is non-harmful and safe to sell.');
      return;
    }
    setSafetyError('');
    setSubmitError('');
    if (submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    setIsSubmitting(true);

    try {
      const validation = await apiFetch<ValidateListingResponse>('/api/marketplace/listings/validate', {
        method: 'POST',
        body: JSON.stringify({
          name: title,
          description,
          priceETB: parsedPrice,
          productType,
          category,
          inStock: parsedSeats,
          safetyCertified,
        }),
      });

      const finalImage = imagesList[0] || DEFAULT_TYPE_IMAGES[productType] || DEFAULT_TYPE_IMAGES.physical;

      const newProduct: ProductItem = {
        id: validation.listingId,
        name: title,
        productType: productType,
        category: category,
        price: Math.round(parsedPrice * 100) / 100,
        pvPoints: validation.pvPoints,
        commissionRate: validation.commissionRate,
        description: description || `Demo marketplace listing. Product verification, payment processing, delivery, and buyer protection are not active in this prototype.`,
        sellerId: currentUser.id,
        sellerName: isAnonymous 
          ? `Ter-Ter Partner (#${currentUser.refCode.split('-')[1] || '77'}) (Demo seller)` 
          : `${currentUser.name} (Demo seller)`,
        sellerAvatar: isAnonymous ? undefined : currentUser.avatar,
        sellerRank: currentUser.rank,
        imageUrl: finalImage,
        images: imagesList.length > 0 ? imagesList : [finalImage],
        inStock: parsedSeats,
        rating: 5.0,
        reviewCount: 1,
        salesCount: 0,
        isNew: true,
        addedAt: new Date().toISOString(),
        isP2P: true,
        isAnonymous: isAnonymous,
        verificationStatus: validation.verificationStatus,
        curatorBadge: 'Ter-Ter Demo Listing',
        deliveryOption: deliveryOption,
        freeDelivery: freeDelivery || deliveryOption === 'Free Delivery' || deliveryOption === 'Instant Download' || deliveryOption === 'Digital Ticket Pass' || deliveryOption === 'Live Stream Access',
        safetyCertified: true,
        isHarmfulScreened: validation.isHarmfulScreened,
        warrantyPeriod: warranty || 'Demo listing; no buyer protection configured',
        city: (origin || 'Addis Ababa, Ethiopia').split(',')[0].trim() || 'Addis Ababa',
        origin: origin || 'Addis Ababa, Ethiopia',
        ethiopianMade: ethiopianMade,
        eventDate: (productType === 'lecture' || productType === 'ticket') ? eventDate : undefined,
        duration: (productType === 'lecture' || productType === 'video' || productType === 'music') ? duration : undefined,
        venueLocation: productType === 'ticket' ? venue : undefined,
        seatsRemaining: productType === 'lecture' || productType === 'ticket' ? parsedSeats : undefined,
        audioSampleTitle: productType === 'music' ? audioTrackTitle : undefined,
      };

      await onAddNewProduct(newProduct);
      onClose();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Unable to publish this offering.');
    } finally {
      submitInFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'አዲስ ምርት ፍጠር' : 'Create a new offering'} className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-3 transition-all ${
      isDark ? 'bg-slate-950/80 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
    }`}>
      <div className={`w-full max-w-[96vw] sm:max-w-lg md:max-w-xl max-h-[86vh] sm:max-h-[84vh] rounded-t-2xl sm:rounded-2xl border flex flex-col overflow-hidden transition-all mx-auto ${
        isDark ? 'bg-slate-900 border-slate-800 text-white shadow-2xl shadow-indigo-950/60' : 'bg-white border-slate-300 text-slate-900 shadow-2xl'
      }`}>
        {/* Modal Header */}
        <div className={`px-4 pt-2.5 pb-3 border-b shrink-0 transition-colors ${
          isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
        }`}>
          {/* Mobile Pull Bar */}
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mb-2 sm:hidden shrink-0" />

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-sm shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className={`text-sm sm:text-base font-extrabold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {t.createOfferingTitle}
                </h2>
                <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {t.createOfferingSubtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                isDark 
                  ? 'border-slate-700 bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700' 
                  : 'border-slate-300 bg-slate-100 text-slate-700 hover:text-slate-950 hover:bg-slate-200'
              }`}
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5 text-xs">
          
          {/* KYC Merchant Verification Status Banner */}
          {currentUser.kycStatus !== 'verified' ? (
            <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
              isDark ? 'bg-amber-950/30 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-amber-700 dark:text-amber-500 shrink-0" />
                <div>
                  <div className="font-bold text-xs">
                    {lang === 'am' ? 'የሙከራ ማንነት ዝርዝሮች (አማራጭ)' : 'Demo identity details (optional)'}
                  </div>
                  <div className={`text-[11px] mt-0.5 ${isDark ? 'text-slate-400' : 'text-amber-900'}`}>
                    {lang === 'am' ? 'ይህ የሙከራ ስሪት ነው፤ እውነተኛ ክፍያ ወይም የሻጭ ማረጋገጫ አይከናወንም።' : 'Demo only. Identity checks and seller payouts are not connected.'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenKYCModal}
                className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl shadow transition-all shrink-0 cursor-pointer"
              >
                {lang === 'am' ? 'ዝርዝሮችን አስገባ' : 'Enter demo details'}
              </button>
            </div>
          ) : (
            <div className={`p-2.5 rounded-xl border flex items-center justify-between text-[11px] ${
              isDark ? 'bg-indigo-950/20 border-indigo-500/20 text-indigo-400' : 'bg-indigo-50 border-indigo-300 text-indigo-900'
            }`}>
              <div className="flex items-center gap-1.5 font-bold">
                <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>{lang === 'am' ? 'የሙከራ የሻጭ መገለጫ' : 'Demo seller profile; payments are simulated'}</span>
              </div>
              <span className={`font-mono text-[10px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Demo only</span>
            </div>
          )}

          {/* Demo transaction notice */}
          <div className={`p-4 rounded-2xl border flex items-start gap-3 transition-colors ${
            isDark ? 'bg-indigo-950/30 border-indigo-500/30 text-slate-300' : 'bg-indigo-50 border-indigo-300 text-slate-800'
          }`}>
            <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
            <div className="flex-1 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-indigo-700 dark:text-indigo-400">
                  {t.anonymousNoticeTitle}
                </span>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className={`text-[11px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>Anonymous Mode</span>
                </label>
              </div>
              <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>
                {t.anonymousNoticeDesc}
              </p>
            </div>
          </div>

          {/* Safe & Open Marketplace Policy Banner */}
          <div className={`p-4 rounded-2xl border flex items-start gap-3 transition-colors ${
            safetyCertified 
              ? isDark ? 'bg-indigo-950/20 border-indigo-500/30 text-indigo-300' : 'bg-indigo-50 border-indigo-300 text-slate-900'
              : isDark ? 'bg-rose-950/30 border-rose-500/40 text-rose-300' : 'bg-rose-50 border-rose-300 text-rose-950'
          }`}>
            <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
            <div className="flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-xs">
                  {lang === 'am' ? '🛡️ ክፍት እና ደህንነቱ የተጠበቀ የገበያ መርህ' : '🛡️ Open & Safe Marketplace Policy'}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                  isDark
                    ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30'
                    : 'bg-white text-indigo-800 border-indigo-300'
                }`}>
                  {lang === 'am' ? 'ከአደገኛ ውጪ ሁሉም ይፈቀዳል' : 'Anything Legitimate Allowed'}
                </span>
              </div>
              <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>
                {lang === 'am'
                  ? 'በዚህ ገበያ ላይ ከአደገኛ ወይም ከተከለከሉ ነገሮች (መሳሪያዎች፣ አደገኛ ኬሚካሎች፣ ህገወጥ እጾች) ውጪ ማንኛውም አይነት ህጋዊ እቃ፣ ኤሌክትሮኒክስ፣ አልባሳት፣ ቡና እና ዲጂታል ምርት መሸጥ ይችላሉ።'
                  : 'On Ter-Ter, unless harmful (no weapons, explosives, hazardous chemicals, or illicit substances), ANY legitimate item can be sold — electronics, fashion, coffee, handicrafts, appliances, digital tools, and events.'}
              </p>
              <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={safetyCertified}
                  onChange={(e) => {
                    setSafetyCertified(e.target.checked);
                    if (e.target.checked) setSafetyError('');
                  }}
                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-slate-600"
                />
                <span className={`text-[11px] font-bold ${isDark ? 'text-indigo-400' : 'text-indigo-800'}`}>
                  {lang === 'am' 
                    ? 'ይህ እቃ ደህንነቱ የተጠበቀና ምንም አይነት ጎጂ ነገር እንደሌለበት አረጋግጣለሁ።' 
                    : 'I confirm these listing details are accurate. Ter-Ter has not independently reviewed this product.'}
                </span>
              </label>
              {safetyError && (
                <div className="text-[11px] text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1 mt-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {safetyError}
                </div>
              )}
            </div>
          </div>

          {/* Offering Type Selector */}
          <div>
            <label className={`block font-bold mb-2 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
              {lang === 'am' ? '1. የምርት አይነት ወይም ቅርጸት ይምረጡ' : '1. Select Product Type & Format (Any Legitimate Item)'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {[
                { id: 'electronics', label: 'Electronics & Mobile', icon: Smartphone, cat: 'Electronics & Gadgets', del: 'Addis Moto Express' },
                { id: 'coffee_food', label: 'Coffee & Gourmet Food', icon: Coffee, cat: 'Ethiopian Coffee & Spices', del: 'Addis Moto Express' },
                { id: 'fashion', label: 'Fashion & Habesha Wear', icon: Shirt, cat: 'Fashion & Apparel', del: 'Addis Moto Express' },
                { id: 'handmade', label: 'Handcrafted & Leather', icon: ShoppingBag, cat: 'Handmade & Crafts', del: 'Addis Moto Express' },
                { id: 'physical', label: 'Home & General Goods', icon: Package, cat: 'Home & Living', del: 'Standard Freight' },
                { id: 'digital', label: 'Digital Tools & Files', icon: FileCode, cat: 'Digital & Software', del: 'Instant Download' },
                { id: 'lecture', label: 'Masterclass & Coaching', icon: GraduationCap, cat: 'Digital & Education', del: 'Live Stream Access' },
                { id: 'ticket', label: 'Events & Tickets', icon: Ticket, cat: 'Events & Tickets', del: 'Digital Ticket Pass' },
                { id: 'video', label: 'Video & Film Course', icon: Film, cat: 'Digital & Software', del: 'Instant Download' },
                { id: 'music', label: 'Music & Audio Tracks', icon: Music, cat: 'Digital & Software', del: 'Instant Download' },
              ].map((item) => {
                const isSelected = productType === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setProductType(item.id as ProductType);
                      setCategory(item.cat as any);
                      setDeliveryOption(item.del as any);
                    }}
                    className={`min-h-[44px] p-1.5 rounded-xl border text-center font-bold transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm ring-1 ring-indigo-400'
                        : isDark ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200' : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="text-[10px] leading-tight truncate w-full">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Image Upload & Photo Capture Area (Up to 3 Photos) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className={`font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                2. Item Photos (Up to 3 Uploads / Camera Shots)
              </label>
              <span className="text-[10px] font-mono text-indigo-700 dark:text-indigo-400 font-bold">
                {imagesList.length}/3 Photos
              </span>
            </div>

            {/* Hidden File & Camera Inputs */}
            <input 
              ref={fileInputRef} 
              type="file" 
              accept="image/*" 
              className="hidden" 
              onChange={handleFileUpload} 
            />
            <input 
              ref={cameraInputRef} 
              type="file" 
              accept="image/*" 
              capture="environment" 
              className="hidden" 
              onChange={handleFileUpload} 
            />

            {/* 3 Photo Slots Grid */}
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((slotIdx) => {
                const img = imagesList[slotIdx];
                return (
                  <div
                    key={slotIdx}
                    className={`relative aspect-[4/3] rounded-xl border-2 border-dashed flex flex-col items-center justify-center overflow-hidden transition-all ${
                      img 
                        ? 'border-indigo-500/50 shadow-sm' 
                        : isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'
                    }`}
                  >
                    {img ? (
                      <>
                        <img src={img} alt={`Slot ${slotIdx + 1}`} className="w-full h-full object-cover" />
                        <span className="absolute top-1.5 left-1.5 bg-slate-950/80 text-white font-mono text-[9px] px-1.5 py-0.5 rounded-full font-bold">
                          #{slotIdx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveImageSlot(slotIdx)}
                          className="absolute top-1.5 right-1.5 bg-rose-600/90 hover:bg-rose-600 text-white p-1 rounded-lg transition-colors shadow"
                          title="Remove photo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <div className="text-center p-2 space-y-1 w-full">
                        <span className="text-[10px] font-bold text-slate-500 block">
                          Photo #{slotIdx + 1}
                        </span>
                        <div className="flex items-center justify-center gap-1 pt-1">
                          <button
                            type="button"
                            onClick={() => triggerUploadForSlot(slotIdx, 'file')}
                            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                              isDark
                                ? 'bg-indigo-600/20 text-indigo-400 hover:bg-indigo-600 hover:text-slate-950'
                                : 'bg-indigo-500/15 text-indigo-700 hover:bg-indigo-600 hover:text-slate-950'
                            }`}
                            title="Upload File"
                          >
                            <Upload className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerUploadForSlot(slotIdx, 'camera')}
                            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                              isDark
                                ? 'bg-indigo-600/20 text-indigo-400 hover:bg-indigo-600 hover:text-slate-950'
                                : 'bg-indigo-500/15 text-indigo-700 hover:bg-indigo-600 hover:text-slate-950'
                            }`}
                            title="Take Camera Photo"
                          >
                            <Camera className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="text-[10px] text-slate-500 mt-1.5">
              {lang === 'am' ? 'እስከ 3 ፎቶዎችን መጫን ወይም በካሜራ ማንሳት ይችላሉ።' : 'Click the File or Camera icon on any slot to attach up to 3 item photos.'}
            </p>
          </div>

          {/* Title & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                3. {t.offeringTitle}
              </label>
              <input
                type="text"
                required
                placeholder={
                  productType === 'lecture' ? 'e.g. Masterclass: Scaling Direct Sales in Ethiopia' :
                  productType === 'ticket' ? 'e.g. VIP Direct Selling Global Summit Pass' :
                  productType === 'music' ? 'e.g. Binaural Gamma Focus Flow State Suite' :
                  'e.g. Ultra-Portable Solar Power Kit'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={`w-full min-h-[44px] border rounded-xl px-3.5 py-2 font-medium focus:outline-none focus:border-indigo-500 ${
                  isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>

            <div>
              <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {t.offeringCategory}
              </label>
              <select
                value={category}
                onChange={(e: any) => setCategory(e.target.value)}
                className={`w-full min-h-[44px] border rounded-xl px-3 py-2 font-medium focus:outline-none focus:border-indigo-500 ${
                  isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              >
                <option value="Electronics & Gadgets">📱 Electronics & Gadgets</option>
                <option value="Ethiopian Coffee & Spices">☕ Ethiopian Coffee & Spices</option>
                <option value="Fashion & Apparel">👗 Fashion & Apparel</option>
                <option value="Handmade & Crafts">👜 Handmade & Crafts</option>
                <option value="Home & Living">🏡 Home & Living</option>
                <option value="Wellness & Beauty">🌿 Wellness & Beauty</option>
                <option value="Digital & Software">💻 Digital & Software</option>
                <option value="Services & Experiences">🛠️ Services & Experiences</option>
                <option value="Events & Tickets">🎟️ Events & Tickets</option>
                <option value="Tech & Solar">☀️ Tech & Solar</option>
                <option value="Eco & Home">🌱 Eco & Home</option>
                <option value="General Goods">📦 General Goods</option>
              </select>
            </div>
          </div>

          {/* Customer Trust, Origin & Delivery Details */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {lang === 'am' ? 'የደንበኛ ዋስትና (Warranty)' : 'Customer Warranty & Return'}
              </label>
              <input
                type="text"
                value={warranty}
                onChange={(e) => setWarranty(e.target.value)}
                placeholder="e.g. 7-Day Free Returns / 1 Year Warranty"
                className={`w-full min-h-[44px] border rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-indigo-500 ${
                  isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>

            <div>
              <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {lang === 'am' ? 'የመገኛ ቦታ / መነሻ' : 'Item Location / Origin'}
              </label>
              <input
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder="e.g. Bole, Addis Ababa, Ethiopia"
                className={`w-full min-h-[44px] border rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-indigo-500 ${
                  isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>

            <div>
              <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {lang === 'am' ? 'የማድረሻ ዘዴ' : 'Fulfillment & Delivery'}
              </label>
              <select
                value={deliveryOption}
                onChange={(e: any) => {
                  const val = e.target.value;
                  setDeliveryOption(val);
                  if (val === 'Free Delivery' || val === 'Instant Download' || val === 'Digital Ticket Pass' || val === 'Live Stream Access') {
                    setFreeDelivery(true);
                  }
                }}
                className={`w-full min-h-[44px] border rounded-xl px-3 py-2 text-xs font-medium focus:outline-none focus:border-indigo-500 ${
                  isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              >
                <option value="Addis Moto Express">🛵 Addis Moto Express (2-3 hrs)</option>
                <option value="Free Delivery">🎁 Free Delivery (ነፃ ማድረሻ)</option>
                <option value="Same-Day Courier">⚡ Same-Day Courier (Addis)</option>
                <option value="Standard Freight">📦 Standard Freight (All Regions)</option>
                <option value="Instant Download">⚡ Instant Digital Download</option>
                <option value="Digital Ticket Pass">🎟️ Digital Ticket QR Pass</option>
                <option value="Live Stream Access">📹 Live Stream Access</option>
              </select>
              <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-emerald-500 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={freeDelivery || deliveryOption === 'Free Delivery' || deliveryOption === 'Instant Download' || deliveryOption === 'Digital Ticket Pass' || deliveryOption === 'Live Stream Access'}
                  onChange={(e) => setFreeDelivery(e.target.checked)}
                  className="accent-emerald-500 cursor-pointer"
                />
                <span>{t.filterFreeDelivery}</span>
              </label>
            </div>
          </div>

          {/* Pricing & Automatic Commission Calculator Preview */}
          <div className={`p-4 rounded-2xl border space-y-3 ${
            isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-300'
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div>
                  <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    {t.offeringPrice}
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <span className={`text-xs font-mono font-bold absolute left-3 top-3 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Br</span>
                      <input
                        type="number"
                        step="1"
                        min="1"
                        required
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        className={`min-h-[44px] w-36 pl-9 pr-3 py-2 border rounded-xl font-mono text-sm font-bold focus:outline-none focus:border-indigo-500 ${
                          isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                    <span className="text-xs font-mono font-extrabold text-indigo-700 dark:text-indigo-400">
                      ETB (ብር)
                    </span>
                  </div>
                </div>

                <div className="pt-5 font-mono text-xs text-indigo-700 dark:text-indigo-400 font-bold">
                  +{pvPoints.toLocaleString()} PV (Br)
                </div>
              </div>

              {/* Settlement Revenue Split Meters */}
              <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                <div className={`p-2 rounded-xl border ${isDark ? 'bg-indigo-500/10 border-indigo-500/20' : 'bg-white border-indigo-300'}`}>
                  <div className={isDark ? 'text-slate-400' : 'text-slate-600 font-semibold'}>{t.platformFee}</div>
                  <div className="font-mono font-bold text-indigo-700 dark:text-indigo-400 mt-0.5">Br {platformFee}</div>
                </div>
                <div className={`p-2 rounded-xl border ${isDark ? 'bg-purple-500/10 border-purple-500/20' : 'bg-white border-purple-300'}`}>
                  <div className={isDark ? 'text-slate-400' : 'text-slate-600 font-semibold'}>{t.affiliatePool}</div>
                  <div className="font-mono font-bold text-purple-700 dark:text-purple-400 mt-0.5">Br {uplineCommissionPool}</div>
                </div>
                <div className={`p-2 rounded-xl border ${isDark ? 'bg-indigo-500/10 border-indigo-500/20' : 'bg-white border-indigo-300'}`}>
                  <div className={isDark ? 'text-slate-400' : 'text-slate-600 font-semibold'}>{t.sellerNet}</div>
                  <div className="font-mono font-bold text-indigo-700 dark:text-indigo-400 mt-0.5">Br {sellerNetProceeds}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Type-Specific Fields */}
          {(productType === 'lecture' || productType === 'ticket') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  {t.dateTime}
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    placeholder="e.g. Nov 15, 2026 • 7:00 PM EST"
                    className={`w-full min-h-[44px] pl-9 pr-3 py-2 border rounded-xl focus:outline-none focus:border-indigo-500 ${
                      isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  {t.seatsAvailable}
                </label>
                <input
                  type="number"
                  value={seats}
                  onChange={(e) => setSeats(e.target.value)}
                  className={`w-full min-h-[44px] border rounded-xl px-3 py-2 font-mono focus:outline-none focus:border-indigo-500 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              {productType === 'ticket' && (
                <div className="sm:col-span-2">
                  <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    {t.venueLocation}
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={venue}
                      onChange={(e) => setVenue(e.target.value)}
                      placeholder="e.g. ExCeL London Convention Centre, UK"
                      className={`w-full min-h-[44px] pl-9 pr-3 py-2 border rounded-xl focus:outline-none focus:border-indigo-500 ${
                        isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Description */}
          <div>
            <label className={`block font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              4. {t.description}
            </label>
            <textarea
              rows={3}
              placeholder="Highlight key learning objectives, hardware specs, audio quality, or VIP attendee perks..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={`w-full border rounded-xl p-3 focus:outline-none focus:border-indigo-500 leading-relaxed ${
                isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
              }`}
            />
          </div>

          {/* Actions Footer */}
          <div className="pt-2 flex flex-col sm:flex-row justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className={`w-full sm:w-auto px-5 py-2.5 min-h-[44px] rounded-xl border font-bold transition-colors cursor-pointer ${
                isDark ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-300' : 'bg-slate-100 border-slate-300 hover:bg-slate-200 text-slate-800'
              }`}
            >
              {t.cancel}
            </button>
            {submitError && (
              <div className="text-[11px] text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                {submitError}
              </div>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className="disabled:opacity-60 disabled:cursor-wait w-full sm:w-auto px-6 py-2.5 min-h-[44px] bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black text-xs rounded-xl shadow-lg shadow-indigo-500/25 transition-all flex items-center justify-center gap-2"
            >
              <Zap className="w-4 h-4 text-amber-300" />
              <span>{isSubmitting ? (lang === 'am' ? 'በማተም ላይ…' : 'Publishing…') : t.publishOffering}</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};


