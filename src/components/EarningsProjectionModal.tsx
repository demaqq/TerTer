import React, { useState } from 'react';
import {
  X,
  Calculator,
  ShieldCheck
} from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { Language, translations } from '../utils/translations';
import { useServerCalculation } from '../hooks/useServerCalculation';
import { CalculationError } from './CalculationError';

interface EarningsProjectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark: boolean;
  lang: Language;
}

type ScenarioPresetKey = 'halving' | 'stepDown' | 'balanced';

interface ScenarioLevelRow {
  level: number;
  ratePercent: number;
  membersCount: number;
  levelVolume: number;
  commissionAmount: number;
}

interface UnilevelScenarioResult {
  levelRates: number[];
  totalUplinePoolPercent: number;
  platformFeePercent: number;
  sellerNetMarginPercent: number;
  affiliatePoolCapPercent: number;
  levels: ScenarioLevelRow[];
  totalMembers: number;
  totalMonthlyCommissions: number;
  totalAnnualCommissions: number;
  totalMonthlyVolume: number;
}

const DEFAULT_SCENARIO: UnilevelScenarioResult = {
  levelRates: [0, 0, 0, 0, 0, 0, 0],
  totalUplinePoolPercent: 0,
  platformFeePercent: 0,
  sellerNetMarginPercent: 0,
  affiliatePoolCapPercent: 0,
  levels: [],
  totalMembers: 0,
  totalMonthlyCommissions: 0,
  totalAnnualCommissions: 0,
  totalMonthlyVolume: 0,
};

export const EarningsProjectionModal: React.FC<EarningsProjectionModalProps> = ({
  isOpen,
  onClose,
  isDark,
  lang,
}) => {
  useEscapeKey(isOpen, onClose);
  const t = translations[lang];
  const L = (en: string, am: string) => (lang === 'am' ? am : en);
  // Same small, ordinary starting example as the dashboard calculator.
  const [directRecruits, setDirectRecruits] = useState<number>(1);
  const [duplicationFactor, setDuplicationFactor] = useState<number>(2);
  const [monthlyVolumePerMember, setMonthlyVolumePerMember] = useState<number>(2500);
  const [presetKey, setPresetKey] = useState<ScenarioPresetKey | undefined>('halving');
  const [customRatesPercent, setCustomRatesPercent] = useState<number[] | undefined>(undefined);
  const { data: scenario, failed, retry } = useServerCalculation<UnilevelScenarioResult>(
    '/api/commissions/scenario',
    {
      directRecruits,
      duplicationFactor,
      monthlyVolumePerMemberETB: monthlyVolumePerMember,
      presetKey,
      customRatesPercent: presetKey ? undefined : customRatesPercent,
    },
    DEFAULT_SCENARIO,
    isOpen
  );

  const handleRateChange = (index: number, val: number) => {
    const baseRates = customRatesPercent ?? scenario.levelRates;
    const next = [...baseRates];
    next[index] = Number.isFinite(val) ? Math.max(0, val) : 0;
    setPresetKey(undefined);
    setCustomRatesPercent(next);
  };

  const applyPreset = (key: ScenarioPresetKey) => {
    setPresetKey(key);
    setCustomRatesPercent(undefined);
  };

  if (!isOpen) return null;

  const displayedRates = customRatesPercent ?? scenario.levelRates;
  const capPercent = scenario.affiliatePoolCapPercent;
  const isOverCap = capPercent > 0 && displayedRates.reduce((sum, rate) => sum + rate, 0) > capPercent + 0.001;

  return (
    <div role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'የገቢ ትንበያ' : 'Earnings projection'} className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-3 transition-all ${
      isDark ? 'bg-slate-950/80 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
    }`}>
      <div className={`w-full max-w-[96vw] sm:max-w-xl lg:max-w-2xl max-h-[86vh] sm:max-h-[84vh] rounded-t-2xl sm:rounded-2xl border flex flex-col overflow-hidden transition-all mx-auto ${
        isDark ? 'bg-slate-900 border-slate-800 text-white shadow-2xl shadow-indigo-950/60' : 'bg-white border-slate-300 text-slate-900 shadow-2xl'
      }`}>
        
        {/* Mobile Drag Handle */}
        <div className="w-9 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto my-2 sm:hidden shrink-0" />

        {/* Modal Header */}
        <div className={`px-4 py-3 border-b flex items-center justify-between shrink-0 ${
          isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-slate-50'
        }`}>
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-400">
              <Calculator className="w-3.5 h-3.5" />
              <span>{lang === 'am' ? 'የ7 ደረጃ የገቢ ምሳሌ' : '7-level earnings scenario'}</span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold font-display">
              {lang === 'am' ? 'የ7 ደረጃ የገቢ ምሳሌ' : '7-level earnings scenario'}
            </h2>
          </div>

          <button
            onClick={onClose}
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              isDark
                ? 'border-slate-700 bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                : 'border-slate-300 bg-slate-100 text-slate-700 hover:text-slate-950 hover:bg-slate-200'
            }`}
            aria-label={L('Close', 'ዝጋ')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5 text-xs">
          {failed && <CalculationError lang={lang} onRetry={retry} />}
          
          {/* Anti-Inflation Split Bar */}
          <div className={`p-4 rounded-xl border space-y-3 ${
            isDark ? 'bg-slate-950 border-indigo-500/30' : 'bg-slate-50 border-indigo-300'
          }`}>
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5 text-indigo-700 dark:text-indigo-400">
                <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                {t.commissionPlanTitle} ({L('100% of product sale', 'ከምርት ሽያጭ 100%')})
              </span>
            </div>

            {/* Visual Percentage Split Bar */}
            <div className="w-full h-5 rounded-full overflow-hidden flex text-[10px] font-black font-mono shadow-inner border border-slate-300 dark:border-slate-700">
              <div 
                className="bg-indigo-600 h-full flex items-center justify-center transition-all text-slate-950" 
                style={{ width: `${scenario.sellerNetMarginPercent}%` }} 
                title={t.sellerShareTitle}
              >
                {scenario.sellerNetMarginPercent.toFixed(1)}% {t.sellerShareTitle}
              </div>
              <div 
                className="bg-purple-600 h-full flex items-center justify-center transition-all text-white overflow-hidden whitespace-nowrap" 
                style={{ width: `${scenario.totalUplinePoolPercent}%` }} 
                title={t.affiliatePool}
              >
                <span className="truncate px-1">{scenario.totalUplinePoolPercent.toFixed(1)}%<span className="hidden sm:inline"> {t.affiliatePool}</span></span>
              </div>
              <div 
                className="bg-amber-600 h-full flex items-center justify-center transition-all text-white" 
                style={{ width: `${scenario.platformFeePercent}%` }} 
                title={t.platformFeeTitle}
              >
                {scenario.platformFeePercent.toFixed(0)}%
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] pt-1">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0" />
                <span><strong>{scenario.sellerNetMarginPercent.toFixed(2)}% {t.sellerShareTitle}</strong></span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-purple-600 shrink-0" />
                <span><strong>{scenario.totalUplinePoolPercent.toFixed(2)}% {t.affiliatePool}</strong> ({L('7 levels', '7 ደረጃዎች')})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-600 shrink-0" />
                <span><strong>{scenario.platformFeePercent.toFixed(2)}% {t.platformFeeTitle}</strong></span>
              </div>
            </div>
            <p className={`text-[10px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {t.retailRankNote} {t.noPaymentProcessed}
            </p>
          </div>

          {/* Presets Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>{lang === 'am' ? 'የኮሚሽን ምሳሌዎች:' : 'Commission scenarios:'}</span>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => applyPreset('halving')}
                className={`px-3 py-1.5 min-h-[36px] text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                  presetKey === 'halving'
                    ? 'bg-indigo-600 text-white shadow-sm border-indigo-500'
                    : isDark ? 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white' : 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200'
                }`}
              >
                {lang === 'am' ? 'ቋሚ የክፍፍል እቅድ' : 'Fixed waterfall'}
              </button>
              <button
                onClick={() => applyPreset('stepDown')}
                className={`px-3 py-1.5 min-h-[36px] text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                  presetKey === 'stepDown'
                    ? 'bg-indigo-600 text-white shadow-sm border-indigo-500'
                    : isDark ? 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white' : 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200'
                }`}
              >
                {lang === 'am' ? 'የደረጃ መቀነሻ ምሳሌ' : 'Step-down scenario'}
              </button>
              <button
                onClick={() => applyPreset('balanced')}
                className={`px-3 py-1.5 min-h-[36px] text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                  presetKey === 'balanced'
                    ? 'bg-indigo-600 text-white shadow-sm border-indigo-500'
                    : isDark ? 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white' : 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200'
                }`}
              >
                {lang === 'am' ? 'ሚዛናዊ ምሳሌ' : 'Balanced scenario'}
              </button>
            </div>
          </div>

          {/* Interactive Sliders */}
          <div className={`p-4 rounded-xl border grid grid-cols-1 sm:grid-cols-3 gap-5 ${
            isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-300'
          }`}>
            
            {/* Slider 1 */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{lang === 'am' ? 'ንቁ የችርቻሮ አጋሮች (ደረጃ 1):' : 'Active retail partners (Level 1):'}</span>
                <span className="text-indigo-700 dark:text-indigo-400 font-mono text-sm font-black">{directRecruits} {lang === 'am' ? 'አጋሮች' : directRecruits === 1 ? 'partner' : 'partners'}</span>
              </div>
              <input
                type="range"
                aria-label={L('Active retail partners at level 1', 'ንቁ የችርቻሮ አጋሮች በደረጃ 1')}
                min={1}
                max={15}
                step={1}
                value={directRecruits}
                onChange={(e) => setDirectRecruits(parseInt(e.target.value))}
                className="w-full accent-indigo-500 cursor-pointer h-2"
              />
              <div className={`flex justify-between text-[10px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                <span>{L('1 partner', '1 አጋር')}</span>
                <span>{L('8 partners', '8 አጋሮች')}</span>
                <span>{L('15 partners', '15 አጋሮች')}</span>
              </div>
            </div>

            {/* Slider 2 */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{lang === 'am' ? 'የንቁ አጋሮች የእድገት ግምት (ደረጃ 2-7):' : 'Assumed active-partner growth (Levels 2-7):'}</span>
                <span className="text-purple-700 dark:text-purple-400 font-mono text-sm font-black">{duplicationFactor}x</span>
              </div>
              <input
                type="range"
                aria-label={L('Assumed partner growth, levels 2 to 7', 'የአጋሮች የእድገት ግምት፣ ደረጃ 2-7')}
                min={2}
                max={5}
                step={1}
                value={duplicationFactor}
                onChange={(e) => setDuplicationFactor(parseInt(e.target.value))}
                className="w-full accent-purple-500 cursor-pointer h-2"
              />
              <div className={`flex justify-between text-[10px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                <span>2x</span>
                <span>3.5x</span>
                <span>5x</span>
              </div>
            </div>

            {/* Slider 3 */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{lang === 'am' ? 'የአጋር ወርሃዊ ችርቻሮ ሽያጭ አማካይ:' : 'Average monthly retail sales per partner:'}</span>
                <span className="text-indigo-700 dark:text-indigo-400 font-mono text-sm font-black">{monthlyVolumePerMember.toLocaleString()} {L('Br/mo', 'ብር/ወር')}</span>
              </div>
              <input
                type="range"
                aria-label={L('Average monthly retail sales per partner', 'የአጋር ወርሃዊ ችርቻሮ ሽያጭ አማካይ')}
                min={500}
                max={100000}
                step={500}
                value={monthlyVolumePerMember}
                onChange={(e) => setMonthlyVolumePerMember(parseInt(e.target.value))}
                className="w-full accent-indigo-500 cursor-pointer h-2"
              />
              <div className={`flex justify-between text-[10px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                <span>500 Br</span>
                <span>50k Br</span>
                <span>100k Br</span>
              </div>
            </div>

          </div>

          {/* Projected Total KPI Summary Cards */}
          <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
            
            <div className={`p-2.5 sm:p-3 rounded-xl border text-center ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'
            }`}>
              <span className={`text-[10px] font-bold block uppercase truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{L('Per month (example)', 'በወር (ምሳሌ)')}</span>
              <div className="text-base sm:text-xl font-black text-indigo-700 dark:text-indigo-400 font-mono tabular-nums mt-0.5">
                {Math.round(scenario.totalMonthlyCommissions).toLocaleString()} Br
                <span className={`text-[10px] font-normal font-sans ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{L('/mo', '/ወር')}</span>
              </div>
            </div>

            <div className={`p-2.5 sm:p-3 rounded-xl border text-center ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'
            }`}>
              <span className={`text-[10px] font-bold block uppercase truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{L('Per year (example)', 'በዓመት (ምሳሌ)')}</span>
              <div className="text-base sm:text-xl font-black text-indigo-700 dark:text-indigo-400 font-mono tabular-nums mt-0.5">
                {Math.round(scenario.totalAnnualCommissions).toLocaleString()} Br
                <span className={`text-[10px] font-normal font-sans ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{L('/yr', '/ዓመት')}</span>
              </div>
            </div>

            <div className={`p-2.5 sm:p-3 rounded-xl border text-center ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'
            }`}>
              <span className={`text-[10px] font-bold block uppercase truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{L('Network size', 'የአውታረ መረብ መጠን')}</span>
              <div className="text-base sm:text-xl font-black text-purple-700 dark:text-purple-400 font-mono tabular-nums mt-0.5">
                {scenario.totalMembers.toLocaleString()}
                <span className={`text-[10px] font-normal font-sans hidden sm:inline ${isDark ? 'text-slate-400' : 'text-slate-600'}`}> {L('partners', 'አጋሮች')}</span>
              </div>
            </div>

          </div>

          {/* 7 Levels Editable Table */}
          <div className={`border rounded-xl overflow-hidden ${
            isDark ? 'border-slate-800' : 'border-slate-300'
          }`}>
            <div className={`px-4 py-2.5 font-bold text-xs border-b flex items-center justify-between ${
              isDark ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-slate-100 border-slate-300 text-slate-800'
            }`}>
              <span>{L('Commission by level', 'ኮሚሽን በየደረጃው')}</span>
              <span className="text-[11px] font-mono text-indigo-700 dark:text-indigo-400">{L('Total', 'ጠቅላላ')}: {scenario.totalUplinePoolPercent.toFixed(2)}%</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className={`text-[10px] uppercase font-bold border-b ${
                  isDark ? 'bg-slate-950 text-slate-400 border-slate-800' : 'bg-slate-100 text-slate-700 border-slate-300'
                }`}>
                  <tr>
                    <th className="px-3 py-2.5">{L('Level', 'ደረጃ')}</th>
                    <th className="px-3 py-2.5">{L('Rate (%)', 'ምጣኔ (%)')}</th>
                    <th className="px-3 py-2.5">{L('Partners', 'አጋሮች')}</th>
                    <th className="px-3 py-2.5">{L('Sales volume', 'የሽያጭ መጠን')}</th>
                    <th className="px-3 py-2.5 text-right">{L('Per month', 'በወር')}</th>
                  </tr>
                </thead>
                <tbody className={`divide-y font-mono ${
                  isDark ? 'divide-slate-800/60' : 'divide-slate-200'
                }`}>
                  {scenario.levels.map((lvl, idx) => (
                    <tr key={lvl.level} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}>
                      <td className="px-3 py-2 font-bold font-sans">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          lvl.level === 1 ? 'bg-indigo-500/20 text-indigo-700 dark:text-indigo-400' :
                          lvl.level <= 3 ? 'bg-indigo-500/20 text-indigo-700 dark:text-indigo-400' :
                          isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-800'
                        }`}>
                          {L('Level', 'ደረጃ')} {lvl.level}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            aria-label={L(`Rate for level ${lvl.level}`, `የደረጃ ${lvl.level} ምጣኔ`)}
                            step="0.001"
                            min="0"
                            max="50"
                            value={displayedRates[idx] ?? lvl.ratePercent}
                            onChange={(e) => handleRateChange(idx, parseFloat(e.target.value))}
                            className={`w-16 sm:w-20 px-2 py-1 rounded border text-xs font-bold font-mono focus:outline-none focus:border-indigo-500 ${
                              isDark ? 'bg-slate-950 border-slate-700 text-amber-400' : 'bg-white border-slate-300 text-amber-800'
                            }`}
                          />
                          <span className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>%</span>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                        {lvl.membersCount.toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                        {Math.round(lvl.levelVolume).toLocaleString()} Br
                      </td>
                      <td className="px-3 py-2 text-right font-bold text-indigo-700 dark:text-indigo-400">
                        +{Math.round(lvl.commissionAmount).toLocaleString()} Br
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {isOverCap && (
              <p role="status" className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                {L(
                  `All levels together can pay at most ${capPercent.toFixed(2)}%. Rates used here, levels 1 to 7: ${scenario.levelRates.map(r => `${Number(r.toFixed(3))}%`).join(', ')}.`,
                  `ሁሉም ደረጃዎች በአንድ ላይ ቢበዛ ${capPercent.toFixed(2)}% መክፈል ይችላሉ። እዚህ የተጠቀምነው ከደረጃ 1 እስከ 7፦ ${scenario.levelRates.map(r => `${Number(r.toFixed(3))}%`).join('፣ ')}።`
                )}
              </p>
            )}
          </div>

        </div>

        {/* Sticky Modal Footer */}
        <div className={`p-3 sm:p-3.5 border-t flex items-center justify-between gap-2.5 shrink-0 ${
          isDark ? 'border-slate-800 bg-slate-950/80' : 'border-slate-200 bg-slate-50'
        }`}>
          <span className={`text-[11px] hidden sm:inline ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {L('Example figures only. Commission comes from real retail sales, and no income is guaranteed.', 'የምሳሌ አሃዞች ብቻ ናቸው። ኮሚሽን የሚገኘው ከእውነተኛ የችርቻሮ ሽያጭ ነው፤ ምንም ገቢ ዋስትና የለውም።')}
          </span>
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2 min-h-[38px] bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
          >
            {L('Close', 'ዝጋ')}
          </button>
        </div>

      </div>
    </div>
  );
};
