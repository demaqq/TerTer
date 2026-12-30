import React, { useState, useMemo } from 'react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Legend
} from 'recharts';
import {
  TrendingUp
} from 'lucide-react';
import { ProductItem } from '../types';
import { Language, translations } from '../utils/translations';

interface ProductSalesTrendsChartProps {
  products: ProductItem[];
  isDark: boolean;
  lang: Language;
}

export const ProductSalesTrendsChart: React.FC<ProductSalesTrendsChartProps> = ({
  products,
  isDark,
  lang,
}) => {
  const t = translations[lang];
  const L = (en: string, am: string) => (lang === 'am' ? am : en);
  const [selectedProductId, setSelectedProductId] = useState<string>('all');

  // Generate deterministic 30-day trend data based on selected product or all
  const chartData = useMemo(() => {
    const data = [];

    for (let day = 1; day <= 30; day++) {
      // Natural cyclical curve with weekend peaks
      const cycle = Math.sin(day / 3) * 0.4 + 1;
      const seed = ((day * 9301 + 49297) % 233280) / 233280;
      const units = Math.max(1, Math.round((seed * 8 + 4) * cycle * (selectedProductId === 'all' ? 3 : 1)));
      const unitPrice = selectedProductId === 'all' 
        ? 3200 
        : (products.find(p => p.id === selectedProductId)?.price || 2500);
      const revenue = Math.round(units * unitPrice);

      data.push({
        day: `${t.day} ${day}`,
        revenue: revenue,
        units: units,
      });
    }
    return data;
  }, [selectedProductId, products, t.day]);

  const totalRevenue = useMemo(() => {
    return chartData.reduce((acc, curr) => acc + curr.revenue, 0);
  }, [chartData]);

  const totalUnits = useMemo(() => {
    return chartData.reduce((acc, curr) => acc + curr.units, 0);
  }, [chartData]);

  return (
    <div className={`p-5 rounded-2xl border shadow-lg transition-colors ${
      isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
    }`}>
      {/* Header and Controls */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b ${
        isDark ? 'border-slate-800/40' : 'border-slate-200'
      }`}>
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-indigo-500 mb-0.5">
            <TrendingUp className="w-4 h-4" />
            <span>{t.salesTrendTitle}</span>
          </div>
          <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {t.salesTrendSubtitle}
          </p>
        </div>

        {/* Product selector dropdown */}
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <label className={`text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
            {t.selectProductForTrend}
          </label>
          <select
            aria-label={lang === 'am' ? 'የሚታየው ምርት' : 'Product to show'}
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            className={`min-w-0 max-w-full sm:max-w-[260px] text-xs font-semibold border rounded-xl px-3 py-1.5 focus:outline-none focus:border-indigo-500 ${
              isDark 
                ? 'bg-slate-950 border-slate-800 text-indigo-300' 
                : 'bg-slate-50 border-slate-300 text-indigo-700'
            }`}
          >
            <option value="all">📊 {lang === 'am' ? 'ሁሉም ምርቶች (ድምር)' : 'All Offerings (Aggregated)'}</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.productType === 'lecture' ? '🎓' : p.productType === 'video' ? '🎬' : p.productType === 'music' ? '🎵' : p.productType === 'ticket' ? '🎟️' : '📦'} {lang === 'am' && p.nameAm ? p.nameAm : p.name} ({p.price.toLocaleString()} Br)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Mini KPI badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
        <div className={`p-3 rounded-xl border text-xs ${
          isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
        }`}>
          <span className={`block text-[10px] uppercase font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{L('30-day revenue', 'የ30 ቀን ገቢ')}</span>
          <span className="text-base font-black text-indigo-600 dark:text-indigo-500 font-mono tabular-nums">
            {totalRevenue.toLocaleString()} Br
          </span>
        </div>
        <div className={`p-3 rounded-xl border text-xs ${
          isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
        }`}>
          <span className={`block text-[10px] uppercase font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{L('30-day units sold', 'በ30 ቀን የተሸጡ')}</span>
          <span className="text-base font-black text-indigo-600 dark:text-indigo-400 font-mono tabular-nums">
            {totalUnits.toLocaleString()} {L('units', 'ብዛት')}
          </span>
        </div>
        <div className={`p-3 rounded-xl border text-xs ${
          isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
        }`}>
          <span className={`block text-[10px] uppercase font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{L('Average per day', 'የቀን አማካይ')}</span>
          <span className="text-base font-black text-purple-600 dark:text-purple-400 font-mono tabular-nums">
            {Math.round(totalRevenue / 30).toLocaleString()} {L('Br/day', 'ብር/ቀን')}
          </span>
        </div>
        <div className={`p-3 rounded-xl border text-xs ${
          isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
        }`}>
          <span className={`block text-[10px] uppercase font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{L('Est. downline overrides', 'የሚገመት የወራጅ ኮሚሽን')}</span>
          <span className="text-base font-black text-amber-600 dark:text-amber-500 font-mono tabular-nums">
            {Math.round(totalRevenue * 0.12).toLocaleString()} Br
          </span>
        </div>
      </div>

      {/* Recharts Area Chart */}
      <div className="h-[260px] w-full pt-2">
        <ResponsiveContainer width="100%" height="100%" minHeight={250}>
          <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f08a00" stopOpacity={0.8} />
                <stop offset="95%" stopColor="#f08a00" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="unitsGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.5} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid 
              strokeDasharray="3 3" 
              stroke={isDark ? '#27231b' : '#ded6c4'} 
            />
            <XAxis 
              dataKey="day" 
              tick={{ fill: isDark ? '#a79d8a' : '#5a5345', fontSize: 10 }}
              interval={4}
            />
            <YAxis 
              yAxisId="left"
              tick={{ fill: isDark ? '#a79d8a' : '#5a5345', fontSize: 10 }}
              tickFormatter={(v) => Number(v) >= 1000 ? `${Math.round(Number(v) / 1000)}k Br` : `${v} Br`}
            />
            <YAxis 
              yAxisId="right"
              orientation="right"
              tick={{ fill: isDark ? '#a79d8a' : '#5a5345', fontSize: 10 }}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: isDark ? '#17140f' : '#ffffff',
                borderColor: isDark ? '#3f3a2e' : '#cbc2ae',
                borderRadius: '0.75rem',
                fontSize: '11px',
                color: isDark ? '#ffffff' : '#17140f',
                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }}
              formatter={(value) => (
                <span style={{ color: isDark ? '#a79d8a' : '#5a5345' }}>{value}</span>
              )}
            />
            <Area 
              yAxisId="left"
              type="monotone" 
              dataKey="revenue" 
              name={t.revenue} 
              stroke="#f08a00" 
              strokeWidth={2}
              fillOpacity={1} 
              fill="url(#revenueGrad)" 
            />
            <Area 
              yAxisId="right"
              type="monotone" 
              dataKey="units" 
              name={t.unitsSold} 
              stroke="#10b981" 
              strokeWidth={1.5}
              fillOpacity={1} 
              fill="url(#unitsGrad)" 
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

    </div>
  );
};


