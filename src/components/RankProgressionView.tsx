import React from 'react';
import {
  Trophy,
  Shield,
  Crown
} from 'lucide-react';
import { AffiliateUser } from '../types';
import { Language, translations, getRankTranslation } from '../utils/translations';
import { useCommerceConfig } from '../hooks/useCommerceConfig';

interface RankProgressionViewProps {
  currentUser: AffiliateUser;
  isDark?: boolean;
  lang?: Language;
}

export const RankProgressionView: React.FC<RankProgressionViewProps> = ({ currentUser, isDark = true, lang = 'en' }) => {
  const t = translations[lang];
  const { config } = useCommerceConfig();
  const ranks = config.ranks;
  const currentRankIndex = ranks.findIndex(r => r.name === currentUser.rank);
  const rankColumns = Array.from({ length: 7 }, (_, index) => index + 1);

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className={`border rounded-2xl p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${
        isDark 
          ? 'bg-slate-900/80 border-slate-800' 
          : 'bg-white border-slate-200 shadow-sm'
      }`}>
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-amber-500 mb-1">
            <Trophy className="w-4 h-4" />
            <span>{t.rankProgressEyebrow}</span>
          </div>
          <h1 className={`text-2xl font-extrabold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {t.rankProgressTitle}
          </h1>
          <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {t.rankProgressDescription}
          </p>
        </div>

        <div className={`p-3 rounded-2xl border shrink-0 text-center transition-all ${
          isDark ? 'bg-slate-950 border-amber-500/30' : 'bg-amber-50/80 border-amber-200'
        }`}>
          <div className={`text-[10px] uppercase font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{t.activeRank}</div>
          <div className="text-lg font-black text-amber-600 dark:text-amber-300 font-display flex items-center justify-center gap-1.5 mt-0.5">
            <Crown className="w-5 h-5 text-amber-500" /> {getRankTranslation(currentUser.rank, lang)}
          </div>
        </div>
      </div>

      {/* Rank Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {ranks.map((rank, idx) => {
          const isAchieved = idx <= currentRankIndex;
          const isCurrent = idx === currentRankIndex;

          return (
            <div
              key={rank.name}
              className={`rounded-2xl p-4 border transition-all flex flex-col justify-between relative overflow-hidden shadow-sm ${
                isCurrent 
                  ? isDark 
                    ? 'bg-slate-900 border-amber-400/80 shadow-xl shadow-amber-500/10 ring-2 ring-amber-400/20' 
                    : 'bg-white border-amber-500 shadow-md ring-2 ring-amber-500/20'
                  : isAchieved 
                  ? isDark ? 'bg-slate-900/90 border-slate-700' : 'bg-white border-slate-200'
                  : isDark ? 'bg-slate-950/60 border-slate-800/80 opacity-70' : 'bg-slate-50 border-slate-200 opacity-70'
              }`}
            >
              {isCurrent && (
                <div className="absolute top-0 right-0 bg-amber-500 text-slate-950 text-[9px] font-black uppercase px-2 py-0.5 rounded-bl">
                  {t.active}
                </div>
              )}

              <div>
                <div className="flex items-center gap-2">
                  <div className={`p-2 rounded-xl bg-gradient-to-br ${rank.badgeColor} text-white`}>
                    <Trophy className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className={`text-sm font-extrabold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>{getRankTranslation(rank.name, lang)}</h3>
                    <div className="text-[10px] text-amber-600 dark:text-amber-300 font-mono font-bold">
                      {(rank.directCommissionRate * 100).toFixed(0)}% {t.directRate}
                    </div>
                  </div>
                </div>

                <div className={`mt-3 space-y-1 text-[11px] font-mono ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  <div className="flex justify-between">
                    <span className={`font-sans ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{t.personalSalesVolume}:</span>
                    <span className="font-bold">{rank.pvThreshold.toLocaleString()} Br</span>
                  </div>
                  <div className="flex justify-between">
                    <span className={`font-sans ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{t.teamRetailVolume}:</span>
                    <span className="font-bold">{rank.gvThreshold.toLocaleString()} Br</span>
                  </div>
                </div>

                <div className={`mt-3 pt-2 border-t text-[10px] ${isDark ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'}`}>
                  <div className={`font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{t.overrideTiersUnlocked}:</div>
                  <div className="flex gap-1 flex-wrap font-mono">
                    {rank.tierOverrides.map((rate, tIdx) => (
                      <span key={tIdx} className={`px-1.5 py-0.5 rounded font-bold ${
                        rate > 0 
                          ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border border-indigo-500/20' 
                          : isDark ? 'bg-slate-800 text-slate-600' : 'bg-slate-100 text-slate-400'
                      }`}>
                        {t.level} {tIdx + 1}: {rate > 0 ? `${(rate * 100).toFixed(3)}%` : t.locked}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className={`mt-4 pt-2 border-t text-center ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
                <span className="text-[10px] text-slate-400 font-mono">
                  {t.rankUnlock} {rank.tierOverrides.filter(rate => rate > 0).length}
                </span>
              </div>

            </div>
          );
        })}
      </div>

      {/* Comprehensive Rank Comparison Matrix */}
      <div className={`border rounded-2xl p-6 shadow-xl space-y-4 transition-all ${
        isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-md'
      }`}>
        <h2 className={`text-base font-bold font-display flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
          <Shield className="w-5 h-5 text-indigo-500" /> {t.rankComparison}
        </h2>
        <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
          {t.retailRankNote} {t.rankSimulationNote} {t.affiliatePool}: {config.rateSummary.affiliatePoolPercent.toFixed(2)}%.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={`uppercase tracking-wider text-[10px] font-bold border-b ${
              isDark ? 'bg-slate-950 text-slate-400 border-slate-800' : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}>
              <tr>
                <th className="px-4 py-3">{t.rankColumn}</th>
                <th className="px-4 py-3">{t.pvThreshold}</th>
                <th className="px-4 py-3">{t.gvThreshold}</th>
                {rankColumns.map(level => <th key={level} className="px-4 py-3">{t.level} {level}</th>)}
              </tr>
            </thead>
            <tbody className={`divide-y font-mono ${isDark ? 'divide-slate-800/60' : 'divide-slate-200'}`}>
              {ranks.map((rank) => (
                <tr key={rank.name} className={`transition-colors ${
                  currentUser.rank === rank.name 
                    ? isDark ? 'bg-amber-500/10 font-bold text-white' : 'bg-amber-50/80 font-bold text-slate-900' 
                    : isDark ? 'text-slate-300 hover:bg-slate-800/40' : 'text-slate-700 hover:bg-slate-50'
                }`}>
                  <td className="px-4 py-3 font-bold font-sans text-amber-600 dark:text-amber-300">
                    {getRankTranslation(rank.name, lang)}
                  </td>
                  <td className="px-4 py-3">{rank.pvThreshold.toLocaleString()} Br</td>
                  <td className="px-4 py-3">{rank.gvThreshold.toLocaleString()} Br</td>
                  {rankColumns.map(level => (
                    <td key={level} className="px-4 py-3 text-indigo-500 font-bold">
                      {rank.tierOverrides[level - 1] > 0
                        ? `${(rank.tierOverrides[level - 1] * 100).toFixed(3)}%`
                        : t.locked}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};


