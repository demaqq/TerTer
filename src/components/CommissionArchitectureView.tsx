import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import {
  Layers,
  Percent,
  ExternalLink
} from 'lucide-react';
import { Language, translations } from '../utils/translations';
import { apiFetch } from '../utils/apiClient';

interface CommissionArchitectureViewProps {
  isDark: boolean;
  lang: Language;
}

interface CommissionPreviewTier {
  tierNum: number;
  ratePercent: string;
  rateDec: number;
  grossAmount: number;
  taxWithheld: number;
  netPayout: number;
}

interface CommissionPreviewResponse {
  saleAmountETB: number;
  taxWithholdingRate: number;
  platformFeePercent: number;
  affiliatePoolPercent: number;
  sellerProceedsPercent: number;
  totalUplinePoolETB: number;
  platformFeeETB: number;
  sellerBaseProceedsETB: number;
  uplineTiers: CommissionPreviewTier[];
}

export const CommissionArchitectureView: React.FC<CommissionArchitectureViewProps> = ({
  isDark,
  lang,
}) => {
  const t = translations[lang];
  const [saleAmount, setSaleAmount] = useState<number>(3000);
  const [taxWithholdingRate, setTaxWithholdingRate] = useState<number>(0);
  const [preview, setPreview] = useState<CommissionPreviewResponse>({
    saleAmountETB: 3000,
    taxWithholdingRate: 0,
    platformFeePercent: 0,
    affiliatePoolPercent: 0,
    sellerProceedsPercent: 0,
    totalUplinePoolETB: 0,
    platformFeeETB: 0,
    sellerBaseProceedsETB: 0,
    uplineTiers: [],
  });

  useEffect(() => {
    let active = true;
    apiFetch<CommissionPreviewResponse>('/api/commissions/preview', {
      method: 'POST',
      body: JSON.stringify({
        saleAmountETB: saleAmount,
        taxWithholdingRate,
      }),
    })
      .then(data => {
        if (active) setPreview(data);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [saleAmount, taxWithholdingRate]);

  const uplineTiers = preview.uplineTiers.map((tier) => ({
    ...tier,
    tier: `${t.level} ${tier.tierNum}`,
    role: tier.tierNum === 1
      ? lang === 'am' ? 'ቀጥታ አጋር' : 'Direct affiliate'
      : `${lang === 'am' ? 'የወራጅ ደረጃ' : 'Upline level'} ${tier.tierNum}`,
  }));

  const directRateDisplay = preview.uplineTiers[0]
    ? `${Number(preview.uplineTiers[0].ratePercent).toFixed(0)}%`
    : '—';

  return (
    <div className="space-y-6">
      
      {/* Header Banner */}
      <div className={`border rounded-2xl p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
        isDark ? 'bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border-indigo-500/30' : 'bg-gradient-to-r from-indigo-50 via-white to-purple-50 border-indigo-200'
      }`}>
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-indigo-500 mb-1">
            <Layers className="w-4 h-4 text-indigo-500" />
            <span>
              {t.demoOnly} • {preview.platformFeePercent.toFixed(0)}% {t.platformFeeTitle} • {directRateDisplay} {t.directRate} • {t.sellerShareTitle} {preview.sellerProceedsPercent.toFixed(2)}%
            </span>
          </div>
          <h1 className={`text-2xl font-black font-display tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {t.commissionPlanTitle}
          </h1>
          <p className={`text-xs mt-1 max-w-2xl ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            {t.commissionPlanDescription}
          </p>
        </div>

        {/* Dynamic Sale Amount Slider & TIN Compliance Switch */}
        <div className={`p-4 rounded-xl border shrink-0 min-w-[300px] shadow-sm space-y-2.5 ${
          isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-slate-400">{t.simulatedSale} (Br):</span>
            <span className="text-indigo-500 font-mono text-base font-black">Br {saleAmount.toLocaleString()}</span>
          </div>
          <input
            type="range"
            min={500}
            max={25000}
            step={500}
            value={saleAmount}
            onChange={(e) => setSaleAmount(parseInt(e.target.value))}
            className="w-full accent-indigo-500 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-500 font-mono">
            <span>Br 500</span>
            <span>Br 12,500</span>
            <span>Br 25,000</span>
          </div>

          <p className="text-[10px] leading-relaxed text-slate-500">
            {t.noPaymentProcessed} {t.simulatorTaxNote}
          </p>
        </div>
      </div>

      {/* Top 3-Way Macro Split Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        
        {/* Card 1: Peer Seller Net */}
        <div className={`p-5 rounded-2xl border shadow-lg relative overflow-hidden transition-colors ${
          isDark ? 'bg-slate-900/90 border-indigo-500/40' : 'bg-white border-indigo-300 shadow-sm'
        }`}>
          <div className="flex items-center justify-between text-xs font-bold text-indigo-500">
            <span>{t.sellerShareTitle}</span>
            <span className="font-mono text-sm">{preview.sellerProceedsPercent.toFixed(2)}%</span>
          </div>
          <div className="text-3xl font-black text-indigo-500 font-mono tabular-nums mt-2">
            Br {preview.sellerBaseProceedsETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className={`text-[11px] mt-2 space-y-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            <p>
              {t.sellerShareTitle}: <strong>{preview.sellerProceedsPercent.toFixed(2)}%</strong>.
            </p>
          </div>
        </div>

        {/* Card 2: 7-Level Unilevel Pool */}
        <div className={`p-5 rounded-2xl border shadow-lg relative overflow-hidden transition-colors ${
          isDark ? 'bg-slate-900/90 border-indigo-500/40' : 'bg-white border-indigo-300 shadow-sm'
        }`}>
          <div className="flex items-center justify-between text-xs font-bold text-indigo-500">
            <span>{t.affiliatePool}</span>
            <span className="font-mono text-sm">{preview.affiliatePoolPercent.toFixed(2)}%</span>
          </div>
          <div className="text-3xl font-black text-indigo-500 font-mono tabular-nums mt-2">
            Br {preview.totalUplinePoolETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className={`text-[11px] mt-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {t.rankSimulationNote}
          </p>
        </div>

        {/* Card 3: Platform Infrastructure */}
        <div className={`p-5 rounded-2xl border shadow-lg relative overflow-hidden transition-colors ${
          isDark ? 'bg-slate-900/90 border-amber-500/40' : 'bg-white border-amber-300 shadow-sm'
        }`}>
          <div className="flex items-center justify-between text-xs font-bold text-amber-500">
            <span>{t.platformFeeTitle}</span>
            <span className="font-mono text-sm">{preview.platformFeePercent.toFixed(2)}%</span>
          </div>
          <div className="text-3xl font-black text-amber-500 font-mono tabular-nums mt-2">
            Br {preview.platformFeeETB.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <p className={`text-[11px] mt-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {t.noPaymentProcessed}
          </p>
        </div>

      </div>

      {/* Recharts Bar Chart: 7-Level Halving Cascade */}
      <div className={`border rounded-2xl p-6 shadow-xl space-y-4 transition-colors ${
        isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b ${
          isDark ? 'border-slate-800/60' : 'border-slate-200'
        }`}>
          <div>
            <h2 className={`text-base font-bold font-display flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              <Percent className="w-5 h-5 text-indigo-500" />
              {t.commissionPlanTitle} (Br {saleAmount.toLocaleString()} {t.simulatedSale})
            </h2>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {t.commissionPlanDescription}
            </p>
          </div>

          {/* Tax Withholding rate control */}
          <div className="flex items-center gap-2">
            <span className={`text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              {lang === 'am' ? 'ምሳሌያዊ ተቀናሽ:' : 'Illustrative withholding:'}
            </span>
            <select
              value={taxWithholdingRate}
              onChange={(e) => setTaxWithholdingRate(parseInt(e.target.value))}
              className={`text-xs font-bold border rounded-lg px-2.5 py-1 ${
                isDark ? 'bg-slate-950 border-slate-800 text-indigo-300' : 'bg-slate-50 border-slate-300 text-indigo-700'
              }`}
            >
              <option value={0}>0% ({lang === 'am' ? 'ምሳሌ' : 'example'})</option>
              <option value={2}>2% ({lang === 'am' ? 'ምሳሌ' : 'example'})</option>
              <option value={20}>20% ({lang === 'am' ? 'ምሳሌ' : 'example'})</option>
            </select>
          </div>
        </div>

        {/* Recharts Bar Chart */}
        <div className="h-[280px] w-full pt-2">
          <ResponsiveContainer width="100%" height="100%" minHeight={260}>
            <BarChart data={uplineTiers} margin={{ top: 10, right: 10, left: -10, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#27231b' : '#ded6c4'} />
              <XAxis 
                dataKey="tier" 
                tick={{ fill: isDark ? '#a79d8a' : '#5a5345', fontSize: 11 }}
              />
              <YAxis 
                tick={{ fill: isDark ? '#a79d8a' : '#5a5345', fontSize: 11 }}
                tickFormatter={(val) => `Br ${val}`}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? '#17140f' : '#ffffff',
                  borderColor: isDark ? '#3f3a2e' : '#cbc2ae',
                  borderRadius: '0.75rem',
                  fontSize: '11px',
                  color: isDark ? '#ffffff' : '#17140f',
                }}
                formatter={(value: any, name: any) => [`Br ${Number(value || 0).toFixed(2)}`, name === 'grossAmount' ? t.grossCommission : name === 'netPayout' ? t.netPayable : t.taxWithheld]}
              />
              <Bar dataKey="grossAmount" name="Gross Commission" fill="#f08a00" radius={[4, 4, 0, 0]} />
              <Bar dataKey="netPayout" name="Net After Tax" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Full 7 Tiers Detailed Ledger Table */}
        <div className="overflow-x-auto pt-2">
          <table className="w-full text-left text-xs">
            <thead className={`text-[10px] uppercase font-bold border-b ${
              isDark ? 'bg-slate-950 text-slate-400 border-slate-800' : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}>
              <tr>
                <th className="px-3 py-2.5">{t.level}</th>
                <th className="px-3 py-2.5">{t.levelRole}</th>
                <th className="px-3 py-2.5">{t.splitRate}</th>
                <th className="px-3 py-2.5">{t.grossCommission} (Br)</th>
                <th className="px-3 py-2.5">{t.taxWithheld} ({taxWithholdingRate}%)</th>
                <th className="px-3 py-2.5 text-right">{t.netPayable} (Br)</th>
              </tr>
            </thead>
            <tbody className={`divide-y font-mono ${isDark ? 'divide-slate-800/60' : 'divide-slate-200'}`}>
              {uplineTiers.map((tier) => (
                <tr key={tier.tierNum} className={isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}>
                  <td className="px-3 py-2 font-bold font-sans">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      tier.tierNum === 1 ? 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-400' :
                      tier.tierNum <= 3 ? 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-400' : 
                      isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {t.level} {tier.tierNum}
                    </span>
                  </td>
                  <td className={`px-3 py-2 font-sans ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    {tier.role}
                  </td>
                  <td className="px-3 py-2 font-bold text-amber-500">
                    {tier.ratePercent}%
                  </td>
                  <td className={`px-3 py-2 font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    Br {tier.grossAmount.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-rose-400">
                    -Br {tier.taxWithheld.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-right font-black text-indigo-500">
                    +Br {tier.netPayout.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      </div>

      <div className={`p-4 rounded-xl border flex items-center justify-between text-xs ${
        isDark ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
      }`}>
        <div className="flex items-center gap-2">
          <ExternalLink className="w-4 h-4 text-indigo-400 shrink-0" />
          <span>
            <strong>{t.demoOnly}:</strong> {t.noPaymentProcessed} {t.simulatorTaxNote}
          </span>
        </div>
      </div>

    </div>
  );
};
