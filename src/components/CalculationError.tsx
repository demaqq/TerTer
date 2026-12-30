import React from 'react';
import type { Language } from '../utils/translations';

export const CalculationError: React.FC<{ lang: Language; onRetry: () => void }> = ({ lang, onRetry }) => (
  <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
    <span>{lang === 'am' ? 'ስሌቱን ማዘመን አልተቻለም። የሚታዩት ቁጥሮች የቆዩ ናቸው።' : 'The calculation could not be updated. The numbers shown are out of date.'}</span>
    <button type="button" onClick={onRetry} className="underline font-bold cursor-pointer">
      {lang === 'am' ? 'እንደገና ይሞክሩ' : 'Try again'}
    </button>
  </div>
);
