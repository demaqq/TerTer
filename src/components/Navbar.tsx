import React, { useState, useRef, useEffect } from 'react';
import {
  Network,
  LayoutDashboard,
  ShoppingBag,
  Wallet,
  Trophy,
  Bell,
  Copy,
  Check,
  Share2,
  Sun,
  Moon,
  Contact,
  LogIn,
  LogOut,
  Plus,
  Smartphone,
  Building2,
  CreditCard,
  ShieldCheck,
  ShieldAlert,
  ChevronDown,
  Menu,
  Pencil
} from 'lucide-react';
import { AffiliateUser, UserMode } from '../types';
import { Language, translations } from '../utils/translations';
import type { FirebaseUser } from '../firebase';
import { requestPushPermission } from '../utils/pushNotificationService';
import { DEFAULT_LOCAL_AVATAR } from '../data/mockData';
import { BrandLogo } from './BrandLogo';
import type { AccountSettingsTab } from './AccountSettingsModal';
import { Truck, Heart, Star, Package } from 'lucide-react';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  currentUser: AffiliateUser;
  setIsNotifOpen: (open: boolean) => void;
  onOpenAddOffering: () => void;
  unreadCount: number;
  copiedRef: boolean;
  handleCopyRefUrl: () => void;
  isDark: boolean;
  toggleTheme: () => void;
  lang: Language;
  toggleLanguage: () => void;
  firebaseUser: FirebaseUser | null;
  isEmailVerified?: boolean;
  authEmail?: string | null;
  onOpenAuthModal: () => void;
  onOpenAccountSettings: (tab?: AccountSettingsTab) => void;
  onSignOut: () => void;
  userMode: UserMode;
  setUserMode: (mode: UserMode) => void;
  wishlistCount?: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  currentUser,
  setIsNotifOpen,
  onOpenAddOffering,
  unreadCount,
  copiedRef,
  handleCopyRefUrl,
  isDark,
  toggleTheme,
  lang,
  toggleLanguage,
  firebaseUser,
  isEmailVerified = false,
  authEmail,
  onOpenAuthModal,
  onOpenAccountSettings,
  onSignOut,
  userMode,
  setUserMode,
  wishlistCount = 0,
}) => {
const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
const menuRef = useRef<HTMLDivElement | null>(null);

  // Close dropdown menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsUserMenuOpen(false);
        setIsMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  // Give the floating secondary nav a backdrop once content scrolls underneath it.
  const [isScrolled, setIsScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close the mobile menu whenever the view changes (e.g. via the bottom nav or back button).
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [activeTab]);

  interface NavItem {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }

  // Customer-Wise Navigation (Shopper Mode) vs Partner Network Marketing (Partner Mode)
  const t = translations[lang];

  const shopperNavItems: NavItem[] = [
    { id: 'marketplace', label: t.navShop, icon: ShoppingBag },
    { id: 'tracking', label: t.navTrackOrder, icon: Package },
    { id: 'delivery', label: t.navDelivery, icon: Truck },
    { id: 'reviews', label: t.navReviews, icon: Star },
    { id: 'wishlist', label: t.navWishlist, icon: Heart, badge: wishlistCount > 0 ? wishlistCount : undefined },
  ];

  const partnerNavItems: NavItem[] = [
    { id: 'marketplace', label: t.navMarketplace, icon: ShoppingBag },
    { id: 'network', label: t.navNetwork, icon: Network },
    { id: 'leads', label: t.navLeads, icon: Contact },
    { id: 'dashboard', label: t.navDashboard, icon: LayoutDashboard },
    { id: 'wallet', label: t.navWallet, icon: Wallet },
    { id: 'ranks', label: t.navRanks, icon: Trophy },
    { id: 'compliance', label: t.navCompliance, icon: ShieldCheck },
  ];

  const handleSwitchMode = (mode: UserMode) => {
    setUserMode(mode);
    if (mode === 'shopper' && ['network', 'leads', 'dashboard', 'wallet', 'ranks', 'compliance'].includes(activeTab)) {
      setActiveTab('marketplace');
    }
  };

  const currentNavItems: NavItem[] = userMode === 'shopper' ? shopperNavItems : partnerNavItems;

  return (
    <>
    <header className={`sticky top-0 z-40 border-b backdrop-blur-md transition-colors ${
      isDark 
        ? 'bg-slate-950/80 border-slate-800/80 text-slate-100 shadow-lg shadow-black/25' 
        : 'bg-white/95 border-slate-300 text-slate-950 shadow-sm'
    }`}>
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 xl:px-10">
        <div className="flex items-center justify-between h-16 sm:h-[72px] gap-3">
          
          {/* Zone 1: Single Minified Brand Element for Mobile & Desktop + Persona Mode Switcher */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <a
              href="#marketplace"
              onClick={(e) => { e.preventDefault(); setActiveTab('marketplace'); }}
              className="flex items-center group shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg"
              aria-label="Ter-Ter home"
            >
              <BrandLogo size={36} isDark={isDark} className="group-hover:opacity-90 transition-opacity" />
            </a>

            {/* Persona Switcher Pill */}
            <div className={`hidden sm:flex items-center p-0.5 rounded-lg border text-xs font-semibold shrink-0 ml-1 backdrop-blur-sm ${
              isDark ? 'bg-slate-900/75 border-slate-800' : 'bg-slate-100 border-slate-300'
            }`}>
              <button
                type="button"
                onClick={() => handleSwitchMode('shopper')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  userMode === 'shopper'
                    ? isDark ? 'bg-slate-800 text-white shadow-sm' : 'bg-white text-slate-950 border border-slate-200 shadow-xs'
                    : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                }`}
                title={lang === 'am' ? 'የደንበኛ ግዢ ሁነታን ይክፈቱ' : 'Switch to shopper experience'}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t.modeShopper}</span>
                <span className="md:hidden">{t.navShop}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('partner')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  userMode === 'partner'
                    ? isDark ? 'bg-slate-800 text-white shadow-sm' : 'bg-white text-slate-950 border border-slate-200 shadow-xs'
                    : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-700 hover:text-slate-950'
                }`}
                title={lang === 'am' ? 'የአጋር መቆጣጠሪያን ይክፈቱ' : 'Switch to partner workspace'}
              >
                <Network className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t.modePartner}</span>
                <span className="md:hidden">{t.modePartner}</span>
              </button>
            </div>
          </div>

{/* Zone 2 moved to sticky bar below */}

          {/* Zone 3: Primary Actions (Add Offering, Language, Theme, Ref Link, Notifications, User Dropdown) */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            
            {/* Desktop Add Offering Quick Button (shown in partner mode or for creators) */}
            {userMode === 'partner' && (
              <button
                onClick={onOpenAddOffering}
                className="hidden sm:flex items-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-lg shadow-sm transition-colors shrink-0 min-h-[36px]"
              >
                <Plus className="w-4 h-4" />
                <span>{t.newOffering}</span>
              </button>
            )}

            {/* Amharic / English Language Toggle */}
            <button
              onClick={toggleLanguage}
              aria-label={lang === 'en' ? 'Switch language to Amharic' : 'ቋንቋውን ወደ እንግሊዝኛ ቀይር'}
              className={`px-2 sm:px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors shrink-0 ${
                isDark 
                  ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800' 
                  : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
              }`}
              title={lang === 'en' ? 'ወደ አማርኛ ቀይር' : 'Switch to English'}
            >
              <span className="hidden sm:inline">{lang === 'en' ? 'አማርኛ' : 'English'}</span>
              <span className="sm:hidden">{lang === 'en' ? 'አማ' : 'EN'}</span>
            </button>

            {/* White / Dark Theme Toggle */}
            <button
              onClick={toggleTheme}
              className={`p-2 rounded-lg border transition-colors ${
                isDark 
                  ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800' 
                  : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
              }`}
              title={isDark ? (lang === 'am' ? 'ወደ ነጭ ገጽታ ቀይር' : 'Switch to White Theme') : (lang === 'am' ? 'ወደ ጥቁር ገጽታ ቀይር' : 'Switch to Dark Theme')}
              aria-label={isDark ? (lang === 'am' ? 'ወደ ነጭ ገጽታ ቀይር' : 'Switch to light theme') : (lang === 'am' ? 'ወደ ጥቁር ገጽታ ቀይር' : 'Switch to dark theme')}
            >
              {isDark ? <Sun className="w-4 h-4" aria-hidden="true" /> : <Moon className="w-4 h-4" aria-hidden="true" />}
            </button>

            {/* Quick Ref Link Button */}
            <button
              onClick={handleCopyRefUrl}
              className={`hidden sm:flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                isDark 
                  ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800' 
                  : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
              }`}
              title="Copy referral link"
            >
              <Share2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span className="font-mono text-[11px] text-slate-700 dark:text-slate-400 max-w-[85px] truncate">{currentUser.refCode}</span>
              {copiedRef ? (
                <Check className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              )}
            </button>

            {/* Push Notifications Bell */}
            <button
              onClick={() => {
                // Open immediately; the browser permission prompt must not block the drawer.
                setIsNotifOpen(true);
                void requestPushPermission();
              }}
              className={`relative p-2 rounded-lg transition-colors ${
                isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
              }`}
              aria-label={unreadCount > 0 ? `Open notifications (${unreadCount} unread)` : 'Open notifications'}
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-rose-500 text-white text-[10px] font-semibold rounded-full flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Mobile hamburger */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className={`md:hidden p-2 rounded-lg border transition-colors ${
                isDark ? 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800' : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
              }`}
              aria-label="Toggle menu"
              aria-expanded={isMobileMenuOpen}
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Unified User Profile Icon or Login Button based on Authentication Status */}
            {firebaseUser ? (
              <div className="relative pl-2 border-l border-slate-300 dark:border-slate-800" ref={menuRef}>
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className={`flex items-center gap-2 p-1 pr-2 rounded-full border transition-colors cursor-pointer ${
                    isDark ? 'bg-slate-900 hover:bg-slate-800 border-slate-800' : 'bg-white hover:bg-slate-100 border-slate-300'
                  }`}
                  title="Account Settings & Payout Gateways"
                  aria-expanded={isUserMenuOpen}
                >
                  <div className="relative">
                    <img
                      src={firebaseUser?.photoURL || currentUser.avatar || DEFAULT_LOCAL_AVATAR}
                      alt={firebaseUser?.displayName || currentUser.name}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover"
                    />
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${
                        isEmailVerified ? 'bg-emerald-500' : 'bg-amber-400'
                      }`}
                    />
                  </div>

                  <div className="hidden xl:block text-left">
                    <div className={`text-xs font-semibold leading-none ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {currentUser.name || firebaseUser?.displayName}
                    </div>
                    <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                      {lang === 'am' ? `${currentUser.rank} ${t.rankDirector}` : `${currentUser.rank} Director`}
                    </div>
                  </div>

                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                    isUserMenuOpen ? 'rotate-180' : ''
                  }`} />
                </button>

                {/* User Profile & Account Dropdown Menu */}
                {isUserMenuOpen && (
                  <div className={`absolute -right-1 sm:right-0 top-12 z-50 w-[292px] sm:w-80 p-4 rounded-xl border shadow-xl space-y-3.5 transition-all animate-in fade-in slide-in-from-top-2 duration-150 ${
                    isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
                  }`}>
                    
                    {/* User Profile Header */}
                    <div className="flex items-center gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                      <img
                        src={firebaseUser?.photoURL || currentUser.avatar || DEFAULT_LOCAL_AVATAR}
                        alt={currentUser.name}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-2xl object-cover ring-2 ring-indigo-500 shrink-0"
                      />
                      <div className="overflow-hidden flex-1">
                        <div className="font-extrabold text-sm truncate">
                          {currentUser.name || firebaseUser?.displayName}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate font-mono">
                          {authEmail || firebaseUser?.email || currentUser.email}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                            {lang === 'am' ? `${currentUser.rank} ${t.rankDirector}` : `${currentUser.rank} Director`}
                          </span>
                          {isEmailVerified ? (
                            <button
                              type="button"
                              onClick={() => { setIsUserMenuOpen(false); onOpenAccountSettings('verification'); }}
                              className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-500/10 text-emerald-500 border border-emerald-500/25 flex items-center gap-1 cursor-pointer"
                            >
                              <ShieldCheck className="w-2.5 h-2.5" />
                              <span>{lang === 'am' ? 'ኢሜይል የተረጋገጠ' : 'Email Verified'}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => { setIsUserMenuOpen(false); onOpenAccountSettings('verification'); }}
                              className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-amber-500/15 text-amber-500 border border-amber-500/30 hover:bg-amber-500/25 flex items-center gap-1 cursor-pointer"
                            >
                              <ShieldAlert className="w-2.5 h-2.5" />
                              <span>{lang === 'am' ? 'ኢሜይል አረጋግጥ' : 'Verify Email'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Registered Phone & Settlement Gateways */}
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                          {lang === 'am' ? 'ስልክ እና የባንክ አካውንቶች' : 'Phone & Bank Accounts'}
                        </span>
                        <button
                          type="button"
                          onClick={() => { setIsUserMenuOpen(false); onOpenAccountSettings('payouts'); }}
                          className="text-[11px] font-semibold text-indigo-500 hover:text-indigo-400 flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>{lang === 'am' ? 'አስተካክል' : 'Edit'}</span>
                        </button>
                      </div>

                      {/* Phone Number */}
                      <div className={`p-2.5 rounded-xl border flex items-center gap-2.5 ${
                        isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <Smartphone className="w-4 h-4 text-indigo-500 shrink-0" />
                        <div className="overflow-hidden">
                          <span className="text-[10px] text-slate-400 block font-semibold">
                            {lang === 'am' ? 'ስልክ / ቴሌብር' : 'Phone / Telebirr'}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-xs text-indigo-500 dark:text-indigo-400 block truncate">
                            {currentUser.phone || currentUser.wallet.telebirrNumber || (lang === 'am' ? 'አልተሞላም' : 'Not set')}
                          </span>
                        </div>
                      </div>

                      {/* Bank Accounts */}
                      <div className={`p-2.5 rounded-xl border flex items-center gap-2.5 ${
                        isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <Building2 className="w-4 h-4 text-indigo-500 shrink-0" />
                        <div className="overflow-hidden">
                          <span className="text-[10px] text-slate-400 block font-semibold">
                            {lang === 'am' ? 'የኢትዮጵያ ንግድ ባንክ (CBE)' : 'Commercial Bank of Ethiopia (CBE)'}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-xs text-indigo-600 dark:text-indigo-300 block truncate">
                            {currentUser.wallet.cbeAccountNumber || (lang === 'am' ? 'አልተሞላም' : 'Not set')}
                          </span>
                        </div>
                      </div>

                      <div className={`p-2.5 rounded-xl border flex items-center gap-2.5 ${
                        isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <CreditCard className="w-4 h-4 text-purple-500 shrink-0" />
                        <div className="overflow-hidden">
                          <span className="text-[10px] text-slate-400 block font-semibold">
                            {lang === 'am' ? 'አቢሲኒያ ባንክ (BOA)' : 'Bank of Abyssinia (BOA)'}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-xs text-purple-600 dark:text-purple-300 block truncate">
                            {currentUser.wallet.boaAccountNumber || (lang === 'am' ? 'አልተሞላም' : 'Not set')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => { setIsUserMenuOpen(false); onOpenAccountSettings('profile'); }}
                      className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>{lang === 'am' ? 'መገለጫ፣ ስልክ እና ባንክ አስተካክል' : 'Edit Profile, Phone & Bank Info'}</span>
                    </button>

                    {/* Referral Code Quick Share */}
                    <div className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                      isDark ? 'bg-indigo-950/40 border-indigo-500/30' : 'bg-indigo-50 border-indigo-200'
                    }`}>
                      <div className="overflow-hidden">
                        <span className="text-[10px] font-bold text-indigo-500 dark:text-indigo-400 block uppercase">
                          {lang === 'am' ? 'የእርስዎ መጋበዣ ኮድ' : 'Your Referral Code'}
                        </span>
                        <span className="font-mono font-extrabold text-xs text-indigo-700 dark:text-indigo-300">
                          {currentUser.refCode}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleCopyRefUrl}
                        className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold rounded-lg shadow transition-all flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {copiedRef ? <Check className="w-3 h-3 text-indigo-300" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedRef ? t.copied : t.copy}</span>
                      </button>
                    </div>

                    {/* Quick Shortcuts */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => { setActiveTab('dashboard'); setIsUserMenuOpen(false); }}
                        className={`p-2 rounded-xl border font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          isDark ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200' : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                        }`}
                      >
                        <LayoutDashboard className="w-3.5 h-3.5 text-indigo-400" />
                        <span>{t.navDashboard}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => { setActiveTab('wallet'); setIsUserMenuOpen(false); }}
                        className={`p-2 rounded-xl border font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          isDark ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200' : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
                        }`}
                      >
                        <Wallet className="w-3.5 h-3.5 text-indigo-400" />
                        <span>{t.navWallet}</span>
                      </button>
                    </div>

                    {/* Sign Out / Logout Option */}
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          onSignOut();
                        }}
                        className="w-full min-h-[40px] py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-500 font-extrabold text-xs flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 text-rose-500" />
                        <span>{t.signOut}</span>
                      </button>
                    </div>

                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={onOpenAuthModal}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition-colors shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">{lang === 'am' ? 'ግባ / ተመዝገብ' : 'Login / Join'}</span>
                <span className="sm:hidden">{lang === 'am' ? 'ግባ' : 'Login'}</span>
              </button>
            )}

          </div>

        </div>
      </div>
    </header>

    <nav aria-label={lang === 'am' ? 'ዋና አሰሳ' : 'Secondary navigation'} className={`hidden md:block sticky top-[65px] sm:top-[73px] z-30 transition-colors ${
      isScrolled
        ? isDark ? 'bg-slate-950/75 backdrop-blur-md border-b border-slate-800/80' : 'bg-white/80 backdrop-blur-md border-b border-slate-200'
        : 'bg-transparent'
    }`}>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-1.5 flex items-center gap-1.5 justify-center overflow-x-auto no-scrollbar">
        {currentNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? isDark
                    ? 'bg-slate-900/95 text-indigo-300 font-semibold shadow-sm border border-white/15 backdrop-blur-md'
                    : 'bg-white text-indigo-700 font-bold shadow-sm border border-slate-300 backdrop-blur-md'
                  : isDark
                    ? 'text-slate-100 bg-slate-950/60 hover:text-white hover:bg-slate-900/90 font-medium backdrop-blur-sm border border-slate-800/80'
                    : 'text-slate-900 bg-white/95 hover:text-slate-950 hover:bg-white font-semibold backdrop-blur-sm border border-slate-300/80 shadow-2xs'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? (isDark ? 'text-indigo-400' : 'text-indigo-700') : (isDark ? 'text-slate-200' : 'text-slate-800')}`} />
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span className="ml-0.5 min-w-[16px] px-1 bg-rose-500 text-white text-[10px] font-semibold rounded-full">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>

    {isMobileMenuOpen && (
      <div className={`md:hidden fixed top-16 sm:top-[72px] inset-x-0 z-30 border-b shadow-xl backdrop-blur-xl ${isDark ? 'bg-slate-950/90 border-slate-800' : 'bg-white/90 border-slate-200'}`}>
        <div className="px-4 py-3 flex flex-col gap-1">
          {/* Mobile persona switcher */}
          <div className={`sm:hidden mb-2 grid grid-cols-2 gap-1 p-1 rounded-lg ${isDark ? 'bg-slate-900' : 'bg-slate-100'}`}>
            <button
              type="button"
              onClick={() => handleSwitchMode('shopper')}
              className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs rounded-md transition-colors ${
                userMode === 'shopper'
                  ? isDark ? 'bg-slate-800 text-white font-semibold' : 'bg-white text-slate-900 font-semibold shadow-sm'
                  : 'text-slate-500 font-medium'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              {t.modeShopper}
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('partner')}
              className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs rounded-md transition-colors ${
                userMode === 'partner'
                  ? isDark ? 'bg-slate-800 text-white font-semibold' : 'bg-white text-slate-900 font-semibold shadow-sm'
                  : 'text-slate-500 font-medium'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              {t.modePartner}
            </button>
          </div>

          {currentNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { setActiveTab(item.id); setIsMobileMenuOpen(false); }}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-lg transition-colors ${
                  isActive
                    ? isDark
                      ? 'bg-indigo-500/15 text-indigo-300 font-semibold'
                      : 'bg-indigo-50 text-indigo-700 font-semibold'
                    : isDark
                      ? 'text-slate-300 hover:bg-slate-900 font-medium'
                      : 'text-slate-600 hover:bg-slate-50 font-medium'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="ml-auto min-w-[18px] px-1.5 bg-rose-500 text-white text-[10px] font-semibold rounded-full text-center">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    )}
    </>
  );
};