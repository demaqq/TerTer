import React, { useEffect, useState } from 'react';
import {
  X,
  User,
  Building2,
  MailCheck,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  Send,
  Smartphone,
  MapPin,
  Save,
  LogIn,
} from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { isValidEthiopianPhone } from '../../server/phone';
import type { FirebaseUser } from '../firebase';
import { AffiliateUser } from '../types';
import { Language } from '../utils/translations';

export type AccountSettingsTab = 'profile' | 'payouts' | 'verification';

export interface ProfileAndPayoutUpdates {
  name: string;
  phone: string;
  city: string;
  telebirrNumber: string;
  ebirrNumber: string;
  cbeAccountNumber: string;
  boaAccountNumber: string;
  awashAccountNumber: string;
  defaultPayoutMethod: AffiliateUser['wallet']['defaultPayoutMethod'];
  autoPayoutEnabled: boolean;
  autoPayoutThreshold: number;
}

interface AccountSettingsModalProps {
  isOpen: boolean;
  initialTab?: AccountSettingsTab;
  onClose: () => void;
  isDark: boolean;
  lang: Language;
  currentUser: AffiliateUser;
  firebaseUser: FirebaseUser | null;
  isEmailVerified: boolean;
  authEmail: string | null;
  onSaveProfileAndPayouts: (updates: ProfileAndPayoutUpdates) => Promise<{ syncedToCloud: boolean }>;
  onRefreshAuthUser: () => Promise<boolean>;
  onOpenAuthModal: () => void;
}

const ETHIOPIAN_CITIES = [
  'Addis Ababa',
  'Adama',
  'Hawassa',
  'Bahir Dar',
  'Dire Dawa',
  'Mekelle',
  'Gondar',
  'Jimma',
];

export const AccountSettingsModal: React.FC<AccountSettingsModalProps> = ({
  isOpen,
  initialTab = 'profile',
  onClose,
  isDark,
  lang,
  currentUser,
  firebaseUser,
  isEmailVerified,
  authEmail,
  onSaveProfileAndPayouts,
  onRefreshAuthUser,
  onOpenAuthModal,
}) => {
  useEscapeKey(isOpen, onClose);
  const isAm = lang === 'am';
  const [activeTab, setActiveTab] = useState<AccountSettingsTab>(initialTab);

  const [name, setName] = useState(currentUser.name || '');
  const [phone, setPhone] = useState(currentUser.phone || currentUser.wallet.telebirrNumber || '');
  const [city, setCity] = useState(currentUser.city || 'Addis Ababa');

  const [defaultPayoutMethod, setDefaultPayoutMethod] = useState<AffiliateUser['wallet']['defaultPayoutMethod']>(
    currentUser.wallet.defaultPayoutMethod || 'telebirr'
  );
  const [telebirrNumber, setTelebirrNumber] = useState(currentUser.wallet.telebirrNumber || '');
  const [ebirrNumber, setEbirrNumber] = useState(currentUser.wallet.ebirrNumber || '');
  const [cbeAccountNumber, setCbeAccountNumber] = useState(currentUser.wallet.cbeAccountNumber || '');
  const [boaAccountNumber, setBoaAccountNumber] = useState(currentUser.wallet.boaAccountNumber || '');
  const [awashAccountNumber, setAwashAccountNumber] = useState(currentUser.wallet.awashAccountNumber || '');
  const [autoPayoutEnabled, setAutoPayoutEnabled] = useState(Boolean(currentUser.wallet.autoPayoutEnabled));
  const [autoPayoutThreshold, setAutoPayoutThreshold] = useState(currentUser.wallet.autoPayoutThreshold || 5000);

  const [newEmail, setNewEmail] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isSendingVerification, setIsSendingVerification] = useState(false);
  const [isRefreshingStatus, setIsRefreshingStatus] = useState(false);
  const [isUpdatingEmail, setIsUpdatingEmail] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'warning' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setName(currentUser.name || '');
    setPhone(currentUser.phone || currentUser.wallet.telebirrNumber || '');
    setCity(currentUser.city || 'Addis Ababa');
    setDefaultPayoutMethod(currentUser.wallet.defaultPayoutMethod || 'telebirr');
    setTelebirrNumber(currentUser.wallet.telebirrNumber || '');
    setEbirrNumber(currentUser.wallet.ebirrNumber || '');
    setCbeAccountNumber(currentUser.wallet.cbeAccountNumber || '');
    setBoaAccountNumber(currentUser.wallet.boaAccountNumber || '');
    setAwashAccountNumber(currentUser.wallet.awashAccountNumber || '');
    setAutoPayoutEnabled(Boolean(currentUser.wallet.autoPayoutEnabled));
    setAutoPayoutThreshold(currentUser.wallet.autoPayoutThreshold || 5000);
    setNewEmail('');
    setStatusBanner(null);
  }, [isOpen, initialTab, currentUser]);

  if (!isOpen) return null;

  const displayedEmail = authEmail || firebaseUser?.email || currentUser.email;

  const formatAuthFeedback = (err: unknown): string => {
    const code = typeof (err as { code?: unknown })?.code === 'string' ? (err as { code: string }).code : '';
    if (code === 'auth/too-many-requests') {
      return isAm
        ? 'ብዙ ሙከራዎች ተደርገዋል። እባክዎ ትንሽ ቆይተው እንደገና ይሞክሩ።'
        : 'Too many verification requests. Please wait a minute before trying again.';
    }
    if (code === 'auth/requires-recent-login') {
      return isAm
        ? 'ኢሜይል ለመቀየር ለደህንነት ሲባል ወጥተው እንደገና መግባት ያስፈልጋል።'
        : 'For your security, please sign out and sign back in before changing your email address.';
    }
    if (code === 'auth/invalid-email') {
      return isAm ? 'እባክዎ ትክክለኛ የኢሜይል አድራሻ ያስገቡ።' : 'Please enter a valid email address.';
    }
    if (code === 'auth/email-already-in-use') {
      return isAm ? 'ይህ ኢሜይል ቀድሞውኑ በሌላ መለያ ጥቅም ላይ ውሏል።' : 'This email address is already linked to another account.';
    }
    if (code === 'auth/operation-not-allowed') {
      return isAm
        ? 'ይህ የኢሜይል ለውጥ በፕሮጀክቱ ቅንብር አልተፈቀደም።'
        : 'Email change verification is not enabled for this auth provider.';
    }
    return err instanceof Error ? err.message : isAm ? 'ስራው አልተሳካም።' : 'Unable to complete the request.';
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setStatusBanner({
        type: 'error',
        text: isAm ? 'እባክዎ ስምዎን ያስገቡ።' : 'Display name cannot be empty.',
      });
      return;
    }
    if (![phone, telebirrNumber, ebirrNumber].every(isValidEthiopianPhone)) {
      setStatusBanner({
        type: 'error',
        text: isAm
          ? 'ትክክለኛ የኢትዮጵያ ስልክ ቁጥር ያስገቡ (ለምሳሌ +251 91 123 4567)።'
          : 'Enter a valid Ethiopian phone number (for example +251 91 123 4567).',
      });
      return;
    }

    setIsSaving(true);
    setStatusBanner(null);
    try {
      const { syncedToCloud } = await onSaveProfileAndPayouts({
        name: trimmedName,
        phone: phone.trim(),
        city: city.trim(),
        telebirrNumber: telebirrNumber.trim(),
        ebirrNumber: ebirrNumber.trim(),
        cbeAccountNumber: cbeAccountNumber.trim(),
        boaAccountNumber: boaAccountNumber.trim(),
        awashAccountNumber: awashAccountNumber.trim(),
        defaultPayoutMethod,
        autoPayoutEnabled,
        autoPayoutThreshold,
      });

      if (syncedToCloud) {
        setStatusBanner({
          type: 'success',
          text: isAm
            ? 'የመለያ፣ የስልክ እና የባንክ መረጃዎ ወደ መለያዎ ተቀምጧል።'
            : 'Profile, phone, and bank details saved and synced to your account.',
        });
      } else if (firebaseUser && !isEmailVerified) {
        setStatusBanner({
          type: 'warning',
          text: isAm
            ? 'ለጊዜው በዚህ መሳሪያ ላይ ተቀምጧል። ወደ ክላውድ ለማስቀመጥ በኢሜይል ማረጋገጫ ክፍል ኢሜይልዎን ያረጋግጡ።'
            : 'Saved locally. Verify your email in the Email Verification tab to sync edits to cloud storage.',
        });
      } else {
        setStatusBanner({
          type: 'success',
          text: isAm
            ? 'ለውጦቹ በዚህ መሳሪያ ላይ ተቀምጠዋል።'
            : 'Details updated for this session.',
        });
      }
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : isAm ? 'መረጃውን ማስቀመጥ አልተቻለም።' : 'Could not save account details.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendVerification = async () => {
    setIsSendingVerification(true);
    setStatusBanner(null);
    try {
      const [{ auth }, { sendEmailVerification }] = await Promise.all([
        import('../firebase'),
        import('firebase/auth'),
      ]);
      if (!auth.currentUser) {
        throw new Error(isAm ? 'እባክዎ መጀመሪያ ይግቡ።' : 'Please sign in first.');
      }
      await sendEmailVerification(auth.currentUser);
      setStatusBanner({
        type: 'success',
        text: isAm
          ? `የማረጋገጫ ሊንክ ወደ ${auth.currentUser.email} ተልኳል። ኢሜይልዎን ከተጫኑ በኋላ "ሁኔታን አድስ" የሚለውን ይጫኑ።`
          : `Verification link sent to ${auth.currentUser.email}. Open the link in your inbox, then click Refresh Status.`,
      });
    } catch (err) {
      setStatusBanner({ type: 'error', text: formatAuthFeedback(err) });
    } finally {
      setIsSendingVerification(false);
    }
  };

  const handleRefreshStatus = async () => {
    setIsRefreshingStatus(true);
    setStatusBanner(null);
    try {
      const verified = await onRefreshAuthUser();
      if (verified) {
        setStatusBanner({
          type: 'success',
          text: isAm
            ? 'ኢሜይልዎ ተረጋግጧል! አሁን የመለያና የባንክ መረጃዎን በቀጥታ ማስቀመጥ ይችላሉ።'
            : 'Your email is verified! Cloud syncing for your profile and bank details is now active.',
        });
      } else {
        setStatusBanner({
          type: 'warning',
          text: isAm
            ? 'ኢሜይልዎ ገና አልተረጋገጠም። እባክዎ የገቢ መልዕክትዎን (ወይም Spam) ይመልከቱ።'
            : 'Email is still pending verification. Please check your inbox or spam folder and click the link.',
        });
      }
    } catch (err) {
      setStatusBanner({ type: 'error', text: formatAuthFeedback(err) });
    } finally {
      setIsRefreshingStatus(false);
    }
  };

  const handleChangeEmailWithVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = newEmail.trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setStatusBanner({
        type: 'error',
        text: isAm ? 'እባክዎ ትክክለኛ አዲስ ኢሜይል ያስገቡ።' : 'Enter a valid new email address.',
      });
      return;
    }
    if (displayedEmail && targetEmail.toLowerCase() === displayedEmail.toLowerCase()) {
      setStatusBanner({
        type: 'warning',
        text: isAm ? 'ይህ የአሁኑ ኢሜይልዎ ነው።' : 'This matches your current email address.',
      });
      return;
    }

    setIsUpdatingEmail(true);
    setStatusBanner(null);
    try {
      const [{ auth }, { verifyBeforeUpdateEmail }] = await Promise.all([
        import('../firebase'),
        import('firebase/auth'),
      ]);
      if (!auth.currentUser) {
        throw new Error(isAm ? 'እባክዎ መጀመሪያ ይግቡ።' : 'Please sign in first.');
      }
      await verifyBeforeUpdateEmail(auth.currentUser, targetEmail);
      setNewEmail('');
      setStatusBanner({
        type: 'success',
        text: isAm
          ? `የማረጋገጫ ሊንክ ወደ ${targetEmail} ተልኳል። ሊንኩን ከተጫኑ በኋላ "ሁኔታን አድስ" የሚለውን ይጫኑ።`
          : `Verification link sent to ${targetEmail}. Your account email will update as soon as you verify that inbox, then click Refresh Status.`,
      });
    } catch (err) {
      setStatusBanner({ type: 'error', text: formatAuthFeedback(err) });
    } finally {
      setIsUpdatingEmail(false);
    }
  };

  const inputClass = `w-full min-h-[42px] border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 ${
    isDark
      ? 'bg-slate-950 border-slate-800 text-white placeholder:text-slate-600'
      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
  }`;

  return (
    <div
      role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'የመለያ ቅንብሮች' : 'Account settings'}
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-3 transition-all ${
        isDark ? 'bg-slate-950/80 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
      }`}
    >
      <div
        className={`w-full max-w-[96vw] sm:max-w-lg max-h-[88vh] rounded-t-2xl sm:rounded-2xl border flex flex-col overflow-hidden mx-auto ${
          isDark
            ? 'bg-slate-900 border-slate-800 text-white shadow-2xl shadow-indigo-950/50'
            : 'bg-white border-slate-300 text-slate-900 shadow-2xl'
        }`}
      >
        <div className="w-9 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto my-2 sm:hidden shrink-0" />

        {/* Header */}
        <div
          className={`px-4 sm:px-5 py-3.5 border-b flex items-center justify-between shrink-0 ${
            isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div>
            <h2 className="text-base sm:text-lg font-bold font-display">
              {isAm ? 'የመለያ፣ ስልክ እና ባንክ መረጃ አርትዖት' : 'Profile, Bank & Email Verification'}
            </h2>
            <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {isAm
                ? 'ስም፣ ስልክ ቁጥር፣ የባንክ ሂሳብ እና የኢሜይል ማረጋገጫ ያስተካክሉ።'
                : 'Edit your personal contact info, bank/wallet accounts, and verify your email.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              isDark
                ? 'border-slate-700 bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                : 'border-slate-300 bg-slate-100 text-slate-700 hover:text-slate-950 hover:bg-slate-200'
            }`}
            aria-label="Close settings modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Switcher */}
        <div
          className={`px-4 pt-3 pb-2 border-b shrink-0 ${
            isDark ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-slate-100'
          }`}
        >
          <div className="grid grid-cols-3 gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => { setActiveTab('profile'); setStatusBanner(null); }}
              className={`min-h-[38px] px-2.5 py-2 rounded-xl font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : isDark
                    ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                    : 'text-slate-700 hover:text-slate-950 hover:bg-white'
              }`}
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{isAm ? 'መገለጫ እና ስልክ' : 'Profile & Phone'}</span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('payouts'); setStatusBanner(null); }}
              className={`min-h-[38px] px-2.5 py-2 rounded-xl font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'payouts'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : isDark
                    ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                    : 'text-slate-700 hover:text-slate-950 hover:bg-white'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{isAm ? 'ባንክ እና ዋሌት' : 'Bank & Wallets'}</span>
            </button>

            <button
              type="button"
              onClick={() => { setActiveTab('verification'); setStatusBanner(null); }}
              className={`min-h-[38px] px-2.5 py-2 rounded-xl font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'verification'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : isDark
                    ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                    : 'text-slate-700 hover:text-slate-950 hover:bg-white'
              }`}
            >
              <MailCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{isAm ? 'ኢሜይል ማረጋገጫ' : 'Email Verify'}</span>
              {firebaseUser && !isEmailVerified && (
                <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {statusBanner && (
            <div
              className={`p-3 rounded-xl border flex items-start gap-2 text-xs font-medium ${
                statusBanner.type === 'success'
                  ? isDark
                    ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : statusBanner.type === 'warning'
                    ? isDark
                      ? 'bg-amber-950/40 border-amber-500/40 text-amber-300'
                      : 'bg-amber-50 border-amber-300 text-amber-950'
                    : isDark
                      ? 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                      : 'bg-rose-50 border-rose-300 text-rose-900'
              }`}
            >
              {statusBanner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{statusBanner.text}</span>
            </div>
          )}

          {activeTab !== 'verification' ? (
            <form onSubmit={handleSave} className="space-y-4">
              {activeTab === 'profile' && (
                <>
                  <div>
                    <label className="block font-semibold mb-1">
                      {isAm ? 'ሙሉ / የሚታይ ስም' : 'Display Name'}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={name}
                      onChange={e => setName(e.target.value)}
                      placeholder={isAm ? 'ሙሉ ስምዎን ያስገቡ' : 'Enter your full name'}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">
                      {isAm ? 'ዋና የስልክ ቁጥር' : 'Primary Phone Number'}
                    </label>
                    <div className="relative">
                      <Smartphone className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-3" />
                      <input
                        type="tel"
                        maxLength={40}
                        value={phone}
                        onChange={e => setPhone(e.target.value)}
                        placeholder="+251 9X XXX XXXX"
                        className={`${inputClass} pl-9 font-mono tabular-nums`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">
                      {isAm ? 'ከተማ / ክልል' : 'City / Region'}
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        list="terter-ethiopian-cities"
                        maxLength={100}
                        value={city}
                        onChange={e => setCity(e.target.value)}
                        placeholder="Addis Ababa"
                        className={`${inputClass} pl-9`}
                      />
                      <datalist id="terter-ethiopian-cities">
                        {ETHIOPIAN_CITIES.map(c => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </div>
                  </div>

                  <div
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                      isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <span className={`text-[10px] uppercase font-bold block ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {isAm ? 'ኢሜይል እና ማረጋገጫ' : 'Account Email & Status'}
                      </span>
                      <span className="font-mono text-xs truncate block font-semibold">{displayedEmail || 'Not signed in'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('verification')}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer transition-colors ${
                        isEmailVerified
                          ? isDark
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                          : isDark
                            ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500/25'
                            : 'bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100'
                      }`}
                    >
                      {isEmailVerified
                        ? isAm ? 'ተረጋግጧል' : 'Verified'
                        : isAm ? 'ኢሜይል አረጋግጥ' : 'Verify / Change'}
                    </button>
                  </div>
                </>
              )}

              {activeTab === 'payouts' && (
                <>
                  <div>
                    <label className="block font-semibold mb-1">
                      {isAm ? 'ነባሪ የክፍያ መቀበያ መንገድ' : 'Default Payout Method'}
                    </label>
                    <select
                      value={defaultPayoutMethod}
                      onChange={e =>
                        setDefaultPayoutMethod(e.target.value as AffiliateUser['wallet']['defaultPayoutMethod'])
                      }
                      className={inputClass}
                    >
                      <option value="telebirr">Telebirr (Ethio Telecom)</option>
                      <option value="ebirr">eBirr Mobile</option>
                      <option value="cbe_birr">CBE Birr</option>
                      <option value="cbe_bank">Commercial Bank of Ethiopia (CBE)</option>
                      <option value="boa_bank">Bank of Abyssinia (BOA / Apollo)</option>
                      <option value="awash_bank">Awash Bank</option>
                      <option value="chapa">Chapa Gateway</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">
                        {isAm ? 'የቴሌብር ስልክ ቁጥር' : 'Telebirr Mobile Number'}
                      </label>
                      <input
                        type="tel"
                        maxLength={40}
                        value={telebirrNumber}
                        onChange={e => setTelebirrNumber(e.target.value)}
                        placeholder="+251 9X XXX XXXX"
                        className={`${inputClass} font-mono tabular-nums`}
                      />
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">
                        {isAm ? 'የኢ-ብር (eBirr) ስልክ ቁጥር' : 'eBirr Mobile Number'}
                      </label>
                      <input
                        type="tel"
                        maxLength={40}
                        value={ebirrNumber}
                        onChange={e => setEbirrNumber(e.target.value)}
                        placeholder="+251 9X XXX XXXX"
                        className={`${inputClass} font-mono tabular-nums`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold mb-1">
                      {isAm ? 'የኢትዮጵያ ንግድ ባንክ ሂሳብ (CBE Account)' : 'Commercial Bank of Ethiopia (CBE) Account'}
                    </label>
                    <input
                      type="text"
                      maxLength={64}
                      value={cbeAccountNumber}
                      onChange={e => setCbeAccountNumber(e.target.value)}
                      placeholder="1000XXXXXXXXX"
                      className={`${inputClass} font-mono tabular-nums`}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">
                        {isAm ? 'አቢሲኒያ ባንክ (BOA Account)' : 'Bank of Abyssinia (BOA) Account'}
                      </label>
                      <input
                        type="text"
                        maxLength={64}
                        value={boaAccountNumber}
                        onChange={e => setBoaAccountNumber(e.target.value)}
                        placeholder="BOA 10-digit account"
                        className={`${inputClass} font-mono tabular-nums`}
                      />
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">
                        {isAm ? 'አዋሽ ባንክ (Awash Bank)' : 'Awash Bank Account'}
                      </label>
                      <input
                        type="text"
                        maxLength={64}
                        value={awashAccountNumber}
                        onChange={e => setAwashAccountNumber(e.target.value)}
                        placeholder="Awash account number"
                        className={`${inputClass} font-mono tabular-nums`}
                      />
                    </div>
                  </div>

                  <div
                    className={`p-3 rounded-xl border grid grid-cols-1 sm:grid-cols-2 gap-3 items-center ${
                      isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'
                    }`}
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer font-semibold">
                      <input
                        type="checkbox"
                        checked={autoPayoutEnabled}
                        onChange={e => setAutoPayoutEnabled(e.target.checked)}
                        className="w-4 h-4 accent-indigo-600 rounded"
                      />
                      <span>{isAm ? 'ራስ-ሰር ክፍያ (Auto-Payout)' : 'Enable Auto-Payout'}</span>
                    </label>

                    <div>
                      <span className={`text-[10px] font-semibold block mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {isAm ? 'ዝቅተኛ የመውጫ ገደብ' : 'Minimum Threshold'}
                      </span>
                      <select
                        value={autoPayoutThreshold}
                        onChange={e => setAutoPayoutThreshold(Number(e.target.value) || 5000)}
                        className={`${inputClass} min-h-[36px] py-1 font-mono`}
                      >
                        <option value={2500}>2,500 Br</option>
                        <option value={5000}>5,000 Br</option>
                        <option value={15000}>15,000 Br</option>
                        <option value={50000}>50,000 Br</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className={`px-4 py-2.5 rounded-xl border font-semibold transition-colors cursor-pointer ${
                    isDark
                      ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-300'
                      : 'bg-slate-100 border-slate-300 hover:bg-slate-200 text-slate-800'
                  }`}
                >
                  {isAm ? 'ዝጋ' : 'Close'}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold rounded-xl shadow-sm flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {isSaving
                      ? isAm ? 'በማስቀመጥ ላይ...' : 'Saving...'
                      : isAm ? 'ለውጦችን አስቀምጥ' : 'Save Changes'}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {!firebaseUser ? (
                <div
                  className={`p-4 rounded-xl border space-y-3 ${
                    isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-bold text-sm">
                        {isAm ? 'የኢሜይል ማረጋገጫ ለመጠቀም ይግቡ' : 'Sign in to verify your email'}
                      </h3>
                      <p className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {isAm
                          ? 'በኢሜይል ወይም በGoogle ከገቡ በኋላ የማረጋገጫ ሊንክ መላክ፣ ኢሜይል መቀየር እና የባንክ መረጃዎን ወደ መለያዎ ማመሳሰል ይችላሉ።'
                          : 'Sign in or create an account with email or Google to receive a verification link and sync your bank & phone details.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAuthModal();
                    }}
                    className="w-full min-h-[42px] bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{isAm ? 'ግባ / መለያ ፍጠር' : 'Sign In / Create Account'}</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Current Email & Verification Status Card */}
                  <div
                    className={`p-4 rounded-xl border space-y-3 ${
                      isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="overflow-hidden">
                        <span className={`text-[10px] uppercase font-bold block ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          {isAm ? 'የአሁኑ ኢሜይል' : 'Current Email Address'}
                        </span>
                        <span className="font-mono font-bold text-sm truncate block">
                          {displayedEmail}
                        </span>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 flex items-center gap-1 border ${
                          isEmailVerified
                            ? isDark
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : isDark
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                              : 'bg-amber-50 text-amber-800 border-amber-300'
                        }`}
                      >
                        {isEmailVerified ? (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{isAm ? 'ተረጋግጧል' : 'Verified'}</span>
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="w-3.5 h-3.5" />
                            <span>{isAm ? 'ማረጋገጫ ይጠብቃል' : 'Pending Verification'}</span>
                          </>
                        )}
                      </span>
                    </div>

                    {!isEmailVerified && (
                      <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {isAm
                          ? 'የስልክ፣ የባንክ መረጃ እና የምርት ህትመት ወደ መለያዎ እንዲቀመጡ የማረጋገጫ ሊንኩን ይጫኑ።'
                          : 'Verify your email address to enable cloud syncing for your profile, bank/wallet details, and marketplace listings.'}
                      </p>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2">
                      {!isEmailVerified && (
                        <button
                          type="button"
                          onClick={handleSendVerification}
                          disabled={isSendingVerification}
                          className="flex-1 min-h-[40px] px-3 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>
                            {isSendingVerification
                              ? isAm ? 'በመላክ ላይ...' : 'Sending...'
                              : isAm ? 'የማረጋገጫ ኢሜይል ላክ' : 'Send Verification Email'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleRefreshStatus}
                        disabled={isRefreshingStatus}
                        className={`flex-1 min-h-[40px] px-3 py-2 rounded-xl border font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          isDark
                            ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                            : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                        }`}
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingStatus ? 'animate-spin' : ''}`} />
                        <span>
                          {isRefreshingStatus
                            ? isAm ? 'በማረጋገጥ ላይ...' : 'Checking...'
                            : isAm ? 'ሁኔታን አድስ' : 'Refresh Status'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Change Email via Verification Link */}
                  <form
                    onSubmit={handleChangeEmailWithVerification}
                    className={`p-4 rounded-xl border space-y-3 ${
                      isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'
                    }`}
                  >
                    <div>
                      <h3 className="font-bold text-xs">
                        {isAm ? 'ኢሜይል በማረጋገጫ ሊንክ ቀይር' : 'Change Email via Verification Link'}
                      </h3>
                      <p className={`text-[11px] mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {isAm
                          ? 'አዲሱን ኢሜይል ሲያስገቡ የማረጋገጫ ሊንክ ይላካል፤ ሊንኩን ሲጫኑ ብቻ ኢሜይልዎ ይቀየራል።'
                          : 'We send a confirmation link to the new address. Your login email updates only after you click that link.'}
                      </p>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1">
                        {isAm ? 'አዲስ የኢሜይል አድራሻ' : 'New Email Address'}
                      </label>
                      <input
                        type="email"
                        required
                        value={newEmail}
                        onChange={e => setNewEmail(e.target.value)}
                        placeholder="new-email@example.com"
                        className={inputClass}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isUpdatingEmail}
                      className={`w-full min-h-[40px] px-4 py-2 rounded-xl border font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        isDark
                          ? 'bg-slate-900 hover:bg-slate-800 border-indigo-500/40 text-indigo-300'
                          : 'bg-white hover:bg-indigo-50 border-indigo-300 text-indigo-700'
                      }`}
                    >
                      <MailCheck className="w-4 h-4" />
                      <span>
                        {isUpdatingEmail
                          ? isAm ? 'ሊንክ በመላክ ላይ...' : 'Sending Link...'
                          : isAm ? 'ወደ አዲሱ ኢሜይል ማረጋገጫ ላክ' : 'Send Verification Link'}
                      </span>
                    </button>
                  </form>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
