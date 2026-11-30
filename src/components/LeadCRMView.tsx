import React, { useState } from 'react';
import {
  Users,
  Send,
  Zap,
  Mail,
  Phone,
  Search,
  Copy,
  Check,
  Flame
} from 'lucide-react';
import { LeadItem } from '../types';
import { INITIAL_LEADS } from '../data/mockData';
import { createUniqueId } from '../utils/guards';
import { copyText } from '../utils/clipboard';
import type { Language } from '../utils/translations';
import { localizeRelativeTime } from '../utils/relativeTime';

interface LeadCRMViewProps {
  isDark: boolean;
  lang?: Language;
}

export const LeadCRMView: React.FC<LeadCRMViewProps> = ({ isDark, lang = 'en' }) => {
  const L = (en: string, am: string) => (lang === 'am' ? am : en);
  const STATUS_LABELS: Record<string, [string, string]> = {
    new: ['New', 'አዲስ'],
    contacted: ['Contacted', 'ተገናኝቷል'],
    webinar_attended: ['Watched lecture', 'ትምህርቱን ተከታትሏል'],
    qualified: ['Qualified', 'ብቁ'],
    signed_up: ['Joined downline', 'አባል ሆኗል'],
  };
  const statusLabel = (status: string) => {
    const pair = STATUS_LABELS[status];
    return pair ? L(pair[0], pair[1]) : status.replace(/_/g, ' ');
  };
  const [leads, setLeads] = useState<LeadItem[]>(INITIAL_LEADS);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStage, setSelectedStage] = useState<string>('all');
  const [sequenceSentLeadId, setSequenceSentLeadId] = useState<string | null>(null);
  const [copiedLeadId, setCopiedLeadId] = useState<string | null>(null);
  const [simCounter, setSimCounter] = useState<number>(0);

  const handleCopyOutreachScript = async (lead: LeadItem) => {
    const script = `Hi ${lead.name}, following up on your interest in ${lead.interestedItem}. Feel free to reach out if you would like product details, Birr pricing, or Addis Ababa delivery timelines.`;
    const ok = await copyText(script);
    if (ok) {
      setCopiedLeadId(lead.id);
      setTimeout(() => setCopiedLeadId(null), 2000);
    }
  };

  // New Lead Simulator
  const handleSimulateNewInboundLead = () => {
    const sampleNames = ['Cameron Diaz', 'Nate Robinson', 'Amina Yusuf', 'Carlos Mendez', 'Elena Brandt'];
    const sampleProducts = [
      'Live Mastermind: AI Automation for 6-Figure Direct Sales',
      'AeroVolt 100W Eco Solar Power Station',
      'ZenBio Organic Matcha & Mushroom Elixir',
      'Global Tech Summit 2026 VIP Pass'
    ];
    const sources: ('LinkedIn' | 'TikTok Funnel' | 'Google Ads' | 'Referral Vanity Link')[] = ['TikTok Funnel', 'LinkedIn', 'Google Ads', 'Referral Vanity Link'];

    const idx = simCounter;
    setSimCounter(prev => prev + 1);
    const pickName = sampleNames[idx % sampleNames.length];
    const pickProduct = sampleProducts[idx % sampleProducts.length];
    const pickSource = sources[idx % sources.length];
    const phoneSuffix = String(1000 + ((idx * 317) % 8999)).padStart(4, '0');
    const phoneArea = String(100 + ((idx * 73) % 899)).padStart(3, '0');

    const newLead: LeadItem = {
      id: createUniqueId('lead'),
      name: pickName,
      email: `${pickName.toLowerCase().replace(' ', '.')}@example.com`,
      phone: `+1 (555) ${phoneArea}-${phoneSuffix}`,
      source: pickSource,
      score: 84 + ((idx * 5) % 14),
      status: 'new',
      interestedItem: pickProduct,
      lastActive: 'Just now',
      notes: `Captured via automated 2026 lead funnel. Interested in becoming a peer affiliate.`,
      suggestedAction: 'Send automated intro video & schedule 1-on-1 walkthrough.'
    };

    setLeads(prev => [newLead, ...prev]);
  };

  const handleSendAutomatedSequence = (leadId: string) => {
    setSequenceSentLeadId(leadId);
    setLeads(prev => prev.map(l => l.id === leadId ? { ...l, status: 'contacted' } : l));
    setTimeout(() => {
      setSequenceSentLeadId(null);
    }, 2000);
  };

  const filteredLeads = leads.filter(lead => {
    const matchesSearch = lead.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          lead.interestedItem.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          lead.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStage = selectedStage === 'all' || lead.status === selectedStage;
    return matchesSearch && matchesStage;
  });

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className={`border rounded-2xl p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 ${
        isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-500 mb-1">
            <Users className="w-4 h-4" />
            <span>{L('Lead CRM & inbound funnels', 'የደንበኞች አስተዳደርና የመግቢያ መንገዶች')}</span>
          </div>
          <h1 className={`text-2xl font-extrabold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {L('Affiliate lead pipeline', 'የአጋር ደንበኞች ሂደት')}
          </h1>
          <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {L('Track prospects interested in lectures, creator products, or joining your network.', 'ለትምህርቶች፣ ለምርቶች ወይም አውታረ መረብዎን ለመቀላቀል ፍላጎት ያላቸውን ደንበኞች ይከታተሉ።')}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={handleSimulateNewInboundLead}
            className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-xs rounded-xl shadow-lg transition-all flex items-center gap-1.5"
          >
            <Zap className="w-4 h-4 text-amber-300" />
            {L('Add sample lead', 'የሙከራ ደንበኛ ጨምር')}
          </button>
        </div>
      </div>

      {/* Pipeline Stage Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
        {[
          { id: 'new', label: `1. ${statusLabel('new')}`, count: leads.filter(l => l.status === 'new').length, color: 'text-indigo-500' },
          { id: 'contacted', label: `2. ${statusLabel('contacted')}`, count: leads.filter(l => l.status === 'contacted').length, color: 'text-purple-500' },
          { id: 'webinar_attended', label: `3. ${statusLabel('webinar_attended')}`, count: leads.filter(l => l.status === 'webinar_attended').length, color: 'text-purple-500' },
          { id: 'qualified', label: `4. ${statusLabel('qualified')}`, count: leads.filter(l => l.status === 'qualified').length, color: 'text-amber-500' },
          { id: 'signed_up', label: `5. ${statusLabel('signed_up')}`, count: leads.filter(l => l.status === 'signed_up').length, color: 'text-indigo-500' },
        ].map((stage) => (
          <button
            key={stage.id}
            onClick={() => setSelectedStage(selectedStage === stage.id ? 'all' : stage.id)}
            className={`p-3 rounded-xl border text-left transition-all ${
              selectedStage === stage.id 
                ? 'ring-2 ring-indigo-500 border-indigo-500' 
                : isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
            }`}
          >
            <div className={`font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{stage.label}</div>
            <div className={`text-xl font-black font-mono mt-1 ${stage.color}`}>{stage.count} {L('leads', 'ደንበኞች')}</div>
          </button>
        ))}
      </div>

      {/* Filter and Search Bar */}
      <div className={`p-4 rounded-xl border flex flex-col sm:flex-row items-center justify-between gap-4 ${
        isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200'
      }`}>
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder={L('Search name, product or email…', 'በስም፣ በምርት ወይም በኢሜይል ይፈልጉ…')}
            aria-label={L('Search leads', 'ደንበኞችን ፈልግ')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full border rounded-lg pl-9 pr-3 py-1.5 text-xs focus:outline-none focus:border-indigo-500 ${
              isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
            }`}
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto">
          <span className={`text-xs font-semibold mr-1 shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{L('Stage:', 'ደረጃ:')}</span>
          {['all', 'new', 'contacted', 'webinar_attended', 'qualified'].map((st) => (
            <button
              key={st}
              onClick={() => setSelectedStage(st)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg capitalize whitespace-nowrap transition-colors ${
                selectedStage === st
                  ? 'bg-indigo-600 text-white'
                  : isDark ? 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800' : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {st === 'all' ? L('all', 'ሁሉም') : statusLabel(st)}
            </button>
          ))}
        </div>
      </div>

      {/* Leads Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredLeads.map((lead) => (
          <div
            key={lead.id}
            className={`border rounded-2xl p-5 shadow-lg flex flex-col justify-between transition-all ${
              isDark ? 'bg-slate-900/80 border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <div>
              {/* Header */}
              <div className={`flex items-center justify-between pb-3 border-b ${
                isDark ? 'border-slate-800/40' : 'border-slate-200'
              }`}>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold text-xs">
                    {lead.name.split(' ').map(n => n[0]).join('')}
                  </div>
                  <div>
                    <h3 className={`text-sm font-bold font-display ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      {lead.name}
                    </h3>
                    <div className="text-[11px] text-slate-400">{lead.source} • {localizeRelativeTime(lead.lastActive, lang)}</div>
                  </div>
                </div>

                <div className="text-right">
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold font-mono ${
                    lead.score >= 90 ? 'bg-rose-500/10 text-rose-500' :
                    lead.score >= 80 ? 'bg-amber-500/10 text-amber-500' : 'bg-indigo-500/10 text-indigo-500'
                  }`}>
                    <Flame className="w-3 h-3" /> {lead.score}/100 Intent
                  </span>
                  <div className={`text-[10px] uppercase font-bold mt-1 ${
                    lead.status === 'new' ? 'text-indigo-400' :
                    lead.status === 'contacted' ? 'text-purple-400' : 'text-indigo-400'
                  }`}>
                    {statusLabel(lead.status)}
                  </div>
                </div>
              </div>

              {/* Body */}
              <div className="mt-3 space-y-2 text-xs">
                <div>
                  <span className={`font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{L('Interested in', 'የሚፈልገው')}: </span>
                  <strong className={isDark ? 'text-indigo-300' : 'text-indigo-600'}>{lead.interestedItem}</strong>
                </div>

                <p className={`text-[11px] leading-relaxed p-2.5 rounded-xl border ${
                  isDark ? 'bg-slate-950/60 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}>
                  {lead.notes}
                </p>

                <div className="flex items-center gap-4 text-slate-400 text-[11px] pt-1">
                  <span className="flex items-center gap-1 truncate"><Mail className="w-3.5 h-3.5" /> {lead.email}</span>
                  <span className="flex items-center gap-1 shrink-0"><Phone className="w-3.5 h-3.5" /> {lead.phone}</span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className={`mt-4 pt-3 border-t flex items-center justify-between gap-2 ${
              isDark ? 'border-slate-800/40' : 'border-slate-200'
            }`}>
              <button
                type="button"
                onClick={() => void handleCopyOutreachScript(lead)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200' : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                }`}
              >
                {copiedLeadId === lead.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{L('Copied!', 'ተገልብጧል!')}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-indigo-400" />
                    <span>{L('Copy script', 'መልእክቱን ገልብጥ')}</span>
                  </>
                )}
              </button>

              <button
                onClick={() => handleSendAutomatedSequence(lead.id)}
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                {sequenceSentLeadId === lead.id ? L('Follow-up scheduled (demo)', 'ክትትል ተይዟል (ሙከራ)') : L('Send follow-up (demo)', 'ክትትል ላክ (ሙከራ)')}
              </button>
            </div>

          </div>
        ))}
      </div>

    </div>
  );
};


