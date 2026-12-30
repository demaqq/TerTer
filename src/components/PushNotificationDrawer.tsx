import { localizeRelativeTime } from '../utils/relativeTime';
import React, { useState } from 'react';
import {
  Bell,
  X,
  CheckCheck,
  Zap,
  Coins,
  Volume2,
  Smartphone,
  Mail,
  Send,
  CheckCircle2
} from 'lucide-react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { NotificationEvent } from '../types';
import { Language, translations } from '../utils/translations';

interface PushNotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationEvent[];
  onMarkAllAsRead: () => void;
  onTriggerLeadSim: () => void;
  onTriggerCommissionSim: () => void;
  isDark?: boolean;
  lang?: Language;
}

export const PushNotificationDrawer: React.FC<PushNotificationDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAllAsRead,
  onTriggerLeadSim,
  onTriggerCommissionSim,
  isDark = true,
  lang = 'en',
}) => {
  useEscapeKey(isOpen, onClose);
  const t = translations[lang];

  // Channel Toggles
  const [smsAlertsEnabled, setSmsAlertsEnabled] = useState(true);
  const [emailAlertsEnabled, setEmailAlertsEnabled] = useState(true);
  const [userPhone, setUserPhone] = useState('+251 91 123 4567');
  const [userEmail, setUserEmail] = useState('alex.vanguard@terter.io');

  // Active Tab
  const [filterTab, setFilterTab] = useState<'all' | 'commission' | 'lead' | 'channels'>('all');

  // Test SMS Toast overlay state
  const [testSmsOverlayMsg, setTestSmsOverlayMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleTestSmsDispatch = () => {
    const ref = Date.now().toString().slice(-6);
    const msg = lang === 'am'
      ? `📱 [የሙከራ SMS ለ ${userPhone}]: "ተር ተር ማሳወቂያ (ሙከራ): +4,550.00 ብር የደረጃ 1 ቀጥታ ኮሚሽን! መለያ: ETB-${ref}"`
      : `📱 [Demo SMS preview for ${userPhone}]: "TER-TER ALERT (SIMULATED): +4,550.00 ETB Level 1 Direct Commission! Ref: ETB-${ref}"`;
    setTestSmsOverlayMsg(msg);
    setTimeout(() => {
      setTestSmsOverlayMsg(null);
    }, 4500);
  };

  const filteredNotifications = notifications.filter(n => {
    if (filterTab === 'commission') return n.type === 'commission_earned';
    if (filterTab === 'lead') return n.type === 'lead_click';
    return true;
  });

  return (
    <div role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'ማሳወቂያዎች' : 'Notifications'} className={`fixed inset-0 z-50 flex justify-end overflow-hidden animate-fadeIn transition-all ${
      isDark ? 'bg-slate-950/80 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
    }`}>
      
      {/* Test SMS Overlay Banner */}
      {testSmsOverlayMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-lg px-4 animate-bounce">
          <div className="p-4 rounded-2xl bg-indigo-950/95 border-2 border-indigo-400 text-white shadow-2xl flex items-start gap-3 backdrop-blur-md">
            <Smartphone className="w-6 h-6 text-indigo-400 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <strong className="block font-bold text-indigo-300">
                {lang === 'am' ? 'የሙከራ SMS ማሳያ (እውነተኛ መልዕክት አልተላከም)' : 'Demo SMS preview (not actually sent)'}
              </strong>
              <div className="font-mono text-[11px] leading-relaxed">{testSmsOverlayMsg}</div>
            </div>
            <button onClick={() => setTestSmsOverlayMsg(null)} className="text-slate-400 hover:text-white shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className={`w-full max-w-[90vw] sm:max-w-sm h-full flex flex-col justify-between relative border-l transition-all animate-in slide-in-from-right duration-200 overflow-hidden ${
        isDark ? 'bg-slate-900 border-slate-800 text-white shadow-2xl shadow-indigo-950/60' : 'bg-white border-slate-300 text-slate-900 shadow-2xl'
      }`}>
        
        {/* Drawer Header */}
        <div className={`p-3.5 sm:p-4 border-b flex items-center justify-between shrink-0 ${
          isDark ? 'border-slate-800 bg-slate-900 text-white' : 'border-slate-200 bg-slate-50 text-slate-900'
        }`}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-700 dark:text-indigo-400">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className={`text-sm sm:text-base font-extrabold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {t.notificationCenter}
              </h2>
              <span className={`text-[10px] font-mono font-bold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {lang === 'am'
                  ? `${notifications.filter(n => !n.read).length} ያልተነበቡ ማሳወቂያዎች`
                  : `${notifications.filter(n => !n.read).length} unread alerts`}
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              isDark
                ? 'border-slate-700 bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                : 'border-slate-300 bg-slate-100 text-slate-700 hover:text-slate-950 hover:bg-slate-200'
            }`}
            aria-label="Close notifications"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Navigation Tabs */}
        <div className={`px-4 py-2.5 border-b flex items-center justify-between gap-1.5 text-xs shrink-0 overflow-x-auto ${
          isDark ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-slate-100'
        }`}>
          <button
            onClick={() => setFilterTab('all')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
              filterTab === 'all' 
                ? 'bg-indigo-600 text-white shadow-xs' 
                : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-700 hover:text-slate-950 hover:bg-white'
            }`}
          >
            {t.filterAll}
          </button>
          <button
            onClick={() => setFilterTab('commission')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
              filterTab === 'commission' 
                ? 'bg-indigo-600 text-white shadow-xs' 
                : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-700 hover:text-slate-950 hover:bg-white'
            }`}
          >
            {lang === 'am' ? 'ኮሚሽኖች' : 'Commissions'}
          </button>
          <button
            onClick={() => setFilterTab('lead')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
              filterTab === 'lead' 
                ? 'bg-indigo-600 text-white shadow-xs' 
                : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-700 hover:text-slate-950 hover:bg-white'
            }`}
          >
            {t.navLeads}
          </button>
          <button
            onClick={() => setFilterTab('channels')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              filterTab === 'channels' 
                ? 'bg-indigo-600 text-slate-950 shadow-xs' 
                : isDark ? 'text-indigo-400 hover:text-indigo-300' : 'text-indigo-800 hover:text-indigo-950 bg-white border border-indigo-300'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" /> {lang === 'am' ? 'SMS እና ኢሜይል' : 'SMS & Email'}
          </button>
        </div>

        {/* Action bar */}
        <div className={`px-4 sm:px-5 py-2 border-b flex items-center justify-between text-xs shrink-0 ${
          isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
        }`}>
          <button
            onClick={onMarkAllAsRead}
            className="text-indigo-700 dark:text-indigo-400 hover:underline font-bold flex items-center gap-1"
          >
            <CheckCheck className="w-3.5 h-3.5" /> {t.markAllRead}
          </button>

          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 text-[11px] font-semibold">
            <Volume2 className="w-3.5 h-3.5 text-indigo-500" /> {t.soundActive}
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2.5">
          
          {filterTab === 'channels' ? (
            /* SMS and Email Alert Channel Configuration */
            <div className="space-y-4 text-xs">
              <div className={`p-4 rounded-2xl border space-y-3 ${
                isDark ? 'bg-slate-950 border-indigo-500/30' : 'bg-indigo-50 border-indigo-300'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-indigo-700 dark:text-indigo-400 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4" />
                    <span>{lang === 'am' ? 'የSMS ማሳወቂያ አማራጭ (ሙከራ)' : 'SMS Text Alert Channel (Demo)'}</span>
                  </span>
                  <button
                    onClick={() => setSmsAlertsEnabled(!smsAlertsEnabled)}
                    className={`px-3 py-1 rounded-full text-[10px] font-bold transition-all cursor-pointer ${
                      smsAlertsEnabled 
                        ? 'bg-indigo-500 text-slate-950' 
                        : isDark ? 'bg-slate-700 text-slate-300' : 'bg-slate-200 text-slate-800'
                    }`}
                  >
                    {smsAlertsEnabled ? (lang === 'am' ? 'በርቷል' : 'ENABLED') : (lang === 'am' ? 'ጠፍቷል' : 'DISABLED')}
                  </button>
                </div>

                <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>
                  {lang === 'am'
                    ? 'የማሳወቂያ ቅንብሮች ለሙከራ ብቻ ናቸው፤ እውነተኛ የSMS መልዕክት አይላክም።'
                    : 'Notification settings are a demo only; no live SMS messages are sent to your phone.'}
                </p>

                <div>
                  <label className={`block font-semibold text-[10px] uppercase mb-1 ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>
                    {lang === 'am' ? 'የተቀባይ ስልክ ቁጥር' : 'Destination Mobile Number'}
                  </label>
                  <input
                    type="text"
                    value={userPhone}
                    onChange={(e) => setUserPhone(e.target.value)}
                    className={`w-full border rounded-xl px-3 py-2 font-mono text-xs ${
                      isDark ? 'bg-slate-900 border-slate-700 text-indigo-400' : 'bg-white border-slate-300 text-indigo-800'
                    }`}
                  />
                </div>

                <button
                  onClick={handleTestSmsDispatch}
                  className="w-full py-2 bg-indigo-500 hover:bg-indigo-400 text-slate-950 font-bold text-xs rounded-xl shadow transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{lang === 'am' ? 'የSMS ማሳያን ሞክር (አይላክም)' : 'Test SMS alert (demo only; not sent)'}</span>
                </button>
              </div>

              {/* Email Alert Channel */}
              <div className={`p-4 rounded-2xl border space-y-3 ${
                isDark ? 'bg-slate-950 border-indigo-500/30' : 'bg-indigo-50 border-indigo-300'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-indigo-700 dark:text-indigo-400 flex items-center gap-1.5">
                    <Mail className="w-4 h-4" />
                    <span>{lang === 'am' ? 'የኢሜይል ማሳወቂያ አማራጭ (ሙከራ)' : 'Email Notification Channel'}</span>
                  </span>
                  <button
                    onClick={() => setEmailAlertsEnabled(!emailAlertsEnabled)}
                    className={`px-3 py-1 rounded-full text-[10px] font-bold transition-all cursor-pointer ${
                      emailAlertsEnabled 
                        ? 'bg-indigo-600 text-white' 
                        : isDark ? 'bg-slate-700 text-slate-300' : 'bg-slate-200 text-slate-800'
                    }`}
                  >
                    {emailAlertsEnabled ? (lang === 'am' ? 'በርቷል' : 'ENABLED') : (lang === 'am' ? 'ጠፍቷል' : 'DISABLED')}
                  </button>
                </div>

                <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>
                  {lang === 'am'
                    ? 'የማሳወቂያ ቅንብሮች ለሙከራ ብቻ ናቸው፤ ምንም ኢሜይል ወይም የታክስ ሰነድ አይላክም።'
                    : 'Notification settings are a demo; no email, tax invoices, or withholding vouchers are sent.'}
                </p>

                <div>
                  <label className={`block font-semibold text-[10px] uppercase mb-1 ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>
                    {lang === 'am' ? 'የተመዘገበ ኢሜይል አድራሻ' : 'Registered Email Address'}
                  </label>
                  <input
                    type="email"
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    className={`w-full border rounded-xl px-3 py-2 font-mono text-xs ${
                      isDark ? 'bg-slate-900 border-slate-700 text-indigo-300' : 'bg-white border-slate-300 text-indigo-800'
                    }`}
                  />
                </div>
              </div>
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className={`py-20 text-center text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{t.noNotifications}</div>
          ) : (
            filteredNotifications.map((notif) => (
              <div
                key={notif.id}
                className={`p-3.5 rounded-xl border transition-all ${
                  notif.read 
                    ? isDark ? 'bg-slate-950/60 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-800'
                    : isDark ? 'bg-indigo-950/40 border-indigo-500/40 text-white shadow-md' : 'bg-indigo-50 border-indigo-300 text-slate-950 shadow-sm'
                }`}
              >
                <div className={`flex items-center justify-between text-[11px] font-mono mb-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  <span className="font-extrabold text-indigo-700 dark:text-indigo-400">{lang === 'am' && notif.titleAm ? notif.titleAm : notif.title}</span>
                  <span className="text-[10px]">{localizeRelativeTime(notif.timestamp, lang)}</span>
                </div>
                <p className="text-xs leading-snug">{lang === 'am' && notif.messageAm ? notif.messageAm : notif.message}</p>
                
                {/* Simulated Automated SMS or Email Fallback logs for critical updates */}
                <div className="mt-2.5 pt-1.5 border-t border-slate-200 dark:border-slate-800/40 flex flex-col gap-1 text-[10px] font-mono">
                  {smsAlertsEnabled && (
                    <div className="text-indigo-700 dark:text-indigo-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>{lang === 'am' ? `የSMS ሙከራ (አልተላከም): ${userPhone}` : `SMS channel enabled (demo only; not sent): ${userPhone}`}</span>
                    </div>
                  )}
                  {emailAlertsEnabled && (
                    <div className="text-indigo-700 dark:text-indigo-400 flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>{lang === 'am' ? `የኢሜይል ሙከራ (አልተላከም): ${userEmail}` : `Email channel enabled (demo only; not sent): ${userEmail}`}</span>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

        </div>

        {/* Live Simulation Controls */}
        <div className={`p-3 sm:p-3.5 pb-[calc(4.5rem+env(safe-area-inset-bottom))] sm:pb-3.5 border-t space-y-1.5 text-xs shrink-0 shadow-lg ${
          isDark ? 'border-slate-800 bg-slate-950/95' : 'border-slate-200 bg-slate-50'
        }`}>
          <div className={`text-[10px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {lang === 'am' ? 'የሙከራ ኮሚሽን እና የደንበኛ ማሳወቂያዎችን ይሞክሩ:' : 'Simulate demo commission and lead events:'}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onTriggerLeadSim}
              className={`min-h-[38px] py-2 px-2 rounded-xl font-bold text-[11px] flex items-center justify-center gap-1 border transition-all ${
                isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300 shadow-xs'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="truncate">{t.simulateLead}</span>
            </button>

            <button
              onClick={onTriggerCommissionSim}
              className="min-h-[38px] py-2 px-2 bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold rounded-xl flex items-center justify-center gap-1 shadow-md transition-all"
            >
              <Coins className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
              <span className="truncate">{t.simulateCommission}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};


