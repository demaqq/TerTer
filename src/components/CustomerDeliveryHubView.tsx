import React, { useEffect, useState } from 'react';
import {
  Truck,
  MapPin,
  Zap,
  Calculator,
  ArrowRight
} from 'lucide-react';
import { Language } from '../utils/translations';
import { localizeEta } from '../utils/displayText';
import { useCommerceConfig } from '../hooks/useCommerceConfig';
import { apiFetch } from '../utils/apiClient';

interface CustomerDeliveryHubViewProps {
  onGoToShop: () => void;
  isDark: boolean;
  lang: Language;
}

interface DeliveryQuoteResult {
  zoneId: string;
  zoneName: string;
  eta: string;
  baseFeeETB: number;
  deliveryFeeETB: number;
  isFreeDelivery: boolean;
  freeThresholdETB: number;
}

export const CustomerDeliveryHubView: React.FC<CustomerDeliveryHubViewProps> = ({
  onGoToShop,
  isDark,
  lang,
}) => {
  const { config } = useCommerceConfig();
  const addisSubcities = config.addisSubcities;
  const regionalCities = config.regionalCities;

  const [selectedSubcityId, setSelectedSubcityId] = useState<string>('');
  const [orderAmountETB, setOrderAmountETB] = useState<number>(2500);
  const [quote, setQuote] = useState<DeliveryQuoteResult | null>(null);

  const effectiveSubcityId = selectedSubcityId || addisSubcities[0]?.id || '';
  const selectedSubcity =
    addisSubcities.find(s => s.id === effectiveSubcityId) || addisSubcities[0];

  useEffect(() => {
    if (!effectiveSubcityId) return;
    let active = true;
    apiFetch<DeliveryQuoteResult>('/api/delivery/quote', {
      method: 'POST',
      body: JSON.stringify({
        zoneId: effectiveSubcityId,
        subtotalETB: orderAmountETB,
        hasPhysicalItems: true,
      }),
    })
      .then(data => {
        if (active) setQuote(data);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [effectiveSubcityId, orderAmountETB]);

  const isFreeDelivery = quote?.isFreeDelivery ?? false;
  const calculatedFee = quote?.deliveryFeeETB ?? selectedSubcity?.feeETB ?? 0;

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      
      {/* Top Hero Banner */}
      <div className={`p-6 sm:p-8 rounded-3xl border relative overflow-hidden ${
        isDark 
          ? 'bg-slate-900 border-slate-800' 
          : 'bg-white border-slate-200 shadow-sm'
      }`}>
        <div className="pointer-events-none absolute inset-y-0 right-0 w-full md:w-[55%]" aria-hidden="true">
          <img
            src={`${import.meta.env.BASE_URL}assets/aistudio/market-house_acd1e82c.webp`}
            alt=""
            referrerPolicy="no-referrer"
            decoding="async"
            className={`w-full h-full object-cover object-center ${
              isDark ? 'opacity-40' : 'opacity-45 md:opacity-65'
            }`}
          />
          <div className={`absolute inset-0 ${
            isDark
              ? 'bg-gradient-to-r from-slate-900 via-slate-900/85 to-slate-900/25'
              : 'bg-gradient-to-r from-white via-white/85 to-white/20'
          }`} />
        </div>

        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 text-xs font-bold">
            <Truck className="w-3.5 h-3.5" />
            <span>{lang === 'am' ? 'የሙከራ ማድረሻ መረጃ' : 'Demo delivery information'}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black font-display tracking-tight text-slate-900 dark:text-white">
            {lang === 'am' ? 'የሙከራ ማድረሻ መረጃ' : 'Illustrative delivery information'}
          </h1>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'am'
              ? 'የሚታዩት ዋጋዎችና ጊዜዎች ምሳሌ ብቻ ናቸው። የመላኪያ አገልግሎት አልተገናኘም።'
              : 'Rates and delivery times are examples only. No courier or live delivery service is connected.'
            }
          </p>
        </div>
      </div>

      {/* 3 Pillars of Delivery in Ethiopia */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        {/* Moto Express */}
        <div className={`p-5 rounded-2xl border space-y-3 ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {lang === 'am' ? 'የአዲስ አበባ ሞተር መልእክተኛ' : 'Addis Moto Express'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {lang === 'am'
                ? 'ምሳሌያዊ መግለጫ ብቻ ነው፤ ምንም የመላኪያ አገልግሎት አልተገናኘም፤ የማድረስ ጊዜም አይረጋገጥም።'
                : 'Example service description only; no courier is connected and delivery times are not guaranteed.'}
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs font-mono font-bold text-purple-600 dark:text-purple-400">
            {lang === 'am' ? '150 - 180 ብር (ከ2,000 ብር በላይ ነፃ)' : 'Br 150 - 180 (FREE over Br 2,000)'}
          </div>
        </div>

        {/* Instant Digital Delivery */}
        <div className={`p-5 rounded-2xl border space-y-3 ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {lang === 'am' ? 'ቅጽበታዊ ዲጂታል ማድረሻ' : 'Instant Digital & Telegram Access'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {lang === 'am'
                ? 'ዲጂታል ማድረሻ አልተገናኘም፤ የቴሌግራም፣ የSMS ወይም የመዳረሻ ሊንክ አይላክም።'
                : 'Digital delivery is not connected; no Telegram, SMS, or access link will be sent.'}
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs font-mono font-bold text-purple-600 dark:text-purple-400">
            {lang === 'am' ? 'ምሳሌያዊ ዲጂታል መዳረሻ (ነፃ)' : 'Illustrative digital access (Free)'}
          </div>
        </div>

        {/* Regional Hub Cargo */}
        <div className={`p-5 rounded-2xl border space-y-3 ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {lang === 'am' ? 'የክልል ከተሞች ማድረሻ' : 'Regional Cities Dispatch'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {lang === 'am'
                ? 'የክልል ከተሞች ምሳሌያዊ መግለጫ ብቻ ነው፤ የመላኪያ አጋር አልተገናኘም።'
                : 'Example regional service description only; no delivery partner is connected.'}
            </p>
          </div>
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
            {lang === 'am' ? '280 - 400 ብር (24 - 48 ሰዓታት ምሳሌ)' : 'Br 280 - 400 (24 - 48 Hours example)'}
          </div>
        </div>

      </div>

      {/* Interactive Delivery Rate Calculator */}
      <div className={`p-6 sm:p-8 rounded-3xl border ${
        isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-sm'
      }`}>
        <div className="flex items-center gap-2 mb-4">
          <Calculator className="w-5 h-5 text-purple-500" />
          <h2 className="text-lg sm:text-xl font-bold font-display">
            {lang === 'am' ? 'ምሳሌያዊ የማድረሻ ዋጋ ስሌት' : 'Illustrative delivery cost calculator'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Controls */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                {lang === 'am' ? 'ክፍለ ከተማ ይምረጡ' : 'Select Addis Ababa Sub-city / Area'}
              </label>
              <select
                aria-label={lang === 'am' ? 'ክፍለ ከተማ' : 'Addis Ababa sub-city'}
                value={effectiveSubcityId}
                onChange={(e) => setSelectedSubcityId(e.target.value)}
                className={`w-full p-3 rounded-xl border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500/40 ${
                  isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              >
                {addisSubcities.map(sub => (
                  <option key={sub.id} value={sub.id}>
                    📍 {sub.name} — {localizeEta(sub.eta, lang)} (Br {sub.feeETB})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                {lang === 'am' ? 'የግዢ መጠን (ብር)' : 'Estimated Cart Order Value (ETB)'}
              </label>
              <div className="flex items-center gap-3">
                <input
                  aria-label={lang === 'am' ? 'የግዢ መጠን በብር' : 'Estimated order value in Birr'}
                  type="range"
                  min="500"
                  max="10000"
                  step="250"
                  value={orderAmountETB}
                  onChange={(e) => setOrderAmountETB(Number(e.target.value))}
                  className="flex-1 accent-purple-500 cursor-pointer"
                />
                <span className="font-mono font-bold text-sm text-purple-600 dark:text-purple-400 w-28 text-right">
                  Br {orderAmountETB.toLocaleString()}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {lang === 'am'
                  ? 'ምሳሌ ብቻ ነው፤ ነፃ ወይም ፈጣን የማድረስ አገልግሎት አሁን አይገኝም።'
                  : 'Example only: no free or express delivery service is currently available.'}
              </p>
            </div>
          </div>

          {/* Result Card */}
          <div className={`p-5 rounded-2xl border flex flex-col justify-between space-y-4 ${
            isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-purple-50/40 border-purple-100'
          }`}>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{lang === 'am' ? 'መድረሻ:' : 'Destination:'}</span>
                <span className="font-bold text-slate-900 dark:text-white">{quote?.zoneName ?? selectedSubcity?.name ?? 'Addis Ababa'}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{lang === 'am' ? 'ግምታዊ ጊዜ (ምሳሌ):' : 'Estimated Arrival:'}</span>
                <span className="font-bold text-indigo-600 dark:text-indigo-400">{localizeEta(quote?.eta ?? selectedSubcity?.eta ?? '—', lang)}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{lang === 'am' ? 'የማድረሻ ዘዴ (ምሳሌ):' : 'Courier Service:'}</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {lang === 'am' ? 'አዲስ ሞቶ ኤክስፕረስ (ምሳሌ)' : 'Addis Moto Express Rider (Sample)'}
                </span>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'am' ? 'የማድረሻ ዋጋ (ምሳሌ):' : 'Delivery Fee:'}
                </span>
                <div className="text-right">
                  {isFreeDelivery ? (
                    <div>
                      <span className="text-lg font-black text-indigo-500 font-mono">
                        {lang === 'am' ? 'ነፃ' : 'FREE'}
                      </span>
                      <span className="block text-[10px] text-slate-400 line-through">Br {quote?.baseFeeETB ?? selectedSubcity?.feeETB ?? 0}</span>
                    </div>
                  ) : (
                    <span className="text-lg font-black font-mono text-purple-600 dark:text-purple-400">
                      Br {calculatedFee}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              onClick={onGoToShop}
              className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs transition-colors shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{lang === 'am' ? 'ምርቶችን ይመልከቱ' : 'Browse demo products'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

        </div>
      </div>

      {/* Regional Directory Table */}
      <div className={`p-6 rounded-3xl border ${
        isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-sm'
      }`}>
        <h3 className="text-base font-bold font-display mb-3">
          {lang === 'am' ? 'የክልል ከተሞች ማድረሻ ታሪፍ' : 'Regional Ethiopian Cities Directory'}
        </h3>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {regionalCities.map(city => (
            <div 
              key={city.id}
              className={`p-3.5 rounded-xl border flex items-center justify-between ${
                isDark ? 'bg-slate-950 border-slate-800/80' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div>
                <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">{city.name}</h4>
                <p className="text-[10px] text-slate-400">{localizeEta(city.eta, lang)}</p>
              </div>
              <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                Br {city.feeETB}
              </span>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
};


