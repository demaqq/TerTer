import React, { useState } from 'react';
import {
  Coins,
  TrendingUp,
  Users,
  Award,
  Share2,
  Copy,
  Check,
  ArrowUpRight,
  Activity,
  Zap,
  Gift,
  Clock,
  Trophy,
  Database,
  Receipt,
  Info
} from 'lucide-react';
import { AffiliateUser, DownlineMember, CommissionTransaction, ProductItem } from '../types';
import { useCommerceConfig } from '../hooks/useCommerceConfig';
import { ProductSalesTrendsChart } from './ProductSalesTrendsChart';
import { ReferralPerformanceChart } from './ReferralPerformanceChart';

const CommissionArchitectureView = React.lazy(() =>
  import('./CommissionArchitectureView').then(module => ({ default: module.CommissionArchitectureView }))
);
const NetworkRevenueProjectionCalculator = React.lazy(() =>
  import('./NetworkRevenueProjectionCalculator').then(module => ({ default: module.NetworkRevenueProjectionCalculator }))
);
const EthiopianTaxFilingModal = React.lazy(() =>
  import('./EthiopianTaxFilingModal').then(module => ({ default: module.EthiopianTaxFilingModal }))
);
import { Language, translations, getRankTranslation } from '../utils/translations';


interface DashboardOverviewProps {
  currentUser: AffiliateUser;
  downlines: DownlineMember[];
  transactions: CommissionTransaction[];
  products: ProductItem[];
  setActiveTab: (tab: string) => void;
  handleCopyRefUrl: () => void;
  copiedRef: boolean;
  handleTriggerSimulatedLead: () => void;
  isDark?: boolean;
  lang?: Language;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  currentUser,
  downlines,
  transactions,
  products,
  setActiveTab,
  handleCopyRefUrl,
  copiedRef,
  handleTriggerSimulatedLead,
  isDark = true,
  lang = 'en',
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'projection' | 'architecture'>('overview');
  const [timeframe, setTimeframe] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [isTaxFilingModalOpen, setIsTaxFilingModalOpen] = useState(false);

  const t = translations[lang];
  const { config } = useCommerceConfig();
  const ranks = config.ranks;

  const currentRankIndex = ranks.findIndex(r => r.name === currentUser.rank);
  const nextRank = ranks[currentRankIndex + 1] || ranks[currentRankIndex];
  const hasNextRank = currentRankIndex >= 0 && currentRankIndex < ranks.length - 1;

  // Calculate percentage toward next rank
  const pvProgress = hasNextRank && nextRank && nextRank.pvThreshold > 0
    ? Math.min(100, Math.round((currentUser.personalVolumePV / nextRank.pvThreshold) * 100))
    : 100;
  const gvProgress = hasNextRank && nextRank && nextRank.gvThreshold > 0
    ? Math.min(100, Math.round((currentUser.groupVolumeGV / nextRank.gvThreshold) * 100))
    : 100;
  const overallRankPercent = Math.round((pvProgress + gvProgress) / 2);

  // Earnings velocity mock graph data (ETB)
  const velocityData = {
    daily: [
      { label: 'Mon', amount: 18500 },
      { label: 'Tue', amount: 24200 },
      { label: 'Wed', amount: 39800 },
      { label: 'Thu', amount: 31500 },
      { label: 'Fri', amount: 54000 },
      { label: 'Sat', amount: 44600 },
      { label: 'Sun', amount: 69500 },
    ],
    weekly: [
      { label: 'Week 1', amount: 95000 },
      { label: 'Week 2', amount: 128000 },
      { label: 'Week 3', amount: 164000 },
      { label: 'Week 4', amount: 215000 },
    ],
    monthly: [
      { label: 'May', amount: 320000 },
      { label: 'Jun', amount: 418000 },
      { label: 'Jul', amount: 495000 },
      { label: 'Aug', amount: 572000 },
      { label: 'Sep', amount: 648000 },
    ]
  };

  const chartPoints = velocityData[timeframe];
  const maxAmount = Math.max(...chartPoints.map(p => p.amount));

  return (
    <div className="space-y-6">
      
      {/* Dashboard Sub-Navigation Tabs */}
      <div className={`p-1 rounded-xl border flex items-center gap-1 overflow-x-auto no-scrollbar transition-colors ${
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <button
          onClick={() => setActiveSubTab('overview')}
          className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs rounded-lg transition-colors flex items-center justify-center gap-2 ${
            activeSubTab === 'overview'
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300 font-semibold'
              : isDark ? 'text-slate-400 hover:text-white font-medium' : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>{lang === 'am' ? 'አጠቃላይ እይታና ሽያጭ' : 'Network Overview & Velocity'}</span>
        </button>

        <button
          onClick={() => setActiveSubTab('projection')}
          className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs rounded-lg transition-colors flex items-center justify-center gap-2 ${
            activeSubTab === 'projection'
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300 font-semibold'
              : isDark ? 'text-slate-400 hover:text-white font-medium' : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <Zap className="w-4 h-4 text-amber-600" />
          <span>{lang === 'am' ? 'የገቢ ትንበያ ስሌት' : 'Revenue Projection Simulator'}</span>
        </button>

        <button
          onClick={() => setActiveSubTab('architecture')}
          className={`shrink-0 whitespace-nowrap px-3 py-2 text-xs rounded-lg transition-colors flex items-center justify-center gap-2 ${
            activeSubTab === 'architecture'
              ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300 font-semibold'
              : isDark ? 'text-slate-400 hover:text-white font-medium' : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <Receipt className="w-4 h-4 text-indigo-400" />
          <span>{lang === 'am' ? 'የ7-ደረጃ ኮሚሽን መዋቅር' : '7-Level Split Architecture'}</span>
        </button>
      </div>

      {activeSubTab === 'architecture' ? (
        <React.Suspense fallback={<div className="skeleton h-96 w-full rounded-2xl" />}>
          <CommissionArchitectureView isDark={isDark} lang={lang || 'en'} />
        </React.Suspense>
      ) : activeSubTab === 'projection' ? (
        <React.Suspense fallback={<div className="skeleton h-96 w-full rounded-2xl" />}>
          <NetworkRevenueProjectionCalculator isDark={isDark} lang={lang || 'en'} />
        </React.Suspense>
      ) : (
        <>
          {/* Backup integration status */}
          <div className={`border rounded-2xl p-4 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
            isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-500 shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {lang === 'am' ? 'የውሂብ ምትኬ አገልግሎት' : 'Database backups'}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300">
                    {lang === 'am' ? 'አልተገናኘም' : 'Not connected'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {lang === 'am'
                    ? 'ራስ-ሰር ምትኬ ወይም የመመለሻ ነጥብ አልተዋቀረም።'
                    : 'No automated backup or recovery point is configured for this demo.'}
                </p>
              </div>
            </div>
          </div>

          {/* Top Banner: Welcome & Ref Share Hub */}
          <div className={`border rounded-2xl p-6 transition-colors ${
            isDark 
              ? 'bg-slate-900 border-slate-800' 
              : 'bg-white border-slate-200'
          }`}>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>Demo network data</span>
                  <span className="text-slate-300 dark:text-slate-700">•</span>
                  <span>Sponsor: {currentUser.sponsorName}</span>
                </div>
                <h1 className={`text-2xl sm:text-3xl font-bold tracking-tight font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Welcome back, {currentUser.name}
                </h1>
                <p className={`text-sm mt-1.5 max-w-2xl ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Sample commission, sales-volume and network metrics. Not verified earnings or live activity.
                </p>
              </div>

              {/* Quick Share Box */}
              <div className={`rounded-xl p-4 shrink-0 flex flex-col gap-2.5 max-w-md border ${
                isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center justify-between text-xs">
                  <span className={`flex items-center gap-1.5 font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    <Share2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" /> Personal referral link
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">Tier 1</span>
                </div>
                <div className="flex items-center gap-2">
                  <input 
                    type="text" 
                    readOnly 
                    value={currentUser.refUrl}
                    className={`w-full rounded-lg px-3 py-2 text-xs font-mono select-all border focus:outline-none focus:border-indigo-500 ${
                      isDark ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  />
                  <button
                    onClick={handleCopyRefUrl}
                    className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs rounded-lg transition-colors flex items-center gap-1.5 shrink-0"
                  >
                    {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedRef ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <button 
                    onClick={handleTriggerSimulatedLead}
                    className={`text-xs font-medium transition-colors flex items-center gap-1 ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
                  >
                    <Zap className="w-3 h-3" /> Simulate demo lead
                  </button>
                  <span className="font-mono">{currentUser.refCode}</span>
                </div>
              </div>
            </div>
          </div>

      {/* Illustrative tax estimate notice */}
      <div className={`border rounded-2xl p-5 shadow-sm transition-all ${
        isDark 
          ? 'bg-slate-900/90 border-amber-500/30' 
          : 'bg-amber-50/40 border-amber-200/90 shadow-sm'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-500 flex items-center justify-center shrink-0">
              <Info className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`text-base font-bold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {lang === 'am' ? 'ምሳሌያዊ የግብር ስሌት' : 'Illustrative tax estimate'}
              </h3>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {lang === 'am'
                  ? 'ይህ ስሌት ምሳሌ ብቻ ነው፤ ግብር አይቆርጥም፣ የTIN ማረጋገጫም አያደርግም።'
                  : 'Example calculations only. No tax is withheld and no TIN or compliance status is verified.'}
              </p>
            </div>
          </div>

          <div className="flex items-center shrink-0">
            <button
              onClick={() => setIsTaxFilingModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Info className="w-4 h-4" />
              <span>{lang === 'am' ? 'ማስታወቂያ' : 'Tax information notice'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metric Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Card 1: Available Cash Balance */}
        <div className={`border rounded-2xl p-5 transition-all shadow-md ${
          isDark 
            ? 'bg-slate-900/80 border-slate-800 hover:border-slate-700' 
            : 'bg-white border-slate-200 hover:border-slate-300'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Available Wallet Cash
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-500 font-bold">
              <Coins className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className={`text-2xl font-black font-mono tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {currentUser.wallet.availableCash.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-sm font-bold text-indigo-500">Br</span>
            </div>
            <div className={`flex items-center justify-between text-xs mt-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <span className="text-indigo-500 font-semibold flex items-center gap-1">
                <ArrowUpRight className="w-3.5 h-3.5" /> +4,200.00 Br Demo balance
              </span>
              <button 
                onClick={() => setActiveTab('wallet')}
                className="text-indigo-500 hover:text-indigo-600 font-bold underline"
              >
                Payout Now →
              </button>
            </div>
          </div>
        </div>

        {/* Card 2: Personal Volume (PV) */}
        <div className={`border rounded-2xl p-5 transition-all shadow-md ${
          isDark 
            ? 'bg-slate-900/80 border-slate-800 hover:border-slate-700' 
            : 'bg-white border-slate-200 hover:border-slate-300'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Personal Volume (PV)
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-500 font-bold">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className={`text-2xl font-black font-mono tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {currentUser.personalVolumePV.toLocaleString()} <span className="text-xs text-slate-500 font-sans font-normal">Br PV</span>
            </div>
            <div className={`text-xs mt-2 flex items-center justify-between ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>Next Target: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{(nextRank ? nextRank.pvThreshold : currentUser.personalVolumePV).toLocaleString()} Br</strong></span>
              <span className="text-indigo-500 font-bold">{pvProgress}%</span>
            </div>
          </div>
        </div>

        {/* Card 3: Group/Team Volume (GV) */}
        <div className={`border rounded-2xl p-5 transition-all shadow-md ${
          isDark 
            ? 'bg-slate-900/80 border-slate-800 hover:border-slate-700' 
            : 'bg-white border-slate-200 hover:border-slate-300'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Group/Team Volume (GV)
            </span>
            <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-500 font-bold">
              <Activity className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className={`text-2xl font-black font-mono tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {currentUser.groupVolumeGV.toLocaleString()} <span className="text-xs text-slate-500 font-sans font-normal">Br GV</span>
            </div>
            <div className={`text-xs mt-2 flex items-center justify-between ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>Next Target: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{(nextRank ? nextRank.gvThreshold : currentUser.groupVolumeGV).toLocaleString()} Br</strong></span>
              <span className="text-purple-500 font-bold">{gvProgress}%</span>
            </div>
          </div>
        </div>

        {/* Card 4: Network Downlines */}
        <div className={`border rounded-2xl p-5 transition-all shadow-md ${
          isDark 
            ? 'bg-slate-900/80 border-slate-800 hover:border-slate-700' 
            : 'bg-white border-slate-200 hover:border-slate-300'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Active Network Team
            </span>
            <div className="w-9 h-9 rounded-xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-500 font-bold">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className={`text-2xl font-black font-mono tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {currentUser.totalNetworkCount} <span className="text-xs text-slate-500 font-sans font-normal">Members</span>
            </div>
            <div className={`text-xs mt-2 flex items-center justify-between ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>Directs: <strong className="text-indigo-500">{currentUser.directReferralsCount} active</strong></span>
              <button 
                onClick={() => setActiveTab('network')}
                className="text-pink-600 hover:text-pink-700 dark:text-pink-400 dark:hover:text-pink-300 font-bold underline"
              >
                View Tree →
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* 30-Day Referral Performance & Inbound Leads Bar Chart */}
      <ReferralPerformanceChart
        currentUser={currentUser}
        isDark={isDark}
        lang={lang}
        onTriggerSimulatedLead={handleTriggerSimulatedLead}
        onCopyRefUrl={handleCopyRefUrl}
        copiedRef={copiedRef}
        onNavigateToLeads={() => setActiveTab('leads')}
      />

      {/* 30-Day Product Sales Performance Trends Data Visualization */}
      <ProductSalesTrendsChart
        products={products}
        isDark={isDark}
        lang={lang}
      />

      {/* Main Grid: Earnings Velocity Graph & Next Rank Advancement Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Earnings Velocity Graph (2 Cols) */}
        <div className={`lg:col-span-2 border rounded-2xl p-6 flex flex-col justify-between shadow-sm transition-all ${
          isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-md'
        }`}>
          <div>
            <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b ${
              isDark ? 'border-slate-800' : 'border-slate-200'
            }`}>
              <div>
                <h2 className={`text-lg font-bold font-display flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  <TrendingUp className="w-5 h-5 text-indigo-500" />
                  Commission Earnings Velocity
                </h2>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Real-time breakdown of direct & downline tier override revenue
                </p>
              </div>
              <div className={`flex items-center gap-1 p-1 rounded-xl border ${
                isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
              }`}>
                {(['daily', 'weekly', 'monthly'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTimeframe(t)}
                    className={`px-3 py-1 text-xs font-bold rounded-lg capitalize transition-all ${
                      timeframe === t 
                        ? 'bg-indigo-600 text-white shadow-sm' 
                        : isDark ? 'text-slate-400 hover:text-white font-medium' : 'text-slate-500 hover:text-slate-900 font-medium'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Visual Bar Graph */}
            <div className="mt-6 h-56 flex items-end justify-between gap-3 pt-6 px-2">
              {chartPoints.map((pt, idx) => {
                const heightPercent = Math.max(12, Math.round((pt.amount / maxAmount) * 100));
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group">
                    <div className="text-[11px] font-mono text-indigo-500 font-bold mb-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {pt.amount >= 1000 ? `${Math.round(pt.amount / 1000)}k Br` : `${pt.amount} Br`}
                    </div>
                    <div 
                      style={{ height: `${heightPercent}%` }}
                      className={`w-full max-w-[48px] rounded-t-lg transition-all relative shadow-sm ${
                        isDark 
                          ? 'bg-gradient-to-t from-indigo-900 via-indigo-600 to-indigo-400 group-hover:from-indigo-700 group-hover:to-pink-500' 
                          : 'bg-gradient-to-t from-indigo-600 via-indigo-500 to-indigo-400 group-hover:from-indigo-500 group-hover:to-purple-500'
                      }`}
                    />
                    <div className={`text-xs font-bold mt-2 truncate w-full text-center ${
                      isDark ? 'text-slate-400' : 'text-slate-600'
                    }`}>
                      {pt.label}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className={`mt-6 pt-4 border-t flex flex-wrap items-center justify-between text-xs gap-2 ${
            isDark ? 'border-slate-800/80 text-slate-400' : 'border-slate-200 text-slate-600'
          }`}>
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-indigo-500" /> Tier 1 Direct Commissions</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-pink-500" /> Tier 2-5 Network Overrides</span>
            </div>
            <div className="font-mono text-indigo-500 font-bold">
              Lifetime Earned: {currentUser.wallet.lifetimeEarned.toLocaleString('en-US', { minimumFractionDigits: 2 })} Br
            </div>
          </div>
        </div>

        {/* Next Rank Qualification Target (1 Col) */}
        <div className={`border rounded-2xl p-6 flex flex-col justify-between shadow-sm transition-all ${
          isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-md'
        }`}>
          <div>
            <div className={`flex items-center justify-between pb-4 border-b ${
              isDark ? 'border-slate-800' : 'border-slate-200'
            }`}>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 font-bold">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <div className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {t.rankColumn}
                  </div>
                  <div className={`text-base font-extrabold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {getRankTranslation(nextRank?.name ?? currentUser.rank, lang)}
                  </div>
                </div>
              </div>
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                {overallRankPercent}% Ready
              </span>
            </div>

            {/* Target Breakdown */}
            <div className="mt-5 space-y-4">
              
              {/* PV Meter */}
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className={`font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{t.personalSalesVolume}</span>
                  <span className="font-mono text-slate-500">{currentUser.personalVolumePV.toLocaleString()} / {(nextRank ? nextRank.pvThreshold : currentUser.personalVolumePV).toLocaleString()} Br</span>
                </div>
                <div className={`w-full h-2 rounded-full overflow-hidden border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
                  <div className="h-full bg-gradient-to-r from-indigo-500 to-indigo-400 rounded-full transition-all duration-500" style={{ width: `${pvProgress}%` }} />
                </div>
              </div>

              {/* GV Meter */}
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className={`font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{t.teamRetailVolume}</span>
                  <span className="font-mono text-slate-500">{currentUser.groupVolumeGV.toLocaleString()} / {(nextRank ? nextRank.gvThreshold : currentUser.groupVolumeGV).toLocaleString()} Br</span>
                </div>
                <div className={`w-full h-2 rounded-full overflow-hidden border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
                  <div className="h-full bg-gradient-to-r from-purple-500 to-pink-500 rounded-full transition-all duration-500" style={{ width: `${gvProgress}%` }} />
                </div>
              </div>

            </div>

            {/* Rank qualification is based on retail volume, not recruitment. */}
            <div className={`mt-5 rounded-2xl p-4 flex items-center gap-3 border transition-all ${
              isDark ? 'bg-slate-950/80 border-amber-500/20' : 'bg-amber-50/70 border-amber-200'
            }`}>
              <Gift className="w-6 h-6 text-amber-500 shrink-0" />
              <div className="text-xs">
                <div className="font-bold text-amber-600 dark:text-amber-200">
                  {t.rankUnlock} {nextRank ? nextRank.tierOverrides.filter(rate => rate > 0).length : 0}
                </div>
                <div className="text-slate-500 text-[11px] mt-0.5">{t.retailRankNote}</div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('ranks')}
            className="mt-5 w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Trophy className="w-4 h-4 text-amber-200" />
            {lang === 'am' ? 'የደረጃ ግቦችን ይመልከቱ' : 'View Rank Milestones'}
          </button>
        </div>

      </div>

      {/* Network Revenue Growth & Compensation Multiplier Simulator */}
      <NetworkRevenueProjectionCalculator isDark={isDark} lang={lang || 'en'} />

      {/* Sample Transactions & Top Performing Downlines */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Recent Transactions */}
        <div className={`border rounded-2xl p-5 shadow-sm transition-all ${
          isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-md'
        }`}>
          <div className={`flex items-center justify-between pb-3 border-b ${
            isDark ? 'border-slate-800' : 'border-slate-200'
          }`}>
            <h3 className={`text-base font-bold font-display flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              <Clock className="w-4 h-4 text-indigo-500" /> Demo Commission Activity
            </h3>
            <button 
              onClick={() => setActiveTab('wallet')}
              className="text-xs text-indigo-500 hover:text-indigo-600 font-bold"
            >
              View Full Audit →
            </button>
          </div>

          <div className={`mt-3 divide-y ${isDark ? 'divide-slate-800/60' : 'divide-slate-100'}`}>
            {transactions.slice(0, 4).map((tx) => (
              <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${
                    tx.type === 'direct_sale' 
                      ? 'bg-indigo-500/10 text-indigo-500 border border-indigo-500/20' 
                      : tx.type === 'tier_override'
                      ? 'bg-indigo-500/10 text-indigo-500 border border-indigo-500/20'
                      : 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                  }`}>
                    {tx.type === 'direct_sale' ? 'T1' : tx.type === 'tier_override' ? `T${tx.tierLevel}` : '🎁'}
                  </div>
                  <div>
                    <div className={`text-xs font-bold truncate max-w-[220px] ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      {tx.productName || tx.type.replace('_', ' ').toUpperCase()}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {tx.downlineName ? `Via ${tx.downlineName}` : tx.buyerName ? `Buyer: ${tx.buyerName}` : 'System Dividend'} • <span className="font-mono text-[10px]">{tx.timestamp.length >= 19 ? tx.timestamp.substring(11, 19) : tx.timestamp}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-sm font-bold text-indigo-500 font-mono tabular-nums">
                    +{tx.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Br
                  </div>
                  <div className={`text-[10px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Hash: {tx.txHash}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top Performers in Downline */}
        <div className={`border rounded-2xl p-5 shadow-sm transition-all ${
          isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-md'
        }`}>
          <div className={`flex items-center justify-between pb-3 border-b ${
            isDark ? 'border-slate-800' : 'border-slate-200'
          }`}>
            <h3 className={`text-base font-bold font-display flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              <Zap className="w-4 h-4 text-amber-500" /> Top Performing Downlines
            </h3>
            <button 
              onClick={() => setActiveTab('network')}
              className="text-xs text-indigo-500 hover:text-indigo-600 font-bold"
            >
              Explore Network →
            </button>
          </div>

          <div className="mt-3 space-y-3">
            {downlines.slice(0, 4).map((member) => (
              <div key={member.id} className={`p-3 rounded-2xl flex items-center justify-between border transition-all ${
                isDark ? 'bg-slate-950/60 border-slate-800/80' : 'bg-slate-50/80 border-slate-200'
              }`}>
                <div className="flex items-center gap-3">
                  <img src={member.avatar} alt={member.name} className="w-9 h-9 rounded-xl object-cover ring-1 ring-slate-300 dark:ring-slate-700 shadow-xs" />
                  <div>
                    <div className={`text-xs font-bold flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {member.name}
                      <span className="text-[10px] font-bold px-2 py-0.2 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                        {member.rank}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Tier {member.tier} • {member.directReferralsCount} Directs • {member.totalSalesCount} Sales
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-xs font-bold text-indigo-500 font-mono">
                    {member.pvMonthly.toLocaleString()} Br PV
                  </div>
                  <div className="text-[10px] text-indigo-500 font-bold">
                    +{member.earningsContributedToYou.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Br to you
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
        </>
      )}

      {/* Tax information notice */}
      {isTaxFilingModalOpen && (
        <React.Suspense fallback={null}>
          <EthiopianTaxFilingModal
            isOpen={isTaxFilingModalOpen}
            onClose={() => setIsTaxFilingModalOpen(false)}
            isDark={isDark}
            lang={lang}
          />
        </React.Suspense>
      )}

    </div>
  );
};


