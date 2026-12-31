import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Navbar } from './components/Navbar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { EthiopianLegalFooterNotice } from './components/EthiopianLegalFooterNotice';
import type { AccountSettingsTab, ProfileAndPayoutUpdates } from './components/AccountSettingsModal';
import { 
  dispatchWebPushNotification, 
  playNotificationSound 
} from './utils/pushNotificationService';

import { 
  INITIAL_USER, 
  INITIAL_DOWNLINES, 
  INITIAL_PRODUCTS, 
  INITIAL_TRANSACTIONS, 
  INITIAL_PAYOUTS, 
  INITIAL_NOTIFICATIONS,
  INITIAL_CUSTOMER_ORDERS,
  INITIAL_CUSTOMER_REVIEWS,
  LOCAL_PRODUCT_IMAGE_BY_TYPE,
  DEFAULT_LOCAL_AVATAR,
  createEmptyAffiliateUser
} from './data/mockData';
import { 
  AffiliateUser, 
  ProductItem, 
  CartItem, 
  DownlineMember, 
  CommissionTransaction, 
  PayoutRecord, 
  NotificationEvent, 
  KYCData,
  UserMode,
  CustomerOrder,
  CustomerReview,
  CustomerOrderStatus,
  CheckoutSimulationResponse
} from './types';
import { Language, translations } from './utils/translations';
import { apiFetch, setAuthTokenProvider } from './utils/apiClient';
import { IS_STATIC_DEMO } from './utils/staticDemo';
import { copyText } from './utils/clipboard';
import { readStoredArray, sanitizeSafeMediaUrl, createUniqueId } from './utils/guards';
import { isStoredOrder, mergeSavedProfile } from './utils/savedProfile';
import { isStoredProduct, readLocalListings, saveLocalListing } from './utils/localListings';
import { priceBackedListingFields, withPriceBackedClaims } from './utils/listingClaims';
import { clearPersonalStorage } from './utils/signOutCleanup';
import { applyHeadMeta } from './utils/headMeta';
import { tabMeta } from './utils/seo';
import { ViewSkeleton, toViewSkeletonVariant } from './components/ViewSkeleton';

// Firebase Auth & Firestore imports (type-only to keep Firebase strictly async-loaded)
import type { FirebaseUser } from './firebase';

const PushNotificationDrawer = React.lazy(() =>
  import('./components/PushNotificationDrawer').then(module => ({ default: module.PushNotificationDrawer }))
);
const AdvancedAddOfferingModal = React.lazy(() =>
  import('./components/AdvancedAddOfferingModal').then(module => ({ default: module.AdvancedAddOfferingModal }))
);
const KYCVerificationModal = React.lazy(() =>
  import('./components/KYCVerificationModal').then(module => ({ default: module.KYCVerificationModal }))
);
const FloatingPushBanner = React.lazy(() =>
  import('./components/FloatingPushBanner').then(module => ({ default: module.FloatingPushBanner }))
);
const AccountSettingsModal = React.lazy(() =>
  import('./components/AccountSettingsModal').then(module => ({ default: module.AccountSettingsModal }))
);
const AuthModal = React.lazy(() =>
  import('./components/AuthModal').then(module => ({ default: module.AuthModal }))
);
const MarketplaceView = React.lazy(() =>
  import('./components/MarketplaceView').then(module => ({ default: module.MarketplaceView }))
);
const DashboardOverview = React.lazy(() =>
  import('./components/DashboardOverview').then(module => ({ default: module.DashboardOverview }))
);
const NetworkTreeViewer = React.lazy(() =>
  import('./components/NetworkTreeViewer').then(module => ({ default: module.NetworkTreeViewer }))
);
const LeadCRMView = React.lazy(() =>
  import('./components/LeadCRMView').then(module => ({ default: module.LeadCRMView }))
);
const WalletPayoutsView = React.lazy(() =>
  import('./components/WalletPayoutsView').then(module => ({ default: module.WalletPayoutsView }))
);
const RankProgressionView = React.lazy(() =>
  import('./components/RankProgressionView').then(module => ({ default: module.RankProgressionView }))
);
const ComplianceAuditView = React.lazy(() =>
  import('./components/ComplianceAuditView').then(module => ({ default: module.ComplianceAuditView }))
);
const CustomerOrderTrackingView = React.lazy(() =>
  import('./components/CustomerOrderTrackingView').then(module => ({ default: module.CustomerOrderTrackingView }))
);
const CustomerDeliveryHubView = React.lazy(() =>
  import('./components/CustomerDeliveryHubView').then(module => ({ default: module.CustomerDeliveryHubView }))
);
const CustomerReviewsView = React.lazy(() =>
  import('./components/CustomerReviewsView').then(module => ({ default: module.CustomerReviewsView }))
);
const CustomerWishlistView = React.lazy(() =>
  import('./components/CustomerWishlistView').then(module => ({ default: module.CustomerWishlistView }))
);

type PayoutSimulationResponse = {
  success: true;
  simulated: true;
  payoutId: string;
  timestamp: string;
  gateway: PayoutRecord['gateway'];
  amount: number;
  destination: string;
  status: 'simulated';
  txHash: string;
  auditDigest: string;
};

function isCheckoutSimulationResponse(value: unknown): value is CheckoutSimulationResponse {
  if (typeof value !== 'object' || value === null) return false;
  const response = value as Record<string, unknown>;
  const commissions = response.commissionsDistributed;
  return response.success === true &&
    response.simulated === true &&
    typeof response.orderId === 'string' &&
    typeof response.totalAmount === 'number' &&
    typeof response.totalPV === 'number' &&
    typeof response.txHash === 'string' &&
    typeof commissions === 'object' &&
    commissions !== null &&
    typeof (commissions as Record<string, unknown>).directAffiliate === 'number';
}

function isPayoutSimulationResponse(value: unknown): value is PayoutSimulationResponse {
  if (typeof value !== 'object' || value === null) return false;
  const response = value as Record<string, unknown>;

  return response.success === true &&
    response.simulated === true &&
    typeof response.payoutId === 'string' &&
    typeof response.timestamp === 'string' &&
    typeof response.gateway === 'string' &&
    ['telebirr', 'ebirr', 'cbe_birr', 'cbe_bank', 'boa_bank', 'awash_bank', 'chapa'].includes(response.gateway) &&
    typeof response.amount === 'number' &&
    typeof response.destination === 'string' &&
    response.status === 'simulated' &&
    typeof response.txHash === 'string' &&
    typeof response.auditDigest === 'string';
}

const TAB_LABEL_KEYS: Record<string, keyof typeof translations.en> = {
  tracking: 'navTrackOrder', delivery: 'navDelivery', reviews: 'navReviews', wishlist: 'navWishlist',
  network: 'navNetwork', leads: 'navLeads', dashboard: 'navDashboard', wallet: 'navWallet',
  ranks: 'navRanks', compliance: 'navCompliance',
};

const SHOPPER_TABS = ['marketplace', 'tracking', 'delivery', 'reviews', 'wishlist'] as const;
const PARTNER_TABS = ['network', 'leads', 'dashboard', 'wallet', 'ranks', 'compliance'] as const;
const ALL_TABS = new Set<string>([...SHOPPER_TABS, ...PARTNER_TABS]);
const PARTNER_TAB_SET = new Set<string>(PARTNER_TABS);

function readTabFromHash(): string {
  if (typeof window === 'undefined') return 'marketplace';
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  return ALL_TABS.has(raw) ? raw : 'marketplace';
}

type DemoWallet = Pick<AffiliateUser, 'personalVolumePV' | 'groupVolumeGV'> & {
  availableCash: number;
  lifetimeEarned: number;
  taxWithheldYTD: number;
};

const demoWalletKey = (userId: string) => `nexus_demo_wallet_${userId}`;

function readDemoWallet(userId: string): DemoWallet | null {
  try {
    const raw = localStorage.getItem(demoWalletKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
    return {
      availableCash: num(parsed.availableCash),
      lifetimeEarned: num(parsed.lifetimeEarned),
      taxWithheldYTD: num(parsed.taxWithheldYTD),
      personalVolumePV: num(parsed.personalVolumePV),
      groupVolumeGV: num(parsed.groupVolumeGV),
    };
  } catch {
    return null;
  }
}

/** Overlay this device's demo balances onto a user (balances are never stored in Firestore). */
function withDemoWallet(user: AffiliateUser): AffiliateUser {
  const saved = readDemoWallet(user.id);
  if (!saved) return user;
  return {
    ...user,
    personalVolumePV: saved.personalVolumePV,
    groupVolumeGV: saved.groupVolumeGV,
    wallet: {
      ...user.wallet,
      availableCash: saved.availableCash,
      lifetimeEarned: saved.lifetimeEarned,
      taxWithheldYTD: saved.taxWithheldYTD,
    },
  };
}

export default function App() {
  // The active view is mirrored in the URL hash so refresh, deep links and the back button work.
  const [activeTab, setActiveTabState] = useState<string>(readTabFromHash);

  const setActiveTab = useCallback((tab: string) => {
    const next = ALL_TABS.has(tab) ? tab : 'marketplace';
    setActiveTabState(next);
    if (window.location.hash !== `#${next}`) {
      window.history.pushState(null, '', `#${next}`);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onHashChange = () => setActiveTabState(readTabFromHash());
    window.addEventListener('popstate', onHashChange);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('popstate', onHashChange);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);
  // Light by default, then whatever the user last chose.
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const savedTheme = localStorage.getItem('nexus_theme');
      if (savedTheme === 'dark') return 'dark';
    } catch (e) {}
    return 'light';
  });
  // Language state (English / Amharic)
  const [lang, setLang] = useState<Language>(() => {
    // A shared link's ?lang=am / ?lang=en wins, so each language has its own address.
    const linkLanguage = new URLSearchParams(window.location.search).get('lang');
    if (linkLanguage === 'en' || linkLanguage === 'am') return linkLanguage;
    try {
      const savedLanguage = localStorage.getItem('nexus_language');
      if (savedLanguage === 'en' || savedLanguage === 'am') return savedLanguage;
    } catch (e) {}
    return 'en';
  });

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [syncedFirestoreUserId, setSyncedFirestoreUserId] = useState<string | null>(null);

  const sanitizeLocalImg = (url: string | undefined, fallback: string) =>
    sanitizeSafeMediaUrl(url, fallback);

  const VALID_ET_PAYOUT_METHODS = new Set(['telebirr', 'ebirr', 'cbe_birr', 'cbe_bank', 'boa_bank', 'awash_bank', 'chapa']);

  const [currentUser, setCurrentUser] = useState<AffiliateUser>(() => {
    try {
      const savedUser = localStorage.getItem('nexus_user_profile');
      if (savedUser) {
        const profile = mergeSavedProfile(INITIAL_USER, JSON.parse(savedUser));
        // The guest demo profile always uses the built-in demo id.
        profile.id = INITIAL_USER.id;
        profile.avatar = sanitizeLocalImg(profile.avatar, INITIAL_USER.avatar || DEFAULT_LOCAL_AVATAR);
        if (!VALID_ET_PAYOUT_METHODS.has(profile.wallet.defaultPayoutMethod)) {
          profile.wallet.defaultPayoutMethod = INITIAL_USER.wallet.defaultPayoutMethod;
        }
        return withDemoWallet(profile);
      }
    } catch (e) {}
    return withDemoWallet(INITIAL_USER);
  });
  const [downlines] = useState<DownlineMember[]>(INITIAL_DOWNLINES);

  // Account whose data is on screen (null for the guest demo).
  const loadedUidRef = useRef<string | null>(null);
  // Account shown with placeholder zeros because its profile couldn't load; never saved as its balance.
  const placeholderUidRef = useRef<string | null>(null);

  // Persist demo balances per account on this device.
  useEffect(() => {
    if (placeholderUidRef.current === currentUser.id) return;
    const snapshot: DemoWallet = {
      availableCash: currentUser.wallet.availableCash,
      lifetimeEarned: currentUser.wallet.lifetimeEarned,
      taxWithheldYTD: currentUser.wallet.taxWithheldYTD || 0,
      personalVolumePV: currentUser.personalVolumePV,
      groupVolumeGV: currentUser.groupVolumeGV,
    };
    try {
      localStorage.setItem(demoWalletKey(currentUser.id), JSON.stringify(snapshot));
    } catch {
      // Storage may be full or blocked; balances then last for this session only.
    }
  }, [
    currentUser.id,
    currentUser.wallet.availableCash,
    currentUser.wallet.lifetimeEarned,
    currentUser.wallet.taxWithheldYTD,
    currentUser.personalVolumePV,
    currentUser.groupVolumeGV,
  ]);
  const [products, setProducts] = useState<ProductItem[]>(() => [
    ...readLocalListings(p => LOCAL_PRODUCT_IMAGE_BY_TYPE[p.productType] || LOCAL_PRODUCT_IMAGE_BY_TYPE.physical),
    ...INITIAL_PRODUCTS,
  ]);
  const [transactions, setTransactions] = useState<CommissionTransaction[]>(INITIAL_TRANSACTIONS);
  const [payouts, setPayouts] = useState<PayoutRecord[]>(INITIAL_PAYOUTS);
  const [notifications, setNotifications] = useState<NotificationEvent[]>(INITIAL_NOTIFICATIONS);
  const [cartItems, setCart] = useState<CartItem[]>(() => readStoredArray<CartItem>('nexus_cart', [], item => {
    const i = item as Partial<CartItem> | null;
    return Boolean(i) && typeof i === 'object' && isStoredProduct(i!.product) &&
      Number.isSafeInteger(i!.quantity) && i!.quantity! > 0 && i!.quantity! <= 1000;
  }));
  // Always show the listing's current details: a saved cart may be older than a price change.
  const cart = useMemo(
    () => cartItems.map(item => ({ ...item, product: products.find(p => p.id === item.product.id) ?? item.product })),
    [cartItems, products]
  );
  useEffect(() => {
    try {
      localStorage.setItem('nexus_cart', JSON.stringify(cartItems.map(item => ({
        ...item,
        // Uploaded photos are too large to keep twice; the listing itself has them.
        product: {
          ...item.product,
          imageUrl: item.product.imageUrl?.startsWith('data:') ? '' : item.product.imageUrl,
          images: undefined,
        },
      }))));
    } catch {
      // Storage may be full or blocked; the cart then lasts for this visit only.
    }
  }, [cartItems]);

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isAddOfferingModalOpen, setIsAddOfferingModalOpen] = useState(false);
  const [isKYCModalOpen, setIsKYCModalOpen] = useState(false);
  const [isAccountSettingsOpen, setIsAccountSettingsOpen] = useState(false);
  const [accountSettingsTab, setAccountSettingsTab] = useState<AccountSettingsTab>('profile');
  const [copiedRef, setCopiedRef] = useState(false);

  // Customer-Wise Persona Mode State (Defaulting to clean Shopper Mode)
  const [userMode, setUserMode] = useState<UserMode>(() => {
    try {
      const saved = localStorage.getItem('nexus_user_mode');
      if (saved === 'shopper' || saved === 'partner') return saved;
    } catch (e) {}
    return 'shopper';
  });

  const changeUserMode = useCallback((mode: UserMode) => {
    setUserMode(mode);
    try { localStorage.setItem('nexus_user_mode', mode); } catch (e) {}
  }, []);

  // Keep the persona in sync with the open view: partner-only tabs switch to partner mode,
  // so the visible navigation always matches the page being shown.
  useEffect(() => {
    if (PARTNER_TAB_SET.has(activeTab) && userMode !== 'partner') {
      changeUserMode('partner');
    }
  }, [activeTab, userMode, changeUserMode]);

  const [customerOrders, setCustomerOrders] = useState<CustomerOrder[]>(() => {
    const stored = readStoredArray<CustomerOrder>('nexus_customer_orders', INITIAL_CUSTOMER_ORDERS, isStoredOrder);
    return stored.map(order => ({
      ...order,
      items: Array.isArray(order.items)
        ? order.items.map(item => ({
            ...item,
            imageUrl: sanitizeLocalImg(
              item.imageUrl,
              LOCAL_PRODUCT_IMAGE_BY_TYPE[item.productType] || LOCAL_PRODUCT_IMAGE_BY_TYPE.physical
            ),
          }))
        : [],
    }));
  });
  const [customerReviews, setCustomerReviews] = useState<CustomerReview[]>(() => readStoredArray<CustomerReview>(
    'nexus_customer_reviews',
    INITIAL_CUSTOMER_REVIEWS,
    (item) => {
      const r = item as Partial<CustomerReview> | null;
      return Boolean(r) && typeof r === 'object' &&
        typeof r!.id === 'string' && typeof r!.productId === 'string' && typeof r!.productName === 'string' &&
        typeof r!.customerName === 'string' && typeof r!.comment === 'string' && typeof r!.date === 'string' &&
        typeof r!.location === 'string' && typeof r!.rating === 'number' && Number.isFinite(r!.rating);
    }
  ));
  const [wishlist, setWishlist] = useState<string[]>(() => readStoredArray<string>('nexus_customer_wishlist', [], (item) => typeof item === 'string'));

  // Current real-time floating push alert toast
  const [currentPushNotification, setCurrentPushNotification] = useState<NotificationEvent | null>(null);
  const [trackedOrderId, setTrackedOrderId] = useState<string | undefined>(undefined);
  const [simLeadIndex, setSimLeadIndex] = useState<number>(0);

  const handleToggleWishlist = (productId: string) => {
    setWishlist(prev => {
      const next = prev.includes(productId) ? prev.filter(id => id !== productId) : [...prev, productId];
      try { localStorage.setItem('nexus_customer_wishlist', JSON.stringify(next)); } catch (e) {}
      return next;
    });
  };

  const handleOrderCreated = (order: CustomerOrder) => {
    // Checked here, not inside the updater: React may run that after this function has finished.
    if (customerOrders.some(o => o.id === order.id)) return;
    setCustomerOrders(prev => {
      if (prev.some(o => o.id === order.id)) {
        return prev;
      }
      const next = [order, ...prev];
      try { localStorage.setItem('nexus_customer_orders', JSON.stringify(next)); } catch (e) {}
      return next;
    });

    // Real-time Push Notification & Web Audio Chime
    const newNotif: NotificationEvent = {
      id: createUniqueId('notif'),
      timestamp: 'Just now',
      type: 'order_status',
      title: lang === 'am' ? `🎉 አዲስ ትዕዛዝ: #${order.id.replace('ORD-', '')}` : `🎉 Order Placed: #${order.id.replace('ORD-', '')}`,
      message: lang === 'am'
        ? `የ${order.items.length} እቃ የሙከራ ትዕዛዝ (${order.totalETB.toLocaleString()} ብር) ወደ ${order.deliverySubcity || order.deliveryCity}። ምንም ክፍያ አልተፈጸመም።`
        : `Demo order for ${order.items.length} item(s) (Br ${order.totalETB.toLocaleString()}) to ${order.deliverySubcity || order.deliveryCity}. No payment was processed.`,
      read: false
    };

    setNotifications(prev => [newNotif, ...prev]);
    setCurrentPushNotification(newNotif);
    playNotificationSound('delivery');
    dispatchWebPushNotification({
      title: newNotif.title,
      body: newNotif.message,
    });
  };

  const handleUpdateOrder = (updatedOrder: CustomerOrder) => {
    setCustomerOrders(prev => {
      const next = prev.map(o => o.id === updatedOrder.id ? updatedOrder : o);
      try { localStorage.setItem('nexus_customer_orders', JSON.stringify(next)); } catch (e) {}
      return next;
    });
    handleUpdateOrderStatus(updatedOrder.id, updatedOrder.status, true);
  };

  const handleUpdateOrderStatus = (orderId: string, newStatus: CustomerOrderStatus, skipStateUpdate = false) => {
    if (!skipStateUpdate) {
      setCustomerOrders(prev => {
        const next = prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o);
        try { localStorage.setItem('nexus_customer_orders', JSON.stringify(next)); } catch (e) {}
        return next;
      });
    }

    const statusLabels: Record<CustomerOrderStatus, { en: string; am: string }> = {
      confirmed: { en: 'Demo order created', am: 'የሙከራ ትዕዛዝ ተፈጥሯል' },
      processing: { en: 'Sample processing status', am: 'የሙከራ ሂደት ሁኔታ' },
      dispatched: { en: 'Dispatched to Addis Moto Courier', am: 'ለመላኪያ ተሰጥቷል' },
      out_for_delivery: { en: '🛵 Out for Delivery to Your Gate', am: '🛵 በማድረስ ላይ ነው' },
      delivered: { en: '✅ Successfully Delivered & Completed', am: '✅ ደርሷል (ተጠናቋል)' },
      accepted: { en: '✅ Buyer Confirmed Acceptance', am: '✅ ደንበኛው መረከቡን አረጋግጧል' },
      disputed: { en: '⚠️ Dispute Opened (Under Review)', am: '⚠️ ቅሬታ ተከፍቷል' },
      refunded: { en: '↩️ Refunded (Demo)', am: '↩️ ተመላሽ ተደርጓል (ሙከራ)' }
    };

    const label = statusLabels[newStatus] || { en: newStatus, am: newStatus };

    const newNotif: NotificationEvent = {
      id: createUniqueId('notif'),
      timestamp: 'Just now',
      type: 'order_status',
      title: lang === 'am' ? `📦 ትዕዛዝ #${orderId.replace('ORD-', '')}: ${label.am}` : `📦 Order #${orderId.replace('ORD-', '')}: ${label.en}`,
      message: lang === 'am' 
        ? `የትዕዛዝዎ ሁኔታ ወደ "${label.am}" ተቀይሯል። የማድረሻ ጊዜና መልእክተኛው ተዘምነዋል።` 
        : `Order status updated to "${label.en}". Dispatch rider ETA and live tracking synchronized.`,
      read: false
    };

    setNotifications(prev => [newNotif, ...prev]);
    setCurrentPushNotification(newNotif);
    playNotificationSound('delivery');
    dispatchWebPushNotification({
      title: newNotif.title,
      body: newNotif.message,
    });
  };

  const handleAddReview = (review: CustomerReview) => {
    setCustomerReviews(prev => {
      const next = [review, ...prev];
      try { localStorage.setItem('nexus_customer_reviews', JSON.stringify(next)); } catch (e) {}
      return next;
    });
  };

  const isDark = theme === 'dark';
  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
    try { localStorage.setItem('nexus_theme', theme); } catch (e) {}
  }, [theme]);

  const toggleLanguage = () => {
    setLang(prev => prev === 'en' ? 'am' : 'en');
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('nexus_language', lang);
    } catch (e) {}
    const url = new URL(window.location.href);
    if (lang === 'am') url.searchParams.set('lang', 'am');
    else url.searchParams.delete('lang');
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
  }, [lang]);

  // Title, description and robots for every view but the shop, whose page MarketplaceView describes.
  useEffect(() => {
    if (activeTab === 'marketplace') return;
    const label = translations[lang][TAB_LABEL_KEYS[activeTab] ?? 'navMarketplace'];
    applyHeadMeta(tabMeta(activeTab, label, lang));
  }, [activeTab, lang]);

  const handleCompleteKYC = (data: KYCData) => {
    const safeKycData: KYCData = {
      fullName: data.fullName,
      idType: data.idType,
      idNumber: data.idNumber,
      taxIdOrTin: data.taxIdOrTin,
      faydaFinNumber: data.faydaFinNumber,
      country: data.country,
      residentialAddress: data.residentialAddress,
      businessLicenseNumber: data.businessLicenseNumber,
      submittedAt: data.submittedAt || new Date().toISOString(),
      complianceTier: data.complianceTier,
      dateOfBirth: data.dateOfBirth,
      complianceDigest: data.complianceDigest,
    };

    setCurrentUser(prev => ({
      ...prev,
      kycStatus: 'pending_submission',
      canSell: false,
      canWithdraw: false,
      kycData: safeKycData,
    }));

    try {
      const savedProfile = JSON.parse(localStorage.getItem('nexus_user_profile') || '{}');
      localStorage.setItem('nexus_user_profile', JSON.stringify({
        ...savedProfile,
        kycStatus: 'pending_submission',
        canSell: false,
        canWithdraw: false,
        kycData: safeKycData,
      }));
    } catch (error) {
      console.warn('Unable to persist the safe KYC profile locally.', error);
    }

    // Add confirmation notification
    const newNotif: NotificationEvent = {
      id: createUniqueId('notif'),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type: 'commission_earned',
      title: 'Demo identity details saved',
      message: `Identity details for ${data.fullName} were saved in this demo profile. No identity verification or payout service is connected.`,
      read: false
    };
    setNotifications(prev => [newNotif, ...prev]);
  };

  const handleRegisterCustomUser = (name: string, email: string, _sponsorCode: string) => {
    setCurrentUser(prev => ({
      ...prev,
      name,
      email,
      // Keep the referral code the account sync assigned (the one stored in Firestore); a code
      // made from the name didn't match it and could contain spaces or symbols.
      faydaPhotoUrl: undefined,
      hasSubmittedTinAndFayda: false,
      nonCompliancePenaltyActive: false,
      kycStatus: 'unverified',
      kycData: undefined,
      wallet: {
        ...prev.wallet,
        tinNumber: undefined,
      }
    }));

    try {
      localStorage.setItem('nexus_user_profile', JSON.stringify({
        name,
        email,
        kycStatus: 'unverified',
        hasSubmittedTinAndFayda: false,
        nonCompliancePenaltyActive: false
      }));
    } catch (error) {
      console.warn('Unable to persist the demo profile locally.', error);
    }

    const notif: NotificationEvent = {
      id: createUniqueId('notif'),
      timestamp: 'Just now',
      type: 'commission_earned',
      title: 'Demo profile updated',
      message: 'No identity or payout details were collected. Verification and payout services are not connected in this demo.',
      read: false
    };
    setNotifications(prev => [notif, ...prev]);
    // Redirect to main P2P marketplace page upon registration
    setActiveTab('marketplace');
  };

  // What one signed-in person did on this device; cleared when they sign out (here or in another
  // tab), so the next person on a shared phone sees none of it: payout notices carry account numbers.
  const resetPersonalState = useCallback(() => {
    loadedUidRef.current = null;
    placeholderUidRef.current = null;
    setFirebaseUser(null);
    setIsEmailVerified(false);
    setAuthEmail(null);
    setSyncedFirestoreUserId(null);
    setCurrentUser(withDemoWallet(INITIAL_USER));
    setCart([]);
    setTransactions(INITIAL_TRANSACTIONS);
    setPayouts(INITIAL_PAYOUTS);
    setCustomerOrders(INITIAL_CUSTOMER_ORDERS);
    setCustomerReviews(INITIAL_CUSTOMER_REVIEWS);
    setWishlist([]);
    setNotifications(INITIAL_NOTIFICATIONS);
    setCurrentPushNotification(null);
    setTrackedOrderId(undefined);
    clearPersonalStorage(localStorage);
  }, []);

  const syncFirebaseUserProfile = useCallback(async (user: FirebaseUser | null, isCancelled?: () => boolean) => {
    setFirebaseUser(user);
    setIsEmailVerified(Boolean(user?.emailVerified));
    setAuthEmail(user?.email ?? null);

    if (!user) {
      // Signed out somewhere else (another tab, or the session ended): don't keep their account on screen.
      if (loadedUidRef.current || placeholderUidRef.current) {
        resetPersonalState();
        return;
      }
      loadedUidRef.current = null;
      placeholderUidRef.current = null;
      setSyncedFirestoreUserId(null);
      return;
    }

    const [firebase, firestore] = await Promise.all([
      import('./firebase'),
      import('firebase/firestore')
    ]);
    // Also stale once this member signs out or another signs in, so a slow reply can't bring them back.
    const isStale = () => Boolean(isCancelled?.()) || firebase.auth.currentUser?.uid !== user.uid;
    if (isStale()) return;

    const userDocRef = firestore.doc(firebase.db, 'users', user.uid);
    try {
      // After verifying by email link the SDK knows, but the cached ID token (which the Firestore
      // rules read) can say "unverified" for up to an hour and get every write rejected.
      if (user.emailVerified) {
        const { claims } = await user.getIdTokenResult();
        if (claims.email_verified !== true) await user.getIdToken(true);
        if (isStale()) return;
      }
      const userSnap = await firestore.getDoc(userDocRef);
      const transactionSnap = await firestore.getDocs(firestore.collection(firebase.db, 'users', user.uid, 'transactions'));
      const payoutSnap = await firestore.getDocs(firestore.collection(firebase.db, 'users', user.uid, 'payouts'));

      if (isStale()) return;

      const byNewest = (a: { timestamp: string }, b: { timestamp: string }) =>
        String(b.timestamp).localeCompare(String(a.timestamp));
      const loadedTransactions = transactionSnap.docs
        .map(docSnap => docSnap.data() as CommissionTransaction)
        .sort(byNewest);
      const loadedPayouts = payoutSnap.docs
        .map(docSnap => docSnap.data() as PayoutRecord)
        .sort(byNewest);
      // A new member's empty history replaces the demo one; a refresh keeps this visit's own entries.
      const isRefresh = loadedUidRef.current === user.uid;
      if (!isRefresh || !transactionSnap.empty) setTransactions(loadedTransactions);
      if (!isRefresh || !payoutSnap.empty) setPayouts(loadedPayouts);
      loadedUidRef.current = user.uid;
      placeholderUidRef.current = null;

      if (userSnap.exists()) {
        const data = userSnap.data();
        if (user.emailVerified && user.email && data.email && data.email !== user.email) {
          try {
            await firestore.setDoc(
              userDocRef,
              { email: user.email.slice(0, 200), updatedAt: firestore.serverTimestamp() },
              { merge: true }
            );
          } catch (syncErr) {
            firebase.handleFirestoreError(syncErr, firebase.OperationType.UPDATE, `users/${user.uid}`);
          }
          if (isStale()) return;
        }

        const baseUser = createEmptyAffiliateUser(user);
        const payoutMethod =
          typeof data.defaultPayoutMethod === 'string' &&
          ['telebirr', 'ebirr', 'cbe_birr', 'cbe_bank', 'boa_bank', 'awash_bank', 'chapa'].includes(data.defaultPayoutMethod)
            ? (data.defaultPayoutMethod as AffiliateUser['wallet']['defaultPayoutMethod'])
            : baseUser.wallet.defaultPayoutMethod;

        setCurrentUser(withDemoWallet({
          ...baseUser,
          id: user.uid,
          name: user.displayName || data.name || baseUser.name,
          email: user.email || data.email || baseUser.email,
          phone: typeof data.phone === 'string' ? data.phone : baseUser.phone,
          city: typeof data.city === 'string' ? data.city : baseUser.city,
          avatar: user.photoURL || data.avatar || baseUser.avatar,
          refCode: data.refCode || baseUser.refCode,
          refUrl: data.refUrl || baseUser.refUrl,
          joinedDate: data.joinedDate || baseUser.joinedDate,
          rank: data.rank || baseUser.rank,
          sponsorName: data.sponsorName || baseUser.sponsorName,
          sponsorId: data.sponsorId || baseUser.sponsorId,
          referredByCode: data.referredByCode,
          personalVolumePV: data.personalVolumePV ?? baseUser.personalVolumePV,
          groupVolumeGV: data.groupVolumeGV ?? baseUser.groupVolumeGV,
          directReferralsCount: data.directReferralsCount ?? baseUser.directReferralsCount,
          totalNetworkCount: data.totalNetworkCount ?? baseUser.totalNetworkCount,
          kycStatus: data.kycStatus || baseUser.kycStatus,
          kycData: data.kycData,
          canSell: data.canSell ?? baseUser.canSell,
          canWithdraw: data.canWithdraw ?? baseUser.canWithdraw,
          wallet: {
            ...baseUser.wallet,
            availableCash: data.availableCash ?? baseUser.wallet.availableCash,
            escrowCash: data.escrowCash ?? baseUser.wallet.escrowCash,
            lifetimeEarned: data.lifetimeEarned ?? baseUser.wallet.lifetimeEarned,
            autoPayoutEnabled: data.autoPayoutEnabled ?? baseUser.wallet.autoPayoutEnabled,
            autoPayoutThreshold: data.autoPayoutThreshold ?? baseUser.wallet.autoPayoutThreshold,
            defaultPayoutMethod: payoutMethod,
            telebirrNumber: typeof data.telebirrNumber === 'string' ? data.telebirrNumber : '',
            ebirrNumber: typeof data.ebirrNumber === 'string' ? data.ebirrNumber : '',
            cbeAccountNumber: typeof data.cbeAccountNumber === 'string' ? data.cbeAccountNumber : '',
            boaAccountNumber: typeof data.boaAccountNumber === 'string' ? data.boaAccountNumber : '',
            awashAccountNumber: typeof data.awashAccountNumber === 'string' ? data.awashAccountNumber : '',
            taxWithholdingRate: data.taxWithholdingRate ?? baseUser.wallet.taxWithholdingRate,
            taxWithheldYTD: data.taxWithheldYTD ?? baseUser.wallet.taxWithheldYTD,
          },
        }));
        if (!isCancelled?.()) setSyncedFirestoreUserId(user.uid);
      } else if (user.emailVerified) {
        const emptyUser = createEmptyAffiliateUser(user);
        await firestore.setDoc(userDocRef, {
          id: user.uid,
          name: (emptyUser.name || 'Ter-Ter Member').slice(0, 120),
          email: (user.email || emptyUser.email).slice(0, 200),
          avatar: (user.photoURL || emptyUser.avatar || '').slice(0, 1000),
          rank: emptyUser.rank,
          personalVolumePV: 0,
          groupVolumeGV: 0,
          directReferralsCount: 0,
          totalNetworkCount: 0,
          availableCash: 0,
          escrowCash: 0,
          lifetimeEarned: 0,
          refCode: emptyUser.refCode.slice(0, 40),
          refUrl: emptyUser.refUrl.slice(0, 300),
          canSell: false,
          canWithdraw: false,
          kycStatus: 'unverified',
          updatedAt: firestore.serverTimestamp()
        });
        if (isStale()) return;
        setCurrentUser(withDemoWallet(emptyUser));
        if (!isCancelled?.()) setSyncedFirestoreUserId(user.uid);
      } else {
        setCurrentUser(withDemoWallet(createEmptyAffiliateUser(user)));
        if (!isCancelled?.()) setSyncedFirestoreUserId(null);
      }
    } catch (error) {
      firebase.handleFirestoreError(error, firebase.OperationType.GET, `users/${user.uid}`);
      // Profile couldn't load (offline, slow network): show this member an empty account rather
      // than leaving the guest demo profile (its balance, rank and team) on screen under their name.
      if (!isStale() && loadedUidRef.current !== user.uid) {
        placeholderUidRef.current = user.uid;
        setTransactions([]);
        setPayouts([]);
        setCurrentUser(withDemoWallet(createEmptyAffiliateUser(user)));
      }
    }
  }, [resetPersonalState]);

  // Firebase Auth State Listener & Firestore User Sync
  useEffect(() => {
    let cancelled = false;
    let unsubscribe = () => {};
    if (IS_STATIC_DEMO) return;

    void (async () => {
      const firebase = await import('./firebase');
      if (cancelled) return;

      setAuthTokenProvider(async () => {
        const current = firebase.auth.currentUser;
        return current ? current.getIdToken() : null;
      });

      unsubscribe = firebase.onAuthStateChanged(firebase.auth, async user => {
        await syncFirebaseUserProfile(user, () => cancelled);
      });
    })().catch(error => {
      console.error('Unable to initialize Firebase authentication.', error);
    });

    return () => {
      cancelled = true;
      setAuthTokenProvider(null);
      unsubscribe();
    };
  }, [syncFirebaseUserProfile]);

  // Listen to Firestore products collection if available
  useEffect(() => {
    let cancelled = false;
    let unsubscribe = () => {};
    if (IS_STATIC_DEMO) return;

    void (async () => {
      const [firebase, firestore] = await Promise.all([
        import('./firebase'),
        import('firebase/firestore')
      ]);
      if (cancelled) return;

      unsubscribe = firestore.onSnapshot(firestore.collection(firebase.db, 'products'), snapshot => {
        const changes = snapshot.docChanges();
        const normalizeProduct = (docId: string, raw: ProductItem): ProductItem => {
          const fallback = INITIAL_PRODUCTS.find(p => p.id === docId);
          const localImg = fallback?.imageUrl || LOCAL_PRODUCT_IMAGE_BY_TYPE[raw.productType] || LOCAL_PRODUCT_IMAGE_BY_TYPE.physical;
          const cleanImageUrl = sanitizeSafeMediaUrl(raw.imageUrl, localImg);
          const merged: ProductItem = {
            ...fallback,
            ...raw,
            id: docId,
            imageUrl: cleanImageUrl,
            images: Array.isArray(raw.images) && raw.images.length > 0
              ? raw.images.map(u => sanitizeSafeMediaUrl(u, cleanImageUrl))
              : fallback?.images,
          };
          // Seller listings: show only the PV and sale badge their price supports.
          return fallback ? merged : withPriceBackedClaims(merged);
        };
        setProducts(prev => {
          const map = new Map(prev.map(p => [p.id, p]));
          changes.forEach(change => {
            const data = change.doc.data() as ProductItem;
            if (change.type === 'removed') {
              map.delete(change.doc.id);
            } else {
              map.set(change.doc.id, normalizeProduct(change.doc.id, data));
            }
          });
          if (changes.length === 0 && !snapshot.empty) {
            snapshot.forEach(docSnap => {
              map.set(docSnap.id, normalizeProduct(docSnap.id, docSnap.data() as ProductItem));
            });
          }
          return Array.from(map.values());
        });
      }, (err) => {
        firebase.handleFirestoreError(err, firebase.OperationType.LIST, 'products');
      });

    })().catch(error => {
      console.error('Unable to initialize the product catalog listener.', error);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const handleSignInWithGoogle = async () => {
    if (IS_STATIC_DEMO) {
      throw new Error(lang === 'am'
        ? 'በዚህ ቅድመ እይታ በGoogle መግባት አይቻልም። ሁሉም ባህሪያት ያለ መግቢያ ይሰራሉ።'
        : 'Google sign-in isn’t available in this preview. Everything else works without signing in.');
    }
    try {
      const firebase = await import('./firebase');
      await firebase.signInWithPopup(firebase.auth, firebase.googleProvider);
      setActiveTab('marketplace');
    } catch (error) {
      console.error('Google Sign-in error:', error);
      throw error;
    }
  };

  const handleSignOut = async () => {
    try {
      if (!IS_STATIC_DEMO) {
        const firebase = await import('./firebase');
        await firebase.signOut(firebase.auth);
      }
    } catch (error) {
      console.error('Sign-out error:', error);
    } finally {
      resetPersonalState();
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const handleCopyRefUrl = async () => {
    const copied = await copyText(currentUser.refUrl);
    if (copied) {
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    }
  };

  // Cart operations
  const addToCart = (product: ProductItem, quantity: number = 1) => {
    setCart(prev => {
      const existing = prev.find(i => i.product.id === product.id);
      if (existing) {
        const newQty = Math.min(1000, existing.quantity + quantity);
        if (newQty <= 0) {
          return prev.filter(i => i.product.id !== product.id);
        }
        return prev.map(i => i.product.id === product.id ? { ...i, quantity: newQty } : i);
      }
      if (quantity <= 0) return prev;
      return [...prev, { product, quantity: Math.min(1000, quantity) }];
    });
    if (quantity > 0) {
      playNotificationSound('standard');
    }
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(i => i.product.id !== productId));
  };

  const clearCart = () => setCart([]);

  const handleAddNewProduct = async (newProd: ProductItem) => {
    setProducts(prev => [newProd, ...prev]);
    let isPublished = false;

    // Persist to Firestore if user is authenticated with a verified email
    if (firebaseUser && firebaseUser.emailVerified) {
      const [firebase, firestore] = await Promise.all([
        import('./firebase'),
        import('firebase/firestore')
      ]);
      try {
        const fallbackImg = LOCAL_PRODUCT_IMAGE_BY_TYPE[newProd.productType] || LOCAL_PRODUCT_IMAGE_BY_TYPE.physical;
        const safeImageUrl = sanitizeSafeMediaUrl(newProd.imageUrl, fallbackImg);
        const safeImages = Array.isArray(newProd.images)
          ? newProd.images
              .map(img => sanitizeSafeMediaUrl(img, ''))
              .filter(Boolean)
              .slice(0, 3)
          : undefined;
        const safeCity = (newProd.city || newProd.origin?.split(',')[0] || 'Addis Ababa').trim().slice(0, 100);

        const price = Math.min(10000000, Math.max(1, Number(newProd.price) || 1));
        // PV and any sale badge follow from the price; Firestore rules refuse anything else.
        const claims = priceBackedListingFields(
          price,
          newProd.originalPrice,
        );

        const rawPayload: Record<string, unknown> = {
          id: newProd.id.slice(0, 128),
          name: (newProd.name || 'Untitled Offering').trim().slice(0, 200),
          nameAm: newProd.nameAm ? newProd.nameAm.slice(0, 200) : undefined,
          productType: newProd.productType,
          category: (newProd.category || 'General Goods').slice(0, 80),
          price,
          originalPrice: claims.originalPrice,
          discountPercent: claims.discountPercent,
          isNew: typeof newProd.isNew === 'boolean' ? newProd.isNew : true,
          addedAt: (newProd.addedAt || new Date().toISOString()).slice(0, 64),
          pvPoints: claims.pvPoints,
          commissionRate: Math.min(1, Math.max(0, Number(newProd.commissionRate) || 0)),
          description: (newProd.description || '').slice(0, 5000),
          descriptionAm: newProd.descriptionAm ? newProd.descriptionAm.slice(0, 5000) : undefined,
          sellerId: firebaseUser.uid,
          sellerName: (newProd.sellerName || firebaseUser.displayName || 'Ter-Ter Partner').slice(0, 120),
          sellerAvatar:
            typeof newProd.sellerAvatar === 'string' && newProd.sellerAvatar.length > 0 && newProd.sellerAvatar.length <= 1000
              ? newProd.sellerAvatar
              : undefined,
          imageUrl: safeImageUrl,
          images: safeImages,
          inStock: Math.min(1000000, Math.max(0, Math.floor(Number(newProd.inStock) || 0))),
          // A new listing starts unrated; Firestore rules reject self-granted ratings or sales.
          rating: 0,
          reviewCount: 0,
          salesCount: 0,
          isP2P: Boolean(newProd.isP2P),
          deliveryOption: (newProd.deliveryOption || 'Addis Moto Express').slice(0, 80),
          freeDelivery: typeof newProd.freeDelivery === 'boolean' ? newProd.freeDelivery : undefined,
          isAnonymous: typeof newProd.isAnonymous === 'boolean' ? newProd.isAnonymous : undefined,
          verificationStatus: newProd.verificationStatus,
          curatorBadge: newProd.curatorBadge ? newProd.curatorBadge.slice(0, 80) : undefined,
          escrowHoldPeriodDays:
            typeof newProd.escrowHoldPeriodDays === 'number'
              ? Math.min(90, Math.max(0, newProd.escrowHoldPeriodDays))
              : undefined,
          fulfillmentType: newProd.fulfillmentType,
          safetyCertified: typeof newProd.safetyCertified === 'boolean' ? newProd.safetyCertified : undefined,
          warrantyPeriod: newProd.warrantyPeriod ? newProd.warrantyPeriod.slice(0, 120) : undefined,
          city: safeCity || undefined,
          origin: newProd.origin ? newProd.origin.slice(0, 120) : undefined,
          originAm: newProd.originAm ? newProd.originAm.slice(0, 120) : undefined,
          ethiopianMade: typeof newProd.ethiopianMade === 'boolean' ? newProd.ethiopianMade : undefined,
          eventDate: newProd.eventDate ? newProd.eventDate.slice(0, 120) : undefined,
          duration: newProd.duration ? newProd.duration.slice(0, 80) : undefined,
          seatsRemaining:
            typeof newProd.seatsRemaining === 'number' && newProd.seatsRemaining >= 0
              ? Math.min(1000000, newProd.seatsRemaining)
              : undefined,
          audioSampleTitle: newProd.audioSampleTitle ? newProd.audioSampleTitle.slice(0, 200) : undefined,
          venueLocation: newProd.venueLocation ? newProd.venueLocation.slice(0, 200) : undefined,
          createdAt: firestore.serverTimestamp(),
        };

        const sanitizedPayload = Object.fromEntries(
          Object.entries(rawPayload).filter(([, value]) => value !== undefined)
        );
        await firestore.setDoc(firestore.doc(firebase.db, 'products', newProd.id), sanitizedPayload);
        isPublished = true;
      } catch (err) {
        firebase.handleFirestoreError(err, firebase.OperationType.WRITE, `products/${newProd.id}`);
      }
    }
    if (!isPublished) saveLocalListing(newProd);

    // Notification
    const notif: NotificationEvent = {
      id: createUniqueId('notif'),
      timestamp: 'Just now',
      type: 'commission_earned',
      title: isPublished
        ? (lang === 'am' ? '📦 አዲስ ምርት ታትሟል' : '📦 New Offering Published')
        : (lang === 'am' ? '📦 ምርቱ በዚህ መሳሪያ ላይ ብቻ ተቀምጧል' : '📦 Offering saved on this device only'),
      message: !isPublished
        ? firebaseUser?.emailVerified
          ? (lang === 'am'
            ? `"${newProd.name}" መስመር ላይ አልተቀመጠም፤ ሌሎች ገዢዎች አያዩትም። እባክዎ እንደገና ይሞክሩ።`
            : `"${newProd.name}" could not be saved online, so other shoppers can't see it. Please try adding it again.`)
          : (lang === 'am'
            ? `"${newProd.name}" ለእርስዎ ብቻ ይታያል። ለሁሉም ለማተም ይግቡና ኢሜይልዎን ያረጋግጡ።`
            : `Only you can see "${newProd.name}". Sign in and verify your email to publish it for everyone.`)
        : lang === 'am'
        ? `የእርስዎ ምርት "${newProd.name}" ለሽያጭ ቀርቧል።`
        : `Your ${newProd.productType} offering "${newProd.name}" was published into the catalog for multi-tier affiliate sales.`,
      read: false
    };
    setNotifications(prev => [notif, ...prev]);
    playNotificationSound('standard');
  };

  // Automated Daily Snapshot in Firestore for Member Recovery
  useEffect(() => {
    if (
      !firebaseUser ||
      !firebaseUser.emailVerified ||
      syncedFirestoreUserId !== firebaseUser.uid ||
      currentUser.id !== firebaseUser.uid
    ) {
      return;
    }
    let cancelled = false;
    const triggerSnapshot = async () => {
      try {
        const { checkAndTriggerAutomatedDailySnapshot } = await import('./utils/snapshotService');
        if (cancelled) return;
        await checkAndTriggerAutomatedDailySnapshot(firebaseUser.uid, {
          availableCash: currentUser.wallet.availableCash,
          escrowCash: currentUser.wallet.escrowCash,
          lifetimeEarned: currentUser.wallet.lifetimeEarned,
          personalPV: currentUser.personalVolumePV,
          groupGV: currentUser.groupVolumeGV,
          directReferrals: currentUser.directReferralsCount,
          totalDownlines: currentUser.totalNetworkCount,
          taxWithheldYTD: currentUser.wallet.taxWithheldYTD || 0,
          taxRatePercent: 0,
        });
      } catch (error) {
        console.error('Unable to create the daily account snapshot.', error);
      }
    };
    void triggerSnapshot();
    return () => {
      cancelled = true;
    };
  }, [
    firebaseUser,
    syncedFirestoreUserId,
    currentUser.id,
    currentUser.wallet.availableCash,
    currentUser.wallet.escrowCash,
    currentUser.wallet.lifetimeEarned,
    currentUser.wallet.taxWithheldYTD,
    currentUser.wallet.taxWithholdingRate,
    currentUser.personalVolumePV,
    currentUser.groupVolumeGV,
    currentUser.directReferralsCount,
    currentUser.totalNetworkCount,
  ]);

  // Simulate Multi-Tier Order Checkout via authoritative server engine
  const handleSimulateCheckout = async (
    payload:
      | string
      | {
          buyerName: string;
          buyerPhone?: string;
          deliverySubcity?: string;
          deliveryAddress?: string;
          paymentGateway?: CustomerOrder['paymentGateway'];
          voucherCode?: string;
          idempotencyKey?: string;
          recommenderHandle?: string;
        }
  ): Promise<CheckoutSimulationResponse> => {
    if (cart.length === 0) {
      throw new Error('Cart is empty.');
    }

    const checkoutMeta = typeof payload === 'string' ? { buyerName: payload } : payload;
    const buyerName = checkoutMeta.buyerName || 'Yonas T.';
    const cartPV = cart.reduce((sum, i) => sum + (i.product.pvPoints * i.quantity), 0);
    const cartPayload = cart.map(item => ({
      product: {
        id: item.product.id,
        name: item.product.name,
        productType: item.product.productType,
        price: item.product.price,
        pvPoints: item.product.pvPoints,
        // Uploaded photos are inline data; a few would exceed the request limit and the server ignores them.
        imageUrl: item.product.imageUrl?.startsWith('data:') ? undefined : item.product.imageUrl,
      },
      quantity: item.quantity,
    }));

    const result = await apiFetch<CheckoutSimulationResponse>('/api/marketplace/checkout', {
      method: 'POST',
      body: JSON.stringify({
        cart: cartPayload,
        buyerName,
        buyerPhone: checkoutMeta.buyerPhone,
        deliverySubcity: checkoutMeta.deliverySubcity,
        deliveryAddress: checkoutMeta.deliveryAddress,
        paymentGateway: checkoutMeta.paymentGateway,
        voucherCode: checkoutMeta.voucherCode,
        idempotencyKey: checkoutMeta.idempotencyKey,
        recommenderHandle: checkoutMeta.recommenderHandle,
        refCode: currentUser.refCode,
        affiliateRank: currentUser.rank,
      }),
    });

    if (!isCheckoutSimulationResponse(result)) {
      throw new Error('Checkout simulation failed.');
    }

    // A replay normally means the first reply was lost, so its volume still has to be added.
    if (result.idempotentReplay && customerOrders.some(o => o.id === result.orderId)) {
      clearCart();
      return result;
    }

    // Your own purchase adds to your personal and group volume (PV/GV), but it never pays
    // you a commission: referral commissions go to the person whose link was used.
    const addedPV = typeof result.totalPV === 'number' && Number.isFinite(result.totalPV) ? result.totalPV : cartPV;
    setCurrentUser(prev => ({
      ...prev,
      personalVolumePV: prev.personalVolumePV + addedPV,
      groupVolumeGV: prev.groupVolumeGV + addedPV,
    }));

    const newNotif: NotificationEvent = {
      id: createUniqueId('notif'),
      timestamp: 'Just now',
      type: 'rank_up',
      title: lang === 'am'
        ? `📈 +${addedPV.toLocaleString()} PV ታክሏል`
        : `📈 +${addedPV.toLocaleString()} PV added`,
      message: lang === 'am'
        ? 'የራስዎ ግዢ ወደ የግል መጠንዎ (PV) ተቆጥሯል። በራስዎ ግዢ ኮሚሽን አይከፈልም።'
        : 'Your purchase counts toward your personal volume (PV). Commissions are never paid on your own purchases.',
      read: false,
    };
    setNotifications(prev => [newNotif, ...prev]);

    clearCart();
    return result;
  };

  // Simulate Payout Request
  const handleProcessPayoutRequest = async (amount: number, gateway: string, destination: string) => {
    if (!Number.isFinite(amount) || amount <= 0 || Math.round(amount * 100) > Math.round(currentUser.wallet.availableCash * 100)) {
      throw new Error('Payout amount exceeds the available demo balance.');
    }

    const data = await apiFetch<PayoutSimulationResponse>('/api/payouts/process', {
      method: 'POST',
      body: JSON.stringify({ amount, gateway, destination })
    });

    if (!isPayoutSimulationResponse(data) || Math.round(data.amount * 100) !== Math.round(amount * 100)) {
      throw new Error('Payout simulation failed.');
    }

    setCurrentUser(prev => ({
      ...prev,
      wallet: {
        ...prev.wallet,
        availableCash: Math.max(0, Number((prev.wallet.availableCash - amount).toFixed(2)))
      }
    }));

    const newPo: PayoutRecord = {
      id: data.payoutId,
      timestamp: data.timestamp,
      gateway: data.gateway,
      amount: data.amount,
      destination: data.destination,
      status: data.status,
      txHash: data.txHash,
      auditDigest: data.auditDigest
    };
    setPayouts(prev => [newPo, ...prev]);

    if (firebaseUser && firebaseUser.emailVerified) {
      try {
        const [firebase, firestore] = await Promise.all([
          import('./firebase'),
          import('firebase/firestore')
        ]);
        // Balances are demo-only and kept on this device; only the payout record is saved.
        await firestore.setDoc(firestore.doc(firebase.db, 'users', firebaseUser.uid, 'payouts', newPo.id), {
          ...newPo,
          userId: firebaseUser.uid
        });
      } catch (error) {
        console.error(`Unable to save payout for users/${firebaseUser.uid}.`, error);
      }
    }

    const amountFormatted = amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const notif: NotificationEvent = {
      id: createUniqueId('notif'),
      timestamp: 'Just now',
      type: 'payout_processed',
      title: lang === 'am' ? `✅ የክፍያ ሙከራ: Br ${amountFormatted}` : `✅ Payout Simulated: Br ${amountFormatted}`,
      message: `Demo only — no funds were transferred to ${destination} via ${gateway.toUpperCase()}. Reference: ${data.txHash}`,
      read: false,
      amount
    };
    setNotifications(prev => [notif, ...prev]);
    setCurrentPushNotification(notif);
    playNotificationSound('standard');
    dispatchWebPushNotification({
      title: notif.title,
      body: notif.message,
    });

    return data;
  };

  // Toggle Auto Payout
  const handleToggleAutoPayout = async (enabled: boolean, threshold: number) => {
    setCurrentUser(prev => ({
      ...prev,
      wallet: {
        ...prev.wallet,
        autoPayoutEnabled: enabled,
        autoPayoutThreshold: threshold
      }
    }));
    try {
      const saved = JSON.parse(localStorage.getItem('nexus_user_profile') || '{}');
      localStorage.setItem('nexus_user_profile', JSON.stringify({
        ...saved,
        wallet: { ...saved.wallet, autoPayoutEnabled: enabled, autoPayoutThreshold: threshold },
      }));
    } catch {
      // Storage full or unavailable: the choice still applies until the page is closed.
    }

    if (firebaseUser && isEmailVerified) {
      const [firebase, firestore] = await Promise.all([
        import('./firebase'),
        import('firebase/firestore')
      ]);
      try {
        await firestore.setDoc(
          firestore.doc(firebase.db, 'users', firebaseUser.uid),
          {
            autoPayoutEnabled: enabled,
            autoPayoutThreshold: threshold,
            updatedAt: firestore.serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        firebase.handleFirestoreError(err, firebase.OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    }
  };

  const openAccountSettings = (tab: AccountSettingsTab = 'profile') => {
    setAccountSettingsTab(tab);
    setIsAccountSettingsOpen(true);
  };

  const handleRefreshFirebaseUser = async (): Promise<boolean> => {
    if (IS_STATIC_DEMO) return false;
    const firebase = await import('./firebase');
    const current = firebase.auth.currentUser;
    if (!current) {
      setIsEmailVerified(false);
      setAuthEmail(null);
      return false;
    }
    await current.reload();
    await current.getIdToken(true);
    await syncFirebaseUserProfile(firebase.auth.currentUser);
    return Boolean(firebase.auth.currentUser?.emailVerified);
  };

  const handleSaveProfileAndPayouts = async (
    updates: ProfileAndPayoutUpdates
  ): Promise<{ syncedToCloud: boolean }> => {
    const sanitizedName = updates.name.trim().slice(0, 120) || currentUser.name;
    const sanitizedPhone = updates.phone.trim().slice(0, 40);
    const sanitizedCity = updates.city.trim().slice(0, 100);
    const sanitizedTelebirr = updates.telebirrNumber.trim().slice(0, 40);
    const sanitizedEbirr = updates.ebirrNumber.trim().slice(0, 40);
    const sanitizedCbe = updates.cbeAccountNumber.trim().slice(0, 64);
    const sanitizedBoa = updates.boaAccountNumber.trim().slice(0, 64);
    const sanitizedAwash = updates.awashAccountNumber.trim().slice(0, 64);

    const nextUser: AffiliateUser = {
      ...currentUser,
      name: sanitizedName,
      phone: sanitizedPhone,
      city: sanitizedCity,
      wallet: {
        ...currentUser.wallet,
        telebirrNumber: sanitizedTelebirr,
        ebirrNumber: sanitizedEbirr,
        cbeAccountNumber: sanitizedCbe,
        boaAccountNumber: sanitizedBoa,
        awashAccountNumber: sanitizedAwash,
        defaultPayoutMethod: updates.defaultPayoutMethod,
        autoPayoutEnabled: updates.autoPayoutEnabled,
        autoPayoutThreshold: updates.autoPayoutThreshold,
      },
    };

    setCurrentUser(nextUser);
    try {
      const existingStored = JSON.parse(localStorage.getItem('nexus_user_profile') || '{}');
      localStorage.setItem(
        'nexus_user_profile',
        JSON.stringify({
          ...existingStored,
          name: sanitizedName,
          phone: sanitizedPhone,
          city: sanitizedCity,
          wallet: nextUser.wallet,
        })
      );
    } catch {
      // Ignore localStorage quota failures
    }

    if (IS_STATIC_DEMO) {
      return { syncedToCloud: false };
    }

    const [firebase, authMod, firestore] = await Promise.all([
      import('./firebase'),
      import('firebase/auth'),
      import('firebase/firestore'),
    ]);

    const authUser = firebase.auth.currentUser;
    if (authUser && sanitizedName !== authUser.displayName) {
      await authMod.updateProfile(authUser, { displayName: sanitizedName });
    }

    if (!authUser || !authUser.emailVerified) {
      return { syncedToCloud: false };
    }

    const userDocRef = firestore.doc(firebase.db, 'users', authUser.uid);
    try {
      const existingDoc = await firestore.getDoc(userDocRef);
      if (!existingDoc.exists()) {
        const emptyUser = createEmptyAffiliateUser(authUser);
        await firestore.setDoc(userDocRef, {
          id: authUser.uid,
          name: sanitizedName,
          email: (authUser.email || emptyUser.email).slice(0, 200),
          phone: sanitizedPhone,
          city: sanitizedCity,
          avatar: (authUser.photoURL || emptyUser.avatar || '').slice(0, 1000),
          rank: emptyUser.rank,
          personalVolumePV: 0,
          groupVolumeGV: 0,
          directReferralsCount: 0,
          totalNetworkCount: 0,
          availableCash: 0,
          escrowCash: 0,
          lifetimeEarned: 0,
          refCode: emptyUser.refCode.slice(0, 40),
          refUrl: emptyUser.refUrl.slice(0, 300),
          telebirrNumber: sanitizedTelebirr,
          ebirrNumber: sanitizedEbirr,
          cbeAccountNumber: sanitizedCbe,
          boaAccountNumber: sanitizedBoa,
          awashAccountNumber: sanitizedAwash,
          defaultPayoutMethod: updates.defaultPayoutMethod,
          autoPayoutEnabled: updates.autoPayoutEnabled,
          autoPayoutThreshold: updates.autoPayoutThreshold,
          canSell: false,
          canWithdraw: false,
          kycStatus: 'unverified',
          updatedAt: firestore.serverTimestamp(),
        });
      } else {
        await firestore.setDoc(
          userDocRef,
          {
            name: sanitizedName,
            phone: sanitizedPhone,
            city: sanitizedCity,
            telebirrNumber: sanitizedTelebirr,
            ebirrNumber: sanitizedEbirr,
            cbeAccountNumber: sanitizedCbe,
            boaAccountNumber: sanitizedBoa,
            awashAccountNumber: sanitizedAwash,
            defaultPayoutMethod: updates.defaultPayoutMethod,
            autoPayoutEnabled: updates.autoPayoutEnabled,
            autoPayoutThreshold: updates.autoPayoutThreshold,
            updatedAt: firestore.serverTimestamp(),
          },
          { merge: true }
        );
      }
      setSyncedFirestoreUserId(authUser.uid);
      return { syncedToCloud: true };
    } catch (err) {
      firebase.handleFirestoreError(err, firebase.OperationType.WRITE, `users/${authUser.uid}`);
      throw new Error(
        lang === 'am'
          ? 'ወደ ክላውድ ማስቀመጥ አልተቻለም። እባክዎ ኢሜይልዎ መረጋገጡን ያረጋግጡ።'
          : 'Could not sync changes to cloud storage. Verify your email status and try again.'
      );
    }
  };

  // Trigger Live Simulated Lead
  const handleTriggerSimulatedLead = () => {
    const leadNames = ['Jennifer K. (LinkedIn)', 'David M. (TikTok)', 'Alex R. (WhatsApp)', 'Sarah T. (Direct)'];
    const selectedLead = leadNames[simLeadIndex % leadNames.length];
    setSimLeadIndex(prev => prev + 1);

    const notif: NotificationEvent = {
      id: createUniqueId('notif'),
      timestamp: 'Just now',
      type: 'lead_click',
      title: lang === 'am' ? '🎯 አዲስ የደንበኛ ጉብኝት' : '🎯 High Intent Inbound Lead',
      message: `${selectedLead} registered for your live mastermind lecture via ref link TER-ALEX77!`,
      read: false
    };

    setNotifications(prev => [notif, ...prev]);
    setCurrentPushNotification(notif);
    setIsNotifOpen(true);
    playNotificationSound('standard');
    dispatchWebPushNotification({
      title: notif.title,
      body: notif.message,
    });
  };

  // Trigger Simulated Downline Tier Sale
  const handleTriggerCommissionSim = () => {
    const amount = 3450;
    const notif: NotificationEvent = {
      id: createUniqueId('notif'),
      timestamp: 'Just now',
      type: 'commission_earned',
      // Clearly a simulation: no named downline and no sale, so it can't pass as a real earnings notice.
      title: lang === 'am' ? '⚡ የሙከራ ኮሚሽን: +Br 3,450.00 (Demo)' : '⚡ Demo commission: +Br 3,450.00',
      message: 'Simulated Tier 2 commission added to your demo wallet. No real sale happened and no real money was paid.',
      read: false,
      amount
    };

    // Credit wallet
    setCurrentUser(prev => ({
      ...prev,
      wallet: {
        ...prev.wallet,
        availableCash: prev.wallet.availableCash + amount,
        lifetimeEarned: prev.wallet.lifetimeEarned + amount
      }
    }));

    setNotifications(prev => [notif, ...prev]);
    setCurrentPushNotification(notif);
    setIsNotifOpen(true);
    playNotificationSound('standard');
    dispatchWebPushNotification({
      title: notif.title,
      body: notif.message,
    });
  };

  return (
    <div className="min-h-screen flex flex-col font-sans transition-colors duration-200 selection:bg-indigo-500 selection:text-white pb-24 md:pb-12 bg-[var(--app-bg)] text-[var(--app-text)]">

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-indigo-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        {lang === 'am' ? 'ወደ ዋና ይዘት ዝለል' : 'Skip to content'}
      </a>

      {/* Top Navigation Contract with Google Sign In and Amharic language toggle */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentUser={currentUser}
        setIsNotifOpen={setIsNotifOpen}
        unreadCount={unreadCount}
        copiedRef={copiedRef}
        handleCopyRefUrl={handleCopyRefUrl}
        isDark={isDark}
        toggleTheme={toggleTheme}
        lang={lang}
        toggleLanguage={toggleLanguage}
        firebaseUser={firebaseUser}
        isEmailVerified={isEmailVerified}
        authEmail={authEmail}
        onOpenAuthModal={() => setIsAuthModalOpen(true)}
        onOpenAccountSettings={openAccountSettings}
        onOpenAddOffering={() => setIsAddOfferingModalOpen(true)}
        onSignOut={handleSignOut}
        userMode={userMode}
        setUserMode={changeUserMode}
        wishlistCount={wishlist.length}
      />

      {activeTab !== 'marketplace' && (
        <div
          role="status"
          className="border-b border-slate-200 bg-slate-100/90 px-4 py-2 text-center text-[11px] font-medium leading-5 text-slate-700 dark:border-amber-400/15 dark:bg-amber-400/[0.07] dark:text-amber-200/90"
        >
          <span className="mr-1.5 inline-flex items-center rounded-full bg-amber-400/30 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-950 dark:text-amber-200">
            {lang === 'am' ? 'ማሳያ' : 'Demo'}
          </span>
          {lang === 'am'
            ? 'ትዕዛዞች፣ ኤስክሮው፣ ኮሚሽኖችና ክፍያዎች ማሳያ ብቻ ናቸው፤ እውነተኛ ገንዘብ አይንቀሳቀስም።'
            : 'Orders, escrow, commissions and payouts are simulations — no real money moves.'}
        </div>
      )}

      {/* Main Viewport Container with Desktop Widescreen Layout */}
      <main
        id="main-content"
        tabIndex={-1}
        className={
          activeTab === 'marketplace'
            ? 'w-full flex-1 focus:outline-none'
            : 'max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 pt-5 sm:pt-6 flex-1 focus:outline-none'
        }
      >
        <React.Suspense fallback={<ViewSkeleton variant={toViewSkeletonVariant(activeTab)} />}>
        
        {/* P2P Marketplace displays first as requested! */}
        {activeTab === 'marketplace' && (
          <MarketplaceView
            products={products}
            currentUser={currentUser}
            cart={cart}
            addToCart={addToCart}
            removeFromCart={removeFromCart}
            clearCart={clearCart}
            onAddNewProduct={handleAddNewProduct}
            onOpenAddOfferingModal={() => setIsAddOfferingModalOpen(true)}
            onSimulateCheckout={handleSimulateCheckout}
            isDark={isDark}
            lang={lang}
            userMode={userMode}
            wishlist={wishlist}
            onToggleWishlist={handleToggleWishlist}
            onOrderCreated={handleOrderCreated}
            onNavigateToTracking={(orderId) => {
              setTrackedOrderId(orderId);
              setActiveTab('tracking');
            }}
          />
        )}

        {/* Customer Self-Service Order Tracking Hub */}
        {activeTab === 'tracking' && (
          <CustomerOrderTrackingView
            orders={customerOrders}
            initialOrderId={trackedOrderId}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onUpdateOrder={handleUpdateOrder}
            onGoToShop={() => setActiveTab('marketplace')}
            isDark={isDark}
            lang={lang}
          />
        )}

        {/* Ethiopian Delivery Rates & Coverage Sub-cities Hub */}
        {activeTab === 'delivery' && (
          <CustomerDeliveryHubView
            onGoToShop={() => setActiveTab('marketplace')}
            isDark={isDark}
            lang={lang}
          />
        )}

        {/* Verified Customer Reviews & Community Feedback */}
        {activeTab === 'reviews' && (
          <CustomerReviewsView
            reviews={customerReviews}
            products={products}
            orders={customerOrders}
            onAddReview={handleAddReview}
            isDark={isDark}
            lang={lang}
          />
        )}

        {/* Customer Saved Favorites / Wishlist */}
        {activeTab === 'wishlist' && (
          <CustomerWishlistView
            wishlistIds={wishlist}
            products={products}
            onRemoveFromWishlist={handleToggleWishlist}
            onAddToCart={(prod) => addToCart(prod, 1)}
            onGoToShop={() => setActiveTab('marketplace')}
            isDark={isDark}
            lang={lang}
          />
        )}

        {activeTab === 'network' && (
          <NetworkTreeViewer
            currentUser={currentUser}
            downlines={downlines}
            setActiveTab={setActiveTab}
            isDark={isDark}
            lang={lang}
          />
        )}

        {activeTab === 'leads' && (
          <LeadCRMView
            isDark={isDark}
            lang={lang}
          />
        )}

        {activeTab === 'dashboard' && (
          <DashboardOverview
            currentUser={currentUser}
            downlines={downlines}
            transactions={transactions}
            products={products}
            setActiveTab={setActiveTab}
            handleCopyRefUrl={handleCopyRefUrl}
            copiedRef={copiedRef}
            handleTriggerSimulatedLead={handleTriggerSimulatedLead}
            isDark={isDark}
            lang={lang}
          />
        )}

        {activeTab === 'wallet' && (
          <WalletPayoutsView
            currentUser={currentUser}
            transactions={transactions}
            payouts={payouts}
            onProcessPayoutRequest={handleProcessPayoutRequest}
            onToggleAutoPayout={handleToggleAutoPayout}
            onOpenKYCModal={() => setIsKYCModalOpen(true)}
            onOpenAccountSettings={openAccountSettings}
            isDark={isDark}
            lang={lang}
            isSignedIn={Boolean(firebaseUser) || IS_STATIC_DEMO}
            onOpenAuthModal={() => setIsAuthModalOpen(true)}
          />
        )}

        {activeTab === 'ranks' && (
          <RankProgressionView
            currentUser={currentUser}
            isDark={isDark}
            lang={lang}
          />
        )}

        {activeTab === 'compliance' && (
          <ComplianceAuditView
            isDark={isDark}
            lang={lang}
          />
        )}
        </React.Suspense>

        {/* Ethiopian Commercial Code & P2P Multi-Tier Legal Compliance Footer Notice */}
        <div className={activeTab === 'marketplace' ? 'max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-10' : ''}>
          <EthiopianLegalFooterNotice isDark={isDark} lang={lang} />
        </div>

      </main>

      {/* Real-time Push Notification Drawer */}
      {isNotifOpen && (
        <React.Suspense fallback={null}>
          <PushNotificationDrawer
            isOpen={isNotifOpen}
            notifications={notifications}
            onClose={() => setIsNotifOpen(false)}
            onMarkAllAsRead={() => setNotifications(prev => prev.map(n => ({ ...n, read: true })))}
            onTriggerLeadSim={handleTriggerSimulatedLead}
            onTriggerCommissionSim={handleTriggerCommissionSim}
            isDark={isDark}
            lang={lang}
          />
        </React.Suspense>
      )}

      {/* Advanced Add Offering Modal */}
      {isAddOfferingModalOpen && (
        <React.Suspense fallback={null}>
          <AdvancedAddOfferingModal
            isOpen={isAddOfferingModalOpen}
            onClose={() => setIsAddOfferingModalOpen(false)}
            currentUser={currentUser}
            onAddNewProduct={handleAddNewProduct}
            onOpenKYCModal={() => setIsKYCModalOpen(true)}
            isDark={isDark}
            lang={lang}
          />
        </React.Suspense>
      )}

      {/* Mandatory KYC Identity & Merchant Compliance Modal */}
      {isKYCModalOpen && (
        <React.Suspense fallback={null}>
          <KYCVerificationModal
            isOpen={isKYCModalOpen}
            onClose={() => setIsKYCModalOpen(false)}
            currentKYCStatus={currentUser.kycStatus}
            currentKYCData={currentUser.kycData}
            onCompleteKYC={handleCompleteKYC}
            isDark={isDark}
            lang={lang}
            isSignedIn={Boolean(firebaseUser) || IS_STATIC_DEMO}
            onOpenAuthModal={() => setIsAuthModalOpen(true)}
          />
        </React.Suspense>
      )}

      {/* Authentication Login / Signup Modal */}
      {isAuthModalOpen && (
        <React.Suspense fallback={null}>
          <AuthModal
            isOpen
            onClose={() => setIsAuthModalOpen(false)}
            isDark={isDark}
            lang={lang}
            onSignInWithGoogle={handleSignInWithGoogle}
            onRegisterCustomUser={handleRegisterCustomUser}
            onOpenKYCModal={() => setIsKYCModalOpen(true)}
          />
        </React.Suspense>
      )}

      {/* Real-time Floating Push Banner */}
      {currentPushNotification && (
        <React.Suspense fallback={null}>
          <FloatingPushBanner
            notification={currentPushNotification}
            onDismiss={() => setCurrentPushNotification(null)}
            onOpenDrawer={() => setIsNotifOpen(true)}
            isDark={isDark}
            lang={lang}
          />
        </React.Suspense>
      )}

      {/* User Profile, Bank/Wallet Accounts & Email Verification Modal */}
      {isAccountSettingsOpen && (
        <React.Suspense fallback={null}>
          <AccountSettingsModal
            isOpen={isAccountSettingsOpen}
            initialTab={accountSettingsTab}
            onClose={() => setIsAccountSettingsOpen(false)}
            isDark={isDark}
            lang={lang}
            currentUser={currentUser}
            firebaseUser={firebaseUser}
            isEmailVerified={isEmailVerified}
            authEmail={authEmail}
            onSaveProfileAndPayouts={handleSaveProfileAndPayouts}
            onRefreshAuthUser={handleRefreshFirebaseUser}
            onOpenAuthModal={() => setIsAuthModalOpen(true)}
          />
        </React.Suspense>
      )}

      {/* Mobile-First Fixed Bottom Navigation Bar with Center Plus Button */}
      <MobileBottomNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenAddOffering={() => setIsAddOfferingModalOpen(true)}
        isDark={isDark}
        lang={lang}
        userMode={userMode}
      />

    </div>
  );
}


