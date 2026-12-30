import React, { useState, useMemo } from 'react';
import {
  Network,
  Search,
  Users,
  UserPlus,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Eye,
  Award,
  TrendingUp,
  X,
  ShieldCheck,
  CheckCircle2,
  Layers,
  Coins,
  Plus,
  RefreshCw
} from 'lucide-react';
import { DownlineMember, AffiliateUser, RankTier } from '../types';
import { Language } from '../utils/translations';
import { createUniqueId } from '../utils/guards';
import { useEscapeKey } from '../hooks/useEscapeKey';

interface NetworkTreeViewerProps {
  currentUser: AffiliateUser;
  downlines: DownlineMember[];
  setActiveTab: (tab: string) => void;
  isDark?: boolean;
  lang?: Language;
}

const TIER_COMMISSION_RATES: Record<number, { percent: number; label: string; labelAm: string }> = {
  1: { percent: 10.0, label: 'Direct Sponsor (10.0%)', labelAm: 'ቀጥተኛ አስተዋዋቂ (10.0%)' },
  2: { percent: 7.5, label: 'Tier 2 Override (7.5%)', labelAm: 'ደረጃ 2 ኮሚሽን (7.5%)' },
  3: { percent: 3.75, label: 'Tier 3 Override (3.75%)', labelAm: 'ደረጃ 3 ኮሚሽን (3.75%)' },
  4: { percent: 1.875, label: 'Tier 4 Override (1.875%)', labelAm: 'ደረጃ 4 ኮሚሽን (1.875%)' },
  5: { percent: 0.938, label: 'Tier 5 Override (0.938%)', labelAm: 'ደረጃ 5 ኮሚሽን (0.938%)' },
  6: { percent: 0.469, label: 'Tier 6 Override (0.469%)', labelAm: 'ደረጃ 6 ኮሚሽን (0.469%)' },
  7: { percent: 0.234, label: 'Tier 7 Override (0.234%)', labelAm: 'ደረጃ 7 ኮሚሽን (0.234%)' },
};

export const NetworkTreeViewer: React.FC<NetworkTreeViewerProps> = ({
  currentUser,
  downlines: initialDownlines,
  isDark = true,
  lang = 'en',
}) => {
  const L = (en: string, am: string) => (lang === 'am' ? am : en);
  // Dynamic Downlines State
  const [teamMembers, setTeamMembers] = useState<DownlineMember[]>(initialDownlines);
  const [viewMode, setViewMode] = useState<'visual' | 'table'>('visual');
  const [tierFilter, setTierFilter] = useState<number | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Dynamic Perspective Drilldown Navigation
  const [drilldownStack, setDrilldownStack] = useState<Array<{ id: string; name: string; avatar: string; rank: string }>>([
    { id: 'root', name: currentUser.name, avatar: currentUser.avatar, rank: currentUser.rank }
  ]);
  const activePerspective = drilldownStack[drilldownStack.length - 1];
  const isRootPerspective = activePerspective.id === 'root';

  // Collapsible Tiers State in Visual Tree
  const [collapsedTiers, setCollapsedTiers] = useState<Record<number, boolean>>({});

  const toggleTierCollapse = (tier: number) => {
    setCollapsedTiers(prev => ({ ...prev, [tier]: !prev[tier] }));
  };

  const handleExpandAll = () => setCollapsedTiers({});
  const handleCollapseAll = () => {
    const allCollapsed: Record<number, boolean> = {};
    [1, 2, 3, 4, 5, 6, 7].forEach(lvl => { allCollapsed[lvl] = true; });
    setCollapsedTiers(allCollapsed);
  };

  // Selected Member Detail Drawer
  const [selectedMember, setSelectedMember] = useState<DownlineMember | null>(null);

  // Dynamic Member Creation Simulation Modal
  const [isAddPromoterModalOpen, setIsAddPromoterModalOpen] = useState(false);
  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberTier, setNewMemberTier] = useState<number>(1);
  const [newMemberRank, setNewMemberRank] = useState<RankTier>('Silver');
  const [newMemberPV, setNewMemberPV] = useState<number>(5000);
  const [newMemberSponsor] = useState<string>(currentUser.name);

  useEscapeKey(isAddPromoterModalOpen, () => setIsAddPromoterModalOpen(false));
  useEscapeKey(selectedMember !== null, () => setSelectedMember(null));

  const handleDrilldown = (member: DownlineMember) => {
    setDrilldownStack(prev => [...prev, { id: member.id, name: member.name, avatar: member.avatar, rank: member.rank }]);
  };

  const handleNavigateToBreadcrumb = (index: number) => {
    setDrilldownStack(prev => prev.slice(0, index + 1));
  };

  const handleResetPerspective = () => {
    setDrilldownStack([{ id: 'root', name: currentUser.name, avatar: currentUser.avatar, rank: currentUser.rank }]);
  };

  // Add Dynamic Downline Member
  const handleAddDynamicPromoter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) return;

    const rate = TIER_COMMISSION_RATES[newMemberTier]?.percent || 10;
    const contributed = (newMemberPV * (rate / 100));

    const avatarPool = [currentUser.avatar, ...teamMembers.map(m => m.avatar).filter(Boolean)];
    const chosenAvatar = avatarPool[teamMembers.length % Math.max(1, avatarPool.length)] || currentUser.avatar;

    const newPromoter: DownlineMember = {
      id: createUniqueId('dl_dyn'),
      name: newMemberName.trim(),
      handle: '@' + newMemberName.toLowerCase().replace(/[^a-z0-9]/g, '_'),
      avatar: chosenAvatar,
      tier: newMemberTier as 1 | 2 | 3 | 4 | 5 | 6 | 7,
      rank: newMemberRank,
      pvMonthly: newMemberPV,
      gvMonthly: newMemberPV * 2.5,
      status: 'active',
      sponsorId: isRootPerspective ? currentUser.id : activePerspective.id,
      sponsorName: newMemberSponsor,
      directReferralsCount: 0,
      joinedDate: 'Today (Just now)',
      totalSalesCount: 1,
      earningsContributedToYou: contributed,
      personalBio: 'Verified peer promoter specializing in direct retail and creator community growth.',
      topOffering: 'Verified Ter-Ter Digital Catalog Offering'
    };

    setTeamMembers(prev => [newPromoter, ...prev]);
    setIsAddPromoterModalOpen(false);
    setNewMemberName('');
  };

  // Dynamic Tree Filtering & Aggregates
  const filteredDownlines = useMemo(() => {
    return teamMembers.filter(m => {
      // Perspective filter: when drilling into a member, show only their direct downlines.
      if (!isRootPerspective && m.sponsorId !== activePerspective.id) {
        return false;
      }
      const matchesTier = tierFilter === 'all' || m.tier === tierFilter;
      const matchesSearch = !searchTerm.trim() || 
        m.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        m.handle.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (m.rank && m.rank.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (m.sponsorName && m.sponsorName.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchesTier && matchesSearch;
    });
  }, [teamMembers, tierFilter, searchTerm, isRootPerspective, activePerspective]);

  // Aggregate Metrics (ETB)
  const totalOverrideEarnedETB = useMemo(() => teamMembers.reduce((acc, m) => acc + (m.earningsContributedToYou || 0), 0), [teamMembers]);
  const totalTeamGVETB = useMemo(() => teamMembers.reduce((acc, m) => acc + (m.gvMonthly || 0), currentUser.personalVolumePV), [teamMembers, currentUser.personalVolumePV]);

  // Group members by Tier level (1 through 7)
  const tiersGrouped = useMemo(() => {
    const map: Record<number, DownlineMember[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };
    filteredDownlines.forEach(m => {
      const t = Math.min(7, Math.max(1, m.tier));
      if (!map[t]) map[t] = [];
      map[t].push(m);
    });
    return map;
  }, [filteredDownlines]);

  return (
    <div className="space-y-6">
      
      {/* Top Header & Dynamic Perspective Breadcrumbs */}
      <div className={`border rounded-2xl p-6 shadow-xl space-y-4 transition-all ${
        isDark 
          ? 'bg-gradient-to-r from-slate-900/90 via-indigo-950/40 to-slate-900/90 border-slate-800' 
          : 'bg-gradient-to-r from-white via-indigo-50/50 to-white border-slate-200 shadow-sm'
      }`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className={`flex items-center gap-2 text-xs font-semibold mb-1 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`}>
              <Network className="w-4 h-4" />
              <span className="uppercase tracking-wider">{L('7-level network tree', 'የ7-ደረጃ የአውታረ መረብ ዛፍ')}</span>
            </div>
            <h1 className={`text-2xl font-extrabold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {isRootPerspective ? (lang === 'am' ? 'የ7-ደረጃ ወራጅ አውታረ መረብና የአባላት አስተዳደር' : 'Enterprise 7-Level Team Network') : L(`Drilldown: ${activePerspective.name}'s sub-branch`, `የ${activePerspective.name} ንዑስ ቅርንጫፍ`)}
            </h1>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {isRootPerspective 
                ? L(`${teamMembers.length} active promoters across 7 tiers. Select anyone to see their branch.`, `በ7 ደረጃዎች ውስጥ ${teamMembers.length} ንቁ አስተዋዋቂዎች። ቅርንጫፋቸውን ለማየት ማንኛውንም ይምረጡ።`)
                : L(`Viewing the branch under ${activePerspective.name} (${activePerspective.rank} Director).`, `በ${activePerspective.name} (${activePerspective.rank}) ስር ያለውን ቅርንጫፍ እያዩ ነው።`)}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {/* Dynamic Add Promoter Button */}
            <button
              onClick={() => setIsAddPromoterModalOpen(true)}
              className="px-3.5 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>{lang === 'am' ? 'አዲስ አባል ጨምር' : 'Add Downline Promoter'}</span>
            </button>

            {/* View Mode Switcher */}
            <div className={`p-1 rounded-xl border flex items-center ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
            }`}>
              <button
                onClick={() => setViewMode('visual')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                  viewMode === 'visual' 
                    ? 'bg-indigo-600 text-white shadow-md' 
                    : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{lang === 'am' ? 'የዛፍ እይታ' : 'Visual Tree'}</span>
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                  viewMode === 'table' 
                    ? 'bg-indigo-600 text-white shadow-md' 
                    : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>{lang === 'am' ? 'የአባላት ዝርዝር' : 'Roster Matrix'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Dynamic Drilldown Breadcrumbs Navigation */}
        <div className={`flex items-center gap-2 pt-3 border-t text-xs overflow-x-auto ${
          isDark ? 'border-slate-800/60' : 'border-slate-200'
        }`}>
          <span className="text-slate-500 font-semibold shrink-0">{L('Viewing as:', 'የሚታየው ከ:')}</span>
          {drilldownStack.map((crumb, idx) => {
            const isLast = idx === drilldownStack.length - 1;
            return (
              <React.Fragment key={crumb.id + idx}>
                {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                <button
                  onClick={() => handleNavigateToBreadcrumb(idx)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-all shrink-0 font-semibold ${
                    isLast 
                      ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 font-bold' 
                      : isDark ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <img src={crumb.avatar} alt={crumb.name} className="w-4 h-4 rounded-full object-cover" />
                  <span>{crumb.name}</span>
                  {idx === 0 && <span className="text-[10px] text-indigo-400">({L('you', 'እርስዎ')})</span>}
                </button>
              </React.Fragment>
            );
          })}

          {!isRootPerspective && (
            <button
              onClick={handleResetPerspective}
              className="ml-auto text-[11px] font-bold text-rose-400 hover:text-rose-300 underline shrink-0 flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" /> Reset to Top
            </button>
          )}
        </div>
      </div>

      {/* Live Aggregate Metrics Ribbon */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Metric 1: Total Downline Members */}
        <div className={`border rounded-2xl p-4 shadow-lg transition-all ${
          isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{L('Active tree size', 'ንቁ የዛፍ መጠን')}</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-500 flex items-center justify-center font-bold">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className={`text-2xl font-black font-mono mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {teamMembers.length} <span className="text-xs text-slate-500 font-sans font-normal">{L('promoters', 'አስተዋዋቂዎች')}</span>
          </div>
          <div className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            <span>{teamMembers.filter(m => m.tier === 1).length} {L('frontline directs', 'ቀጥተኛ አባላት')}</span>
          </div>
        </div>

        {/* Metric 2: Team Group Volume (GV) */}
        <div className={`border rounded-2xl p-4 shadow-lg transition-all ${
          isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{L('Total branch volume (GV)', 'ጠቅላላ የቅርንጫፍ መጠን (GV)')}</span>
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-500 flex items-center justify-center font-bold">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className={`text-2xl font-black font-mono mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {totalTeamGVETB.toLocaleString(undefined, { maximumFractionDigits: 0 })} <span className="text-xs text-slate-500 font-sans font-normal">ETB</span>
          </div>
          <div className={`text-[11px] font-mono mt-1 ${isDark ? 'text-purple-400' : 'text-purple-600'}`}>
            {lang === 'am' ? 'ሁሉም 7 ደረጃዎች (ETB)' : 'All 7 unilevel tiers (ETB)'}
          </div>
        </div>

        {/* Metric 3: Total Override Earnings */}
        <div className={`border rounded-2xl p-4 shadow-lg transition-all ${
          isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{L('Total overrides credited', 'የተቆጠረ ጠቅላላ ኮሚሽን')}</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-500 flex items-center justify-center font-bold">
              <Coins className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono mt-1">
            +{totalOverrideEarnedETB.toLocaleString(undefined, { maximumFractionDigits: 0 })} <span className="text-xs text-slate-500 font-sans font-normal">ETB</span>
          </div>
          <div className={`text-[11px] font-mono mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            {lang === 'am' ? 'የብር ኮሚሽን ድርሻ' : 'Native Birr overrides'}
          </div>
        </div>

        {/* Metric 4: Halving Override Pool */}
        <div className={`border rounded-2xl p-4 shadow-lg transition-all ${
          isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{L('Compensation rates', 'የኮሚሽን ምጣኔዎች')}</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center font-bold">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-500 font-mono mt-1">
            10% → 0.23%
          </div>
          <div className={`text-[11px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {L('24.77% total 7-tier override pool', 'ለ7 ደረጃዎች ጠቅላላ 24.77% የኮሚሽን ገንዳ')}
          </div>
        </div>

      </div>

      {/* Filter, Search & Tree Expansion Controls Toolbar */}
      <div className={`border rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 ${
        isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
      }`}>
        
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            aria-label={lang === 'am' ? 'አውታረ መረብዎን ይፈልጉ' : 'Search your network'}
            type="text"
            placeholder={lang === 'am' ? 'የአባል ስም፣ ሃንድል ወይም ማዕረግ ይፈልጉ...' : 'Search downline name, handle, or rank...'}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full border rounded-xl pl-9 pr-4 py-2 text-xs focus:outline-none focus:border-indigo-500 font-sans ${
              isDark ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-300 text-slate-900'
            }`}
          />
        </div>

        {/* Tier Filter Buttons & Expand/Collapse All */}
        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
          {viewMode === 'visual' && (
            <div className="flex items-center gap-1 mr-2 shrink-0">
              <button
                onClick={handleExpandAll}
                className={`px-2 py-1 text-[11px] rounded font-semibold border ${
                  isDark ? 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white' : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                {L('Expand all', 'ሁሉንም ዘርጋ')}
              </button>
              <button
                onClick={handleCollapseAll}
                className={`px-2 py-1 text-[11px] rounded font-semibold border ${
                  isDark ? 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white' : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                {L('Collapse all', 'ሁሉንም ሰብስብ')}
              </button>
            </div>
          )}

          <span className={`text-xs font-bold mr-1 shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{L('Tier:', 'ደረጃ:')}</span>
          {(['all', 1, 2, 3, 4, 5, 6, 7] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTierFilter(t)}
              className={`px-2.5 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-all border ${
                tierFilter === t
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : isDark ? 'bg-slate-950 text-slate-400 hover:text-white border-slate-800' : 'bg-slate-100 text-slate-600 hover:text-slate-900 border-slate-200'
              }`}
            >
              {t === 'all' ? L('All', 'ሁሉም') : `T${t}`}
            </button>
          ))}
        </div>

      </div>

      {/* Dynamic Visual Node Tree View */}
      {viewMode === 'visual' ? (
        <div className={`border rounded-2xl p-6 overflow-x-auto min-h-[500px] transition-all space-y-6 ${
          isDark ? 'bg-slate-950/90 border-slate-800' : 'bg-slate-100/60 border-slate-200'
        }`}>
          
          {/* Level 0: Perspective Root Node */}
          <div className="flex flex-col items-center">
            
            {/* Root Card */}
            <div className={`rounded-2xl p-5 shadow-2xl flex items-center gap-4 max-w-md w-full relative overflow-hidden transition-all ${
              isDark 
                ? 'bg-gradient-to-r from-indigo-950 via-purple-950 to-slate-950 border-2 border-indigo-500 text-white shadow-indigo-950/50' 
                : 'bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-800 border-2 border-indigo-400 text-white shadow-xl shadow-indigo-500/20'
            }`}>
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl" />
              <img
                src={activePerspective.avatar}
                alt="Root"
                className="w-14 h-14 rounded-2xl object-cover ring-2 ring-white/60 shrink-0 shadow-lg"
              />
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-base font-extrabold text-white font-display">
                    {activePerspective.name}
                  </span>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded bg-amber-400 text-slate-950 uppercase tracking-wider">
                    {activePerspective.rank} Director
                  </span>
                </div>
                <div className="text-xs text-indigo-100 font-mono mt-1 flex items-center gap-3">
                  {(() => {
                    const activeMember = isRootPerspective ? null : teamMembers.find(m => m.id === activePerspective.id);
                    const perspectivePV = activeMember ? activeMember.pvMonthly : currentUser.personalVolumePV;
                    const perspectiveGV = activeMember ? activeMember.gvMonthly : totalTeamGVETB;
                    return (
                      <>
                        <span>PV: <strong>{perspectivePV.toLocaleString()} Br</strong></span>
                        <span>GV: <strong>{perspectiveGV.toLocaleString()} Br</strong></span>
                      </>
                    );
                  })()}
                </div>
                <div className="text-[11px] text-white/90 mt-1 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-300" />
                  <span>{L('Direct referrals', 'ቀጥተኛ ግብዣዎች')}: <strong className="text-indigo-300 font-bold">{isRootPerspective ? (tiersGrouped[1]?.length || 0) : filteredDownlines.length} {L('active', 'ንቁ')}</strong></span>
                </div>
              </div>
            </div>

            {/* Connecting Vertical Line */}
            <div className="w-0.5 h-8 bg-indigo-500 my-1" />
          </div>

          {/* Dynamic Tier Levels 1 to 7 */}
          {[1, 2, 3, 4, 5, 6, 7].map((lvl) => {
            const members = tiersGrouped[lvl] || [];
            if (tierFilter !== 'all' && tierFilter !== lvl) return null;
            if (members.length === 0 && tierFilter !== 'all') {
              return (
                <div key={lvl} className="p-4 text-center text-xs text-slate-500 border rounded-xl">
                  {lang === 'am'
                    ? `በደረጃ ${lvl} አባል የለም። ለመጨመር ከላይ ያለውን "አዲስ አባል ጨምር" ይጫኑ።`
                    : `No promoters found in Tier ${lvl}. Click "Add Downline Promoter" above to populate.`}
                </div>
              );
            }
            if (members.length === 0) return null;

            const isCollapsed = !!collapsedTiers[lvl];
            const rateInfo = TIER_COMMISSION_RATES[lvl] || { percent: 0, label: `Tier ${lvl}` };

            return (
              <div key={lvl} className="space-y-3">
                {/* Tier Level Ribbon */}
                <button
                  type="button"
                  aria-expanded={!isCollapsed}
                  onClick={() => toggleTierCollapse(lvl)}
                  className={`w-full text-left p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                    isDark ? 'bg-slate-900/90 border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className={`w-3 h-3 rounded-full ${
                      lvl === 1 ? 'bg-indigo-500' :
                      lvl === 2 ? 'bg-purple-500' :
                      lvl === 3 ? 'bg-purple-500' :
                      lvl === 4 ? 'bg-amber-500' : 'bg-slate-500'
                    }`} />
                    <span className={`text-xs font-bold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {L('Tier', 'ደረጃ')} {lvl}: {lang === 'am' ? rateInfo.labelAm : rateInfo.label}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      ({members.length} {lang === 'am' ? 'አባላት' : members.length === 1 ? 'Member' : 'Members'})
                    </span>
                  </span>

                  <span className="flex items-center gap-2 text-xs font-bold text-indigo-400">
                    <span>{isCollapsed ? L('Expand tier', 'ደረጃውን ዘርጋ') : L('Collapse tier', 'ደረጃውን ሰብስብ')}</span>
                    {isCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                  </span>
                </button>

                {/* Tier Cards Grid */}
                {!isCollapsed && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3.5 animate-fadeIn">
                    {members.map((member) => {
                      const isMatchingSearch = searchTerm.trim() && (
                        member.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        member.handle.toLowerCase().includes(searchTerm.toLowerCase())
                      );

                      return (
                        <div
                          key={member.id}
                          className={`border rounded-xl p-3 sm:p-3.5 transition-all shadow-sm flex flex-col justify-between group ${
                            isMatchingSearch 
                              ? 'ring-2 ring-indigo-500 border-indigo-500 animate-pulse' 
                              : isDark ? 'bg-slate-900/90 border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                                {L('Tier', 'ደረጃ')} {member.tier} ({rateInfo.percent}%)
                              </span>
                              <span className={`w-2 h-2 rounded-full ${
                                member.status === 'top_performer' ? 'bg-amber-400 animate-pulse' : 'bg-indigo-400'
                              }`} title={member.status} />
                            </div>

                            <div className="flex items-center gap-2 sm:gap-2.5 mt-2">
                              <img src={member.avatar} alt={member.name} className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover ring-1 shadow-xs ${
                                isDark ? 'ring-slate-700' : 'ring-slate-200'
                              }`} />
                              <div className="min-w-0">
                                <div className={`text-xs font-bold font-display truncate group-hover:text-indigo-500 transition-colors ${
                                  isDark ? 'text-white' : 'text-slate-900'
                                }`}>
                                  {member.name}
                                </div>
                                <div className="text-[10px] text-amber-600 dark:text-amber-500 font-bold truncate">{member.rank}</div>
                                <div className="hidden sm:block text-[9px] text-slate-500 font-mono truncate">{member.handle}</div>
                              </div>
                            </div>

                            <div className={`mt-2 pt-2 border-t text-[11px] space-y-0.5 font-mono ${
                              isDark ? 'border-slate-800' : 'border-slate-100'
                            }`}>
                              <div className={`flex justify-between ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                <span>PV:</span>
                                <span className={`font-bold ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>{member.pvMonthly.toLocaleString()} Br</span>
                              </div>
                              <div className={`hidden sm:flex justify-between ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                <span>Sponsor:</span>
                                <span className="truncate max-w-[100px] text-slate-400">{member.sponsorName || 'Direct'}</span>
                              </div>
                              <div className={`flex justify-between pt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                <span>Override:</span>
                                <span className="text-indigo-600 dark:text-indigo-500 font-bold">+{member.earningsContributedToYou.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Br</span>
                              </div>
                            </div>
                          </div>

                          <div className={`mt-2.5 pt-2 border-t flex items-center justify-between gap-1.5 ${
                            isDark ? 'border-slate-800/80' : 'border-slate-100'
                          }`}>
                            <button
                              onClick={() => handleDrilldown(member)}
                              className="px-2 py-1 text-[10px] bg-indigo-600 hover:bg-indigo-500 text-white rounded-md font-bold flex items-center gap-1 transition-all shadow-xs"
                              title="Drill down into this promoter's sub-branch"
                            >
                              <Layers className="w-3 h-3" /> <span className="hidden sm:inline">Drilldown</span><span className="sm:hidden">Tree</span>
                            </button>

                            <button
                              onClick={() => setSelectedMember(member)}
                              className={`px-2 py-1 text-[10px] rounded-md font-bold flex items-center gap-1 transition-colors border ${
                                isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
                              }`}
                            >
                              <Eye className="w-3 h-3 text-indigo-500" /> Info
                            </button>
                          </div>

                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

        </div>
      ) : (
        
        /* High-Density Matrix Table View */
        <div className={`border rounded-2xl overflow-hidden shadow-xl transition-all ${
          isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={`uppercase tracking-wider text-[10px] font-bold border-b ${
                isDark ? 'bg-slate-950 text-slate-400 border-slate-800' : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}>
                <tr>
                  <th className="px-4 py-3.5">Downline Member</th>
                  <th className="px-4 py-3.5">Tier Level</th>
                  <th className="px-4 py-3.5">Rank Status</th>
                  <th className="px-4 py-3.5">Sponsor Attribution</th>
                  <th className="px-4 py-3.5">Personal Volume (Br PV)</th>
                  <th className="px-4 py-3.5">Group Volume (Br GV)</th>
                  <th className="px-4 py-3.5">Your Override Earned</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-slate-800/60' : 'divide-slate-200'}`}>
                {filteredDownlines.map((m) => {
                  const rate = TIER_COMMISSION_RATES[m.tier]?.percent || 10;
                  return (
                    <tr key={m.id} className={`transition-colors ${isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}`}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img src={m.avatar} alt={m.name} className={`w-8 h-8 rounded-lg object-cover ring-1 ${isDark ? 'ring-slate-700' : 'ring-slate-200'}`} />
                          <div>
                            <div className={`font-bold font-sans ${isDark ? 'text-white' : 'text-slate-900'}`}>{m.name}</div>
                            <div className="text-[10px] text-slate-500 font-mono">{m.handle}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold">
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                          {L('Tier', 'ደረጃ')} {m.tier} ({rate}%)
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-amber-600 dark:text-amber-500">
                        {m.rank}
                      </td>
                      <td className={`px-4 py-3 font-sans ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {m.sponsorName || 'Direct (You)'}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold">
                        {m.pvMonthly.toLocaleString()} Br
                      </td>
                      <td className="px-4 py-3 font-mono font-bold">
                        {m.gvMonthly.toLocaleString()} Br
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-indigo-600 dark:text-indigo-500">
                        +{m.earningsContributedToYou.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Br
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => handleDrilldown(m)}
                            className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[11px] font-bold transition-colors flex items-center gap-1 shadow-sm"
                          >
                            <Layers className="w-3 h-3" /> Branch
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dynamic Add Downline Promoter Modal */}
      {isAddPromoterModalOpen && (
        <div role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'አዲስ አባል ጨምር' : 'Add a team member'} className={`fixed inset-0 z-50 flex items-center justify-center p-3 transition-all ${
          isDark ? 'bg-slate-950/80 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
        }`}>
          <div className={`w-full max-w-[92vw] sm:max-w-sm max-h-[86vh] overflow-y-auto rounded-2xl border p-4 sm:p-5 transition-all ${
            isDark ? 'bg-slate-900 border-slate-800 text-white shadow-2xl shadow-indigo-950/60' : 'bg-white border-slate-300 text-slate-900 shadow-2xl shadow-slate-900/20'
          }`}>
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
                <h3 className="text-sm font-bold font-display">Add Downline Team Promoter</h3>
              </div>
              <button
                onClick={() => setIsAddPromoterModalOpen(false)}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${isDark ? 'border-slate-700 bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700' : 'border-slate-300 bg-slate-100 text-slate-700 hover:text-slate-950 hover:bg-slate-200'}`}
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddDynamicPromoter} className="space-y-3 mt-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1">Promoter Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Bethlehem Haile"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  className={`w-full border rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1">Tier Level (1–7)</label>
                  <select
                    value={newMemberTier}
                    onChange={(e) => setNewMemberTier(parseInt(e.target.value))}
                    className={`w-full border rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 ${
                      isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map(lvl => (
                      <option key={lvl} value={lvl}>{L('Tier', 'ደረጃ')} {lvl} ({TIER_COMMISSION_RATES[lvl].percent}%)</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1">Executive Rank</label>
                  <select
                    value={newMemberRank}
                    onChange={(e) => setNewMemberRank(e.target.value as RankTier)}
                    className={`w-full border rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500 ${
                      isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  >
                    <option value="Bronze">Bronze Promoter</option>
                    <option value="Silver">Silver Associate</option>
                    <option value="Gold">Gold Leader</option>
                    <option value="Platinum">Platinum Director</option>
                    <option value="Diamond">Diamond Executive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-800 dark:text-slate-200 mb-1">Monthly Personal Volume (Br PV)</label>
                <input
                  type="number"
                  min={500}
                  step={500}
                  value={newMemberPV}
                  onChange={(e) => setNewMemberPV(parseInt(e.target.value) || 0)}
                  className={`w-full border rounded-xl px-3 py-2 font-mono focus:outline-none focus:border-indigo-500 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
                <span className="text-[10px] text-slate-600 dark:text-slate-400 mt-1 block">
                  {newMemberPV.toLocaleString()} ETB monthly volume
                </span>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddPromoterModalOpen(false)}
                  className={`px-4 py-2 rounded-xl border font-semibold transition-colors cursor-pointer ${
                    isDark ? 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700' : 'border-slate-300 bg-slate-100 text-slate-800 hover:text-slate-950 hover:bg-slate-200'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-md cursor-pointer"
                >
                  Confirm & Add to Tree
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Selected Member Detail Modal Drawer */}
      {selectedMember && (
        <div role="dialog" aria-modal="true" aria-label={lang === 'am' ? 'የአባል ዝርዝሮች' : 'Team member details'} className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-3 transition-all animate-fadeIn ${
          isDark ? 'bg-slate-950/80 backdrop-blur-md' : 'bg-slate-900/35 backdrop-blur-sm'
        }`}>
          <div className={`w-full max-w-[96vw] sm:max-w-md max-h-[86vh] sm:max-h-[82vh] rounded-t-2xl sm:rounded-2xl border flex flex-col overflow-hidden transition-all mx-auto ${
            isDark ? 'bg-slate-900 border-slate-800 text-white shadow-2xl shadow-indigo-950/60' : 'bg-white border-slate-300 text-slate-900 shadow-2xl shadow-slate-900/20'
          }`}>
            <div className={`px-4 py-3 border-b flex items-center justify-between shrink-0 ${
              isDark ? 'border-slate-800 bg-slate-950/50' : 'border-slate-200 bg-slate-50'
            }`}>
              <div className="flex items-center gap-2.5">
                <img src={selectedMember.avatar} alt={selectedMember.name} className="w-10 h-10 rounded-xl object-cover ring-2 ring-indigo-500 shadow-sm" />
                <div>
                  <h3 className="text-sm sm:text-base font-bold font-display">{selectedMember.name}</h3>
                  <p className="text-[11px] text-indigo-700 dark:text-indigo-400 font-mono">{selectedMember.handle}</p>
                </div>
              </div>

              <button
                onClick={() => setSelectedMember(null)}
                className="w-8 h-8 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 hover:text-slate-950 hover:bg-slate-200 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black px-2.5 py-1 rounded bg-amber-400 text-slate-950 uppercase tracking-wider">
                  {selectedMember.rank} Director
                </span>
                <span className="text-xs text-slate-600 dark:text-slate-400">Joined {selectedMember.joinedDate}</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className={`p-3.5 rounded-xl border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'}`}>
                  <span className="text-slate-600 dark:text-slate-400 block text-[10px] uppercase font-bold">Unilevel Level</span>
                  <span className="text-base font-black text-indigo-700 dark:text-indigo-400 font-mono mt-0.5 block">Tier {selectedMember.tier}</span>
                  <span className="text-[10px] text-slate-600 dark:text-slate-400">Override: {TIER_COMMISSION_RATES[selectedMember.tier]?.percent || 10}%</span>
                </div>
                <div className={`p-3.5 rounded-xl border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'}`}>
                  <span className="text-slate-600 dark:text-slate-400 block text-[10px] uppercase font-bold">Personal Volume</span>
                  <span className="text-base font-black font-mono mt-0.5 block">{selectedMember.pvMonthly.toLocaleString()} Br PV</span>
                  <span className="text-[10px] text-slate-600 dark:text-slate-400">Ethiopian Birr (ETB)</span>
                </div>
                <div className={`p-3.5 rounded-xl border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'}`}>
                  <span className="text-slate-600 dark:text-slate-400 block text-[10px] uppercase font-bold">Team Group Volume</span>
                  <span className="text-base font-black font-mono mt-0.5 block">{selectedMember.gvMonthly.toLocaleString()} Br GV</span>
                  <span className="text-[10px] text-slate-600 dark:text-slate-400">Total branch sales</span>
                </div>
                <div className={`p-3.5 rounded-xl border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'}`}>
                  <span className="text-slate-600 dark:text-slate-400 block text-[10px] uppercase font-bold">Override Contributed</span>
                  <span className="text-base font-black text-indigo-700 dark:text-indigo-400 font-mono mt-0.5 block">+{selectedMember.earningsContributedToYou.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Br</span>
                  <span className="text-[10px] text-slate-600 dark:text-slate-400">Credited in ETB</span>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    handleDrilldown(selectedMember);
                    setSelectedMember(null);
                  }}
                  className="w-full min-h-[44px] py-2.5 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm cursor-pointer"
                >
                  <Layers className="w-4 h-4" />
                  Drilldown Sub-Tree
                </button>
              </div>

            </div>

          </div>
        </div>
      )}

    </div>
  );
};


