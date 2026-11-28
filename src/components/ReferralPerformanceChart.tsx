import React, { useState, useMemo } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell,
  Legend
} from 'recharts';
import {
  UserPlus,
  Share2,
  Copy,
  Check,
  Zap,
  Filter,
  ArrowUpRight,
  Calendar,
  ChevronRight
} from 'lucide-react';
import { AffiliateUser } from '../types';
import { Language } from '../utils/translations';

interface ReferralPerformanceChartProps {
  currentUser: AffiliateUser;
  isDark?: boolean;
  lang?: Language;
  onTriggerSimulatedLead?: () => void;
  onCopyRefUrl?: () => void;
  copiedRef?: boolean;
  onNavigateToLeads?: () => void;
}

export type LeadSourceFilter = 'all' | 'link' | 'social' | 'webinar' | 'direct';

interface DailyLeadData {
  dayIndex: number;
  dateLabel: string;
  shortLabel: string;
  totalLeads: number;
  linkLeads: number;
  socialLeads: number;
  webinarLeads: number;
  directLeads: number;
  convertedLeads: number;
  primaryChannel: string;
}

export const ReferralPerformanceChart: React.FC<ReferralPerformanceChartProps> = ({
  currentUser,
  isDark = true,
  lang = 'en',
  onTriggerSimulatedLead,
  onCopyRefUrl,
  copiedRef = false,
  onNavigateToLeads
}) => {
  const [sourceFilter, setSourceFilter] = useState<LeadSourceFilter>('all');
  const [viewGrouping, setViewGrouping] = useState<'daily' | 'weekly'>('daily');
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);
  const [liveExtraLeads, setLiveExtraLeads] = useState<number>(0);

  // Generate deterministic 30-day historical referral lead data
  const raw30DaysData = useMemo<DailyLeadData[]>(() => {
    const data: DailyLeadData[] = [];
    const now = new Date(2026, 9, 11); // Oct 11, 2026 current app date

    // 30 days sequence from 29 days ago up to today
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dayNum = 30 - i;
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthStr = monthNames[d.getMonth()];
      const dayDate = d.getDate();
      const dateLabel = `${monthStr} ${dayDate}`;
      const shortLabel = i % 3 === 0 ? `${monthStr} ${dayDate}` : `${dayDate}`;

      // Organic deterministic variation with weekend spikes and mid-month campaigns
      const cycle = Math.sin((dayNum * 0.45) + 0.8) * 2.2;
      const noise = ((dayNum * 1337 + 7919) % 100) / 100;
      const baseLeads = Math.max(1, Math.round(3.8 + cycle + (noise * 2.5)));

      // Add extra leads to the most recent day (today) if simulated
      const totalLeads = i === 0 ? baseLeads + liveExtraLeads : baseLeads;

      // Realistic breakdown by source
      const linkLeads = Math.max(1, Math.round(totalLeads * 0.44));
      const socialLeads = Math.max(0, Math.round(totalLeads * 0.28));
      const webinarLeads = Math.max(0, Math.round(totalLeads * 0.16));
      const directLeads = Math.max(0, totalLeads - linkLeads - socialLeads - webinarLeads);

      // Converted into active network affiliates or product buyers (~18-25%)
      const convertedLeads = Math.max(0, Math.round(totalLeads * (0.18 + (noise * 0.08))));

      let primaryChannel = 'Vanity Link';
      if (socialLeads >= linkLeads) primaryChannel = 'TikTok & Social';
      else if (webinarLeads >= linkLeads) primaryChannel = 'Live Masterclass';
      else if (directLeads >= linkLeads) primaryChannel = 'Direct P2P';

      data.push({
        dayIndex: dayNum,
        dateLabel,
        shortLabel,
        totalLeads,
        linkLeads,
        socialLeads,
        webinarLeads,
        directLeads,
        convertedLeads,
        primaryChannel
      });
    }
    return data;
  }, [liveExtraLeads]);

  // Handle local simulated lead addition
  const handleSimulateLeadClick = () => {
    setLiveExtraLeads(prev => prev + 1);
    if (onTriggerSimulatedLead) {
      onTriggerSimulatedLead();
    }
  };

  // Filtered and aggregated chart display data
  const chartData = useMemo(() => {
    if (viewGrouping === 'weekly') {
      // Aggregate into 4 weeks (Weeks 1 to 4)
      const weeks = [
        { label: lang === 'am' ? 'ሳምንት 1' : 'Week 1', leads: 0, converted: 0, link: 0, social: 0, webinar: 0, direct: 0, daysCount: 7 },
        { label: lang === 'am' ? 'ሳምንት 2' : 'Week 2', leads: 0, converted: 0, link: 0, social: 0, webinar: 0, direct: 0, daysCount: 7 },
        { label: lang === 'am' ? 'ሳምንት 3' : 'Week 3', leads: 0, converted: 0, link: 0, social: 0, webinar: 0, direct: 0, daysCount: 7 },
        { label: lang === 'am' ? 'ሳምንት 4 (የቅርብ)' : 'Week 4 (Recent)', leads: 0, converted: 0, link: 0, social: 0, webinar: 0, direct: 0, daysCount: 9 },
      ];

      raw30DaysData.forEach((day, idx) => {
        const weekIdx = Math.min(3, Math.floor(idx / 7));
        weeks[weekIdx].leads += day.totalLeads;
        weeks[weekIdx].converted += day.convertedLeads;
        weeks[weekIdx].link += day.linkLeads;
        weeks[weekIdx].social += day.socialLeads;
        weeks[weekIdx].webinar += day.webinarLeads;
        weeks[weekIdx].direct += day.directLeads;
      });

      return weeks.map((w) => {
        let value = w.leads;
        if (sourceFilter === 'link') value = w.link;
        if (sourceFilter === 'social') value = w.social;
        if (sourceFilter === 'webinar') value = w.webinar;
        if (sourceFilter === 'direct') value = w.direct;

        return {
          displayLabel: w.label,
          fullDate: `${w.label} (Aggregated)`,
          leads: value,
          total: w.leads,
          converted: w.converted,
          link: w.link,
          social: w.social,
          webinar: w.webinar,
          direct: w.direct,
          conversionRate: Math.round((w.converted / Math.max(1, w.leads)) * 100)
        };
      });
    }

    // Daily 30 days view
    return raw30DaysData.map(d => {
      let value = d.totalLeads;
      if (sourceFilter === 'link') value = d.linkLeads;
      if (sourceFilter === 'social') value = d.socialLeads;
      if (sourceFilter === 'webinar') value = d.webinarLeads;
      if (sourceFilter === 'direct') value = d.directLeads;

      return {
        displayLabel: d.shortLabel,
        fullDate: d.dateLabel,
        leads: value,
        total: d.totalLeads,
        converted: d.convertedLeads,
        link: d.linkLeads,
        social: d.socialLeads,
        webinar: d.webinarLeads,
        direct: d.directLeads,
        primaryChannel: d.primaryChannel,
        conversionRate: Math.round((d.convertedLeads / Math.max(1, d.totalLeads)) * 100)
      };
    });
  }, [raw30DaysData, viewGrouping, sourceFilter, lang]);

  // Overall 30-day KPIs
  const stats = useMemo(() => {
    const totalLeads = raw30DaysData.reduce((acc, curr) => acc + curr.totalLeads, 0);
    const convertedLeads = raw30DaysData.reduce((acc, curr) => acc + curr.convertedLeads, 0);
    const totalLink = raw30DaysData.reduce((acc, curr) => acc + curr.linkLeads, 0);
    const totalSocial = raw30DaysData.reduce((acc, curr) => acc + curr.socialLeads, 0);
    const totalWebinar = raw30DaysData.reduce((acc, curr) => acc + curr.webinarLeads, 0);
    const totalDirect = raw30DaysData.reduce((acc, curr) => acc + curr.directLeads, 0);
    const avgDailyLeads = (totalLeads / 30).toFixed(1);
    const conversionPercent = Math.round((convertedLeads / Math.max(1, totalLeads)) * 100);
    // Estimated pipeline gross value in Ethiopian Birr
    const estimatedPipelineETB = convertedLeads * 2500;

    return {
      totalLeads,
      convertedLeads,
      avgDailyLeads,
      conversionPercent,
      totalLink,
      totalSocial,
      totalWebinar,
      totalDirect,
      estimatedPipelineETB
    };
  }, [raw30DaysData]);

  // Custom Recharts Tooltip
  const CustomBarTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const data = payload[0].payload;

    return (
      <div className={`p-3.5 rounded-xl border shadow-2xl backdrop-blur-md text-xs font-sans max-w-[240px] z-50 ${
        isDark 
          ? 'bg-slate-950/95 border-indigo-500/40 text-white shadow-indigo-950/50' 
          : 'bg-white/95 border-indigo-200 text-slate-900 shadow-slate-300'
      }`}>
        <div className={`flex items-center justify-between pb-2 border-b mb-2 ${isDark ? 'border-slate-700/40' : 'border-slate-200'}`}>
          <div className={`flex items-center gap-1.5 font-bold ${isDark ? 'text-indigo-400' : 'text-indigo-700'}`}>
            <Calendar className="w-3.5 h-3.5" />
            <span>{data.fullDate}</span>
          </div>
          <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-500/10 border border-indigo-500/20 ${isDark ? 'text-indigo-400' : 'text-indigo-700'}`}>
            {data.conversionRate}% {lang === 'am' ? 'ተለወጠ' : 'Conv.'}
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
              {lang === 'am' ? 'አዳዲስ ደንበኞች (Leads):' : 'New Leads Generated:'}
            </span>
            <span className={`font-mono font-extrabold text-sm ${isDark ? 'text-indigo-400' : 'text-indigo-700'}`}>
              {data.leads}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
              {lang === 'am' ? 'የተቀላቀሉ አባላት:' : 'Converted Affiliates:'}
            </span>
            <span className={`font-mono font-bold ${isDark ? 'text-indigo-400' : 'text-indigo-700'}`}>
              {data.converted}
            </span>
          </div>

          {sourceFilter === 'all' && (
            <div className={`pt-2 border-t text-[11px] space-y-1 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="flex justify-between">
                <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>• Personal Link:</span>
                <span className={`font-mono font-semibold ${isDark ? 'text-slate-300' : 'text-slate-900'}`}>{data.link}</span>
              </div>
              <div className="flex justify-between">
                <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>• Social / TikTok:</span>
                <span className={`font-mono font-semibold ${isDark ? 'text-slate-300' : 'text-slate-900'}`}>{data.social}</span>
              </div>
              <div className="flex justify-between">
                <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>• Live Webinar:</span>
                <span className={`font-mono font-semibold ${isDark ? 'text-slate-300' : 'text-slate-900'}`}>{data.webinar}</span>
              </div>
              <div className="flex justify-between">
                <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>• Direct P2P:</span>
                <span className={`font-mono font-semibold ${isDark ? 'text-slate-300' : 'text-slate-900'}`}>{data.direct}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={`p-6 rounded-2xl border shadow-xl transition-all ${
      isDark 
        ? 'bg-gradient-to-b from-slate-900/95 via-slate-900/90 to-slate-950 border-slate-800' 
        : 'bg-white border-slate-200'
    }`}>
      
      {/* Header with Title & Live Simulator Action */}
      <div className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b ${
        isDark ? 'border-slate-800/80' : 'border-slate-200'
      }`}>
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-300 mb-1">
            <UserPlus className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
            <span className="uppercase tracking-wider">
              {lang === 'am' ? 'የሪፈራል ውጤታማነት ትንታኔ' : 'Referral Performance Breakdown'}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-ping" />
              {lang === 'am' ? 'የ30-ቀን የቀጥታ መረጃ' : '30-Day Live Stream'}
            </span>
          </div>

          <h2 className={`text-lg sm:text-xl font-extrabold font-display tracking-tight flex items-center gap-2 ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}>
            <span>{lang === 'am' ? 'ባለፉት 30 ቀናት የተመዘገቡ አዳዲስ ደንበኞች (New Leads)' : 'New Leads Generated Over Last 30 Days'}</span>
          </h2>
          <p className={`text-xs mt-1 max-w-2xl ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {lang === 'am'
              ? 'በግል ሪፈራል ሊንክዎ፣ በማህበራዊ ሚዲያ እና በዌቢናር የተገኙ አዳዲስ ደንበኞች ዕለታዊ የቁጥር ስርጭትና የቅየራ (Conversion) መጠን።'
              : 'Daily inbound prospects captured across your vanity referral link, social marketing funnels, and peer shares.'}
          </p>
        </div>

        {/* Quick Referral Link Widget & Simulator */}
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
          <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 text-xs font-mono ${
            isDark ? 'bg-slate-950 border-slate-800 text-indigo-300' : 'bg-slate-50 border-slate-200 text-indigo-700'
          }`}>
            <Share2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span className="truncate max-w-[130px] sm:max-w-[180px] font-bold">{currentUser.refCode}</span>
            <button
              onClick={onCopyRefUrl}
              title="Copy referral link"
              className="p-1 hover:text-indigo-400 transition-colors"
            >
              {copiedRef ? <Check className="w-3.5 h-3.5 text-indigo-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          <button
            onClick={handleSimulateLeadClick}
            className="px-3.5 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 active:scale-95 shrink-0"
            title="Simulate inbound referral lead click"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{lang === 'am' ? '+1 ደንበኛ ጨምር' : '+ Simulate Lead'}</span>
          </button>

          {onNavigateToLeads && (
            <button
              onClick={onNavigateToLeads}
              className={`p-2 rounded-xl border transition-colors ${
                isDark 
                  ? 'bg-slate-800/80 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700' 
                  : 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
              title="Open full Lead CRM pipeline"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 30-Day Performance Summary Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 my-5">
        
        {/* Metric 1: Total Leads */}
        <div className={`p-3.5 rounded-xl border transition-all ${
          isDark ? 'bg-slate-950/70 border-slate-800/80' : 'bg-slate-50 border-slate-200/80'
        }`}>
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <span>{lang === 'am' ? 'ጠቅላላ አዳዲስ ደንበኞች' : '30-Day New Leads'}</span>
            <span className="text-indigo-600 dark:text-indigo-400 font-mono flex items-center gap-0.5">
              <ArrowUpRight className="w-3 h-3" /> +28.4%
            </span>
          </div>
          <div className={`text-2xl font-black font-mono mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {stats.totalLeads} <span className="text-xs font-normal text-slate-500">leads</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {lang === 'am' ? `በቀን በአማካይ ${stats.avgDailyLeads} ደንበኞች` : `Avg. ${stats.avgDailyLeads} leads / day velocity`}
          </div>
        </div>

        {/* Metric 2: Converted Downlines */}
        <div className={`p-3.5 rounded-xl border transition-all ${
          isDark ? 'bg-slate-950/70 border-slate-800/80' : 'bg-slate-50 border-slate-200/80'
        }`}>
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <span>{lang === 'am' ? 'ወደ አባልነት የተለወጡ' : 'Converted Affiliates'}</span>
            <span className="px-1.5 py-0.2 rounded text-[10px] bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-mono font-bold">
              {stats.conversionPercent}% Rate
            </span>
          </div>
          <div className={`text-2xl font-black font-mono mt-1 ${isDark ? 'text-indigo-300' : 'text-indigo-600'}`}>
            {stats.convertedLeads} <span className="text-xs font-normal text-slate-500">active</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {lang === 'am' ? 'የገዙ ወይም መረብ የተቀላቀሉ' : 'Joined downlines or bought'}
          </div>
        </div>

        {/* Metric 3: Top Channel */}
        <div className={`p-3.5 rounded-xl border transition-all ${
          isDark ? 'bg-slate-950/70 border-slate-800/80' : 'bg-slate-50 border-slate-200/80'
        }`}>
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <span>{lang === 'am' ? 'ዋናው ምንጭ (Top Source)' : 'Top Channel'}</span>
            <span className="text-amber-700 dark:text-amber-400 font-mono text-[10px] font-bold">
              {Math.round((stats.totalLink / Math.max(1, stats.totalLeads)) * 100)}% Share
            </span>
          </div>
          <div className={`text-base font-extrabold truncate mt-1 ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
            {lang === 'am' ? 'የግል ሪፈራል ሊንክ' : 'Personal Vanity Link'}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {stats.totalLink} {lang === 'am' ? 'በቀጥታ ሊንክ' : 'leads via ref link'}
          </div>
        </div>

        {/* Metric 4: Pipeline Commission Potential */}
        <div className={`p-3.5 rounded-xl border transition-all ${
          isDark ? 'bg-slate-950/70 border-slate-800/80' : 'bg-slate-50 border-slate-200/80'
        }`}>
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
            <span>{lang === 'am' ? 'የተገመተ የኮሚሽን አቅም' : 'Est. Pipeline Value'}</span>
            <span className="text-indigo-600 dark:text-indigo-400 font-mono text-[10px] font-bold">Tier 1 Split</span>
          </div>
          <div className={`text-xl font-black font-mono mt-1 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`}>
            Br {stats.estimatedPipelineETB.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            {lang === 'am' ? 'ምሳሌያዊ የደረጃ 1 ሽያጭ' : 'Direct Birr sales pipeline'}
          </div>
        </div>

      </div>

      {/* Control Bar: Filter by Channel & Timeframe Aggregation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        
        {/* Source Channels Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <span className="text-xs font-semibold text-slate-400 flex items-center gap-1 shrink-0 mr-1">
            <Filter className="w-3.5 h-3.5" />
            <span>{lang === 'am' ? 'ምንጭ:' : 'Filter:'}</span>
          </span>

          <button
            onClick={() => setSourceFilter('all')}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all shrink-0 ${
              sourceFilter === 'all'
                ? 'bg-indigo-600 text-white shadow-sm'
                : isDark ? 'bg-slate-900 text-slate-400 hover:text-white' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            {lang === 'am' ? 'ሁሉም ምንጮች (All)' : 'All Channels'}
          </button>

          <button
            onClick={() => setSourceFilter('link')}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all shrink-0 ${
              sourceFilter === 'link'
                ? 'bg-indigo-600 text-white shadow-sm'
                : isDark ? 'bg-slate-900 text-slate-400 hover:text-white' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            🔗 {lang === 'am' ? 'ሪፈራል ሊንክ' : 'Vanity Link'}
          </button>

          <button
            onClick={() => setSourceFilter('social')}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all shrink-0 ${
              sourceFilter === 'social'
                ? 'bg-indigo-600 text-white shadow-sm'
                : isDark ? 'bg-slate-900 text-slate-400 hover:text-white' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            📱 {lang === 'am' ? 'ቲክቶክ / ማህበራዊ' : 'TikTok / Social'}
          </button>

          <button
            onClick={() => setSourceFilter('webinar')}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all shrink-0 ${
              sourceFilter === 'webinar'
                ? 'bg-indigo-600 text-white shadow-sm'
                : isDark ? 'bg-slate-900 text-slate-400 hover:text-white' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            🎓 {lang === 'am' ? 'ማስተርክላስ' : 'Masterclass'}
          </button>

          <button
            onClick={() => setSourceFilter('direct')}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all shrink-0 ${
              sourceFilter === 'direct'
                ? 'bg-indigo-600 text-white shadow-sm'
                : isDark ? 'bg-slate-900 text-slate-400 hover:text-white' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
            }`}
          >
            💬 {lang === 'am' ? 'ቀጥታ P2P' : 'Direct P2P'}
          </button>
        </div>

        {/* View Grouping: 30 Daily Bars vs 4-Week Aggregation */}
        <div className={`flex items-center gap-1 p-1 rounded-xl border shrink-0 ${
          isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
        }`}>
          <button
            onClick={() => setViewGrouping('daily')}
            className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
              viewGrouping === 'daily'
                ? 'bg-indigo-600 text-white shadow-sm'
                : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {lang === 'am' ? '30 ቀናት (Daily)' : '30 Days (Daily)'}
          </button>

          <button
            onClick={() => setViewGrouping('weekly')}
            className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
              viewGrouping === 'weekly'
                ? 'bg-indigo-600 text-white shadow-sm'
                : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {lang === 'am' ? 'ሳምንታዊ (Weekly)' : 'Weekly Aggregation'}
          </button>
        </div>

      </div>

      {/* Main Bar Chart Container */}
      <div className="w-full h-72 sm:h-80 pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 12, right: 10, left: -18, bottom: 8 }}
            onMouseMove={(state: any) => {
              if (state && state.activeTooltipIndex !== undefined) {
                setHoveredBarIndex(state.activeTooltipIndex);
              }
            }}
            onMouseLeave={() => setHoveredBarIndex(null)}
          >
            <defs>
              {/* Primary indigo-Teal Gradient for Bars */}
              <linearGradient id="leadBarGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity={0.95} />
                <stop offset="50%" stopColor="#059669" stopOpacity={0.85} />
                <stop offset="100%" stopColor="#047857" stopOpacity={0.7} />
              </linearGradient>

              {/* Hover highlight gradient */}
              <linearGradient id="leadBarGradientHover" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#34d399" stopOpacity={1} />
                <stop offset="50%" stopColor="#10b981" stopOpacity={0.95} />
                <stop offset="100%" stopColor="#065f46" stopOpacity={0.85} />
              </linearGradient>

              {/* Converted Leads accent gradient */}
              <linearGradient id="convertedGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fdae3e" stopOpacity={0.95} />
                <stop offset="100%" stopColor="#c96d05" stopOpacity={0.8} />
              </linearGradient>
            </defs>

            <CartesianGrid 
              strokeDasharray="3 3" 
              vertical={false} 
              stroke={isDark ? '#3f3a2e' : '#ded6c4'} 
              opacity={0.35} 
            />

            <XAxis 
              dataKey="displayLabel" 
              stroke={isDark ? '#7d7565' : '#cbc2ae'} 
              tick={{ fill: isDark ? '#a79d8a' : '#5a5345', fontSize: 11, fontWeight: 600 }}
              tickLine={false}
              axisLine={{ stroke: isDark ? '#3f3a2e' : '#cbc2ae' }}
              interval={viewGrouping === 'weekly' ? 0 : 2}
            />

            <YAxis 
              stroke={isDark ? '#7d7565' : '#cbc2ae'} 
              tick={{ fill: isDark ? '#a79d8a' : '#5a5345', fontSize: 11, fontFamily: 'monospace' }}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />

            <Tooltip 
              content={<CustomBarTooltip />} 
              cursor={{ fill: isDark ? 'rgba(99, 102, 241, 0.08)' : 'rgba(99, 102, 241, 0.05)' }} 
            />

            <Legend
              verticalAlign="top"
              align="right"
              iconType="circle"
              wrapperStyle={{ paddingBottom: 12, fontSize: 11 }}
              formatter={(value) => {
                const label = value === 'leads' 
                  ? (lang === 'am' ? 'አዳዲስ ደንበኞች (New Leads)' : 'New Leads Generated')
                  : (lang === 'am' ? 'የተቀላቀሉ አባላት (Converted)' : 'Converted Affiliates');
                return <span className={isDark ? 'text-slate-300 font-semibold' : 'text-slate-700 font-semibold'}>{label}</span>;
              }}
            />

            <Bar 
              dataKey="leads" 
              name="leads"
              radius={[6, 6, 0, 0]} 
              maxBarSize={viewGrouping === 'weekly' ? 44 : 20}
              animationDuration={800}
            >
              {chartData.map((_, index) => {
                const isHovered = hoveredBarIndex === index;
                return (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={isHovered ? 'url(#leadBarGradientHover)' : 'url(#leadBarGradient)'}
                    stroke={isHovered ? '#6ee7b7' : 'none'}
                    strokeWidth={isHovered ? 1.5 : 0}
                  />
                );
              })}
            </Bar>

            <Bar
              dataKey="converted"
              name="converted"
              fill="url(#convertedGradient)"
              radius={[4, 4, 0, 0]}
              maxBarSize={viewGrouping === 'weekly' ? 32 : 14}
              animationDuration={1000}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Channel Distribution Breakdown Footer */}
      <div className={`mt-5 pt-4 border-t ${
        isDark ? 'border-slate-800/80' : 'border-slate-200'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          
          <div className="flex items-center gap-2">
            <span className={`font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              {lang === 'am' ? 'የምንጮች ስርጭት (30 ቀናት):' : 'Channel Contribution (30 Days):'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-1 max-w-2xl">
            {/* Link */}
            <div className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">🔗 Vanity Link:</span>
              <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                {stats.totalLink} <span className="text-[10px] text-slate-500">({Math.round((stats.totalLink / Math.max(1, stats.totalLeads)) * 100)}%)</span>
              </span>
            </div>

            {/* Social */}
            <div className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">📱 TikTok/IG:</span>
              <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                {stats.totalSocial} <span className="text-[10px] text-slate-500">({Math.round((stats.totalSocial / Math.max(1, stats.totalLeads)) * 100)}%)</span>
              </span>
            </div>

            {/* Webinar */}
            <div className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">🎓 Masterclass:</span>
              <span className="font-mono font-bold text-amber-600">
                {stats.totalWebinar} <span className="text-[10px] text-slate-500">({Math.round((stats.totalWebinar / Math.max(1, stats.totalLeads)) * 100)}%)</span>
              </span>
            </div>

            {/* Direct */}
            <div className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
            }`}>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">💬 Direct P2P:</span>
              <span className="font-mono font-bold text-pink-400">
                {stats.totalDirect} <span className="text-[10px] text-slate-500">({Math.round((stats.totalDirect / Math.max(1, stats.totalLeads)) * 100)}%)</span>
              </span>
            </div>
          </div>

          <button
            onClick={() => onNavigateToLeads?.()}
            className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 dark:hover:text-indigo-300 flex items-center gap-1 self-end md:self-auto shrink-0"
          >
            <span>{lang === 'am' ? 'ሙሉውን CRM ተመልከት' : 'View Full CRM'}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

        </div>
      </div>

    </div>
  );
};


