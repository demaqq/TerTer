import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  Copy,
  Check,
  Lock,
  FileText,
  Shield,
  Percent,
  Receipt,
  Scale,
  Landmark,
  Building2,
  Globe2
} from 'lucide-react';

import { Language } from '../utils/translations';
import { copyText } from '../utils/clipboard';
import { ETHIOPIAN_LEGAL_FRAMEWORK, type EthiopianTaxBreakdown } from '../utils/ethiopianCompliance';
import { apiFetch } from '../utils/apiClient';
import { useCommerceConfig } from '../hooks/useCommerceConfig';

interface ComplianceAuditViewProps {
  isDark?: boolean;
  lang?: Language;
}

export const ComplianceAuditView: React.FC<ComplianceAuditViewProps> = ({ isDark = true, lang = 'en' }) => {
  const [copiedDisclosure, setCopiedDisclosure] = useState(false);
  const [activeTab, setActiveTab] = useState<'ethiopian' | 'global'>('ethiopian');

  const ethiopianDisclosureTextAm = 'ይህ የሙከራ ስሪት ህጋዊ ወይም የታክስ ተገዢነት ማረጋገጫ አይደለም። ክፍያ፣ ኤስክሮው፣ KYC ወይም የታክስ ስሌት አይከናወንም። የሚታየው የኮሚሽን ክፍፍል ምሳሌ ብቻ ነው፤ ከመጀመርዎ በፊት ብቁ የአካባቢ የህግና የታክስ ምክር ያግኙ።';
  const ethiopianDisclosureTextEn = 'This prototype is not a legal or tax compliance certification. It does not process payments, escrow, KYC, or tax calculations. The displayed commission split is illustrative only; obtain qualified local legal and tax advice before launch.';

  const currentDisclosure = lang === 'am' ? ethiopianDisclosureTextAm : ethiopianDisclosureTextEn;

  const handleCopyDisclosure = async () => {
    const copied = await copyText(currentDisclosure);
    if (copied) {
      setCopiedDisclosure(true);
      setTimeout(() => setCopiedDisclosure(false), 2000);
    }
  };

  const [sampleTax, setSampleTax] = useState<EthiopianTaxBreakdown | null>(null);
  const { config } = useCommerceConfig();

  useEffect(() => {
    let active = true;
    apiFetch<EthiopianTaxBreakdown>('/api/tax/calculate', {
      method: 'POST',
      body: JSON.stringify({ amountETB: 15000 }),
    })
      .then(data => {
        if (active) setSampleTax(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className={`border rounded-2xl p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
        isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-500 mb-1">
            <Scale className="w-4 h-4" />
            <span>{lang === 'am' ? 'የህግና የታክስ ዝግጁነት' : 'Compliance readiness (review required)'}</span>
          </div>
          <h1 className={`text-2xl font-extrabold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {lang === 'am' ? 'የህግና የታክስ ግምገማ ያስፈልጋል' : 'Compliance review required'}
          </h1>
          <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {lang === 'am'
              ? 'የሙከራ ስሪት ብቻ። ክፍያ፣ ኤስክሮው፣ KYC ወይም ታክስ አልተገናኘም፤ ምርቱ በህግ ወይም በታክስ ባለሙያ አልተገመገመም።'
              : 'Prototype only. Payments, escrow, KYC, and tax services are not connected; no legal or tax review has been completed.'}
          </p>
        </div>

        <div className="bg-indigo-500/10 border border-indigo-500/30 px-4 py-2.5 rounded-xl flex items-center gap-2 shrink-0">
          <CheckCircle2 className="w-5 h-5 text-indigo-500" />
          <div className="text-xs">
            <div className="font-bold text-indigo-500">
              {lang === 'am' ? 'የባለሙያ ግምገማ ያስፈልጋል' : 'Professional review required'}
            </div>
            <div className="text-[10px] text-slate-500 font-mono">
              {lang === 'am' ? 'የተገዢነት ማረጋገጫ የለም' : 'Not reviewed or certified'}
            </div>
          </div>
        </div>
      </div>

      {/* Ethiopian vs Global Framework Toggle */}
      <div className={`flex items-center gap-2 border-b pb-3 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
        <button
          onClick={() => setActiveTab('ethiopian')}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 ${
            activeTab === 'ethiopian'
              ? 'bg-indigo-600 text-slate-950 shadow-md'
              : isDark ? 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
          }`}
        >
          <Landmark className="w-4 h-4" />
          <span>{lang === 'am' ? 'የኢትዮጵያ ህጋዊ ማዕቀፍና ታክስ' : 'Ethiopian Proclamations & Tax (MoR)'}</span>
        </button>
        <button
          onClick={() => setActiveTab('global')}
          className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-2 ${
            activeTab === 'global'
              ? 'bg-indigo-600 text-white shadow-md'
              : isDark ? 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
          }`}
        >
          <Globe2 className="w-4 h-4" />
          <span>{lang === 'am' ? 'ዓለም አቀፍ የFTC እና EU መመሪያዎች' : 'Global FTC & EU MLM Softworks'}</span>
        </button>
      </div>

      {/* Main Framework Content */}
      {activeTab === 'ethiopian' ? (
        <div className="space-y-6">
          
          {/* Key Ethiopian Legal Pillars */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Pillar 1: Anti-Pyramid & Pure Retail Sales */}
            <div className={`border rounded-2xl p-5 shadow-xl space-y-3 transition-colors ${
              isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center font-bold">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className={`text-sm font-bold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {lang === 'am' ? ETHIOPIAN_LEGAL_FRAMEWORK.tradeCompetitionAct.nameAm : ETHIOPIAN_LEGAL_FRAMEWORK.tradeCompetitionAct.nameEn}
                  </h3>
                  <span className="text-[10px] text-indigo-400 font-semibold font-mono">
                    {lang === 'am' ? 'ማጣቀሻ ብቻ — የህግ ግምገማ አስፈላጊ ነው' : 'Reference only — legal review required'}
                  </span>
                </div>
              </div>
              <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {lang === 'am' 
                  ? ETHIOPIAN_LEGAL_FRAMEWORK.tradeCompetitionAct.complianceSummaryAm 
                  : ETHIOPIAN_LEGAL_FRAMEWORK.tradeCompetitionAct.complianceSummaryEn}
              </p>
              <div className="p-2.5 rounded-xl bg-indigo-500/5 border border-indigo-500/20 text-[11px] text-indigo-400 font-semibold flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'am' ? 'ተገዢነት በዚህ ስሪት አልተረጋገጠም' : 'Compliance has not been assessed in this prototype.'}</span>
              </div>
            </div>

            {/* Pillar 2: Ministry of Revenues (MoR) Tax & 2% Withholding */}
            <div className={`border rounded-2xl p-5 shadow-xl space-y-3 transition-colors ${
              isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center font-bold">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className={`text-sm font-bold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {lang === 'am' ? ETHIOPIAN_LEGAL_FRAMEWORK.morTaxCompliance.nameAm : ETHIOPIAN_LEGAL_FRAMEWORK.morTaxCompliance.nameEn}
                  </h3>
                  <span className="text-[10px] text-indigo-400 font-semibold font-mono">
                    {lang === 'am' ? 'የTIN ማረጋገጫና የታክስ ስሌት አልተገናኙም' : 'TIN validation and tax calculation are not connected'}
                  </span>
                </div>
              </div>
              <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {lang === 'am' 
                  ? ETHIOPIAN_LEGAL_FRAMEWORK.morTaxCompliance.complianceSummaryAm 
                  : ETHIOPIAN_LEGAL_FRAMEWORK.morTaxCompliance.complianceSummaryEn}
              </p>
              <div className="p-2.5 rounded-xl bg-indigo-500/5 border border-indigo-500/20 text-[11px] text-indigo-400 font-semibold flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'am' ? 'የታክስ ማስላት ወይም ማስታወቂያ አይዘጋጅም' : 'No tax is calculated or reported by the app.'}</span>
              </div>
            </div>

            {/* Pillar 3: E-Commerce Proclamation & Consumer Escrow */}
            <div className={`border rounded-2xl p-5 shadow-xl space-y-3 transition-colors ${
              isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center font-bold">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className={`text-sm font-bold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {lang === 'am' ? ETHIOPIAN_LEGAL_FRAMEWORK.electronicTransactionsAct.nameAm : ETHIOPIAN_LEGAL_FRAMEWORK.electronicTransactionsAct.nameEn}
                  </h3>
                  <span className="text-[10px] text-purple-400 font-semibold font-mono">
                    {lang === 'am' ? 'ኤስክሮውና የኤሌክትሮኒክ ውል አልተገናኙም' : 'Escrow and e-signature services are not connected'}
                  </span>
                </div>
              </div>
              <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {lang === 'am' 
                  ? ETHIOPIAN_LEGAL_FRAMEWORK.electronicTransactionsAct.complianceSummaryAm 
                  : ETHIOPIAN_LEGAL_FRAMEWORK.electronicTransactionsAct.complianceSummaryEn}
              </p>
            </div>

            {/* Pillar 4: National Bank of Ethiopia & Local Payment Rails */}
            <div className={`border rounded-2xl p-5 shadow-xl space-y-3 transition-colors ${
              isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className={`text-sm font-bold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {lang === 'am' ? ETHIOPIAN_LEGAL_FRAMEWORK.nbePaymentDirectives.nameAm : ETHIOPIAN_LEGAL_FRAMEWORK.nbePaymentDirectives.nameEn}
                  </h3>
                  <span className="text-[10px] text-amber-600 font-semibold font-mono">
                    {lang === 'am' ? 'የሙከራ ስሪት፤ እውነተኛ ክፍያ የለም' : 'Demo only; no live payment integration'}
                  </span>
                </div>
              </div>
              <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {lang === 'am' 
                  ? ETHIOPIAN_LEGAL_FRAMEWORK.nbePaymentDirectives.complianceSummaryAm 
                  : ETHIOPIAN_LEGAL_FRAMEWORK.nbePaymentDirectives.complianceSummaryEn}
              </p>
            </div>

          </div>

          {/* Ethiopian Tax & Revenue Split Demonstration */}
          <div className={`border rounded-2xl p-6 shadow-xl space-y-4 transition-colors ${
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className={`flex items-center justify-between pb-3 border-b ${isDark ? 'border-slate-800/40' : 'border-slate-200'}`}>
              <div>
                <h3 className={`text-base font-bold font-display flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  <Receipt className="w-5 h-5 text-indigo-400" />
                  <span>
                    {lang === 'am'
                      ? `ምሳሌያዊ የገቢ ክፍፍል (${Math.round(sampleTax?.grossETB ?? 0).toLocaleString()} ብር ሽያጭ)`
                      : `Illustrative revenue split (${Math.round(sampleTax?.grossETB ?? 0).toLocaleString()} ETB sale)`}
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  {lang === 'am' ? 'የሙከራ ስሌት ብቻ፤ የታክስ ምክር አይደለም' : 'Illustration only; not a tax calculation or advice'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[10px] font-bold text-slate-400 block">{lang === 'am' ? 'ጠቅላላ ሽያጭ' : 'Gross Retail Sale'}</span>
                <span className="text-base font-black text-indigo-400 font-mono mt-0.5 block">{(sampleTax?.grossETB ?? 0).toLocaleString()} ETB</span>
                <span className="text-[10px] text-slate-500">{lang === 'am' ? '100% የችርቻሮ ዋጋ' : '100% retail item price'}</span>
              </div>

              <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[10px] font-bold text-slate-400 block">{lang === 'am' ? `የሻጭ ገቢ (${config.rateSummary.sellerProceedsPercent}%)` : `Seller proceeds (${config.rateSummary.sellerProceedsPercent}%)`}</span>
                <span className="text-base font-black text-indigo-400 font-mono mt-0.5 block">{(sampleTax?.sellerNetETB ?? 0).toLocaleString()} ETB</span>
                <span className="text-[10px] text-slate-500">{lang === 'am' ? 'ክፍያ አልተፈጸመም' : 'No payment processed'}</span>
              </div>

              <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[10px] font-bold text-amber-600 block">{lang === 'am' ? `የአጋር ኮሚሽን ድርሻ (${config.rateSummary.affiliatePoolPercent}%)` : `Affiliate commission pool (${config.rateSummary.affiliatePoolPercent}%)`}</span>
                <span className="text-base font-black text-amber-600 font-mono mt-0.5 block">{(sampleTax?.totalAffiliatePoolETB ?? 0).toFixed(2)} ETB</span>
                <span className="text-[10px] text-slate-500">{lang === 'am' ? 'የሙከራ ስሌት' : 'Illustrative calculation'}</span>
              </div>

              <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[10px] font-bold text-purple-400 block">{lang === 'am' ? `የፕላትፎርም ክፍያ (${config.rateSummary.platformFeePercent}%)` : `Platform fee (${config.rateSummary.platformFeePercent}%)`}</span>
                <span className="text-base font-black text-purple-400 font-mono mt-0.5 block">{(sampleTax?.platformFeeETB ?? 0).toFixed(2)} ETB</span>
                <span className="text-[10px] text-slate-500">{lang === 'am' ? 'የሙከራ ስሌት' : 'Illustrative calculation'}</span>
              </div>
            </div>
          </div>

        </div>
      ) : (
        /* Global Framework View */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className={`border rounded-2xl p-6 shadow-xl space-y-3 transition-colors ${
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-bold uppercase ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {lang === 'am' ? 'የተረጋገጠ የችርቻሮ ሽያጭ መረጃ' : 'Verified retail sales data'}
              </span>
              <span className="text-xs font-mono font-bold text-indigo-500">{lang === 'am' ? 'አልተገናኘም' : 'Not connected'}</span>
            </div>
            <div className={`w-full h-3 rounded-full overflow-hidden border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
              <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-400 rounded-full" style={{ width: '0%' }} />
            </div>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {lang === 'am' ? 'በዚህ ስሪት የተረጋገጠ የሽያጭ መረጃ የለም።' : 'No verified retail-sales data is connected in this prototype.'}
            </p>
          </div>

          <div className={`border rounded-2xl p-6 shadow-xl space-y-3 transition-colors ${
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-bold uppercase ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {lang === 'am' ? 'የአጋር ኮሚሽን ገደብ' : 'Affiliate commission pool cap'}
              </span>
              <span className="text-xs font-mono font-bold text-indigo-500">Max {config.rateSummary.affiliatePoolPercent}%</span>
            </div>
            <div className={`flex items-center gap-2 text-xs font-mono p-2.5 rounded-xl border ${
              isDark ? 'text-indigo-300 bg-slate-950 border-slate-800' : 'text-indigo-700 bg-slate-50 border-slate-200'
            }`}>
              <Percent className="w-4 h-4 text-indigo-500 shrink-0" />
              <span className="truncate">{config.rateSummary.directTierPercent}% + {config.rateSummary.tier2Percent}% + … = {config.rateSummary.affiliatePoolPercent}%</span>
            </div>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {lang === 'am'
                ? 'የሽያጭ ገንዘብ እኩል እንዳይበልጥ የሚታየው ገደብ በሙከራ ስሌት ላይ ብቻ ነው። የመመለሻ፣ የክፍያና የሥራ ወጪዎች አልተካተቱም።'
                : 'The displayed cap is only a demo calculation. Refunds, payment fees, and operating costs are not included.'}
            </p>
          </div>

          <div className={`border rounded-2xl p-6 shadow-xl space-y-3 transition-colors ${
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-bold uppercase font-sans ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {lang === 'am' ? 'የምርት ደህንነት ግምገማ' : 'Product safety review'}
              </span>
              <span className="text-xs font-mono font-bold text-purple-500">{lang === 'am' ? 'አልተደረገም' : 'Not performed'}</span>
            </div>
            <div className={`flex items-center gap-2 text-xs p-2.5 rounded-xl border ${
              isDark ? 'text-slate-300 bg-slate-950 border-slate-800' : 'text-slate-700 bg-slate-50 border-slate-200'
            }`}>
              <Shield className="w-4 h-4 text-purple-500 shrink-0" />
              <span>{lang === 'am' ? 'በዚህ ስሪት ምርቶች አይገመገሙም።' : 'Listings are not moderated in this prototype.'}</span>
            </div>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {lang === 'am' ? 'የምርት ደህንነት ሂደት ከመጀመርዎ በፊት መዘጋጀት አለበት።' : 'Product safety and moderation policies must be established before launch.'}
            </p>
          </div>
        </div>
      )}

      {/* Mandatory Official Ethiopian & MoR Affiliate Disclosure Statement */}
      <div className={`border rounded-2xl p-6 shadow-xl space-y-4 transition-colors ${
        isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b ${isDark ? 'border-slate-800/40' : 'border-slate-200'}`}>
          <div>
            <h2 className={`text-base font-bold font-display flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              <FileText className="w-5 h-5 text-indigo-500" />
              <span>{lang === 'am' ? 'ምሳሌያዊ ማስታወቂያ (ህጋዊ አልተገመገመም)' : 'Sample disclosure (not legally reviewed)'}</span>
            </h2>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {lang === 'am' 
                ? 'ይህ ጽሑፍ ለሙከራ ብቻ ነው፤ ለህጋዊ ማስታወቂያ ከመጠቀምዎ በፊት ያስገምግሙት።'
                : 'Draft for demonstration only. Have it reviewed before using it as a legal disclosure.'}
            </p>
          </div>

          <button
            onClick={handleCopyDisclosure}
            className="px-4 py-2 bg-gradient-to-r from-indigo-500 to-purple-500 text-slate-950 rounded-xl text-xs font-extrabold transition-all flex items-center justify-center gap-1.5 shadow-md shrink-0"
          >
            {copiedDisclosure ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copiedDisclosure ? (lang === 'am' ? 'ተገልብጧል!' : 'Copied to Clipboard!') : (lang === 'am' ? 'ምሳሌውን ቅዳ' : 'Copy draft')}</span>
          </button>
        </div>

        <div className={`p-4 rounded-xl text-xs leading-relaxed border ${
          isDark ? 'bg-slate-950 text-slate-300 border-slate-800' : 'bg-slate-50 text-slate-700 border-slate-200'
        }`}>
          {currentDisclosure}
        </div>
      </div>

    </div>
  );
};


