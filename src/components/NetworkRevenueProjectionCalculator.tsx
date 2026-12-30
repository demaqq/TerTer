import React, { useEffect, useState } from 'react';
import {
  Calculator,
  Users,
  Layers,
  ShieldCheck,
  Coins,
  Award,
} from 'lucide-react';
import { Language, translations, getRankTranslation } from '../utils/translations';
import { apiFetch } from '../utils/apiClient';
import type { RankTier } from '../types';

interface NetworkRevenueProjectionCalculatorProps {
  isDark?: boolean;
  lang?: Language;
}

interface NetworkProjectionTierRow {
  tier: number;
  ratePercent: string;
  memberCount: number;
  tierVolumeETB: number;
  commissionETB: number;
}

interface NetworkProjectionResult {
  platformFeePercent: string;
  sellerProceedsPercent: string;
  tierBreakdown: NetworkProjectionTierRow[];
  totalTeamMembers: number;
  totalTeamVolumeETB: number;
  totalMonthlyOverrideETB: number;
  personalRetailProceedsETB: number;
  grossMonthlyIncomeETB: number;
  grossAnnualIncomeETB: number;
  monthlyTaxWithheldETB: number;
  netTakeHomeMonthlyETB: number;
  netTakeHomeAnnualETB: number;
  projectedRank: RankTier;
  gvETB: number;
}

function getRankBadgeClass(rankName: RankTier): string {
  switch (rankName) {
    case 'Diamond':
      return 'bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-500/30';
    case 'Platinum':
      return 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border-cyan-500/30';
    case 'Gold':
      return 'bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border-indigo-500/30';
    case 'Silver':
      return 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30';
    default:
      return 'bg-slate-400/20 text-slate-700 dark:text-slate-300 border-slate-400/30';
  }
}

export const NetworkRevenueProjectionCalculator: React.FC<NetworkRevenueProjectionCalculatorProps> = ({
  isDark = true,
  lang = 'en',
}) => {
  const t = translations[lang];

  // Start from a small, ordinary example (one active partner, no growth, low sales) rather than a
  // large team, so the first number people see isn't read as what they can expect to earn.
  const [directRecruits, setDirectRecruits] = useState<number>(1);
  const [duplicationFactor, setDuplicationFactor] = useState<number>(1);
  const [monthlyVolumePerMemberETB, setMonthlyVolumePerMemberETB] = useState<number>(2500);
  const [personalRetailSalesETB, setPersonalRetailSalesETB] = useState<number>(5000);
  const [illustrativeWithholdingRate, setIllustrativeWithholdingRate] = useState<number>(0);

  const [projectionData, setProjectionData] = useState<NetworkProjectionResult>({
    platformFeePercent: '0.00',
    sellerProceedsPercent: '0.000',
    tierBreakdown: [],
    totalTeamMembers: 0,
    totalTeamVolumeETB: 0,
    totalMonthlyOverrideETB: 0,
    personalRetailProceedsETB: 0,
    grossMonthlyIncomeETB: 0,
    grossAnnualIncomeETB: 0,
    monthlyTaxWithheldETB: 0,
    netTakeHomeMonthlyETB: 0,
    netTakeHomeAnnualETB: 0,
    projectedRank: 'Bronze',
    gvETB: 0,
  });

  useEffect(() => {
    let active = true;
    apiFetch<NetworkProjectionResult>('/api/commissions/network-projection', {
      method: 'POST',
      body: JSON.stringify({
        directRecruits,
        duplicationFactor,
        monthlyVolumePerMemberETB,
        personalRetailSalesETB,
        illustrativeWithholdingRate,
      }),
    })
      .then(result => {
        if (active) setProjectionData(result);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [
    directRecruits,
    duplicationFactor,
    monthlyVolumePerMemberETB,
    personalRetailSalesETB,
    illustrativeWithholdingRate,
  ]);

  const handleApplyPreset = (scenario: 'starter' | 'growth' | 'leader') => {
    if (scenario === 'starter') {
      setDirectRecruits(3);
      setDuplicationFactor(2);
      setMonthlyVolumePerMemberETB(10000);
      setPersonalRetailSalesETB(15000);
    } else if (scenario === 'growth') {
      setDirectRecruits(5);
      setDuplicationFactor(3);
      setMonthlyVolumePerMemberETB(25000);
      setPersonalRetailSalesETB(45000);
    } else {
      setDirectRecruits(10);
      setDuplicationFactor(3.5);
      setMonthlyVolumePerMemberETB(50000);
      setPersonalRetailSalesETB(100000);
    }
  };

  const rankBadgeColor = getRankBadgeClass(projectionData.projectedRank);

  const displayMoney = (amountETB: number) => (
    <>
      <span className="text-xs font-bold mr-1 text-indigo-500">Br</span>
      {amountETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
    </>
  );

  const displayMoneyShort = (amountETB: number) => `${(amountETB / 1000).toFixed(1)}k Br`;

  return (
    <div className={`border rounded-2xl p-5 sm:p-6 shadow-xl space-y-6 transition-colors ${
      isDark 
        ? 'bg-gradient-to-br from-slate-900/90 via-slate-900/95 to-slate-950 border-slate-800' 
        : 'bg-white border-slate-200 shadow-sm'
    }`}>
      
      {/* Header Row */}
      <div className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b ${
        isDark ? 'border-slate-800/60' : 'border-slate-200'
      }`}>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-md shrink-0">
            <Calculator className="w-6 h-6 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className={`text-lg sm:text-xl font-bold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {lang === 'am' ? 'የኮሚሽን ክፍፍል ምሳሌ ማስያ' : 'Commission split example calculator'}
              </h2>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border font-mono ${rankBadgeColor}`}>
                ★ {getRankTranslation(projectionData.projectedRank, lang)}
              </span>
            </div>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {lang === 'am'
                ? 'ምሳሌ ብቻ፦ የ7 ደረጃ ክፍፍሉ የታሰበ የችርቻሮ ሽያጭን እንዴት እንደሚከፋፍል ያሳያል። የገቢ ትንበያ ወይም ቃል ኪዳን አይደለም። ኮሚሽን የሚገኘው ከእውነተኛ የችርቻሮ ሽያጭ ብቻ ሲሆን አብዛኞቹ ተሳታፊዎች ትንሽ ወይም ምንም አያገኙም።'
                : 'Example only: shows how the 7-level split would divide assumed retail sales. It is not a forecast or a promise of income. Commission comes only from real retail sales, and most participants earn little or nothing.'}
            </p>
          </div>
        </div>

        {/* Scenario Presets */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1">
            <button
              onClick={() => handleApplyPreset('starter')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors ${
                isDark ? 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
              }`}
            >
              {lang === 'am' ? '🌱 ጀማሪ (3x2)' : '🌱 Starter (3x2)'}
            </button>
            <button
              onClick={() => handleApplyPreset('growth')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors ${
                isDark ? 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-indigo-400' : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-700'
              }`}
            >
              {lang === 'am' ? '🚀 እድገት (5x3)' : '🚀 Growth (5x3)'}
            </button>
            <button
              onClick={() => handleApplyPreset('leader')}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg border transition-colors ${
                isDark ? 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-amber-600' : 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-700'
              }`}
            >
              {lang === 'am' ? '👑 መሪ (10x3.5)' : '👑 Leader (10x3.5)'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column */}
        <div className="lg:col-span-5 space-y-4">
          
          <div className={`p-4 rounded-xl border space-y-2 ${
            isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="flex justify-between items-center text-xs">
              <label className={`font-bold flex items-center gap-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                <Users className="w-4 h-4 text-indigo-500" />
                <span>{lang === 'am' ? 'ንቁ የችርቻሮ አጋሮች (ደረጃ 1):' : 'Active retail partners (Level 1):'}</span>
              </label>
              <span className="font-black font-mono text-sm text-indigo-500">
                {directRecruits} {lang === 'am' ? 'አጋሮች' : directRecruits === 1 ? 'partner' : 'partners'}
              </span>
            </div>
            <input
              aria-label={lang === 'am' ? 'ንቁ የችርቻሮ አጋሮች (ደረጃ 1)' : 'Active retail partners (Level 1)'}
              type="range"
              min={1}
              max={25}
              step={1}
              value={directRecruits}
              onChange={(e) => setDirectRecruits(parseInt(e.target.value))}
              className={`w-full accent-indigo-500 cursor-pointer h-2 rounded-lg ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}
            />
            <div className={`flex justify-between text-[10px] font-mono ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>
              <span>1</span>
              <span>10</span>
              <span>25</span>
            </div>
          </div>

          <div className={`p-4 rounded-xl border space-y-2 ${
            isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="flex justify-between items-center text-xs">
              <label className={`font-bold flex items-center gap-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                <Layers className="w-4 h-4 text-purple-500" />
                <span>{lang === 'am' ? 'የንቁ አጋሮች የእድገት ግምት (ደረጃ 2-7):' : 'Assumed active-partner growth (Levels 2-7):'}</span>
              </label>
              <span className="font-black font-mono text-sm text-purple-600 dark:text-purple-400">
                {duplicationFactor.toFixed(1)}x {lang === 'am' ? 'እድገት' : 'growth'}
              </span>
            </div>
            <input
              aria-label={lang === 'am' ? 'የወራጅ ማባዣ ምጣኔ' : 'Downline duplication factor'}
              type="range"
              min={1.0}
              max={5.0}
              step={0.5}
              value={duplicationFactor}
              onChange={(e) => setDuplicationFactor(parseFloat(e.target.value))}
              className={`w-full accent-purple-500 cursor-pointer h-2 rounded-lg ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}
            />
            <div className={`flex justify-between text-[10px] font-mono ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>
              <span>1.0x</span>
              <span>3.0x</span>
              <span>5.0x</span>
            </div>
          </div>

          <div className={`p-4 rounded-xl border space-y-2 ${
            isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="flex justify-between items-center text-xs">
              <label className={`font-bold flex items-center gap-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                <Coins className="w-4 h-4 text-purple-500" />
                <span>{lang === 'am' ? 'ወርሃዊ የሽያጭ መጠን በአባል:' : 'Avg. Monthly Volume / Member:'}</span>
              </label>
              <span className="font-black font-mono text-sm text-purple-600 dark:text-purple-400">
                Br {monthlyVolumePerMemberETB.toLocaleString()}
              </span>
            </div>
            <input
              aria-label={lang === 'am' ? 'ወርሃዊ የሽያጭ መጠን በአባል' : 'Average monthly volume per member'}
              type="range"
              min={2500}
              max={150000}
              step={2500}
              value={monthlyVolumePerMemberETB}
              onChange={(e) => setMonthlyVolumePerMemberETB(parseInt(e.target.value))}
              className={`w-full accent-purple-500 cursor-pointer h-2 rounded-lg ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}
            />
            <div className={`flex justify-between text-[10px] font-mono ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>
              <span>2.5k Br</span>
              <span>50k Br</span>
              <span>150k Br</span>
            </div>
          </div>

          <div className={`p-4 rounded-xl border space-y-2 ${
            isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="flex justify-between items-center text-xs">
              <label className={`font-bold flex items-center gap-1.5 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                <Award className="w-4 h-4 text-indigo-500" />
                <span>
                  {lang === 'am'
                    ? `የግል ሱቅ ሽያጭ (${projectionData.sellerProceedsPercent}% የተጣራ):`
                    : `Personal Retail Store Sales (${projectionData.sellerProceedsPercent}% Net):`}
                </span>
              </label>
              <span className="font-black font-mono text-sm text-indigo-500">
                Br {personalRetailSalesETB.toLocaleString()}
              </span>
            </div>
            <input
              aria-label={lang === 'am' ? 'የግል የችርቻሮ ሽያጭ' : 'Personal retail sales'}
              type="range"
              min={0}
              max={250000}
              step={5000}
              value={personalRetailSalesETB}
              onChange={(e) => setPersonalRetailSalesETB(parseInt(e.target.value))}
              className={`w-full accent-indigo-500 cursor-pointer h-2 rounded-lg ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}
            />
            <div className={`flex justify-between text-[10px] font-mono ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>
              <span>0 Br</span>
              <span>100k Br</span>
              <span>250k Br</span>
            </div>
          </div>

          <div className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
            isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-500" />
              <div>
                <span className={`font-bold block ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                  {lang === 'am' ? 'ምሳሌያዊ የተቀናሽ መጠን' : 'Illustrative withholding rate'}
                </span>
                <span className="text-[10px] text-slate-500">{t.simulatorTaxNote}</span>
              </div>
            </div>
            <select
              value={illustrativeWithholdingRate}
              onChange={(event) => setIllustrativeWithholdingRate(Number(event.target.value))}
              aria-label={lang === 'am' ? 'ምሳሌያዊ የተቀናሽ መጠን' : 'Illustrative withholding rate'}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold border ${
                isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-white border-slate-300 text-slate-800'
              }`}
            >
              <option value={0}>0%</option>
              <option value={2}>2% ({lang === 'am' ? 'ምሳሌ' : 'example'})</option>
              <option value={20}>20% ({lang === 'am' ? 'ምሳሌ' : 'example'})</option>
            </select>
          </div>

        </div>

        {/* Right Column */}
        <div className="lg:col-span-7 space-y-4">
          
          <div className={`p-5 rounded-2xl border relative overflow-hidden transition-all shadow-xl ${
            isDark 
              ? 'bg-gradient-to-br from-indigo-950/40 via-slate-900 to-slate-950 border-indigo-500/30' 
              : 'bg-gradient-to-br from-indigo-50/70 via-white to-purple-50/70 border-indigo-200'
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-indigo-500/20">
              <div>
                <span className="text-xs uppercase font-bold text-indigo-600 dark:text-indigo-400 tracking-wider">
                  {lang === 'am' ? 'የወር ምሳሌ ድምር (ትንበያ አይደለም)' : 'Example monthly total (not a forecast)'}
                </span>
                <div className={`text-3xl sm:text-4xl font-black font-mono tabular-nums mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  {displayMoney(projectionData.netTakeHomeMonthlyETB)}
                </div>
              </div>

              <div className="text-left sm:text-right">
                <span className="text-xs uppercase font-bold text-slate-500 tracking-wider">
                  {lang === 'am' ? 'የ12 ወር ምሳሌ ድምር' : 'Example 12-month total'}
                </span>
                <div className="text-xl sm:text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono tabular-nums mt-1">
                  {displayMoney(projectionData.netTakeHomeAnnualETB)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 text-xs font-mono">
              <div className={`p-2.5 rounded-xl border ${isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-white border-slate-200'}`}>
                <span className="text-[10px] text-slate-500 block font-sans">{lang === 'am' ? 'የቡድን መጠን (ምሳሌ):' : 'Example team size:'}</span>
                <span className="text-base font-extrabold text-indigo-600 dark:text-indigo-400">{projectionData.totalTeamMembers.toLocaleString()}</span>
                <span className="text-[10px] text-slate-500 font-sans block">{lang === 'am' ? 'በ7 ደረጃዎች' : 'Across 7 levels'}</span>
              </div>

              <div className={`p-2.5 rounded-xl border ${isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-white border-slate-200'}`}>
                <span className="text-[10px] text-slate-500 block font-sans">{lang === 'am' ? 'የቡድን ወርሃዊ ሽያጭ (GV):' : 'Team monthly GV:'}</span>
                <span className="text-base font-extrabold text-purple-600 dark:text-purple-400">{displayMoneyShort(projectionData.totalTeamVolumeETB)}</span>
                <span className="text-[10px] text-slate-500 font-sans block">{lang === 'am' ? 'የቡድን ሽያጭ (በብር)' : 'Team GV in Birr'}</span>
              </div>

              <div className={`p-2.5 rounded-xl border ${isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-white border-slate-200'}`}>
                <span className="text-[10px] text-slate-500 block font-sans">{lang === 'am' ? 'ምሳሌያዊ ተቀናሽ:' : 'Illustrative withholding:'}</span>
                <span className="text-base font-extrabold text-amber-600 dark:text-amber-400">{displayMoneyShort(projectionData.monthlyTaxWithheldETB)}/mo</span>
                <span className="text-[10px] text-slate-500 font-sans block">{illustrativeWithholdingRate}% {lang === 'am' ? 'ምሳሌ' : 'example only'}</span>
              </div>
            </div>
          </div>

          <div className={`rounded-xl border overflow-hidden shadow-md ${
            isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className={`p-3 border-b flex items-center justify-between ${
              isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-500" />
                <span className={`text-xs font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                  {lang === 'am' ? 'የ7 ደረጃ ክፍፍል ምሳሌ' : '7-level split example'}
                </span>
              </div>
              <span className="text-[10px] text-slate-500 font-mono">
                {lang === 'am' ? 'የመድረክ ክፍያ' : 'Platform fee'}: {projectionData.platformFeePercent}%
              </span>
            </div>

            <div className="overflow-x-auto max-h-56 overflow-y-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className={`text-[10px] uppercase font-bold border-b ${
                  isDark ? 'bg-slate-900/50 text-slate-400 border-slate-800' : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}>
                  <tr>
                    <th className="p-2.5">{lang === 'am' ? 'ደረጃ' : 'Level'}</th>
                    <th className="p-2.5">{lang === 'am' ? 'ድርሻ %' : 'Split %'}</th>
                    <th className="p-2.5">{lang === 'am' ? 'አባላት' : 'Members'}</th>
                    <th className="p-2.5">{lang === 'am' ? 'የደረጃ ሽያጭ' : 'Level volume'}</th>
                    <th className="p-2.5 text-right">{lang === 'am' ? 'የምሳሌ ኮሚሽን' : 'Example commission'}</th>
                  </tr>
                </thead>
                <tbody className={`divide-y text-[11px] ${
                  isDark ? 'divide-slate-800/60 text-slate-300' : 'divide-slate-100 text-slate-700'
                }`}>
                  <tr className={isDark ? 'bg-indigo-950/20' : 'bg-indigo-50/50'}>
                    <td className="p-2.5 font-bold text-indigo-500 font-sans">{lang === 'am' ? 'የግል ሱቅ' : 'Personal store'}</td>
                    <td className="p-2.5 text-indigo-500 font-bold">{projectionData.sellerProceedsPercent}%</td>
                    <td className="p-2.5 font-sans">{lang === 'am' ? 'እርስዎ' : 'You'}</td>
                    <td className="p-2.5">{displayMoney(personalRetailSalesETB)}</td>
                    <td className="p-2.5 text-right text-indigo-500 font-bold">{displayMoney(projectionData.personalRetailProceedsETB)}</td>
                  </tr>

                  {projectionData.tierBreakdown.map((row) => (
                    <tr key={row.tier} className={row.tier === 1 ? (isDark ? 'bg-indigo-950/20' : 'bg-indigo-50/40') : ''}>
                      <td className="p-2.5 font-bold font-sans flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${
                          row.tier === 1 ? 'bg-indigo-500' :
                          row.tier <= 3 ? 'bg-purple-500' : 'bg-slate-500'
                        }`} />
                        {lang === 'am' ? 'ደረጃ' : 'Level'} {row.tier}
                      </td>
                      <td className="p-2.5 font-bold text-indigo-400">{row.ratePercent}%</td>
                      <td className="p-2.5">{row.memberCount.toLocaleString()}</td>
                      <td className="p-2.5">{displayMoney(row.tierVolumeETB)}</td>
                      <td className="p-2.5 text-right font-bold text-purple-400">+{displayMoney(row.commissionETB)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={`p-2.5 border-t flex items-center justify-between text-xs font-bold ${
              isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
            }`}>
              <span className="font-sans">{lang === 'am' ? 'የወር ምሳሌ ድምር (ከተቀናሽ በፊት):' : 'Example monthly total (before withholding):'}</span>
              <span className="text-indigo-500 font-mono text-sm">{displayMoney(projectionData.grossMonthlyIncomeETB)}</span>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
