import React, { useState } from 'react';
import {
  Heart,
  ShoppingCart,
  Trash2,
  ShoppingBag,
  Star
} from 'lucide-react';
import { ProductItem } from '../types';
import { Language } from '../utils/translations';

interface CustomerWishlistViewProps {
  wishlistIds: string[];
  products: ProductItem[];
  onRemoveFromWishlist: (productId: string) => void;
  onAddToCart: (product: ProductItem) => void;
  onGoToShop: () => void;
  isDark: boolean;
  lang: Language;
}

export const CustomerWishlistView: React.FC<CustomerWishlistViewProps> = ({
  wishlistIds,
  products,
  onRemoveFromWishlist,
  onAddToCart,
  onGoToShop,
  isDark,
  lang,
}) => {
  const [movedName, setMovedName] = useState<string | null>(null);
  const wishlistedProducts = products.filter(p => wishlistIds.includes(p.id));

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      {movedName && (
        <div role="status" className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border text-xs font-semibold ${
          isDark ? 'bg-slate-900 border-slate-800 text-slate-200' : 'bg-white border-slate-200 text-slate-800 shadow-sm'
        }`}>
          <span>{lang === 'am' ? `"${movedName}" ወደ ጋሪ ተዛውሯል።` : `"${movedName}" moved to your cart.`}</span>
          <button type="button" onClick={onGoToShop} className="shrink-0 text-indigo-700 dark:text-indigo-400 font-bold cursor-pointer">
            {lang === 'am' ? 'ወደ ገበያ' : 'Go to shop'}
          </button>
        </div>
      )}
      
      {/* Header */}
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

        <div className="relative z-10 max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-xs font-bold">
            <Heart className="w-3.5 h-3.5 fill-rose-500" />
            <span>{lang === 'am' ? 'የተወደዱ እቃዎች (Wishlist)' : 'Saved Customer Favorites'}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black font-display tracking-tight text-slate-900 dark:text-white">
            {lang === 'am' ? 'ለበኋላ የተቀመጡ እቃዎች' : 'Your Personal Wishlist'}
          </h1>

          <p className="text-sm text-slate-600 dark:text-slate-300">
            {lang === 'am'
              ? 'የወደዷቸውን እቃዎች ያስቀምጡ እና ዝግጁ ሲሆኑ በቴሌብር ይዘዙ።'
              : 'Save items you love and order them with 1-click Telebirr or CBE checkout whenever you are ready.'}
          </p>
        </div>
      </div>

      {wishlistedProducts.length === 0 ? (
        <div className={`p-12 text-center rounded-3xl border ${
          isDark ? 'bg-slate-900/60 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-600'
        }`}>
          <Heart className="w-12 h-12 mx-auto text-slate-400 mb-3" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
            {lang === 'am' ? 'ምንም የተቀመጠ እቃ የለም' : 'Your Wishlist is Empty'}
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto mb-5">
            {lang === 'am'
              ? 'በገበያው ውስጥ በምርቶቹ ላይ ያለውን የልብ ቅርጽ ምልክት በመጫን እቃዎችን እዚህ ማስቀመጥ ይችላሉ።'
              : 'Tap the heart icon on any product in the marketplace to save it here for later.'}
          </p>
          <button
            onClick={onGoToShop}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-500 transition-all cursor-pointer shadow-md inline-flex items-center gap-2"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>{lang === 'am' ? 'ገበያውን ያስሱ' : 'Explore Store Offerings'}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5 lg:gap-4">
          {wishlistedProducts.map(product => {
            const priceETB = product.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

            return (
              <div
                key={product.id}
                className={`border rounded-xl overflow-hidden flex flex-col justify-between transition-all duration-300 ${
                  isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
                }`}
              >
                <div>
                  <div className={`relative aspect-[4/3] overflow-hidden ${isDark ? 'bg-slate-950' : 'bg-slate-100'}`}>
                    <img 
                      src={product.imageUrl} 
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />

                    <button
                      onClick={() => onRemoveFromWishlist(product.id)}
                      className={`absolute top-1.5 right-1.5 w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                        isDark
                          ? 'bg-slate-950/80 text-rose-500 hover:bg-slate-900'
                          : 'bg-white/95 text-rose-600 hover:bg-white border border-slate-200 shadow-sm'
                      }`}
                      title="Remove from Wishlist"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="p-2.5 sm:p-3 space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span className="truncate">{product.category}</span>
                      {product.reviewCount > 0 && (
                        <div className="flex items-center gap-0.5 text-amber-500 font-bold shrink-0">
                          <Star className="w-3 h-3 fill-amber-500" />
                          <span>{product.rating}</span>
                        </div>
                      )}
                    </div>

                    <h3 className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white line-clamp-1 sm:line-clamp-2">
                      {product.name}
                    </h3>

                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-xs sm:text-sm font-black font-mono text-indigo-600 dark:text-indigo-400">
                        {priceETB} Br
                      </span>
                      {product.originalPrice && product.originalPrice > product.price && (
                        <span className="text-[10px] font-mono line-through text-slate-400">
                          {product.originalPrice.toLocaleString()} Br
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-2.5 sm:p-3 pt-0">
                  <button
                    onClick={() => {
                      onAddToCart(product);
                      onRemoveFromWishlist(product.id);
                      setMovedName(lang === 'am' && product.nameAm ? product.nameAm : product.name);
                    }}
                    className="w-full py-1.5 sm:py-2 bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-400 hover:to-purple-400 text-slate-950 font-black text-[11px] rounded-lg shadow-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>{lang === 'am' ? 'ወደ ቅርጫት ጨምር' : 'Move to Cart'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};


