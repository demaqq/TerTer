import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Wallet,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
  Send,
  Sliders,
  Search,
  X,
  Calculator,
  Receipt,
  Scale,
  Zap,
  TrendingUp,
  Info
} from 'lucide-react';
import { AffiliateUser, CommissionTransaction, PayoutRecord } from '../types';
import { TaxImpactCalculator } from './TaxImpactCalculator';
import { D3CommissionTaxChart } from './D3CommissionTaxChart';

const EarningsProjectionModal = React.lazy(() =>
  import('./EarningsProjectionModal').then(module => ({ default: module.EarningsProjectionModal }))
);
import { Language, translations } from '../utils/translations';
import { copyText } from '../utils/clipboard';
import { apiFetch } from '../utils/apiClient';
import type { AccountSettingsTab } from './AccountSettingsModal';

interface WalletPayoutsViewProps {
  currentUser: AffiliateUser;
  transactions: CommissionTransaction[];
  payouts?: PayoutRecord[];
  onProcessPayoutRequest: (amount: number, gateway: string, destination: string) => Promise<{ txHash: string }>;
  onToggleAutoPayout: (enabled: boolean, threshold: number) => void;
  onOpenKYCModal?: () => void;
  onOpenAccountSettings?: (tab?: AccountSettingsTab) => void;
  isDark?: boolean;
  lang?: Language;
  isSignedIn?: boolean;
  onOpenAuthModal?: () => void;
}

export const WalletPayoutsView: React.FC<WalletPayoutsViewProps> = ({
  currentUser,
  transactions,
  payouts = [],
  onProcessPayoutRequest,
  onToggleAutoPayout,
  onOpenKYCModal,
  onOpenAccountSettings,
  isDark = true,
  lang = 'en',
  isSignedIn = false,
  onOpenAuthModal,
}) => {
  const t = translations[lang];
  const L = (en: string, am: string) => (lang === 'am' ? am : en);
  const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);
  const [isProjectionOpen, setIsProjectionOpen] = useState(false);

  const [payoutAmountBr, setPayoutAmountBr] = useState(currentUser.wallet.availableCash.toFixed(0));
  const [selectedGateway, setSelectedGateway] = useState<'telebirr' | 'ebirr' | 'cbe_birr' | 'cbe_bank' | 'boa_bank' | 'awash_bank' | 'chapa'>(
    currentUser.wallet.defaultPayoutMethod || 'telebirr'
  );
  const [destinationAddress, setDestinationAddress] = useState(currentUser.wallet.telebirrNumber || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [payoutSuccessMsg, setPayoutSuccessMsg] = useState<string | null>(null);
  const [payoutErrorMsg, setPayoutErrorMsg] = useState<string | null>(null);
  const [autoSettingsSavedMsg, setAutoSettingsSavedMsg] = useState(false);
  const [copiedLedger, setCopiedLedger] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  // Auto payout toggle
  const [autoEnabled, setAutoEnabled] = useState(currentUser.wallet.autoPayoutEnabled);
  const [autoThreshold, setAutoThreshold] = useState(currentUser.wallet.autoPayoutThreshold);

  // Dynamic ledger transactions state synced with parent transactions prop
  const [simulatedTxs, setSimulatedTxs] = useState<CommissionTransaction[]>([]);
  const ledgerTxList = useMemo(() => [...simulatedTxs, ...transactions], [simulatedTxs, transactions]);
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerSort, setLedgerSort] = useState<'newest' | 'highest' | 'lowest'>('newest');
  const [auditFilter, setAuditFilter] = useState<'all' | 'direct_sale' | 'tier_override'>('all');

  useEffect(() => {
    setAutoEnabled(currentUser.wallet.autoPayoutEnabled);
    setAutoThreshold(currentUser.wallet.autoPayoutThreshold);
  }, [currentUser.wallet.autoPayoutEnabled, currentUser.wallet.autoPayoutThreshold]);

  useEffect(() => {
    if (isPayoutModalOpen) {
      const gw = currentUser.wallet.defaultPayoutMethod || 'telebirr';
      setSelectedGateway(gw);
      if (gw === 'telebirr') setDestinationAddress(currentUser.wallet.telebirrNumber || currentUser.phone || '');
      else if (gw === 'ebirr') setDestinationAddress(currentUser.wallet.ebirrNumber || '');
      else if (gw === 'cbe_birr' || gw === 'cbe_bank') setDestinationAddress(currentUser.wallet.cbeAccountNumber || '');
      else if (gw === 'boa_bank') setDestinationAddress(currentUser.wallet.boaAccountNumber || '');
      else if (gw === 'awash_bank') setDestinationAddress(currentUser.wallet.awashAccountNumber || '');
      else setDestinationAddress('');
      setPayoutAmountBr(currentUser.wallet.availableCash.toFixed(0));
      setPayoutErrorMsg(null);
      setPayoutSuccessMsg(null);
    }
  }, [isPayoutModalOpen, currentUser.wallet, currentUser.phone]);

  // Dynamic simulation handlers for audit ledger (authoritative server generator)
  const handleSimulateAuditSale = async (type: 'direct' | 'override') => {
    try {
      const response = await apiFetch<{
        success: boolean;
        simulated: boolean;
        transaction: CommissionTransaction;
      }>('/api/ledger/simulate', {
        method: 'POST',
        body: JSON.stringify({ simType: type }),
      });

      if (response.transaction) {
        setSimulatedTxs(prev => [response.transaction, ...prev]);
      }
    } catch {
      // Ignore transient simulation errors without fabricating client-side hashes
    }
  };

  const csvCell = (value: unknown) => {
    const str = String(value ?? '');
    const safeStr = /^[\s\t\r]*[=+\-@]/.test(str) || /^[\t\r]/.test(str) ? `'${str}` : str;
    return `"${safeStr.replace(/"/g, '""')}"`;
  };

  const handleExportLedger = async () => {
    const header = 'ID,Timestamp,Type,Downline/Buyer,Product,Amount_ETB,Status,Reference_Hash\n';
    const rows = filteredTransactions.map(tx =>
      [
        csvCell(tx.id),
        csvCell(tx.timestamp),
        csvCell(tx.type),
        csvCell(tx.downlineName || tx.buyerName || 'System'),
        csvCell(tx.productName || ''),
        tx.amount.toFixed(2),
        csvCell(tx.status),
        csvCell(tx.txHash),
      ].join(',')
    ).join('\n');

    const copied = await copyText(header + rows);
    if (copied) {
      setCopiedLedger(true);
      setTimeout(() => setCopiedLedger(false), 2500);
    }
  };

  const filteredTransactions = ledgerTxList
    .filter(tx => {
      if (auditFilter !== 'all' && tx.type !== auditFilter) return false;
      if (!ledgerSearch.trim()) return true;
      const q = ledgerSearch.toLowerCase();
      return (
        tx.id.toLowerCase().includes(q) ||
        (tx.productName && tx.productName.toLowerCase().includes(q)) ||
        (tx.downlineName && tx.downlineName.toLowerCase().includes(q)) ||
        (tx.buyerName && tx.buyerName.toLowerCase().includes(q)) ||
        tx.txHash.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (ledgerSort === 'highest') return b.amount - a.amount;
      if (ledgerSort === 'lowest') return a.amount - b.amount;
      const ta = new Date(a.timestamp).getTime();
      const tb = new Date(b.timestamp).getTime();
      return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
    });

  const availableETB = currentUser.wallet.availableCash;

  // Blocks double-submits synchronously; state updates land too late for fast clicks.
  const submitInFlightRef = useRef(false);

  const handlePayoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountInBr = parseFloat(payoutAmountBr);
    const trimmedDestination = destinationAddress.trim();
    
    setPayoutErrorMsg(null);
    setPayoutSuccessMsg(null);

    if (!Number.isFinite(amountInBr) || amountInBr < 1 || Math.round(amountInBr * 100) > Math.round(availableETB * 100)) {
      setPayoutErrorMsg(lang === 'am' 
        ? `እባክዎ ከ1 እስከ ${availableETB.toLocaleString()} ብር መካከል ትክክለኛ የብር መጠን ያስገቡ።` 
        : `Please enter a valid payout amount between 1 Br and ${availableETB.toLocaleString()} Br.`);
      return;
    }

    if (!trimmedDestination) {
      setPayoutErrorMsg(lang === 'am'
        ? 'እባክዎ የመቀበያ ስልክ ቁጥር ወይም የሂሳብ ቁጥር ያስገቡ።'
        : 'Please enter a destination account or wallet number.');
      return;
    }

    if (submitInFlightRef.current) return;
    submitInFlightRef.current = true;
    setIsSubmitting(true);

    try {
      const res = await onProcessPayoutRequest(amountInBr, selectedGateway, trimmedDestination);
      const etbPayout = amountInBr.toLocaleString();
      setPayoutSuccessMsg(lang === 'am' 
        ? `የ${etbPayout} ብር የክፍያ ሙከራ ተጠናቋል። እውነተኛ ገንዘብ አልተላለፈም። ማጣቀሻ: ${res.txHash}`
        : `Payout simulation of ${etbPayout} Br (ETB) completed via ${selectedGateway.toUpperCase()}. No funds were transferred. Ref: ${res.txHash}`);
      closeTimerRef.current = window.setTimeout(() => {
        setIsPayoutModalOpen(false);
        setPayoutSuccessMsg(null);
      }, 2500);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown network error';
      setPayoutErrorMsg((lang === 'am' ? 'ክፍያው አልተሳካም: ' : 'Payout failed: ') + message);
    } finally {
      submitInFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

  // Close the payout modal with Escape and clear any pending auto-close timer on unmount.
  useEffect(() => {
    if (!isPayoutModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) setIsPayoutModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isPayoutModalOpen, isSubmitting]);

  useEffect(() => () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
  }, []);

  const handleSaveAutoSettings = () => {
    onToggleAutoPayout(autoEnabled, autoThreshold);
    setAutoSettingsSavedMsg(true);
    setTimeout(() => setAutoSettingsSavedMsg(false), 3000);
  };

  const escrowETB = currentUser.wallet.escrowCash;
  const lifetimeETB = currentUser.wallet.lifetimeEarned;

  return (
    <div className="space-y-5 sm:space-y-6 pb-8">
      
      {/* Wallet Header */}
      <div className={`border rounded-2xl sm:rounded-3xl p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors shadow-sm ${
        isDark 
          ? 'bg-slate-900 border-slate-800' 
          : 'bg-white border-slate-200'
      }`}>
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-2">
            <Wallet className="w-4 h-4" />
            <span>{L('Demo wallet & payout simulator', 'የሙከራ ቦርሳና የክፍያ ማስመሰያ')}</span>
          </div>
          <h1 className={`text-2xl font-bold font-display tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {lang === 'am' ? 'የአጋር ገቢና ክፍያዎች' : 'Affiliate Earnings & Payouts'}
          </h1>
          <p className={`text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            {lang === 'am'
              ? 'ማሳያ ብቻ። የክፍያ ጥያቄዎች ወደ ክፍያ አገልግሎት አይደርሱም፤ እውነተኛ ገንዘብም አይንቀሳቀስም።'
              : 'Demo only. Payout requests never reach a payment provider or move real funds.'}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-2.5 shrink-0 sm:flex-wrap">
          <button
            onClick={onOpenKYCModal}
            className={`justify-center min-h-[40px] px-3 py-2 font-medium text-xs rounded-lg border transition-colors flex items-center gap-1.5 ${
              isDark ? 'bg-slate-950 hover:bg-slate-800 text-slate-300 border-slate-800' : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{lang === 'am' ? 'የማንነት ዝርዝሮች' : 'Identity details'}</span>
          </button>

          {/* Earnings Projection Button */}
          <button
            onClick={() => setIsProjectionOpen(true)}
            className={`justify-center min-h-[40px] px-3 py-2 rounded-lg border text-xs font-medium transition-colors flex items-center gap-2 ${
              isDark 
                ? 'bg-slate-950 hover:bg-slate-800 text-slate-300 border-slate-800' 
                : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
            }`}
          >
            <Calculator className="w-4 h-4 text-slate-400" />
            <span>{lang === 'am' ? 'የገቢ ትንበያ' : 'Earnings projection'}</span>
          </button>

          {/* Request Payout Button */}
          <button
            onClick={() => setIsPayoutModalOpen(true)}
            className="col-span-2 order-first sm:order-none justify-center min-h-[40px] px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-lg transition-colors flex items-center gap-2"
          >
            <Send className="w-4 h-4" /> {lang === 'am' ? 'የክፍያ ሙከራ' : 'Simulate Payout'}
          </button>
        </div>
      </div>

      {/* Balance Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        
        {/* Available Cash */}
        <div className={`border rounded-2xl p-5 shadow-lg relative overflow-hidden transition-colors ${
          isDark 
            ? 'bg-slate-900/80 border-indigo-500/30' 
            : 'bg-gradient-to-br from-indigo-50/40 via-white to-indigo-50/20 border-indigo-300/80 shadow-xs'
        }`}>
          <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/10 rounded-full blur-2xl" />
          <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            {lang === 'am' ? 'የሙከራ ሂሳብ' : 'Demo balance'}
          </span>
          <div className="text-2xl sm:text-3xl font-black text-indigo-600 dark:text-indigo-500 font-mono tabular-nums mt-2">
            {availableETB.toLocaleString()} <span className="text-sm font-bold">Br</span>
          </div>
          <div className={`text-[11px] mt-2 flex items-center gap-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            <Info className="w-3.5 h-3.5 text-amber-500" /> {lang === 'am' ? 'እውነተኛ ክፍያ አይፈጸምም' : 'No real funds can be withdrawn'}
          </div>
        </div>

        {/* Demo pending balance */}
        <div className={`border rounded-2xl p-5 shadow-lg transition-colors ${
          isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-amber-200 shadow-xs'
        }`}>
          <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            {lang === 'am' ? 'የሙከራ በመጠባበቅ ላይ ያለ ሂሳብ' : 'Pending demo balance'}
          </span>
          <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-500 font-mono tabular-nums mt-2">
            {escrowETB.toLocaleString()} <span className="text-sm font-bold">Br</span>
          </div>
          <div className={`text-[11px] mt-2 flex items-center gap-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            <Info className="w-3.5 h-3.5 text-amber-500" /> {lang === 'am' ? 'በእውነተኛ ኤስክሮው አልተያዘም' : 'Not held in a real escrow'}
          </div>
        </div>

        {/* Lifetime Earnings */}
        <div className={`border rounded-2xl p-5 shadow-lg transition-colors ${
          isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
        }`}>
          <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            {lang === 'am' ? 'ጠቅላላ የተገኘ ገቢ' : 'Lifetime Revenue'}
          </span>
          <div className={`text-2xl sm:text-3xl font-black font-mono tabular-nums mt-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {lifetimeETB.toLocaleString()} <span className="text-sm font-bold">Br</span>
          </div>
          <div className={`text-[11px] mt-2 flex items-center gap-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            <ArrowUpRight className="w-3.5 h-3.5 text-purple-500" /> {lang === 'am' ? 'የሙከራ ሂሳብ፤ እውነተኛ ገቢ አይደለም' : 'Demo ledger; not audited revenue'}
          </div>
        </div>

      </div>

      {/* Interactive Tax Impact & Net Payout Calculator */}
      <TaxImpactCalculator isDark={isDark} lang={lang} />

      {/* Illustrative tax calculation */}
      <div className={`border rounded-2xl p-6 shadow-sm space-y-5 transition-colors ${
        isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
      }`}>
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b ${
          isDark ? 'border-slate-800/40' : 'border-slate-200'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center text-amber-500">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`text-base font-bold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {lang === 'am' 
                  ? 'ምሳሌያዊ የ20% ቅነሳ ስሌት'
                  : 'Illustrative 20% deduction example'}
              </h3>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>
                {lang === 'am' 
                  ? 'ይህ ስሌት ምሳሌ ብቻ ነው፤ ግብር አይቆርጥም ወይም ገንዘብ አይይዝም።'
                  : 'Illustration only; this does not withhold or hold funds and is not tax advice.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-500 border border-amber-500/30 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" /> 
              <span>{lang === 'am' ? 'ምሳሌ ብቻ' : 'Example only'}</span>
            </span>
          </div>
        </div>

        {/* Visual Progress Bar: 80% Net Payout vs 20% Tax Withholding */}
        <div className="space-y-2">
          <div className="flex justify-between items-center text-xs font-bold">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-indigo-500 inline-block" />
              <span className={isDark ? 'text-slate-200' : 'text-slate-800'}>
                {lang === 'am' ? 'ከምሳሌያዊ ቅነሳ በኋላ የሚቀር' : 'Remaining after example deduction'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-amber-500 inline-block" />
              <span className="text-amber-600 dark:text-amber-500">
                {lang === 'am' ? 'ምሳሌያዊ ቅነሳ (20%)' : 'Example deduction (20%)'}
              </span>
            </div>
          </div>

          {/* Segmented Dual Bar */}
          <div className={`w-full h-5 rounded-full overflow-hidden border p-0.5 flex gap-1 ${
            isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-300'
          }`}>
            <div 
              className="h-full bg-gradient-to-r from-indigo-500 to-purple-400 rounded-l-full flex items-center justify-center text-[10px] font-black text-slate-950" 
              style={{ width: '80%' }}
              title="Illustrative remaining amount after a 20% example deduction"
            >
              80% EXAMPLE
            </div>
            <div 
              className="h-full bg-gradient-to-r from-amber-500 to-amber-500 rounded-r-full flex items-center justify-center text-[10px] font-black text-slate-950" 
              style={{ width: '20%' }}
              title="Illustrative 20% example; no funds are withheld"
            >
              20% EXAMPLE
            </div>
          </div>

          <div className={`flex justify-between text-[11px] font-mono pt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            <span>{lang === 'am' ? 'ከምሳሌያዊ ቅነሳ በኋላ:' : 'Remaining in this example:'} {(lifetimeETB * 0.80).toLocaleString(undefined, { maximumFractionDigits: 2 })} ETB</span>
            <span>{lang === 'am' ? 'ምሳሌያዊ ቅነሳ፤ እውነተኛ አይደለም:' : 'Example only; not withheld:'} {(lifetimeETB * 0.20).toLocaleString(undefined, { maximumFractionDigits: 2 })} ETB</span>
          </div>
        </div>

        {/* Annual Tax Threshold Progress Bar */}
        <div className={`p-4 rounded-xl border space-y-3 ${
          isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
        }`}>
          <div className="flex justify-between items-center text-xs">
            <span className={`font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              {lang === 'am' ? 'የስሌት ማስታወቂያ' : 'Calculation notice'}
            </span>
            <span className="font-mono font-bold text-amber-600 dark:text-amber-500">
              {lang === 'am' ? 'ምሳሌ ብቻ' : 'Example only'}
            </span>
          </div>

          <div className={`w-full h-3 rounded-full overflow-hidden border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-200 border-slate-300'}`}>
            <div 
              className="h-full bg-gradient-to-r from-amber-500 via-amber-400 to-indigo-400 rounded-full transition-all duration-500" 
              style={{ width: '20%' }} 
            />
          </div>

          <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            <span>
              {lang === 'am' 
                ? 'ይህ መጠን አልተቆረጠም እና በመንግስት ተቀማጭ አልተደረገም።'
                : 'No amount is withheld or deposited with a government authority.'}
            </span>
            <span className="text-indigo-600 dark:text-indigo-500 font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> 
              {lang === 'am' ? 'የህግ ምክር አይደለም' : 'Not tax or legal advice'}
            </span>
          </div>
        </div>

        {/* Example-rate note */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className={`p-4 rounded-xl border space-y-2 ${
            isDark ? 'bg-slate-950 border-slate-800' : 'bg-amber-50/40 border-amber-200/80'
          }`}>
            <h4 className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-amber-500" />
              <span>{lang === 'am' ? 'የምሳሌ ስሌት' : 'Example calculation'}</span>
            </h4>
            <p className={`leading-relaxed text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {lang === 'am'
                ? 'የ20% መጠኑ በስሌቱ ውስጥ የተመረጠ ምሳሌ ነው። የሚመለከተውን መጠን አይወስንም።'
                : 'The 20% value is an example input used by this calculator; it does not determine the rate that applies to you.'}
            </p>
          </div>

          <div className={`p-4 rounded-xl border space-y-2 ${
            isDark ? 'bg-slate-950 border-slate-800' : 'bg-indigo-50/40 border-indigo-200/80'
          }`}>
            <h4 className="font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-indigo-500" />
              <span>{lang === 'am' ? 'የባለሙያ ምክር ያግኙ' : 'Get professional guidance'}</span>
            </h4>
            <p className={`leading-relaxed text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {lang === 'am'
                ? 'የግብር ግዴታዎችዎ እንደ ሁኔታዎ ይለያያሉ። ለትክክለኛ መረጃ ብቁ የግብር ባለሙያ ያማክሩ።'
                : 'Tax obligations depend on your circumstances. Consult a qualified tax professional for personalized guidance.'}
            </p>
          </div>
        </div>

      </div>

      {/* Automated Payout Preferences & Gateway Config */}
      <div className={`border rounded-2xl p-6 shadow-sm space-y-4 transition-colors ${
        isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b ${
          isDark ? 'border-slate-800/40' : 'border-slate-200'
        }`}>
          <div>
            <h2 className={`text-base font-bold font-display flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              <Sliders className="w-4 h-4 text-indigo-500" /> {L('Demo payout preferences', 'የሙከራ የክፍያ ምርጫዎች')}
            </h2>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {L('Preferences are simulated only. No automated payout or payment provider is connected.', 'ምርጫዎቹ ማስመሰያ ብቻ ናቸው። ራስ-ሰር ክፍያ ወይም የክፍያ አገልግሎት አልተገናኘም።')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {autoSettingsSavedMsg && (
              <span className="text-xs font-bold text-indigo-500 animate-pulse flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" /> {lang === 'am' ? 'ተቀምጧል!' : 'Preferences Saved!'}
              </span>
            )}
            <button
              onClick={handleSaveAutoSettings}
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-xl shadow transition-colors"
            >
              {L('Save preferences', 'ምርጫዎችን አስቀምጥ')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          
          {/* Auto Payout Toggle */}
          <div className={`p-4 rounded-xl border flex items-center justify-between ${
            isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <div>
              <span className={`font-bold block ${isDark ? 'text-white' : 'text-slate-900'}`}>{L('Demo auto-payout', 'የሙከራ ራስ-ሰር ክፍያ')}</span>
              <span className="text-[11px] text-slate-500">{L('Changes a demo preference only', 'የሙከራ ምርጫን ብቻ ይቀይራል')}</span>
            </div>
            <button
              type="button"
              onClick={() => setAutoEnabled(!autoEnabled)}
              role="switch"
              aria-checked={autoEnabled}
              aria-label={L('Demo auto-payout', 'የሙከራ ራስ-ሰር ክፍያ')}
              className={`w-12 h-6 rounded-full transition-colors relative p-1 cursor-pointer ${
                autoEnabled ? 'bg-indigo-500' : isDark ? 'bg-slate-700' : 'bg-slate-300'
              }`}
            >
              <div className={`w-4 h-4 rounded-full bg-white transition-transform ${autoEnabled ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>

          {/* Threshold selector */}
          <div className={`p-4 rounded-xl border ${
            isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <span className={`font-bold block mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>{L('Minimum payout threshold', 'ዝቅተኛ የክፍያ መጠን')}</span>
            <select
              aria-label={lang === 'am' ? 'ዝቅተኛ የክፍያ መጠን' : 'Minimum payout threshold'}
              value={autoThreshold}
              onChange={(e) => setAutoThreshold(parseInt(e.target.value))}
              className={`w-full border rounded-lg px-3 py-1.5 font-mono ${
                isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
              }`}
            >
              <option value={2500}>2,500 Br Minimum</option>
              <option value={5000}>5,000 Br Minimum</option>
              <option value={15000}>15,000 Br Minimum</option>
              <option value={50000}>50,000 Br Minimum</option>
            </select>
          </div>

          {/* Primary & Alternative Settlement Gateway Management Card */}
          <div className={`p-4 rounded-xl border lg:col-span-3 space-y-3 ${
            isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b ${
              isDark ? 'border-slate-800/40' : 'border-slate-200'
            }`}>
              <div>
                <span className={`font-bold block text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {lang === 'am' ? 'የተመዘገቡ የስልክ እና የባንክ መቀበያዎች' : 'Saved Mobile & Bank Accounts'}
                </span>
                <span className="text-[10px] text-slate-500">
                  {lang === 'am' ? 'ከዚህ በታች የስልክና የባንክ ሂሳብ መረጃዎን ማየትና ማስተካከል ይችላሉ።' : 'Edit your Telebirr, eBirr, CBE, BOA, or Awash bank numbers for demo payouts.'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {onOpenAccountSettings && (
                  <button
                    type="button"
                    onClick={() => onOpenAccountSettings('payouts')}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    {lang === 'am' ? 'ባንክ እና ስልክ አስተካክል' : 'Edit Bank & Phone Info'}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {/* Telebirr Card */}
              <div className={`p-3 rounded-xl border space-y-1 ${
                isDark ? 'bg-slate-900 border-indigo-500/30' : 'bg-white border-indigo-200'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-indigo-700 dark:text-indigo-300">
                    Telebirr / Phone
                  </span>
                  <span className="text-[9px] px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 font-mono font-bold">
                    {currentUser.wallet.defaultPayoutMethod === 'telebirr' ? 'Default' : 'Saved'}
                  </span>
                </div>
                <div className={`font-bold text-sm font-mono tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {currentUser.wallet.telebirrNumber || currentUser.phone || (lang === 'am' ? 'አልተሞላም' : 'Not set')}
                </div>
                <div className="text-[10px] text-slate-500">
                  {lang === 'am' ? 'የሞባይል መቀበያ ቁጥር' : 'Ethio Telecom mobile wallet'}
                </div>
              </div>

              {/* CBE Bank Card */}
              <div className={`p-3 rounded-xl border space-y-1 ${
                isDark ? 'bg-slate-900 border-indigo-500/30' : 'bg-white border-indigo-200'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-indigo-700 dark:text-indigo-300">
                    CBE Bank
                  </span>
                  <span className="text-[9px] px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 font-mono font-bold">
                    {currentUser.wallet.defaultPayoutMethod === 'cbe_bank' || currentUser.wallet.defaultPayoutMethod === 'cbe_birr' ? 'Default' : 'Saved'}
                  </span>
                </div>
                <div className={`font-bold text-sm font-mono tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {currentUser.wallet.cbeAccountNumber || (lang === 'am' ? 'አልተሞላም' : 'Not set')}
                </div>
                <div className="text-[10px] text-slate-500">
                  {lang === 'am' ? 'የኢትዮጵያ ንግድ ባንክ ሂሳብ' : 'Commercial Bank of Ethiopia'}
                </div>
              </div>

              {/* BOA / Awash Card */}
              <div className={`p-3 rounded-xl border space-y-1 ${
                isDark ? 'bg-slate-900 border-indigo-500/30' : 'bg-white border-indigo-200'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-indigo-700 dark:text-indigo-300">
                    BOA / Awash
                  </span>
                  <span className="text-[9px] px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 font-mono font-bold">
                    {currentUser.wallet.defaultPayoutMethod === 'boa_bank' || currentUser.wallet.defaultPayoutMethod === 'awash_bank' ? 'Default' : 'Saved'}
                  </span>
                </div>
                <div className={`font-bold text-sm font-mono tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {currentUser.wallet.boaAccountNumber || currentUser.wallet.awashAccountNumber || (lang === 'am' ? 'አልተሞላም' : 'Not set')}
                </div>
                <div className="text-[10px] text-slate-500">
                  {lang === 'am' ? 'አቢሲኒያ / አዋሽ ባንክ ሂሳብ' : 'Bank of Abyssinia or Awash'}
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Recent payout simulations */}
      <div className={`border rounded-2xl p-5 transition-colors ${
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className={`text-base font-bold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {lang === 'am' ? 'የቅርብ ጊዜ የክፍያ ሙከራዎች' : 'Recent payout simulations'}
          </h2>
          <span className="text-[11px] text-slate-500 font-mono">{payouts.length}</span>
        </div>
        {payouts.length === 0 ? (
          <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {lang === 'am'
              ? 'እስካሁን ምንም የክፍያ ሙከራ የለም።'
              : 'No payouts yet. Use “Simulate Payout” above to try one.'}
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {payouts.slice(0, 8).map(po => (
              <li key={po.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                    {po.gateway.replace(/_/g, ' ').toUpperCase()} · <span className="font-mono">{po.destination}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono truncate">
                    {new Date(po.timestamp).toString() !== 'Invalid Date' ? new Date(po.timestamp).toLocaleString() : po.timestamp}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    Br {po.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-amber-600 dark:text-amber-400">{po.status}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Demo commission ledger */}
      <div className={`border rounded-2xl p-6 shadow-sm space-y-6 transition-colors ${
        isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        
        {/* D3 Bar Chart Visualization at top of Audit Ledger */}
        <D3CommissionTaxChart isDark={isDark} lang={lang} />

        <div className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b ${
          isDark ? 'border-slate-800/40' : 'border-slate-200'
        }`}>
          <div>
            <div className="flex items-center gap-2">
              <h2 className={`text-base sm:text-lg font-bold font-display flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                <ShieldCheck className="w-5 h-5 text-indigo-500" />
                <span>{t.ledgerTitle || 'Demo Commission Ledger'}</span>
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 font-mono">
                {filteredTransactions.length} {t.recordsCount || 'Records'}
              </span>
            </div>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {t.ledgerSubtitle || 'Sample transaction ledger; no commissions or payout events are verified or transferred.'}
            </p>
          </div>

          {/* Dynamic Simulation Triggers & Export */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => handleSimulateAuditSale('direct')}
              className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow transition-all flex items-center gap-1"
              title="Simulate a new direct Tier 1 sale commission"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{t.addDirectSale || '+ Direct Sale (10%)'}</span>
            </button>

            <button
              onClick={() => handleSimulateAuditSale('override')}
              className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow transition-all flex items-center gap-1"
              title="Simulate an indirect Tier 2 downline override"
            >
              <TrendingUp className="w-3.5 h-3.5 text-amber-300" />
              <span>{t.addTierOverride || '+ Tier Override (7.5%)'}</span>
            </button>

            <button
              onClick={handleExportLedger}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 ${
                isDark ? 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
              }`}
            >
              {copiedLedger ? <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" /> : <Receipt className="w-3.5 h-3.5" />}
              <span>{copiedLedger ? (t.ledgerCopied || 'CSV Copied!') : (t.exportLedger || 'Export Ledger')}</span>
            </button>
          </div>
        </div>

        {/* Search, Filter & Sort Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          {/* Search Box */}
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              aria-label={lang === 'am' ? 'መዝገቡን ይፈልጉ' : 'Search the ledger'}
              type="text"
              placeholder={t.searchLedgerPlaceholder || "Search downline, product, or ref..."}
              value={ledgerSearch}
              onChange={(e) => setLedgerSearch(e.target.value)}
              className={`w-full border rounded-xl pl-9 pr-4 py-1.5 text-xs focus:outline-none focus:border-indigo-500 ${
                isDark ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-300 text-slate-900'
              }`}
            />
          </div>

          {/* Filter & Sort Controls */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            {/* Audit Type Filter */}
            <div className="flex items-center gap-1">
              {(['all', 'direct_sale', 'tier_override'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setAuditFilter(filter)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                    auditFilter === filter 
                      ? 'bg-indigo-600 text-white shadow' 
                      : isDark ? 'bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-800' : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200'
                  }`}
                >
                  {filter === 'all' 
                    ? (t.filterAll || 'All') 
                    : filter === 'direct_sale' 
                    ? (t.filterDirect || 'Direct Sale') 
                    : filter === 'tier_override' 
                    ? (t.filterOverride || 'Tier Override') 
                    : (t.filterBonus || 'Bonus / Milestone')}
                </button>
              ))}
            </div>

            {/* Sort Dropdown */}
            <select
              aria-label={lang === 'am' ? 'መዝገቡን ደርድር' : 'Sort the ledger'}
              value={ledgerSort}
              onChange={(e) => setLedgerSort(e.target.value as 'newest' | 'highest' | 'lowest')}
              className={`border rounded-lg px-2.5 py-1 text-xs font-semibold focus:outline-none ${
                isDark ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-300 text-slate-700'
              }`}
            >
              <option value="newest">{t.sortNewest || 'Latest First'}</option>
              <option value="highest">{t.sortHighest || 'Highest Amount'}</option>
              <option value="lowest">{t.sortLowest || 'Lowest Amount'}</option>
            </select>
          </div>
        </div>

        {/* Ledger Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={`uppercase tracking-wider text-[10px] font-bold border-b ${
              isDark ? 'bg-slate-950 text-slate-400 border-slate-800' : 'bg-slate-50 text-slate-600 border-slate-200'
            }`}>
              <tr>
                <th className="px-4 py-3">{t.colTimestamp || 'Timestamp'}</th>
                <th className="px-4 py-3">{t.colType || 'Type'}</th>
                <th className="px-4 py-3">{t.colSource || 'Source / Downline'}</th>
                <th className="px-4 py-3">{t.colActivity || 'Product / Activity'}</th>
                <th className="px-4 py-3">{t.colAmount || 'Amount Credited'}</th>
                <th className="px-4 py-3">{t.colStatus || 'Status'}</th>
                <th className="px-4 py-3 text-right">{t.colRef || 'Audit Reference'}</th>
              </tr>
            </thead>
            <tbody className={`divide-y font-mono ${
              isDark ? 'divide-slate-800/60' : 'divide-slate-200'
            }`}>
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500 font-sans">
                    No ledger entries match your filter or search query.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => (
                  <tr key={tx.id} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}>
                    <td className={`px-4 py-3 font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {tx.timestamp}
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        tx.type === 'direct_sale' ? 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-400' :
                        tx.type === 'tier_override' ? 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-400' : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                      }`}>
                        {tx.type.replace('_', ' ').toUpperCase()}
                      </span>
                    </td>
                    <td className={`px-4 py-3 font-sans font-medium ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                      {tx.downlineName ? `${tx.downlineName} (Tier ${tx.tierLevel})` : tx.buyerName || 'System Pool'}
                    </td>
                    <td className={`px-4 py-3 font-sans truncate max-w-[200px] ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      {tx.productName || 'Milestone Commission'}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-indigo-600 dark:text-indigo-500">
                      <div>+{tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Br</div>
                    </td>
                    <td className="px-4 py-3 font-sans">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        tx.status === 'completed' ? 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border border-indigo-500/20' : 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20'
                      }`}>
                        {tx.status}
                      </span>
                    </td>
                    <td className={`px-4 py-3 text-right font-mono text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      <span 
                        className={`font-mono px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                          isDark 
                            ? 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20 hover:bg-indigo-500/20' 
                            : 'text-indigo-700 bg-indigo-50 border-indigo-200 hover:bg-indigo-100'
                        }`} 
                        title="Click to copy reference hash" 
                        onClick={() => { void copyText(tx.txHash); }}
                      >
                        {tx.txHash}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

      </div>

      {/* 10-Level Earnings Projection Modal */}
      {isProjectionOpen && (
        <React.Suspense fallback={null}>
          <EarningsProjectionModal
            isOpen={isProjectionOpen}
            onClose={() => setIsProjectionOpen(false)}
            isDark={isDark}
            lang={lang}
          />
        </React.Suspense>
      )}

      {/* Manual Payout Request Modal */}
      {isPayoutModalOpen && (
        <div className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-3 transition-all ${
          isDark ? 'bg-slate-950/80 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
        }`}>
          <div role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'የክፍያ ሙከራ' : 'Demo payout simulation'} className={`w-full max-w-[96vw] sm:max-w-md max-h-[86vh] sm:max-h-[82vh] rounded-t-2xl sm:rounded-2xl border flex flex-col overflow-hidden transition-all mx-auto ${
            isDark ? 'bg-slate-900 border-slate-800 text-white shadow-2xl shadow-indigo-950/60' : 'bg-white border-slate-300 text-slate-900 shadow-2xl shadow-slate-900/20'
          }`}>
            {/* Mobile Drag Indicator */}
            <div className="w-9 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto my-2 sm:hidden shrink-0" />

            <div className={`px-4 py-3 border-b flex items-center justify-between shrink-0 ${
              isDark ? 'border-slate-800 bg-slate-950/50' : 'border-slate-200 bg-slate-50'
            }`}>
              <div>
                <h3 className="text-sm sm:text-base font-bold font-display">{L('Demo payout simulation', 'የክፍያ ሙከራ')}</h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">{L('This form does not connect to a payment provider or transfer funds.', 'ይህ ቅጽ ከክፍያ አገልግሎት ጋር አይገናኝም፤ ገንዘብም አያስተላልፍም።')}</p>
              </div>

              <button
                onClick={() => setIsPayoutModalOpen(false)}
                className="w-8 h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 hover:text-slate-950 hover:bg-slate-200 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 text-xs">
              {payoutSuccessMsg && (
                <div className="p-3 bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-300 dark:border-indigo-500/30 text-indigo-800 dark:text-indigo-400 text-xs rounded-xl font-mono">
                  {payoutSuccessMsg}
                </div>
              )}

              {payoutErrorMsg && (
                <div className="p-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-300 dark:border-rose-500/30 text-rose-700 dark:text-rose-400 text-xs rounded-xl font-mono">
                  {payoutErrorMsg}
                </div>
              )}

              <div className={`p-3 rounded-xl border text-[11px] ${
                isDark ? 'bg-amber-950/30 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-300 text-amber-900'
              }`}>
                {lang === 'am'
                  ? 'የግብር መለያዎችና KYC እዚህ አልተረጋገጡም። ይህ ሙከራ የግብር መጠን ወይም የተገዢነት ቅጣት አይተገብርም።'
                  : 'Tax identifiers and KYC are not verified here. This demo does not apply tax rates or compliance penalties.'}
              </div>

              {!isSignedIn && (
                <div className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-[11px] ${
                  isDark ? 'bg-indigo-950/30 border-indigo-500/30 text-indigo-200' : 'bg-indigo-50 border-indigo-300 text-indigo-950'
                }`}>
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-indigo-700 dark:text-indigo-400 shrink-0 mt-0.5" />
                    <span>{t.signInRequiredAction}</span>
                  </div>
                  {onOpenAuthModal && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsPayoutModalOpen(false);
                        onOpenAuthModal();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold shrink-0 cursor-pointer transition-colors"
                    >
                      {t.signInWithGoogle}
                    </button>
                  )}
                </div>
              )}

              <form onSubmit={handlePayoutSubmit} className="space-y-4">
                <div>
                  <div className="flex justify-between items-baseline mb-1">
                    <label className="font-bold text-slate-800 dark:text-slate-200">
                      {lang === 'am' ? 'የክፍያ መጠን በብር (ETB/Br)' : 'Payout Amount in Birr (Br)'}
                    </label>
                    <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                      Max: Br {availableETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3.5 top-3 text-sm font-bold font-mono text-indigo-700 dark:text-indigo-400">
                      Br
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      max={Math.max(1, availableETB)}
                      inputMode="decimal"
                      required
                      value={payoutAmountBr}
                      onChange={(e) => setPayoutAmountBr(e.target.value)}
                      className={`w-full min-h-[46px] border rounded-xl pl-12 pr-3 py-2 font-mono text-sm focus:outline-none focus:border-indigo-500 ${
                        isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-600 dark:text-slate-400 font-mono mt-1">
                    <span>{lang === 'am' ? 'ቀጥተኛ የኢትዮጵያ ብር (ETB) ክፍያ' : 'Native Ethiopian Birr (ETB) Payout'}</span>
                    <span>ETB Rail</span>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    {lang === 'am' ? 'የክፍያ መቀበያ መንገድ' : 'Settlement Gateway'}
                  </label>
                  <select
                    aria-label={lang === 'am' ? 'የክፍያ መቀበያ መንገድ' : 'Settlement gateway'}
                    value={selectedGateway}
                    onChange={(e) => {
                      const gw = e.target.value as typeof selectedGateway;
                      setSelectedGateway(gw);
                      if (gw === 'telebirr') setDestinationAddress(currentUser.wallet.telebirrNumber || currentUser.phone || '');
                      else if (gw === 'ebirr') setDestinationAddress(currentUser.wallet.ebirrNumber || '');
                      else if (gw === 'cbe_birr' || gw === 'cbe_bank') setDestinationAddress(currentUser.wallet.cbeAccountNumber || '');
                      else if (gw === 'boa_bank') setDestinationAddress(currentUser.wallet.boaAccountNumber || '');
                      else if (gw === 'awash_bank') setDestinationAddress(currentUser.wallet.awashAccountNumber || '');
                      else setDestinationAddress('');
                    }}
                    className={`w-full min-h-[44px] border rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 ${
                      isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  >
                    <option value="telebirr">{L('Telebirr (demo)', 'ቴሌብር (ሙከራ)')}</option>
                    <option value="ebirr">{L('eBirr (demo)', 'ኢ-ብር (ሙከራ)')}</option>
                    <option value="cbe_birr">{L('CBE Birr (demo)', 'ሲቢኢ ብር (ሙከራ)')}</option>
                    <option value="cbe_bank">{L('Commercial Bank of Ethiopia transfer', 'የኢትዮጵያ ንግድ ባንክ ዝውውር')}</option>
                    <option value="boa_bank">{L('Bank of Abyssinia transfer', 'የአቢሲኒያ ባንክ ዝውውር')}</option>
                    <option value="awash_bank">{L('Awash Bank transfer', 'የአዋሽ ባንክ ዝውውር')}</option>
                    <option value="chapa">{L('Chapa (all Ethiopian banks)', 'ቻፓ (ሁሉም የኢትዮጵያ ባንኮች)')}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    {selectedGateway === 'telebirr' ? (lang === 'am' ? 'የቴሌብር ስልክ ቁጥር' : 'Telebirr Mobile Number (+251...)') :
                     selectedGateway === 'ebirr' ? (lang === 'am' ? 'የኢ-ብር ስልክ ቁጥር' : 'eBirr Phone Number (+251...)') :
                     selectedGateway === 'cbe_birr' ? (lang === 'am' ? 'የሲቢኢ ብር ስልክ ቁጥር' : 'CBE Birr Phone Number') :
                     selectedGateway === 'boa_bank' ? (lang === 'am' ? 'የአቢሲኒያ ባንክ ሂሳብ ቁጥር' : 'Bank of Abyssinia (BOA) Account Number') :
                     (selectedGateway === 'cbe_bank' || selectedGateway === 'awash_bank') ? (lang === 'am' ? 'የባንክ ሂሳብ ቁጥር' : 'Bank Account Number') :
                     (lang === 'am' ? 'የመቀበያ አድራሻ / ሂሳብ' : 'Destination Address / Account')}
                  </label>
                  <input
                    type="text"
                    required
                    value={destinationAddress}
                    onChange={(e) => setDestinationAddress(e.target.value)}
                    placeholder={
                      selectedGateway === 'telebirr' || selectedGateway === 'ebirr' ? '+251 9X XXX XXXX' :
                      selectedGateway === 'boa_bank' ? 'BOA Account (10 digits)' :
                      selectedGateway === 'cbe_bank' ? 'CBE Account (13 digits)' : 'Account or Wallet Address'
                    }
                    className={`w-full min-h-[44px] border rounded-xl px-3 py-2 font-mono focus:outline-none focus:border-indigo-500 ${
                      isDark ? 'bg-slate-950 border-slate-800 text-indigo-300' : 'bg-slate-50 border-slate-300 text-indigo-800'
                    }`}
                  />
                </div>

                <div className="pt-2 flex flex-col sm:flex-row justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPayoutModalOpen(false)}
                    className={`w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-xl border font-semibold transition-colors cursor-pointer ${
                      isDark ? 'border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300' : 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-800'
                    }`}
                  >
                    {lang === 'am' ? 'ሰርዝ' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting || !isSignedIn || availableETB < 1}
                    className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] bg-indigo-500 hover:bg-indigo-400 text-slate-950 font-bold rounded-xl shadow-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting
                      ? (lang === 'am' ? 'በሂደት ላይ…' : 'Processing…')
                      : (lang === 'am' ? 'አረጋግጥና ክፍያውን አስኪድ' : 'Confirm & simulate payout')}
                  </button>
                </div>

              </form>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};


