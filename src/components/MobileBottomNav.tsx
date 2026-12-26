import { 
  ShoppingBag, 
  Network, 
  LayoutDashboard, 
  Wallet,
  Plus,
  Package,
  Truck,
  Star,
  Heart
} from 'lucide-react';
import { Language, translations } from '../utils/translations';
import { UserMode } from '../types';

interface MobileBottomNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenAddOffering: () => void;
  isDark: boolean;
  lang: Language;
  userMode?: UserMode;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  setActiveTab,
  onOpenAddOffering,
  isDark,
  lang,
  userMode = 'shopper',
}) => {
  const t = translations[lang];

  if (userMode === 'shopper') {
    return (
      <nav 
        className={`fixed bottom-0 left-0 right-0 z-40 md:hidden border-t px-2 pt-1.5 transition-colors ${
          isDark
            ? 'bg-slate-950/85 border-slate-800 shadow-[0_-10px_30px_-12px_rgba(0,0,0,0.8)] backdrop-blur-2xl'
            : 'bg-white/85 border-slate-200 shadow-[0_-10px_30px_-14px_rgba(58,46,26,0.35)] backdrop-blur-2xl'
        }`}
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center justify-between max-w-md mx-auto">
          {[
            { id: 'marketplace', label: t.navShop, icon: ShoppingBag },
            { id: 'tracking', label: t.navTrackOrder, icon: Package },
            { id: 'delivery', label: t.navDelivery, icon: Truck },
            { id: 'reviews', label: t.navReviews, icon: Star },
            { id: 'wishlist', label: t.navWishlist, icon: Heart },
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center flex-1 py-1.5 rounded-lg transition-colors ${
                  isActive
                    ? isDark ? 'text-indigo-400' : 'text-indigo-600'
                    : isDark ? 'text-slate-500 hover:text-slate-300' : 'text-slate-500 hover:text-slate-800'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                <span className={`text-[10px] tracking-tight leading-none mt-1 ${isActive ? 'font-semibold' : 'font-medium'}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  }

  return (
    <nav 
      className={`fixed bottom-0 left-0 right-0 z-40 md:hidden border-t px-2 pt-1.5 transition-colors ${
        isDark
          ? 'bg-slate-950/85 border-slate-800 shadow-[0_-10px_30px_-12px_rgba(0,0,0,0.8)] backdrop-blur-2xl'
          : 'bg-white/85 border-slate-200 shadow-[0_-10px_30px_-14px_rgba(58,46,26,0.35)] backdrop-blur-2xl'
      }`}
      style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
    >
      <div className="flex items-center justify-between max-w-md mx-auto relative">
        
        {/* Tab 1: Marketplace */}
        <button
          onClick={() => setActiveTab('marketplace')}
          className={`flex flex-col items-center justify-center flex-1 py-1.5 rounded-lg transition-colors ${
            activeTab === 'marketplace'
              ? isDark ? 'text-indigo-400' : 'text-indigo-600'
              : isDark ? 'text-slate-500 hover:text-slate-300' : 'text-slate-500 hover:text-slate-800'
          }`}
          aria-current={activeTab === 'marketplace' ? 'page' : undefined}
        >
          <ShoppingBag className={`w-5 h-5 ${activeTab === 'marketplace' ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
          <span className={`text-[10px] tracking-tight leading-none mt-1 ${activeTab === 'marketplace' ? 'font-semibold' : 'font-medium'}`}>
            {t.navMarketplace}
          </span>
        </button>

        {/* Tab 2: Network Tree */}
        <button
          onClick={() => setActiveTab('network')}
          className={`flex flex-col items-center justify-center flex-1 py-1.5 rounded-lg transition-colors ${
            activeTab === 'network'
              ? isDark ? 'text-indigo-400' : 'text-indigo-600'
              : isDark ? 'text-slate-500 hover:text-slate-300' : 'text-slate-500 hover:text-slate-800'
          }`}
          aria-current={activeTab === 'network' ? 'page' : undefined}
        >
          <Network className={`w-5 h-5 ${activeTab === 'network' ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
          <span className={`text-[10px] tracking-tight leading-none mt-1 ${activeTab === 'network' ? 'font-semibold' : 'font-medium'}`}>
            {t.navNetwork}
          </span>
        </button>

        {/* Center Prominent Plus Action Button */}
        <div className="flex-1 flex flex-col items-center justify-center relative -top-3">
          <button
            onClick={onOpenAddOffering}
            className="w-11 h-11 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shadow-lg shadow-indigo-950/20 active:scale-95 transition-all"
            aria-label={t.addOffering}
          >
            <Plus className="w-5 h-5" />
          </button>
          <span className="text-[9px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
            {t.addOfferingShort}
          </span>
        </div>

        {/* Tab 3: Dashboard */}
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center justify-center flex-1 py-1.5 rounded-lg transition-colors ${
            activeTab === 'dashboard'
              ? isDark ? 'text-indigo-400' : 'text-indigo-600'
              : isDark ? 'text-slate-500 hover:text-slate-300' : 'text-slate-500 hover:text-slate-800'
          }`}
          aria-current={activeTab === 'dashboard' ? 'page' : undefined}
        >
          <LayoutDashboard className={`w-5 h-5 ${activeTab === 'dashboard' ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
          <span className={`text-[10px] tracking-tight leading-none mt-1 ${activeTab === 'dashboard' ? 'font-semibold' : 'font-medium'}`}>
            {t.navDashboard}
          </span>
        </button>

        {/* Tab 4: Wallet */}
        <button
          onClick={() => setActiveTab('wallet')}
          className={`flex flex-col items-center justify-center flex-1 py-1.5 rounded-lg transition-colors ${
            activeTab === 'wallet'
              ? isDark ? 'text-indigo-400' : 'text-indigo-600'
              : isDark ? 'text-slate-500 hover:text-slate-300' : 'text-slate-500 hover:text-slate-800'
          }`}
          aria-current={activeTab === 'wallet' ? 'page' : undefined}
        >
          <Wallet className={`w-5 h-5 ${activeTab === 'wallet' ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
          <span className={`text-[10px] tracking-tight leading-none mt-1 ${activeTab === 'wallet' ? 'font-semibold' : 'font-medium'}`}>
            {t.navWallet}
          </span>
        </button>

      </div>
    </nav>
  );
};


