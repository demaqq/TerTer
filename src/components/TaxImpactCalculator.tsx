import React, { useEffect, useState } from 'react';
import {
  Calculator,
  Wallet,
  Info
} from 'lucide-react';
import { Language } from '../utils/translations';
import { apiFetch } from '../utils/apiClient';

interface TaxImpactCalculatorProps {
  isDark?: boolean;
  lang?: Language;
}

interface TaxScenarioResult {
  grossETB: number;
  whtTaxRate: number;
  whtTaxETB: number;
  netLiquidPayoutETB: number;
  differenceBetweenExamplesETB: number;
}

export const TaxImpactCalculator: React.FC<TaxImpactCalculatorProps> = ({
  isDark = true,
  lang = 'en',
}) => {
  const [inputAmount, setInputAmount] = useState<number>(50000);
  const [taxRateMode, setTaxRateMode] = useState<20 | 2>(20);
  const [scenario, setScenario] = useState<TaxScenarioResult>({
    grossETB: 50000,
    whtTaxRate: 20,
    whtTaxETB: 10000,
    netLiquidPayoutETB: 40000,
    differenceBetweenExamplesETB: 9000,
  });

  useEffect(() => {
    let active = true;
    const safeInput = Number.isFinite(inputAmount) && inputAmount >= 0 ? inputAmount : 0;

    apiFetch<TaxScenarioResult>('/api/tax/scenario', {
      method: 'POST',
      body: JSON.stringify({
        inputAmount: safeInput,
        taxRateMode,
      }),
    })
      .then(result => {
        if (active) {
          setScenario(result);
        }
      })
      .catch(() => {
        // Retain last valid server calculation on transient network error
      });

    return () => {
      active = false;
    };
  }, [inputAmount, taxRateMode]);

  const presetsETB = [10000, 25000, 50000, 100000, 250000, 500000];

  const handlePresetClick = (etbVal: number) => {
    setInputAmount(etbVal);
  };

  return (
    <div className={`border rounded-2xl p-6 shadow-xl space-y-6 transition-all ${
      isDark 
        ? 'bg-gradient-to-br from-slate-900/90 via-slate-900/80 to-slate-950 border-slate-800' 
        : 'bg-white border-slate-200'
    }`}>
      {/* Header Row */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b ${
        isDark ? 'border-slate-800/60' : 'border-slate-200'
      }`}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className={`text-base font-bold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {lang === 'am' ? 'ምሳሌያዊ የታክስ ስሌት' : 'Illustrative Tax Scenario Calculator'}
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                {lang === 'am' ? 'ምሳሌ ብቻ' : 'Example only'}
              </span>
            </div>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {lang === 'am'
                ? 'የሚጠበቀውን ገቢ በብር ያስገቡና ምሳሌያዊ ስሌት ይመልከቱ። ይህ ህጋዊ የግብር ምክር ወይም እውነተኛ ተቀናሽ አይደለም።'
                : 'Enter projected ETB earnings to compare example rates. This is not tax advice, a legal rate determination, or an actual withholding.'}
            </p>
          </div>
        </div>

        <div className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold shrink-0 ${
          isDark ? 'bg-slate-950 border-slate-800 text-amber-400' : 'bg-amber-50 border-amber-200 text-amber-700'
        }`}>
          {lang === 'am' ? 'የኢትዮጵያ ብር (ETB)' : 'Ethiopian Birr (Br)'}
        </div>
      </div>

      {/* Interactive Controls & Sliders Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Input Column (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          
          {/* Main Earnings Input */}
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              {lang === 'am' ? 'የሚጠበቅ ጠቅላላ ገቢ' : 'Projected Gross Earnings / Commission:'}
            </label>
            <div className="relative">
              <span className={`absolute left-3.5 top-3 text-sm font-bold font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Br
              </span>
              <input
                aria-label={lang === 'am' ? 'የሚጠበቅ ጠቅላላ ገቢ በብር' : 'Projected gross earnings in Birr'}
                type="number"
                min={100}
                step={1000}
                value={inputAmount}
                onChange={(e) => setInputAmount(Math.max(0, Number(e.target.value)))}
                className={`w-full min-h-[48px] rounded-xl pl-12 pr-4 py-2 text-base font-black font-mono focus:outline-none focus:ring-2 focus:ring-amber-500 border transition-all ${
                  isDark 
                    ? 'bg-slate-950 border-slate-800 text-white' 
                    : 'bg-slate-50 border-slate-300 text-slate-950'
                }`}
              />
            </div>
            <div className={`text-[11px] mt-1 flex justify-between ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              <span>{lang === 'am' ? 'ሁሉም ስሌቶች በኢትዮጵያ ብር (ETB)' : 'Calculated natively in Ethiopian Birr (ETB)'}</span>
              <span>{scenario.grossETB.toLocaleString()} Br</span>
            </div>
          </div>

          {/* Quick Preset Buttons */}
          <div>
            <span className={`text-[11px] font-semibold block mb-1.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {lang === 'am' ? 'ፈጣን መምረጫዎች:' : 'Quick Presets:'}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {presetsETB.map((p) => {
                const isSelected = inputAmount === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handlePresetClick(p)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-mono font-bold transition-all border ${
                      isSelected 
                        ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm' 
                        : isDark ? 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700' : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {(p / 1000).toFixed(0)}k Br
                  </button>
                );
              })}
            </div>
          </div>

          {/* Range Slider */}
          <div className="pt-1">
            <div className={`flex justify-between text-[11px] font-mono mb-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <span>1k Br</span>
              <span>500k Br</span>
              <span>1M Br</span>
            </div>
            <input
              aria-label={lang === 'am' ? 'የሚጠበቅ ጠቅላላ ገቢ ማንሸራተቻ' : 'Projected gross earnings slider'}
              type="range"
              min={1000}
              max={1000000}
              step={5000}
              value={scenario.grossETB}
              onChange={(e) => setInputAmount(Number(e.target.value))}
              className={`w-full accent-amber-500 cursor-pointer h-2 rounded-lg ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}
            />
          </div>

          {/* Tax Rate Comparison Toggle */}
          <div className={`p-3 rounded-xl border space-y-2 ${
            isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <span className={`text-xs font-bold block ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
              {lang === 'am' ? 'ምሳሌያዊ ምጣኔ ምረጥ:' : 'Choose an example rate:'}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTaxRateMode(20)}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  taxRateMode === 20 
                    ? 'bg-amber-500/10 border-amber-500 text-amber-600 dark:text-amber-400 ring-1 ring-amber-500/50' 
                    : isDark ? 'border-slate-800 text-slate-400 hover:text-white' : 'border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <div className="text-xs font-bold">20% {lang === 'am' ? 'ምሳሌ' : 'example'}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{lang === 'am' ? 'ምሳሌያዊ ስሌት' : 'Illustrative scenario'}</div>
              </button>

              <button
                type="button"
                onClick={() => setTaxRateMode(2)}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  taxRateMode === 2 
                    ? 'bg-indigo-500/10 border-indigo-500 text-indigo-600 dark:text-indigo-400 ring-1 ring-indigo-500/50' 
                    : isDark ? 'border-slate-800 text-slate-400 hover:text-white' : 'border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <div className="text-xs font-bold">2% {lang === 'am' ? 'ምሳሌ' : 'example'}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{lang === 'am' ? 'ምሳሌያዊ ስሌት' : 'Illustrative scenario'}</div>
              </button>
            </div>
          </div>

        </div>

        {/* Right Output Column: Visual Net-of-Tax Results (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          
          {/* Main Net Payout Card */}
          <div className={`p-5 rounded-2xl border relative overflow-hidden transition-all ${
            isDark 
              ? 'bg-gradient-to-br from-indigo-950/30 via-slate-900 to-slate-950 border-indigo-500/30 shadow-2xl' 
              : 'bg-indigo-50/70 border-indigo-200 shadow-md'
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                <Wallet className="w-4 h-4" />
                <span>{lang === 'am' ? 'በምሳሌው የተጣራ መጠን' : 'Illustrative amount after example rate'}</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 font-bold">
                {100 - scenario.whtTaxRate}% Net
              </span>
            </div>

            <div className="text-3xl sm:text-4xl font-black text-indigo-600 dark:text-indigo-400 font-mono tabular-nums mt-2">
              {scenario.netLiquidPayoutETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-lg font-bold">Br</span>
            </div>
            <div className={`text-xs font-mono mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {lang === 'am' ? 'የተጣራ የኢትዮጵያ ብር (ETB) ምሳሌ' : 'Illustrative Ethiopian Birr (ETB) net amount'}
            </div>

            {/* Split Visual Progress Bar */}
            <div className="mt-4 space-y-1.5">
              <div className="flex justify-between text-[11px] font-bold">
                <span className="text-indigo-600 dark:text-indigo-400">Remaining: {scenario.netLiquidPayoutETB.toLocaleString(undefined, { maximumFractionDigits: 0 })} ETB</span>
                <span className="text-amber-600 dark:text-amber-500">{lang === 'am' ? 'ምሳሌያዊ ቅነሳ' : 'Example deduction'}: {scenario.whtTaxETB.toLocaleString(undefined, { maximumFractionDigits: 0 })} ETB</span>
              </div>
              <div className={`w-full h-4 rounded-full overflow-hidden border p-0.5 flex gap-1 ${
                isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-200 border-slate-300'
              }`}>
                <div 
                  className="h-full bg-gradient-to-r from-indigo-500 to-purple-400 rounded-l-full flex items-center justify-center text-[9px] font-black text-slate-950" 
                  style={{ width: `${100 - scenario.whtTaxRate}%` }}
                >
                  {100 - scenario.whtTaxRate}% DISBURSED
                </div>
                <div 
                  className="h-full bg-gradient-to-r from-amber-500 to-amber-500 rounded-r-full flex items-center justify-center text-[9px] font-black text-slate-950" 
                  style={{ width: `${scenario.whtTaxRate}%` }}
                >
                  {scenario.whtTaxRate}% WHT
                </div>
              </div>
            </div>
          </div>

          {/* Breakdown Comparison Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className={`p-3.5 rounded-xl border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <span className={`text-[10px] uppercase font-bold block ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'am' ? 'ጠቅላላ ገቢ (Gross)' : 'Gross Earnings'}
              </span>
              <span className={`text-base font-black font-mono mt-0.5 block ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {scenario.grossETB.toLocaleString()} Br
              </span>
              <span className="text-[10px] text-slate-500 font-mono">100% Gross ETB</span>
            </div>

            <div className={`p-3.5 rounded-xl border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-[10px] uppercase font-bold text-amber-600 dark:text-amber-400 block">
                {lang === 'am' ? `${scenario.whtTaxRate}% ምሳሌያዊ ቅነሳ` : `${scenario.whtTaxRate}% example deduction`}
              </span>
              <span className="text-base font-black text-amber-600 dark:text-amber-500 font-mono mt-0.5 block">
                -{scenario.whtTaxETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB
              </span>
              <span className="text-[10px] text-slate-500 font-mono">{lang === 'am' ? 'በእውነት አልተቀነሰም' : 'Not actually withheld'}</span>
            </div>

            <div className={`p-3.5 rounded-xl border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-[10px] uppercase font-bold text-indigo-600 dark:text-indigo-400 block">
                {lang === 'am' ? 'በሁለቱ ምሳሌዎች መካከል ያለ ልዩነት' : 'Difference between examples'}
              </span>
              <span className="text-base font-black text-indigo-600 dark:text-indigo-500 font-mono mt-0.5 block">
                {scenario.differenceBetweenExamplesETB.toLocaleString(undefined, { maximumFractionDigits: 0 })} ETB
              </span>
              <span className="text-[10px] text-slate-500 font-mono">{lang === 'am' ? 'የምሳሌ መጠኖች ብቻ' : 'Example rates only'}</span>
            </div>
          </div>

          {/* Financial Planning Advisory Box */}
          <div className={`p-3.5 rounded-xl border space-y-1.5 text-[11px] ${
            isDark ? 'bg-slate-950/60 border-slate-800 text-slate-300' : 'bg-amber-50/50 border-amber-200 text-slate-700'
          }`}>
            <div className="flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-400">
              <Info className="w-4 h-4 text-amber-500 shrink-0" />
              <span>{lang === 'am' ? 'አስፈላጊ ማስታወሻ' : 'Important notice'}</span>
            </div>
            <p className={`leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {lang === 'am' 
                ? 'ይህ ስሌት ምሳሌ ብቻ ነው። ታክስ አይቆርጥም፣ ገንዘብ አይይዝም፣ የህግ ወይም የግብር ምክርም አይደለም። ለትክክለኛ መረጃ ባለሙያ ያማክሩ።'
                : 'This is an example calculation only. It does not withhold or hold funds and is not legal or tax advice. Consult a qualified professional for guidance.'}
            </p>
          </div>

        </div>

      </div>

    </div>
  );
};
