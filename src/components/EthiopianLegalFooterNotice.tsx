import React, { useState } from 'react';
import {
  Scale,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Lock,
  Building2,
  Receipt,
  CheckCircle2,
  Copy,
  Check
} from 'lucide-react';
import { Language } from '../utils/translations';
import { copyText } from '../utils/clipboard';

interface EthiopianLegalFooterNoticeProps {
  isDark?: boolean;
  lang?: Language;
}

export const EthiopianLegalFooterNotice: React.FC<EthiopianLegalFooterNoticeProps> = ({
  isDark = true,
  lang = 'en',
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const officialNoticeAm = 'የሙከራ ስሪት ማስታወቂያ፦ ይህ ምርት በህግ ወይም በታክስ ባለሙያ አልተገመገመም። ክፍያ፣ ኤስክሮው፣ KYC ወይም ታክስ አልተገናኘም። የኮሚሽን ክፍፍሉ ምሳሌ ብቻ ነው፤ ምልመላ ኮሚሽን አያመነጭም። ከመጀመርዎ በፊት ብቁ የአካባቢ የህግ፣ የታክስና የክፍያ ምክር ያግኙ።';

  const officialNoticeEn = 'Prototype notice: This product has not been reviewed by legal or tax professionals. Payments, escrow, KYC, and tax services are not connected. The commission split is illustrative only; recruiting does not generate commissions. Obtain qualified local legal, tax, and payment advice before launch.';

  const activeText = lang === 'am' ? officialNoticeAm : officialNoticeEn;

  const handleCopyNotice = async () => {
    const copied = await copyText(activeText);
    if (copied) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <footer className={`mt-12 mb-6 border rounded-2xl p-5 sm:p-6 transition-colors ${
      isDark ? 'bg-slate-900/90 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-700 shadow-sm'
    }`}>
      
      {/* Top Banner Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-500 flex items-center justify-center shrink-0">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className={`text-sm font-bold font-display ${isDark ? 'text-white' : 'text-slate-950'}`}>
                {lang === 'am' 
                  ? 'የሙከራ ስሪት ማስታወቂያ'
                  : 'Demo and commission disclosure'}
              </h3>
              <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                <CheckCircle2 className="w-3 h-3" /> {lang === 'am' ? 'ግምገማ ያስፈልጋል' : 'Review required'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'am'
                ? 'ክፍያ፣ ኤስክሮው፣ KYC ወይም ታክስ አልተገናኘም። የህግና የታክስ ምክር አይደለም።'
                : 'Payments, escrow, KYC, and tax services are not connected. Not legal or tax advice.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            onClick={handleCopyNotice}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              isDark ? 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
            }`}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-indigo-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? (lang === 'am' ? 'ተገልብጧል' : 'Copied') : (lang === 'am' ? 'ማስታወቂያውን ቅዳ' : 'Copy Notice')}</span>
          </button>

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              isDark ? 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-indigo-400' : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-indigo-700'
            }`}
          >
            <span>{isExpanded ? (lang === 'am' ? 'አሳጥር' : 'Collapse') : (lang === 'am' ? 'የዝግጁነት ክፍተቶችን ይመልከቱ' : 'View readiness gaps')}</span>
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Expandable Proclamations & Legal Code Breakdown */}
      {isExpanded && (
        <div className={`mt-5 pt-4 border-t space-y-4 text-xs animate-fadeIn ${
          isDark ? 'border-slate-800/60' : 'border-slate-200'
        }`}>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            
            {/* Act 1: Commercial Code */}
            <div className={`p-3.5 rounded-xl border space-y-1.5 ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className={`flex items-center gap-2 font-bold ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                <Building2 className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>{lang === 'am' ? 'የንግድ ውሎች' : 'Commercial terms'}</span>
              </div>
              <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {lang === 'am'
                  ? 'ማጣቀሻ ብቻ። ይህን ሞዴል ከመጠቀምዎ በፊት ብቁ የአካባቢ የህግ ግምገማ ያግኙ።'
                  : 'Reference only. Obtain qualified local legal review before using this model.'}
              </p>
            </div>

            {/* Act 2: Trade Competition */}
            <div className={`p-3.5 rounded-xl border space-y-1.5 ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className={`flex items-center gap-2 font-bold ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>{lang === 'am' ? 'ችርቻሮ-ተኮር ኮሚሽን' : 'Retail-first compensation'}</span>
              </div>
              <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {lang === 'am'
                  ? 'መተግበሪያው ህጋዊ ተገዢነትን አያረጋግጥም። ክፍያዎችን በእውነተኛ የደንበኛ ሽያጭ ላይ ይገንቡና የህግ ምክር ያግኙ።'
                  : 'The app does not determine legal compliance. Design compensation around genuine customer sales and obtain legal review.'}
              </p>
            </div>

            {/* Act 3: E-Commerce */}
            <div className={`p-3.5 rounded-xl border space-y-1.5 ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className={`flex items-center gap-2 font-bold ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                <Lock className="w-4 h-4 text-purple-500 shrink-0" />
                <span>{lang === 'am' ? 'ክፍያና ኤስክሮው' : 'Payments and escrow'}</span>
              </div>
              <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {lang === 'am'
                  ? 'በዚህ የሙከራ ስሪት ውስጥ ምንም የክፍያ፣ የኤሌክትሮኒክ ፊርማ ወይም የኤስክሮው አገልግሎት ንቁ አይደለም።'
                  : 'No payment, electronic-signature, or escrow service is active in this prototype.'}
              </p>
            </div>

            {/* Act 4: Tax & MoR */}
            <div className={`p-3.5 rounded-xl border space-y-1.5 ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className={`flex items-center gap-2 font-bold ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                <Receipt className="w-4 h-4 text-amber-500 shrink-0" />
                <span>{lang === 'am' ? 'ታክስና መዝገቦች' : 'Tax and records'}</span>
              </div>
              <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {lang === 'am'
                  ? 'ምንም የታክስ ስሌት፣ ተቀናሽ፣ ገቢ ማድረግ ወይም የታክስ ደረሰኝ አልተተገበረም።'
                  : 'No tax calculation, withholding, remittance, or tax receipt is implemented.'}
              </p>
            </div>

          </div>

          {/* Full Official Disclosure Text Box */}
          <div className={`p-4 rounded-xl font-mono text-[11px] leading-relaxed border ${
            isDark ? 'bg-slate-950 text-slate-300 border-slate-800' : 'bg-slate-50 text-slate-800 border-slate-200'
          }`}>
            {activeText}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
            <span>{lang === 'am' ? '© 2026 ተር ተር ኢትዮጵያ። የሙከራ ስሪት ብቻ።' : '© 2026 Ter-Ter Ethiopia. Demo prototype only.'}</span>
            <span>{lang === 'am' ? 'የአካባቢ የክፍያ አማራጮች ለምሳሌነት ብቻ የቀረቡ ናቸው' : 'Sample local settlement rails shown for demo illustration only'}</span>
          </div>

        </div>
      )}

    </footer>
  );
};


