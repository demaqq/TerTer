import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  LogIn,
  UserPlus,
  ShieldCheck,
  CheckCircle2,
  ShieldAlert
} from 'lucide-react';
import { IS_STATIC_DEMO } from '../utils/staticDemo';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { Language } from '../utils/translations';
import { auth } from '../firebase';
import { createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { TerTerMarkSvg } from './BrandLogo';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark: boolean;
  lang: Language;
  onSignInWithGoogle: () => Promise<void>;
  onRegisterCustomUser?: (
    name: string, 
    email: string, 
    refCode: string
  ) => void;
  onOpenKYCModal?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  isDark,
  lang,
  onSignInWithGoogle,
  onRegisterCustomUser,
}) => {
  useEscapeKey(isOpen, onClose);
  const [tab, setTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [sponsorCode, setSponsorCode] = useState('TER-ALEX77');

  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authError, setAuthError] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isOpen) {
      setAuthMsg(null);
      setAuthError(false);
    }
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [isOpen]);

  const formatAuthError = (err: unknown): string => {
    const code = typeof (err as { code?: unknown })?.code === 'string' ? (err as { code: string }).code : '';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return lang === 'am' ? 'ኢሜይሉ ወይም የይለፍ ቃሉ ትክክል አይደለም።' : 'Invalid email or password.';
    }
    if (code === 'auth/email-already-in-use') {
      return lang === 'am' ? 'ይህ ኢሜይል አስቀድሞ ተመዝግቧል።' : 'An account with this email already exists.';
    }
    if (code === 'auth/weak-password') {
      return lang === 'am' ? 'የይለፍ ቃሉ ቢያንስ 6 ቁምፊ መሆን አለበት።' : 'Password should be at least 6 characters.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return lang === 'am' ? 'የመግቢያ መስኮቱ ተዘግቷል።' : 'Sign-in window was closed before completing authentication.';
    }
    if (code === 'auth/too-many-requests') {
      return lang === 'am' ? 'ብዙ ሙከራዎች ተደርገዋል። እባክዎ ትንሽ ቆይተው ይሞክሩ።' : 'Too many attempts. Please try again in a few minutes.';
    }
    return lang === 'am' ? 'ማረጋገጫው አልተሳካም። እባክዎ ዳግም ይሞክሩ።' : 'Authentication could not be completed. Please try again.';
  };

  if (!isOpen) return null;

  const needsTerms = () => {
    if (tab !== 'signup' || agreedToTerms) return false;
    setAuthError(true);
    setAuthMsg(lang === 'am' ? 'እባክዎ የሙከራ ውሎቹን ይቀበሉ።' : 'You must accept the demo terms to register.');
    return true;
  };

  // The static preview has no accounts, so it must never create one or send an email for real.
  const isPreview = () => {
    if (!IS_STATIC_DEMO) return false;
    setAuthError(true);
    setAuthMsg(lang === 'am'
      ? 'በዚህ ቅድመ እይታ መግባት አይቻልም። ሁሉም ባህሪያት ያለ መግቢያ ይሰራሉ።'
      : 'Signing in isn’t available in this preview. Everything else works without it.');
    return true;
  };

  const handleGoogleAuth = async () => {
    if (isPreview() || needsTerms()) return;
    setIsSubmitting(true);
    setAuthError(false);
    setAuthMsg(null);
    try {
      await onSignInWithGoogle();
      setAuthMsg(lang === 'am' ? 'በGoogle በተሳካ ሁኔታ ገብተዋል!' : 'Successfully authenticated with Google!');
      closeTimerRef.current = setTimeout(() => {
        onClose();
      }, 1000);
    } catch (e: unknown) {
      setAuthError(true);
      setAuthMsg(formatAuthError(e));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    if (isPreview()) return;
    const targetEmail = email.trim();
    if (!targetEmail) {
      setAuthError(true);
      setAuthMsg(lang === 'am' ? 'እባክዎ መጀመሪያ ኢሜይልዎን ያስገቡ።' : 'Enter your email address first.');
      return;
    }
    setIsSubmitting(true);
    setAuthError(false);
    setAuthMsg(null);
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      setAuthMsg(lang === 'am'
        ? 'ለዚህ ኢሜይል መለያ ካለ፣ የይለፍ ቃል መቀየሪያ አገናኝ ልከናል።'
        : 'If an account exists for this email, we sent a link to reset your password.');
    } catch (err: unknown) {
      const code = typeof (err as { code?: unknown })?.code === 'string' ? (err as { code: string }).code : '';
      if (code === 'auth/user-not-found') {
        // Same answer as success, so the form doesn't reveal which emails have accounts.
        setAuthMsg(lang === 'am'
          ? 'ለዚህ ኢሜይል መለያ ካለ፣ የይለፍ ቃል መቀየሪያ አገናኝ ልከናል።'
          : 'If an account exists for this email, we sent a link to reset your password.');
      } else {
        setAuthError(true);
        setAuthMsg(code === 'auth/invalid-email'
          ? (lang === 'am' ? 'የኢሜይል አድራሻው ትክክል አይደለም።' : 'That email address is not valid.')
          : formatAuthError(err));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPreview()) return;
    if (tab === 'signup') {
      if (!sponsorCode.trim()) {
        setAuthError(true);
        setAuthMsg(lang === 'am' ? 'እባክዎ የሙከራ ተጋባዥ ኮድ (Sponsor Code) ያስገቡ።' : 'Please enter a demo sponsor referral code to continue.');
        return;
      }
      if (needsTerms()) return;
    }

    setIsSubmitting(true);
    setAuthMsg(null);
    setAuthError(false);
    try {
      if (tab === 'signup') {
        const userCred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCred.user, {
          displayName: fullName || 'New Member'
        });
        try {
          await sendEmailVerification(userCred.user);
        } catch {
          // Non-blocking verification dispatch failure
        }
        if (onRegisterCustomUser) {
          onRegisterCustomUser(
            fullName || 'New Member', 
            email, 
            sponsorCode
          );
        }
        setAuthMsg(lang === 'am'
          ? 'መለያው ተፈጥሯል፤ ለሙሉ ክላውድ ማመሳሰል ኢሜይልዎን ያረጋግጡ።'
          : 'Account created! Check your inbox to verify your email for full cloud sync.');
      } else {
        await signInWithEmailAndPassword(auth, email, password);
        setAuthMsg(lang === 'am' ? 'በተሳካ ሁኔታ ገብተዋል!' : 'Signed in successfully!');
      }
      closeTimerRef.current = setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err: unknown) {
      setAuthError(true);
      setAuthMsg(formatAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'ግባ ወይም ተመዝገብ' : 'Sign in or join'} className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-3 transition-all ${
      isDark ? 'bg-slate-950/80 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
    }`}>
      <div className={`w-full max-w-[94vw] sm:max-w-sm md:max-w-md max-h-[86vh] sm:max-h-[84vh] rounded-t-2xl sm:rounded-2xl border flex flex-col overflow-hidden transition-all mx-auto ${
        isDark ? 'bg-slate-900 border-slate-800 text-white shadow-2xl shadow-indigo-950/60' : 'bg-white border-slate-300 text-slate-900 shadow-2xl'
      }`}>
        
        {/* Modal Header */}
        <div className={`px-4 pt-2.5 pb-3 border-b shrink-0 transition-colors ${
          isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
        }`}>
          {/* Mobile Drag Indicator */}
          <div className="w-9 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mb-2 sm:hidden shrink-0" />

          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                isDark ? 'bg-slate-950 border-slate-800 text-indigo-400' : 'bg-white border-slate-300 text-[#a14d30]'
              }`}>
                <TerTerMarkSvg size={22} />
              </div>
              <div>
                <div className="flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                  <ShieldCheck className="w-3 h-3" />
                  <span>{lang === 'am' ? 'የተረጋገጠ የነጋዴ ጥበቃ' : 'Ter-Ter Security'}</span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold font-display leading-tight">
                  {tab === 'signin' 
                    ? (lang === 'am' ? 'ወደ ነጋዴ መለያዎ ይግቡ' : 'Sign In to Merchant Account') 
                    : (lang === 'am' ? 'አዲስ የአባልነት መለያ ይክፈቱ' : 'Create Affiliate Account')}
                </h2>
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

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 text-xs">
          
          {/* Tab Toggle: Sign In vs Sign Up */}
          <div className={`p-1 rounded-xl border flex items-center gap-1 ${
            isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-300'
          }`}>
            <button
              type="button"
              onClick={() => { setTab('signin'); setAuthMsg(null); setAuthError(false); }}
              className={`flex-1 min-h-[38px] text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'signin' 
                  ? 'bg-indigo-600 text-white shadow-sm' 
                  : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" /> {lang === 'am' ? 'ግባ' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => { setTab('signup'); setAuthMsg(null); setAuthError(false); }}
              className={`flex-1 min-h-[38px] text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'signup' 
                  ? 'bg-indigo-600 text-white shadow-sm' 
                  : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-700 hover:text-slate-950'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> {lang === 'am' ? 'ተመዝገብ' : 'Join / Register'}
            </button>
          </div>

          {authMsg && (
            <div className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${
              authError
                ? isDark
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                  : 'bg-rose-50 border-rose-300 text-rose-800'
                : isDark
                  ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400'
                  : 'bg-indigo-50 border-indigo-300 text-indigo-800'
            }`}>
              {authError
                ? <ShieldAlert className="w-4 h-4 shrink-0" />
                : <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{authMsg}</span>
            </div>
          )}

          <div className={`p-3 rounded-xl border text-[11px] ${
            isDark ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-300 text-slate-700'
          }`}>
            {lang === 'am'
              ? 'ባዮሜትሪክ መግቢያ በዚህ ሙከራ አልተገናኘም። እባክዎ ኢሜይል ወይም Google ይጠቀሙ።'
              : 'Biometric sign-in is not connected in this demo. Use email or Google instead.'}
          </div>

          {/* Google One-Click Auth Button */}
          <button
            onClick={handleGoogleAuth}
            disabled={isSubmitting}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-2.5 bg-white text-slate-800 hover:bg-slate-50 border-slate-300 shadow-sm"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
            </svg>
            <span>{lang === 'am' ? 'በGoogle ይቀጥሉ' : 'Continue with Google Sign-in'}</span>
          </button>

          <div className={`flex items-center gap-3 my-2 text-[10px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            <div className="flex-1 h-px bg-slate-300 dark:bg-slate-800" />
            <span>{lang === 'am' ? 'ወይም በኢሜይል ይቀጥሉ' : 'OR CONTINUE WITH EMAIL'}</span>
            <div className="flex-1 h-px bg-slate-300 dark:bg-slate-800" />
          </div>

          {/* Form */}
          <form onSubmit={handleEmailAuth} className="space-y-3.5">
            
            {tab === 'signup' && (
              <div>
                <label className="block font-semibold mb-1">
                  {lang === 'am' ? 'የሚታይ ስም' : 'Display name'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={lang === 'am' ? 'ለምሳሌ፡ አቤል' : 'e.g. Alex'}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={`w-full min-h-[44px] border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>
            )}

            <div>
              <label className="block font-semibold mb-1">{lang === 'am' ? 'የኢሜይል አድራሻ' : 'Email Address'}</label>
              <input
                type="email"
                required
                placeholder="merchant@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`w-full min-h-[44px] border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 ${
                  isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">{lang === 'am' ? 'የይለፍ ቃል' : 'Password'}</label>
              <input
                type="password"
                required
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`w-full min-h-[44px] border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 ${
                  isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
              {tab === 'signin' && (
                <button
                  type="button"
                  onClick={handlePasswordReset}
                  disabled={isSubmitting}
                  className="mt-1 min-h-[32px] text-[11px] font-semibold text-indigo-700 dark:text-indigo-400 hover:underline cursor-pointer disabled:opacity-60"
                >
                  {lang === 'am' ? 'የይለፍ ቃል ረሱ?' : 'Forgot password?'}
                </button>
              )}
            </div>

            {tab === 'signup' && (
              <>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-xs flex items-center gap-1">
                      <span>{lang === 'am' ? 'የተጋባዥ ኮድ (Sponsor Code)' : 'Sponsor Referral Code'}</span>
                      <span className="text-rose-500 font-bold">{lang === 'am' ? '* ግዴታ' : '* Required'}</span>
                    </label>
                    <span className="text-[10px] text-indigo-500 font-mono font-bold">
                      {lang === 'am' ? 'የሙከራ ኮድ፤ አልተረጋገጠም' : 'Demo code; not validated'}
                    </span>
                  </div>
                  <input
                    type="text"
                    required
                    placeholder="e.g. TER-ALEX77"
                    value={sponsorCode}
                    onChange={(e) => setSponsorCode(e.target.value)}
                    className={`w-full min-h-[44px] border rounded-xl px-3 py-2 text-xs font-mono font-bold focus:outline-none focus:border-indigo-500 ${
                      !sponsorCode.trim() 
                        ? isDark
                          ? 'border-rose-500/80 bg-rose-500/10 text-rose-300'
                          : 'border-rose-400 bg-rose-50 text-rose-800'
                        : isDark ? 'bg-slate-950 border-slate-800 text-indigo-400' : 'bg-slate-50 border-slate-300 text-indigo-700'
                    }`}
                  />
                  {!sponsorCode.trim() ? (
                    <span className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5 block font-semibold">
                      ⚠️ {lang === 'am' ? 'የሙከራ ኮድ ያስፈልጋል፤ ከእውነተኛ ኔትወርክ ጋር አይገናኝም።' : 'A demo code is required but is not validated or linked to a real network.'}
                    </span>
                  ) : (
                    <span className="text-[10px] text-indigo-700 dark:text-indigo-400 mt-0.5 block font-medium">
                      {lang === 'am' ? 'የምሳሌ ኮድ፤ ስፖንሰር አልተረጋገጠም' : 'Sample code; sponsor is not verified'}
                    </span>
                  )}
                </div>

                <div className={`p-3.5 rounded-xl border text-[11px] ${
                  isDark ? 'bg-slate-950 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-300 text-slate-700'
                }`}>
                  {lang === 'am'
                    ? 'የክፍያ፣ የግብር ወይም የማንነት መረጃ እዚህ አንሰበስብም። ክፍያዎችና የማንነት ማረጋገጫ በዚህ ሙከራ አልተገናኙም።'
                    : 'Do not enter payout, tax, or identity details here. Payment and identity-verification services are not connected in this demo.'}
                </div>
              </>
            )}

            {/* Terms apply to creating an account, by email or Google */}
            {tab === 'signup' && <div className={`p-3.5 rounded-xl border text-[11px] space-y-2 ${
              isDark ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-300 text-slate-700'
            }`}>
              <div className="font-bold flex items-center gap-1.5 text-amber-700 dark:text-amber-500">
                <ShieldCheck className="w-4 h-4" />
                <span>{lang === 'am' ? 'የሙከራ ኮሚሽን ሞዴል (የህግ ወይም የታክስ ምክር አይደለም):' : 'Demo compensation model (not legal or tax advice):'}</span>
              </div>
              <ul className="list-disc pl-4 space-y-1 text-[10px]">
                {lang === 'am' ? (
                  <>
                    <li><strong>7.00% የፕላትፎርም ክፍያ</strong> እና ቢበዛ <strong>24.77% የአጋር ኮሚሽን ድርሻ</strong> በምሳሌው ውስጥ።</li>
                    <li>ኮሚሽን የሚመነጨው ከተፈቀዱ የችርቻሮ ሽያጮች እንጂ ከምልመላ አይደለም።</li>
                    <li>ግምታዊ <strong>68.23%</strong> ከሌሎች ወጪዎችና ታክሶች በፊት ለሻጩ ይቀራል።</li>
                    <li>ክፍያ፣ ኤስክሮው፣ የማንነት ማረጋገጫና የታክስ አገልግሎቶች በዚህ ሙከራ አልተገናኙም።</li>
                  </>
                ) : (
                  <>
                    <li><strong>7.00% platform fee</strong> and a maximum <strong>24.77% affiliate pool</strong> in the illustrative split.</li>
                    <li>Commission is intended to come from eligible retail sales, not recruitment or enrollment.</li>
                    <li>Approximately <strong>68.23%</strong> remains for the seller before other costs or taxes.</li>
                    <li>Payments, escrow, identity checks, and tax services are not connected in this demo.</li>
                  </>
                )}
              </ul>

              <label className={`flex items-center gap-2 pt-1 font-semibold cursor-pointer ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                <input
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms(e.target.checked)}
                  className="w-4 h-4 accent-indigo-600 rounded"
                />
                <span className="text-[11px]">
                  {lang === 'am'
                    ? 'የሙከራ ውሎቹን እቀበላለሁ፤ የማንነት ማረጋገጫና የፋይናንስ አገልግሎቶች አለመገናኘታቸውንም ተረድቻለሁ።'
                    : 'I accept the demo terms and understand identity checks and financial services are not connected.'}
                </span>
              </label>
            </div>}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[44px] py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 mt-2"
            >
              {isSubmitting
                ? (lang === 'am' ? 'በማረጋገጥ ላይ...' : 'Authenticating...')
                : tab === 'signin'
                  ? (lang === 'am' ? 'ወደ ዳሽቦርድ ግባ' : 'Sign In to Dashboard')
                  : (lang === 'am' ? 'ተስማምቼ መለያ ፍጠር' : 'Agree & Create Affiliate Account')}
            </button>

          </form>

        </div>

      </div>

    </div>
  );
};


