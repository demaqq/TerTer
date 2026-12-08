import React from 'react';
import { ExternalLink, Info, Receipt, X } from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { Language } from '../utils/translations';

interface EthiopianTaxFilingModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDark?: boolean;
  lang?: Language;
}

export const EthiopianTaxFilingModal: React.FC<EthiopianTaxFilingModalProps> = ({
  isOpen,
  onClose,
  isDark = true,
  lang = 'en',
}) => {
  useEscapeKey(isOpen, onClose);
  if (!isOpen) return null;

  const isAmharic = lang === 'am';

  return (
    <div role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'የግብር መረጃ ማስታወቂያ' : 'Tax information notice'} className={`fixed inset-0 z-50 flex items-center justify-center p-3 transition-all animate-fadeIn ${
      isDark ? 'bg-slate-950/80 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
    }`}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tax-notice-title"
        className={`w-full max-w-[94vw] sm:max-w-md md:max-w-lg max-h-[84vh] rounded-2xl border flex flex-col overflow-hidden transition-all ${
          isDark ? 'bg-slate-900 border-slate-800 text-white shadow-2xl shadow-indigo-950/60' : 'bg-white border-slate-300 text-slate-900 shadow-2xl'
        }`}
      >
        <div className={`px-4 py-3 border-b flex items-center justify-between ${
          isDark ? 'border-slate-800/80 bg-slate-900' : 'border-slate-200 bg-slate-50'
        }`}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <h2 id="tax-notice-title" className={`text-sm sm:text-base font-bold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {isAmharic ? 'የግብር መረጃ ማስታወሻ' : 'Tax information notice'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAmharic ? 'ዝጋ' : 'Close'}
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              isDark
                ? 'border-slate-700 bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                : 'border-slate-300 bg-slate-100 text-slate-700 hover:text-slate-950 hover:bg-slate-200'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs sm:text-sm overflow-y-auto">
          <div className={`p-3 rounded-xl border flex gap-2.5 ${
            isDark ? 'bg-amber-500/10 border-amber-500/20 text-amber-100' : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}>
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed text-xs">
              {isAmharic
                ? 'ይህ መተግበሪያ የግብር ማስገቢያ አያደርግም፣ የግብር መጠን አያረጋግጥም፣ ገንዘብም አይቆርጥም ወይም አያስቀምጥም። የሚታዩት ስሌቶች ምሳሌያዊ ብቻ ናቸው።'
                : 'This app does not file taxes, determine applicable tax rates, withhold funds, or deposit funds with a tax authority. Any calculations shown are illustrative only.'}
            </p>
          </div>
          <p className={`leading-relaxed text-xs ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
            {isAmharic
              ? 'የግብር ህጎችና ግዴታዎች እንደ ሁኔታዎ ሊለያዩ ይችላሉ። ለአሁኑ እና ትክክለኛ መረጃ የኢትዮጵያን የገቢዎች ሚኒስቴር ወይም ብቁ የግብር ባለሙያ ያማክሩ።'
              : 'Tax rules and obligations depend on your circumstances and may change. Consult the Ethiopian Ministry of Revenues or a qualified tax professional for current, personalized guidance.'}
          </p>
          <a
            href="https://www.mor.gov.et"
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
              isDark ? 'text-indigo-300 hover:text-indigo-200' : 'text-indigo-700 hover:text-indigo-600'
            }`}
          >
            <span>{isAmharic ? 'ወደ ገቢዎች ሚኒስቴር ድረ-ገጽ ይሂዱ' : 'Visit the Ministry of Revenues website'}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className={`px-4 py-3 border-t flex justify-end ${
          isDark ? 'border-slate-800/80 bg-slate-900' : 'border-slate-200 bg-slate-50'
        }`}>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition-colors shadow-sm cursor-pointer"
          >
            {isAmharic ? 'ዝጋ' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};


