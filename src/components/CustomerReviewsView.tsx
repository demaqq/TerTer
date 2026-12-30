import React, { useState } from 'react';
import {
  Star,
  ShieldCheck,
  ThumbsUp,
  Plus,
  Filter
} from 'lucide-react';
import { CustomerOrder, CustomerReview, ProductItem } from '../types';
import { Language, translations } from '../utils/translations';
import { localizeRelativeTime } from '../utils/relativeTime';
import { createUniqueId } from '../utils/guards';

interface CustomerReviewsViewProps {
  reviews: CustomerReview[];
  products: ProductItem[];
  orders?: CustomerOrder[];
  onAddReview: (review: CustomerReview) => void;
  isDark: boolean;
  lang: Language;
}

export const CustomerReviewsView: React.FC<CustomerReviewsViewProps> = ({
  reviews,
  products,
  orders = [],
  onAddReview,
  isDark,
  lang,
}) => {
  const t = translations[lang];
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProductFilter, setSelectedProductFilter] = useState('all');
  const [ratingFilter, setRatingFilter] = useState<number | 'all'>('all');
  
  // New Review Form State
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerLocation, setReviewerLocation] = useState('Bole, Addis Ababa');
  const [reviewedProductId, setReviewedProductId] = useState(products[0]?.id || '');
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [reviewFormError, setReviewFormError] = useState<string | null>(null);
  const [helpfulClicked, setHelpfulClicked] = useState<Record<string, boolean>>({});

  const filteredReviews = reviews.filter(r => {
    const matchesProduct = selectedProductFilter === 'all' || r.productId === selectedProductFilter;
    const matchesRating = ratingFilter === 'all' || r.rating === ratingFilter;
    return matchesProduct && matchesRating;
  });

  const averageRating = (reviews.reduce((acc, r) => acc + r.rating, 0) / (reviews.length || 1)).toFixed(1);

  const eligibleOrdersForProduct = orders.filter(
    o =>
      (o.status === 'delivered' || o.status === 'accepted') &&
      o.items.some(i => i.productId === reviewedProductId)
  );
  const unreviewedEligibleOrder = eligibleOrdersForProduct.find(
    o => !reviews.some(r => r.orderId === o.id && r.productId === reviewedProductId)
  );
  const hasDuplicateOnlyForEligible =
    eligibleOrdersForProduct.length > 0 && !unreviewedEligibleOrder;

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    setReviewFormError(null);
    if (!reviewerName.trim() || !newComment.trim()) return;

    if (hasDuplicateOnlyForEligible) {
      setReviewFormError(
        lang === 'am'
          ? 'ለዚህ የተረጋገጠ ትዕዛዝ እና ምርት አስቀድመው ግምገማ አስገብተዋል።'
          : 'You already submitted a verified review for all delivered/accepted orders of this item.'
      );
      return;
    }

    const prod = products.find(p => p.id === reviewedProductId);
    const displayProdName = prod ? (lang === 'am' && prod.nameAm ? prod.nameAm : prod.name) : 'Demo Product';

    const newRev: CustomerReview = {
      id: createUniqueId('rev'),
      productId: reviewedProductId,
      productName: displayProdName,
      orderId: unreviewedEligibleOrder?.id,
      customerName: reviewerName.trim(),
      location: reviewerLocation.trim() || 'Addis Ababa',
      rating: newRating,
      date: 'Just now',
      verifiedPurchase: Boolean(unreviewedEligibleOrder),
      comment: newComment.trim(),
      helpfulCount: 1
    };

    onAddReview(newRev);
    setIsModalOpen(false);
    setReviewerName('');
    setNewComment('');
    setReviewFormError(null);
  };

  const handleToggleHelpful = (id: string) => {
    setHelpfulClicked(prev => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      
      {/* Top Banner */}
      <div className={`p-6 sm:p-8 rounded-3xl border relative overflow-hidden ${
        isDark 
          ? 'bg-slate-900 border-slate-800' 
          : 'bg-white border-slate-200 shadow-sm'
      }`}>
        <div className="pointer-events-none absolute inset-y-0 right-0 w-full md:w-[45%]" aria-hidden="true">
          <img
            src={`${import.meta.env.BASE_URL}assets/aistudio/patterns_87e91ed5.webp`}
            alt=""
            referrerPolicy="no-referrer"
            decoding="async"
            className={`w-full h-full object-cover object-center ${
              isDark ? 'opacity-25' : 'opacity-30 md:opacity-45'
            }`}
          />
          <div className={`absolute inset-0 ${
            isDark
              ? 'bg-gradient-to-r from-slate-900 via-slate-900/85 to-slate-900/40'
              : 'bg-gradient-to-r from-white via-white/85 to-white/25'
          }`} />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs font-bold">
              <Star className="w-3.5 h-3.5 fill-amber-500" />
              <span>{lang === 'am' ? 'የሙከራ የደንበኞች አስተያየቶች' : 'Sample customer reviews'}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black font-display tracking-tight text-slate-900 dark:text-white">
              {lang === 'am' ? 'የደንበኞች ምሳሌያዊ አስተያየቶች' : 'Sample Experiences from Ethiopian Shoppers'}
            </h1>

            <p className="text-sm text-slate-600 dark:text-slate-300">
              {lang === 'am'
                ? 'ለUI ማሳያ የቀረቡ ምሳሌያዊ ግምገማዎች ብቻ ናቸው፤ ግዢዎችና ገምጋሚዎች አልተረጋገጡም።'
                : 'Sample review content for UI preview only. Purchases and reviewers are not verified.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 shrink-0">
            {/* Rating Summary Card */}
            <div className={`p-4 rounded-2xl border text-center ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
            }`}>
              <div className="text-3xl font-black text-amber-500 font-mono">
                {averageRating}
              </div>
              <div className="flex items-center justify-center gap-1 my-1">
                {[1, 2, 3, 4, 5].map(star => (
                  <Star key={star} className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                ))}
              </div>
              <span className="text-[11px] text-slate-400 font-bold block">
                {reviews.length} {lang === 'am' ? 'የሙከራ ግምገማዎች' : 'Sample reviews'}
              </span>
            </div>

            <button
              onClick={() => setIsModalOpen(true)}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-500 hover:from-amber-400 hover:to-amber-400 text-slate-950 font-black text-xs transition-all shadow-md flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'am' ? 'አስተያየት ጻፍ' : 'Write a Review'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter Row */}
      <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center gap-2 flex-wrap min-w-0 max-w-full">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5" />
            <span>{lang === 'am' ? 'በምርት አጣራ:' : 'Filter by Product:'}</span>
          </span>
          <select
            value={selectedProductFilter}
            onChange={(e) => setSelectedProductFilter(e.target.value)}
            aria-label={lang === 'am' ? 'በምርት አጣራ' : 'Filter by product'}
            className={`w-full sm:w-auto max-w-full sm:max-w-xs truncate text-xs font-semibold px-3 py-1.5 rounded-xl border focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
            }`}
          >
            <option value="all">{lang === 'am' ? `ሁሉም ምርቶች (${reviews.length})` : `All Products (${reviews.length})`}</option>
            {products.map(p => (
              <option key={p.id} value={p.id}>{lang === 'am' && p.nameAm ? p.nameAm : p.name}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-slate-400 font-bold mr-1">{lang === 'am' ? 'ኮከቦች:' : 'Stars:'}</span>
          {['all', 5, 4, 3].map((val) => (
            <button
              key={val.toString()}
              onClick={() => setRatingFilter(val as any)}
              className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                ratingFilter === val
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : isDark ? 'bg-slate-950 text-slate-400 hover:text-white' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
              }`}
            >
              {val === 'all' ? (lang === 'am' ? 'ሁሉም' : 'All') : `${val}★`}
            </button>
          ))}
        </div>
      </div>

      {/* Reviews Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {filteredReviews.map((rev) => {
          const isLiked = helpfulClicked[rev.id];
          const displayCount = rev.helpfulCount + (isLiked ? 1 : 0);

          return (
            <div 
              key={rev.id}
              className={`p-3.5 sm:p-4 rounded-xl border flex flex-col justify-between space-y-2.5 transition-all ${
                isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
              }`}
            >
              <div className="space-y-2">
                {/* Header with Name, Badge, Date */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center font-bold text-xs">
                      {rev.customerName.charAt(0)}
                    </div>
                    <div>
                      <h4 className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                        <span>{rev.customerName}</span>
                        {rev.verifiedPurchase && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                            <ShieldCheck className="w-3 h-3 text-emerald-500" />
                            <span>{t.verifiedPurchaseBadge}{rev.orderId ? ` · #${rev.orderId.replace('ORD-ET-', '')}` : ''}</span>
                          </span>
                        )}
                      </h4>
                      <span className="text-[10px] text-slate-400 block">
                        📍 {rev.location} · {localizeRelativeTime(rev.date, lang)}
                      </span>
                    </div>
                  </div>

                  {/* Stars */}
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map(s => (
                      <Star 
                        key={s} 
                        className={`w-3.5 h-3.5 ${s <= rev.rating ? 'fill-amber-500 text-amber-500' : 'text-slate-300 dark:text-slate-700'}`} 
                      />
                    ))}
                  </div>
                </div>

                {/* Product Name Tag */}
                <div className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                  {lang === 'am' ? 'ምርት:' : 'Item:'} {rev.productName}
                </div>

                {/* Comment */}
                <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  "{rev.comment}"
                </p>
              </div>

              {/* Bottom Helpful button */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span className="text-[11px]">{lang === 'am' ? 'ይህ ግምገማ ጠቃሚ ነበር?' : 'Was this review helpful?'}</span>
                <button
                  onClick={() => handleToggleHelpful(rev.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    isLiked
                      ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20'
                      : isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-600'
                  }`}
                >
                  <ThumbsUp className="w-3 h-3" />
                  <span>{lang === 'am' ? `ጠቃሚ (${displayCount})` : `Helpful (${displayCount})`}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Review Modal */}
      {isModalOpen && (
        <div 
          role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'አስተያየት ይጻፉ' : 'Write a review'}
          className={`fixed inset-0 z-50 flex items-center justify-center p-3 animate-in fade-in duration-200 ${
            isDark ? 'bg-slate-950/80 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
          }`}
          onClick={() => setIsModalOpen(false)}
        >
          <div 
            className={`w-full max-w-[94vw] sm:max-w-md max-h-[86vh] overflow-y-auto rounded-2xl border shadow-2xl relative ${
              isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900 shadow-slate-900/20'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`flex items-center justify-between px-4 sm:px-5 py-3 border-b ${
              isDark ? 'border-slate-800 bg-slate-950/50' : 'border-slate-200 bg-slate-50'
            }`}>
              <h3 className="text-sm sm:text-base font-bold font-display">
                {lang === 'am' ? 'የእርስዎን ግምገማ ያጋሩ' : 'Submit a Customer Review'}
              </h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className={`text-xs font-bold cursor-pointer px-2.5 py-1 rounded-lg border transition-colors ${
                  isDark ? 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700' : 'border-slate-300 bg-white text-slate-800 hover:text-slate-950 hover:bg-slate-100'
                }`}
              >
                {lang === 'am' ? 'ተወው' : 'Cancel'}
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="p-4 sm:p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-400 uppercase tracking-wider mb-1">
                  {lang === 'am' ? 'የተገዛው ምርት' : 'Product Purchased'}
                </label>
                <select
                  value={reviewedProductId}
                  onChange={(e) => {
                    setReviewedProductId(e.target.value);
                    setReviewFormError(null);
                  }}
                  className={`w-full p-2.5 rounded-xl border text-xs font-semibold focus:outline-none focus:border-indigo-500 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>{lang === 'am' && p.nameAm ? p.nameAm : p.name}</option>
                  ))}
                </select>
                <div className="mt-1.5 text-[11px]">
                  {unreviewedEligibleOrder ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {lang === 'am'
                        ? `ከትዕዛዝ #${unreviewedEligibleOrder.id} ጋር የተገናኘ የተረጋገጠ ግዢ`
                        : `Verified purchase match: Order #${unreviewedEligibleOrder.id}`}
                    </span>
                  ) : hasDuplicateOnlyForEligible ? (
                    <span className="text-rose-600 dark:text-rose-500 font-semibold">
                      {lang === 'am'
                        ? 'ለዚህ የተረጋገጠ ትዕዛዝ አስቀድመው ግምገማ አስገብተዋል።'
                        : 'A verified review already exists for your delivered order of this product.'}
                    </span>
                  ) : (
                    <span className="text-slate-600 dark:text-slate-400">
                      {lang === 'am'
                        ? 'የደረሰ ትዕዛዝ ካልተገኘ እንደ መደበኛ (ያልተረጋገጠ) ግምገማ ይለጠፋል።'
                        : 'No delivered order found for this item; will post as unverified feedback.'}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-400 uppercase tracking-wider mb-1">
                    {lang === 'am' ? 'ስምዎ' : 'Your Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder={lang === 'am' ? 'ለምሳሌ፡ ዳዊት አ.' : 'e.g. Dawit A.'}
                    maxLength={80}
                    className={`w-full p-2.5 rounded-xl border text-xs focus:outline-none focus:border-indigo-500 ${
                      isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-400 uppercase tracking-wider mb-1">
                    {lang === 'am' ? 'አድራሻ / ከተማ' : 'Location'}
                  </label>
                  <input
                    type="text"
                    value={reviewerLocation}
                    onChange={(e) => setReviewerLocation(e.target.value)}
                    placeholder="e.g. Bole, Addis Ababa"
                    maxLength={80}
                    className={`w-full p-2.5 rounded-xl border text-xs focus:outline-none focus:border-indigo-500 ${
                      isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-400 uppercase tracking-wider mb-1">
                  {lang === 'am' ? 'የኮከብ ደረጃ' : 'Star Rating'}
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setNewRating(s)}
                      className="p-1 cursor-pointer transition-transform hover:scale-110"
                    >
                      <Star className={`w-6 h-6 ${s <= newRating ? 'fill-amber-500 text-amber-500' : 'text-slate-400 dark:text-slate-700'}`} />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-amber-700 dark:text-amber-500 ml-2">
                    {lang === 'am' ? `ከ5 ውስጥ ${newRating} ኮከብ` : `${newRating} of 5 Stars`}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-400 uppercase tracking-wider mb-1">
                  {lang === 'am' ? 'ግምገማዎና አስተያየትዎ' : 'Your Review & Experience'}
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={2000}
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder={lang === 'am' ? 'ስለ ምርቱ ጥራት ወይም ተሞክሮ አስተያየትዎን ይጻፉ...' : 'Share details on product quality or demo experience...'}
                  className={`w-full p-2.5 rounded-xl border text-xs focus:outline-none focus:border-indigo-500 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              {reviewFormError && (
                <p role="alert" className="rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
                  {reviewFormError}
                </p>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className={`px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                    isDark ? 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700' : 'border-slate-300 bg-slate-100 text-slate-800 hover:text-slate-950 hover:bg-slate-200'
                  }`}
                >
                  {lang === 'am' ? 'ተወው' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={hasDuplicateOnlyForEligible}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs transition-colors shadow-md cursor-pointer"
                >
                  {lang === 'am' ? 'ግምገማውን ላክ' : 'Post Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};


