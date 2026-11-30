import React, { useState } from 'react';
import { scaleBand, scaleLinear } from 'd3-scale';
import {
  BarChart3
} from 'lucide-react';
import { formatBirr } from '../utils/ethiopianCompliance';
import { Language } from '../utils/translations';

export interface MonthlyCommissionData {
  month: string;
  monthAm: string;
  grossEarnings: number; // in ETB
  taxWithheld: number;  // illustrative value only; no withholding is performed
}

interface D3CommissionTaxChartProps {
  isDark?: boolean;
  lang?: Language;
  data?: MonthlyCommissionData[];
}

const DEFAULT_MONTHLY_DATA: MonthlyCommissionData[] = [
  { month: 'May 2026', monthAm: 'ግንቦት 2018', grossEarnings: 125000, taxWithheld: 18750 },
  { month: 'Jun 2026', monthAm: 'ሰኔ 2018', grossEarnings: 189000, taxWithheld: 28350 },
  { month: 'Jul 2026', monthAm: 'ሐምሌ 2018', grossEarnings: 245000, taxWithheld: 36750 },
  { month: 'Aug 2026', monthAm: 'ነሐሴ 2018', grossEarnings: 312000, taxWithheld: 46800 },
  { month: 'Sep 2026', monthAm: 'መስከረም 2019', grossEarnings: 388000, taxWithheld: 58200 },
  { month: 'Oct 2026', monthAm: 'ጥቅምት 2019', grossEarnings: 462000, taxWithheld: 69300 },
];

export const D3CommissionTaxChart: React.FC<D3CommissionTaxChartProps> = ({
  isDark = true,
  lang = 'en',
  data = DEFAULT_MONTHLY_DATA,
}) => {
  const [hoveredMonth, setHoveredMonth] = useState<MonthlyCommissionData | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  // Calculate Aggregates
  const totalGrossETB = data.reduce((sum, d) => sum + d.grossEarnings, 0);
  const totalTaxETB = data.reduce((sum, d) => sum + d.taxWithheld, 0);
  const totalNetETB = totalGrossETB - totalTaxETB;
  const effectiveTaxPct = totalGrossETB > 0 ? ((totalTaxETB / totalGrossETB) * 100).toFixed(1) : '0.0';

  // D3 Scales & Dimensions (Pure Math calculations)
  const containerWidth = 620;
  const margin = { top: 25, right: 20, bottom: 35, left: 55 };
  const width = containerWidth - margin.left - margin.right;
  const height = 150;

  const monthLabels = data.map((d) => (lang === 'am' ? d.monthAm : d.month));

  const x0Scale = scaleBand()
    .domain(monthLabels)
    .rangeRound([0, width])
    .paddingInner(0.28);

  const x1Scale = scaleBand()
    .domain(['gross', 'tax'])
    .rangeRound([0, x0Scale.bandwidth()])
    .padding(0.12);

  const maxVal = data.reduce(
    (max, month) => Math.max(max, month.grossEarnings, month.taxWithheld),
    0
  ) || 5000;
  const yScale = scaleLinear()
    .domain([0, maxVal * 1.15])
    .range([height, 0]);

  const yTicks = yScale.ticks(4);

  return (
    <div className={`p-4 sm:p-5 rounded-3xl border transition-all space-y-4 ${
      isDark ? 'bg-slate-950/80 border-slate-800 text-white' : 'bg-slate-50/80 border-slate-200 text-slate-900'
    }`}>
      {/* Header Title & Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-500 text-slate-950 flex items-center justify-center font-black shadow-sm">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold font-display flex items-center gap-2">
                <span>{lang === 'am' ? 'የምሳሌ ወርሃዊ ገቢና ቅነሳ (D3.js)' : 'Sample monthly earnings and illustrative deductions'}</span>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 font-mono">
                  D3.js ENGINE
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'am'
                  ? 'የሚታዩት ቁጥሮች ምሳሌ ብቻ ናቸው፤ እውነተኛ ግብር አይቆረጥም።'
                  : 'Sample values only; no tax is withheld and no funds are sent to a tax authority.'}
              </p>
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs font-semibold self-start sm:self-auto">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-md bg-indigo-500 shadow-xs inline-block" />
            <span>{lang === 'am' ? 'ጠቅላላ ገቢ (Gross)' : 'Gross Earnings'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-md bg-rose-500 shadow-xs inline-block" />
            <span>{lang === 'am' ? 'ምሳሌያዊ ቅነሳ (አልተቆረጠም)' : 'Example deduction (not withheld)'}</span>
          </div>
        </div>
      </div>

      {/* Aggregate KPI Chips */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className={`p-3 rounded-2xl border ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">
            {lang === 'am' ? '6-ወር ጠቅላላ ገቢ' : '6-Mo Gross Commissions'}
          </span>
          <div className="text-base font-extrabold font-mono text-indigo-600 dark:text-indigo-400 mt-0.5">
            {formatBirr(totalGrossETB)}
          </div>
          <span className="text-[10px] text-indigo-600/80 dark:text-indigo-300/80 font-mono block mt-0.5">
            {lang === 'am' ? 'ምሳሌያዊ የብር መጠን' : 'Sample ETB Volume'}
          </span>
        </div>

        <div className={`p-3 rounded-2xl border ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">
            {lang === 'am' ? 'ጠቅላላ ምሳሌያዊ ቅነሳ' : 'Total example deductions'}
          </span>
          <div className="text-base font-extrabold font-mono text-rose-600 dark:text-rose-400 mt-0.5">
            {formatBirr(totalTaxETB)}
          </div>
          <span className="text-[10px] text-rose-600/80 dark:text-rose-300/80 font-mono block mt-0.5">
            {effectiveTaxPct}% {lang === 'am' ? 'ምሳሌያዊ ምጣኔ' : 'example rate'}
          </span>
        </div>

        <div className={`p-3 rounded-2xl border ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">
            {lang === 'am' ? 'ከምሳሌ ቅነሳ በኋላ የሚቀር' : 'Remaining after example deduction'}
          </span>
          <div className="text-base font-extrabold font-mono text-indigo-600 dark:text-indigo-400 mt-0.5">
            {formatBirr(totalNetETB)}
          </div>
          <span className="text-[10px] text-indigo-600/80 dark:text-indigo-300/80 font-mono block mt-0.5">
            {lang === 'am' ? 'የተጣራ ብር (ምሳሌ)' : 'Illustrative ETB Net'}
          </span>
        </div>

        <div className={`p-3 rounded-2xl border ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">
            {lang === 'am' ? 'የተጣራ ድርሻ' : 'Net Retained Share'}
          </span>
          <div className="text-base font-extrabold font-mono text-amber-600 dark:text-amber-400 mt-0.5">
            {(100 - Number(effectiveTaxPct)).toFixed(1)}%
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono block mt-0.5">
            {lang === 'am' ? 'የብር ሂሳብ ደብተር' : 'Simulated ETB Ledger'}
          </span>
        </div>
      </div>

      {/* Pure React JSX SVG Chart powered by D3 Scales */}
      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${containerWidth} ${height + margin.top + margin.bottom}`}
          className="w-full h-auto overflow-visible select-none"
        >
          <g transform={`translate(${margin.left},${margin.top})`}>
            {/* Horizontal Gridlines & Y-Axis Labels */}
            {yTicks.map((tick) => (
              <g key={`grid-${tick}`} transform={`translate(0,${yScale(tick)})`}>
                <line
                  x1={0}
                  x2={width}
                  stroke={isDark ? 'rgba(51, 65, 85, 0.5)' : 'rgba(226, 232, 240, 0.9)'}
                  strokeDasharray="3,3"
                />
                <text
                  x={-10}
                  y={3}
                  textAnchor="end"
                  fontSize="10px"
                  fontFamily="monospace"
                  fontWeight="600"
                  fill={isDark ? '#a79d8a' : '#5a5345'}
                >
                  {tick >= 1000 ? `${Math.round(tick / 1000)}k Br` : `${tick} Br`}
                </text>
              </g>
            ))}

            {/* Monthly Grouped Rect Bars */}
            {data.map((d) => {
              const label = lang === 'am' ? d.monthAm : d.month;
              const monthX = x0Scale(label) || 0;
              const grossX = x1Scale('gross') || 0;
              const taxX = x1Scale('tax') || 0;
              const grossY = yScale(d.grossEarnings);
              const grossH = Math.max(0, height - grossY);
              const taxY = yScale(d.taxWithheld);
              const taxH = Math.max(0, height - taxY);
              const barW = x1Scale.bandwidth();

              return (
                <g key={d.month} transform={`translate(${monthX},0)`}>
                  {/* Gross Earnings Bar */}
                  <rect
                    x={grossX}
                    y={grossY}
                    width={barW}
                    height={grossH}
                    rx={4}
                    fill="#10b981"
                    className="cursor-pointer transition-all duration-300 hover:opacity-85"
                    onMouseEnter={(e) => {
                      setHoveredMonth(d);
                      const rect = e.currentTarget.getBoundingClientRect();
                      setTooltipPos({ x: rect.left + barW / 2, y: rect.top });
                    }}
                    onMouseLeave={() => setHoveredMonth(null)}
                  />

                  {/* Tax Withheld Bar */}
                  <rect
                    x={taxX}
                    y={taxY}
                    width={barW}
                    height={taxH}
                    rx={4}
                    fill="#f43f5e"
                    className="cursor-pointer transition-all duration-300 hover:opacity-85"
                    onMouseEnter={(e) => {
                      setHoveredMonth(d);
                      const rect = e.currentTarget.getBoundingClientRect();
                      setTooltipPos({ x: rect.left + barW / 2, y: rect.top });
                    }}
                    onMouseLeave={() => setHoveredMonth(null)}
                  />

                  {/* Value Label above Gross Bar */}
                  <text
                    x={grossX + barW / 2}
                    y={grossY - 5}
                    textAnchor="middle"
                    fontSize="9px"
                    fontWeight="bold"
                    fontFamily="monospace"
                    fill={isDark ? '#a7f3d0' : '#065f46'}
                  >
                    {`${Math.round(d.grossEarnings / 1000)}k Br`}
                  </text>
                </g>
              );
            })}

            {/* X-Axis Base Line */}
            <line
              x1={0}
              y1={height}
              x2={width}
              y2={height}
              stroke={isDark ? '#3f3a2e' : '#cbc2ae'}
            />

            {/* X-Axis Month Labels */}
            {data.map((d) => {
              const label = lang === 'am' ? d.monthAm : d.month;
              const posX = (x0Scale(label) || 0) + x0Scale.bandwidth() / 2;
              return (
                <text
                  key={`xlabel-${d.month}`}
                  x={posX}
                  y={height + 20}
                  textAnchor="middle"
                  fontSize="10px"
                  fontWeight="700"
                  fill={isDark ? '#a79d8a' : '#5a5345'}
                >
                  {label}
                </text>
              );
            })}
          </g>
        </svg>

        {/* Dynamic Tooltip Hover Overlay */}
        {hoveredMonth && (
          <div
            className={`fixed z-50 p-3 rounded-2xl border shadow-2xl pointer-events-none text-xs space-y-1.5 transition-all animate-fadeIn ${
              isDark ? 'bg-slate-900/95 border-indigo-500/40 text-white backdrop-blur-md' : 'bg-white/95 border-indigo-300 text-slate-900 backdrop-blur-md'
            }`}
            style={{
              left: `${(tooltipPos?.x || 200) - 80}px`,
              top: `${(tooltipPos?.y || 100) - 95}px`,
            }}
          >
            <div className={`font-extrabold text-xs border-b pb-1 flex items-center justify-between gap-3 ${
              isDark ? 'text-indigo-400 border-slate-700' : 'text-indigo-700 border-slate-200'
            }`}>
              <span>{lang === 'am' ? hoveredMonth.monthAm : hoveredMonth.month}</span>
              <span className={`text-[10px] font-mono ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`}>Demo data</span>
            </div>
            <div className="space-y-1 font-mono text-[11px]">
              <div className={`flex items-center justify-between gap-3 ${isDark ? 'text-indigo-400' : 'text-indigo-700'}`}>
                <span>Gross:</span>
                <span className="font-bold">{formatBirr(hoveredMonth.grossEarnings)}</span>
              </div>
              <div className={`flex items-center justify-between gap-3 ${isDark ? 'text-rose-400' : 'text-rose-600'}`}>
                <span>{lang === 'am' ? 'ምሳሌያዊ ቅነሳ:' : 'Example deduction:'}</span>
                <span className="font-bold">-{formatBirr(hoveredMonth.taxWithheld)}</span>
              </div>
              <div className={`flex items-center justify-between gap-3 pt-1 border-t font-extrabold ${
                isDark ? 'text-indigo-300 border-slate-800' : 'text-indigo-900 border-slate-200'
              }`}>
                <span>Net:</span>
                <span>{formatBirr(hoveredMonth.grossEarnings - hoveredMonth.taxWithheld)}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};


