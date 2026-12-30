import { localizeRelativeTime } from '../utils/relativeTime';
import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  X,
  Coins,
  Truck,
  Zap,
  Sparkles,
  ChevronRight
} from 'lucide-react';
import { NotificationEvent } from '../types';
import { Language } from '../utils/translations';

interface FloatingPushBannerProps {
  notification: NotificationEvent | null;
  onDismiss: () => void;
  onOpenDrawer: () => void;
  isDark?: boolean;
  lang?: Language;
}

export const FloatingPushBanner: React.FC<FloatingPushBannerProps> = ({
  notification,
  onDismiss,
  onOpenDrawer,
  isDark = true,
  lang = 'en',
}) => {
  const [progress, setProgress] = useState(100);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!notification) return;

    setProgress(100);
    const intervalMs = 50;
    const duration = 5000;
    const step = (intervalMs / duration) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev <= 0) {
          clearInterval(timer);
          onDismissRef.current();
          return 0;
        }
        return Math.max(0, prev - step);
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [notification]);

  if (!notification) return null;

  const isCommission = notification.type === 'commission_earned' || notification.title.includes('💰') || notification.title.includes('Commission') || notification.title.includes('ኮሚሽን');
  const isDelivery = notification.type === 'order_status' || notification.title.includes('🛵') || notification.title.includes('Order') || notification.title.includes('Delivery') || notification.title.includes('ትዕዛዝ') || notification.title.includes('ማድረስ');
  const isLead = notification.type === 'lead_click' || notification.title.includes('Lead') || notification.title.includes('ደንበኛ');

  return (
    <div className="fixed top-4 right-4 sm:top-5 sm:right-6 z-50 max-w-sm w-full animate-in slide-in-from-top-4 fade-in duration-300">
      <div 
        onClick={onOpenDrawer}
        className={`rounded-2xl border shadow-2xl p-4 cursor-pointer relative overflow-hidden backdrop-blur-xl transition-all hover:scale-[1.02] ${
          isDark 
            ? 'bg-slate-900/95 border-indigo-500/40 text-white shadow-indigo-950/70' 
            : 'bg-white/95 border-indigo-200 text-slate-900 shadow-slate-900/15'
        }`}
      >
        {/* Animated Progress Bar */}
        <div 
          className="absolute bottom-0 left-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500 transition-all"
          style={{ width: `${progress}%` }}
        />

        <div className="flex items-start gap-3">
          {/* Leading Icon */}
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-md ${
            isCommission 
              ? 'bg-gradient-to-tr from-indigo-600 to-purple-500 text-slate-950 font-bold' 
              : isDelivery 
              ? 'bg-gradient-to-tr from-cyan-600 to-blue-500 text-white'
              : isLead
              ? 'bg-gradient-to-tr from-amber-500 to-amber-500 text-slate-950'
              : 'bg-gradient-to-tr from-indigo-600 to-purple-600 text-white'
          }`}>
            {isCommission ? (
              <Coins className="w-5 h-5 text-slate-950 font-black" />
            ) : isDelivery ? (
              <Truck className="w-5 h-5 text-white" />
            ) : isLead ? (
              <Zap className="w-5 h-5 text-slate-950" />
            ) : (
              <Bell className="w-5 h-5 text-white" />
            )}
          </div>

          {/* Text Content */}
          <div className="flex-1 min-w-0 pr-1">
            <div className="flex items-center justify-between gap-1 mb-0.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-500 dark:text-indigo-400 font-extrabold flex items-center gap-1">
                <Sparkles className="w-2.5 h-2.5" />
                <span>{lang === 'am' ? 'ፈጣን ማሳወቂያ' : 'Push Notification'}</span>
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                {localizeRelativeTime(notification.timestamp || 'Just now', lang)}
              </span>
            </div>

            <h4 className="text-xs font-black truncate leading-tight">
              {lang === 'am' && notification.titleAm ? notification.titleAm : notification.title}
            </h4>

            <p className="text-[11px] text-slate-500 dark:text-slate-300 line-clamp-2 mt-1 leading-relaxed">
              {lang === 'am' && notification.messageAm ? notification.messageAm : notification.message}
            </p>

            <div className="mt-2 flex items-center justify-between text-[10px]">
              <span className="font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-0.5 group">
                <span>{lang === 'am' ? 'ዝርዝር ይመልከቱ' : 'View Alert Details'}</span>
                <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
              </span>

              <span className="text-slate-400 font-mono text-[9px]">{lang === 'am' ? 'ለመክፈት ይንኩ' : 'Tap to open'}</span>
            </div>
          </div>

          {/* Dismiss button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDismiss();
            }}
            className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
              isDark
                ? 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                : 'text-slate-500 hover:text-slate-950 hover:bg-slate-100'
            }`}
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};


