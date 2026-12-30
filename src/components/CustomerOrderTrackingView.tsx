import React, { useState, useEffect } from 'react';
import {
  Package,
  Truck,
  MapPin,
  Search,
  MessageCircle,
  Copy,
  Check,
  RotateCw,
  Sparkles,
  AlertTriangle,
  Calculator,
  CheckCircle2
} from 'lucide-react';
import { CustomerOrder, CustomerOrderStatus, OrderDisputeCase, RefundBreakdownSantim } from '../types';
import { Language, translations } from '../utils/translations';
import { localizeRelativeTime } from '../utils/relativeTime';
import { copyText } from '../utils/clipboard';
import { apiFetch } from '../utils/apiClient';
import { createUniqueId } from '../utils/guards';
import { SUPPORT_TELEGRAM_URL } from '../utils/support';


interface CustomerOrderTrackingViewProps {
  orders: CustomerOrder[];
  initialOrderId?: string;
  onUpdateOrderStatus: (orderId: string, newStatus: CustomerOrderStatus) => void;
  onUpdateOrder?: (order: CustomerOrder) => void;
  onGoToShop: () => void;
  isDark: boolean;
  lang: Language;
}

const DISPUTE_REASONS: Record<OrderDisputeCase['reason'], { en: string; am: string }> = {
  damaged_item: { en: 'Damaged item', am: 'የተበላሸ እቃ' },
  wrong_item: { en: 'Wrong item delivered', am: 'የተሳሳተ እቃ' },
  missing_units: { en: 'Missing units', am: 'የጎደለ ብዛት' },
  quality_mismatch: { en: 'Quality mismatch', am: 'የጥራት ልዩነት' },
  delayed_delivery: { en: 'Delayed delivery', am: 'የዘገየ ማድረስ' },
};
const DISPUTE_STATUS_EN: Record<OrderDisputeCase['status'], string> = {
  open: 'Open', under_review: 'Under review', resolved_partial_refund: 'Partly refunded', resolved_full_refund: 'Refunded',
};
const DISPUTE_STATUS_AM: Record<OrderDisputeCase['status'], string> = {
  open: 'ክፍት', under_review: 'በግምገማ ላይ', resolved_partial_refund: 'በከፊል ተመላሽ ተደርጓል', resolved_full_refund: 'ተመላሽ ተደርጓል',
};

export const CustomerOrderTrackingView: React.FC<CustomerOrderTrackingViewProps> = ({
  orders,
  initialOrderId,
  onUpdateOrderStatus,
  onUpdateOrder,
  onGoToShop,
  isDark,
  lang,
}) => {
  const t = translations[lang];
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string>(initialOrderId || orders[0]?.id || '');
  const [copiedOrderId, setCopiedOrderId] = useState(false);
  const [isSimulatingAdvance, setIsSimulatingAdvance] = useState(false);

  // Dispute & Partial Refund Simulator states
  const [isDisputeOpen, setIsDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState<OrderDisputeCase['reason']>('damaged_item');
  const [disputeNotes, setDisputeNotes] = useState('');
  const [isRefundSimOpen, setIsRefundSimOpen] = useState(false);
  const [refundUnits, setRefundUnits] = useState(1);
  // Product being returned, or 'all' for the whole order.
  const [refundItemId, setRefundItemId] = useState('all');
  const [refundPreview, setRefundPreview] = useState<RefundBreakdownSantim | null>(null);
  const [isLoadingRefund, setIsLoadingRefund] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);

  useEffect(() => {
    if (initialOrderId) {
      setSelectedOrderId(initialOrderId);
    }
  }, [initialOrderId]);

  const query = searchQuery.trim().toLowerCase();
  // 0911…, +251 91 1… and 91 1… are the same number: compare digits without the prefix.
  const phoneDigits = (value: string) => value.replace(/\D/g, '').replace(/^(251|0)/, '');
  const queryDigits = /^[\d\s+()-]+$/.test(query) ? phoneDigits(query) : '';
  const filteredOrders = orders.filter(o =>
    o.id.toLowerCase().includes(query) ||
    (queryDigits.length > 0 && phoneDigits(o.customerPhone).includes(queryDigits)) ||
    o.items.some(i => i.name.toLowerCase().includes(query))
  );
  // Details always belong to an order that is in the list on the left.
  const selectedOrder = filteredOrders.find(o => o.id === selectedOrderId) || filteredOrders[0] || null;

  useEffect(() => {
    setIsDisputeOpen(false);
    setDisputeNotes('');
    setRefundPreview(null);
    setRefundError(null);
    setRefundUnits(1);
    setRefundItemId('all');
  }, [selectedOrder?.id]);

  const handleCopyId = async (id: string) => {
    const copied = await copyText(id);
    if (copied) {
      setCopiedOrderId(true);
      setTimeout(() => setCopiedOrderId(false), 2000);
    }
  };

  const statusSteps: { key: CustomerOrderStatus; labelEn: string; labelAm: string; descEn: string; descAm: string }[] = [
    { 
      key: 'confirmed', 
      labelEn: 'Demo order created', 
      labelAm: 'የሙከራ ትዕዛዝ ተፈጥሯል',
      descEn: 'No payment was collected or held in escrow.',
      descAm: 'ክፍያ አልተሰበሰበም ወይም በኤስክሮው አልተያዘም።'
    },
    { 
      key: 'processing', 
      labelEn: 'Packed & Quality Checked', 
      labelAm: 'እቃው ተዘጋጅቷል',
      descEn: 'Sample status only; no fulfillment inspection was performed.',
      descAm: 'የሙከራ ሁኔታ ብቻ ነው፤ ምርመራ አልተደረገም።'
    },
    { 
      key: 'dispatched', 
      labelEn: 'Dispatched with Courier', 
      labelAm: 'ለመላኪያ ተሰጥቷል',
      descEn: 'Sample status only; no courier was dispatched.',
      descAm: 'የሙከራ ሁኔታ ብቻ ነው፤ መላኪያ አልተላከም።'
    },
    { 
      key: 'out_for_delivery', 
      labelEn: 'Out for Delivery', 
      labelAm: 'በማድረስ ላይ ነው',
      descEn: 'Sample status only; no live delivery tracking is connected.',
      descAm: 'የሙከራ ሁኔታ ብቻ ነው፤ ቀጥታ የማድረሻ ክትትል አልተገናኘም።'
    },
    { 
      key: 'delivered', 
      labelEn: 'Delivered & Completed', 
      labelAm: 'ደርሷል (ተጠናቋል)',
      descEn: 'Sample status only; delivery and settlement were not confirmed.',
      descAm: 'የሙከራ ሁኔታ ብቻ ነው፤ ማድረስና ክፍያ አልተረጋገጡም።'
    },
  ];

  const getStepIndex = (status: CustomerOrderStatus): number => {
    switch (status) {
      case 'confirmed': return 0;
      case 'processing': return 1;
      case 'dispatched': return 2;
      case 'out_for_delivery': return 3;
      case 'delivered':
      case 'accepted':
      case 'disputed':
      case 'refunded':
        return 4;
      default: return 0;
    }
  };

  // Delivered, accepted, disputed and refunded orders have no next delivery stage.
  const canAdvance = Boolean(selectedOrder) && ['confirmed', 'processing', 'dispatched', 'out_for_delivery'].includes(selectedOrder!.status);

  const handleAdvanceSimulation = () => {
    if (!selectedOrder || !canAdvance) return;
    setIsSimulatingAdvance(true);
    const steps: CustomerOrderStatus[] = ['confirmed', 'processing', 'dispatched', 'out_for_delivery', 'delivered'];
    const currentIdx = steps.indexOf(selectedOrder.status);
    const nextIdx = Math.min(currentIdx + 1, steps.length - 1);
    const nextStatus = steps[nextIdx];

    setTimeout(() => {
      onUpdateOrderStatus(selectedOrder.id, nextStatus);
      setIsSimulatingAdvance(false);
    }, 400);
  };

  const handleConfirmAcceptance = () => {
    if (!selectedOrder) return;
    if (onUpdateOrder) {
      onUpdateOrder({ ...selectedOrder, status: 'accepted' });
    } else {
      onUpdateOrderStatus(selectedOrder.id, 'accepted');
    }
  };

  const handleSubmitDispute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    const disputeCase: OrderDisputeCase = {
      id: createUniqueId('DSP').toUpperCase(),
      orderId: selectedOrder.id,
      reason: disputeReason,
      notes: disputeNotes.trim(),
      openedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'open',
    };
    if (onUpdateOrder) {
      onUpdateOrder({
        ...selectedOrder,
        status: 'disputed',
        disputeCase,
      });
    } else {
      onUpdateOrderStatus(selectedOrder.id, 'disputed');
    }
    setIsDisputeOpen(false);
  };

  const totalOrderUnits = selectedOrder
    ? Math.max(1, selectedOrder.items.reduce((sum, i) => sum + Math.max(1, i.quantity), 0))
    : 1;

  const refundItem = selectedOrder?.items.find(i => i.productId === refundItemId);

  const handleSimulateRefund = async () => {
    if (!selectedOrder) return;
    setIsLoadingRefund(true);
    setRefundError(null);
    try {
      const data = await apiFetch<RefundBreakdownSantim>('/api/orders/refund-preview', {
        method: 'POST',
        body: JSON.stringify({
          order: selectedOrder,
          unitsToRefund: refundItem ? refundUnits : totalOrderUnits,
          productId: refundItem?.productId,
          reason: selectedOrder.disputeCase?.reason || disputeReason,
        }),
      });
      setRefundPreview(data);
    } catch (err) {
      setRefundError(err instanceof Error ? err.message : 'Unable to preview refund breakdown.');
    } finally {
      setIsLoadingRefund(false);
    }
  };


  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      
      {/* Top Banner: Customer Portal Header */}
      <div className={`p-6 sm:p-8 rounded-3xl border relative overflow-hidden ${
        isDark 
          ? 'bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/40 border-slate-800' 
          : 'bg-gradient-to-br from-white via-indigo-50/30 to-purple-50/20 border-slate-200 shadow-sm'
      }`}>
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 text-xs font-bold">
            <Truck className="w-3.5 h-3.5" />
            <span>{lang === 'am' ? 'የሙከራ ትዕዛዝ መከታተያ' : 'Demo Order Status'}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black font-display tracking-tight text-slate-900 dark:text-white">
            {lang === 'am' ? 'የእርስዎን ትዕዛዝ ሁኔታ ይከታተሉ' : 'Track Your Ethiopian Orders in Real-Time'}
          </h1>

          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {lang === 'am' 
              ? 'ትዕዛዝ መለያዎን ያስገቡ። የሚታዩት ሁኔታዎች ለሙከራ ብቻ ናቸው፤ እውነተኛ ክፍያ፣ ማድረስ ወይም ኤስክሮው አልተገናኘም።'
              : 'Enter your demo Order ID. Statuses are sample data; live payments, delivery tracking, and escrow are not connected.'
            }
          </p>

          {/* Search Box */}
          <div className="pt-2 flex flex-col sm:flex-row gap-2 max-w-xl">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
              <input
                aria-label={lang === 'am' ? 'የትዕዛዝ ቁጥር ወይም ስልክ' : 'Order ID or phone number'}
                type="text"
                placeholder={lang === 'am' ? 'የትዕዛዝ ቁጥር ያስገቡ (ምሳሌ: ORD-ET-849201)...' : 'Enter Order ID (e.g. ORD-ET-849201) or Phone...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                  isDark ? 'bg-slate-950 border-slate-800 text-white placeholder-slate-500' : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                }`}
              />
            </div>
            {orders.length > 0 && (
              <button
                onClick={() => setSearchQuery('')}
                className="px-4 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
              >
                {lang === 'am' ? 'ሁሉንም አሳይ' : 'Show All'}
              </button>
            )}
          </div>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className={`p-12 text-center rounded-3xl border ${
          isDark ? 'bg-slate-900/60 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-600'
        }`}>
          <Package className="w-12 h-12 mx-auto text-slate-400 mb-3" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1">
            {lang === 'am' ? 'ምንም የነቃ ትዕዛዝ አልተገኘም' : 'No Active Orders Found'}
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto mb-5">
            {lang === 'am' 
              ? 'በገበያው ውስጥ ምርቶችን ይመልከቱ እና በቴሌብር ይዘዙ።' 
              : 'Browse our marketplace and complete a purchase with Telebirr or CBE Birr to track your order here.'}
          </p>
          <button
            onClick={onGoToShop}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-500 transition-all cursor-pointer shadow-md"
          >
            {lang === 'am' ? 'ወደ ገበያ ሂድ' : 'Browse Products'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Column: Recent Orders List (4 cols) */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                {lang === 'am' ? `የትዕዛዞች ዝርዝር (${filteredOrders.length})` : `Your Orders (${filteredOrders.length})`}
              </span>
              <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-bold">
                {lang === 'am' ? 'የሙከራ ስሪት' : 'Demo data'}
              </span>
            </div>

            <div className="space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
              {filteredOrders.length === 0 && orders.length > 0 && (
                <p role="status" className="p-4 text-xs text-slate-600 dark:text-slate-400">
                  {lang === 'am' ? 'ከፍለጋዎ ጋር የሚዛመድ ትዕዛዝ የለም።' : 'No orders match your search.'}
                </p>
              )}
              {filteredOrders.map((ord) => {
                const isSelected = selectedOrder?.id === ord.id;
                const statusColor = 
                  ord.status === 'accepted' ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20' :
                  ord.status === 'disputed' ? 'text-rose-500 bg-rose-500/10 border-rose-500/20' :
                  ord.status === 'refunded' ? 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20' :
                  ord.status === 'delivered' ? 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20' :
                  ord.status === 'out_for_delivery' ? 'text-amber-500 bg-amber-500/10 border-amber-500/20' :
                  'text-indigo-500 bg-indigo-500/10 border-indigo-500/20';

                return (
                  <div
                    key={ord.id}
                    onClick={() => setSelectedOrderId(ord.id)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? isDark 
                          ? 'bg-slate-900 border-indigo-500/60 shadow-lg shadow-indigo-950/40 ring-1 ring-indigo-500/40' 
                          : 'bg-white border-indigo-500 shadow-md ring-1 ring-indigo-500/30'
                        : isDark 
                          ? 'bg-slate-900/60 border-slate-800 hover:border-slate-700' 
                          : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <Package className="w-4 h-4 text-indigo-500 shrink-0" />
                        <span className="font-mono text-xs font-black text-slate-900 dark:text-white">
                          {ord.id}
                        </span>
                      </div>
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${statusColor}`}>
                        {ord.status === 'accepted' ? (lang === 'am' ? 'ተቀባይነት አግኝቷል' : 'Accepted') :
                         ord.status === 'disputed' ? (lang === 'am' ? 'በክርክር ላይ' : 'Disputed') :
                         ord.status === 'refunded' ? (lang === 'am' ? 'ተመላሽ ተደርጓል' : 'Refunded') :
                         ord.status === 'delivered' ? (lang === 'am' ? 'ደርሷል' : 'Delivered') :
                         ord.status === 'out_for_delivery' ? (lang === 'am' ? 'በመንገድ ላይ' : 'Out for Delivery') :
                         ord.status === 'dispatched' ? (lang === 'am' ? 'ተልኳል' : 'Dispatched') :
                         ord.status === 'processing' ? (lang === 'am' ? 'በማዘጋጀት ላይ' : 'Processing') :
                         (lang === 'am' ? 'ተረጋግጧል' : 'Confirmed')}
                      </span>
                    </div>

                    <p className="text-xs font-bold line-clamp-1 text-slate-800 dark:text-slate-200">
                      {ord.items[0]?.name || 'Ter-Ter Item'}
                      {ord.items.length > 1 && ` (+${ord.items.length - 1}${lang === 'am' ? '' : ' more'})`}
                    </p>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        Br {ord.totalETB.toLocaleString()}
                      </span>
                      <span>{localizeRelativeTime(ord.timestamp, lang)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Detailed Tracking Hub for Selected Order (8 cols) */}
          {selectedOrder && (
            <div className="lg:col-span-8 space-y-4">
              <div className={`p-6 rounded-3xl border ${
                isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-sm'
              }`}>
                
                {/* Header with Order ID & Simulation Tester button */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs uppercase font-bold text-slate-400">
                        {lang === 'am' ? 'የትዕዛዝ መለያ:' : 'Order ID:'}
                      </span>
                      <span className="text-base font-black font-mono text-indigo-600 dark:text-indigo-400">
                        {selectedOrder.id}
                      </span>
                      <button
                        onClick={() => handleCopyId(selectedOrder.id)}
                        className="p-1 rounded text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                        title={lang === 'am' ? 'የትዕዛዝ መለያ ቅዳ' : 'Copy Order ID'}
                      >
                        {copiedOrderId ? <Check className="w-3.5 h-3.5 text-indigo-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <span className="text-xs text-slate-400 block mt-0.5">
                      {lang === 'am'
                        ? `የታዘዘው: ${localizeRelativeTime(selectedOrder.timestamp, lang)} · ${selectedOrder.paymentGateway.toUpperCase()}`
                        : `Placed ${selectedOrder.timestamp} · ${selectedOrder.paymentGateway.replace(/_/g, ' ').toUpperCase()}`}
                    </span>
                  </div>

                  {/* Simulator button */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleAdvanceSimulation}
                      disabled={isSimulatingAdvance || !canAdvance}
                      className="disabled:opacity-50 disabled:cursor-not-allowed px-3.5 py-1.5 rounded-xl bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                      title="Advance the sample order to preview status changes"
                    >
                      <RotateCw className={`w-3.5 h-3.5 ${isSimulatingAdvance ? 'animate-spin' : ''}`} />
                      <span>{lang === 'am' ? 'የማድረስ ሁኔታ ቀይር (ሙከራ)' : 'Advance Delivery Stage (Test)'}</span>
                    </button>
                  </div>
                </div>

                {/* Live Progress Stepper */}
                <div className="py-6">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
                    {lang === 'am' ? 'የሙከራ ትዕዛዝ ሂደት' : 'Demo order status timeline'}
                  </div>

                  <div className="relative">
                    {/* Background Progress Track */}
                    <div className="hidden md:block absolute top-[18px] left-[10%] right-[10%] -translate-y-1/2 h-1 rounded-full bg-slate-200 dark:bg-slate-800 z-0" aria-hidden="true">
                      <div 
                        className="h-full bg-gradient-to-r from-indigo-500 to-indigo-500 transition-all duration-500"
                        style={{ width: `${(getStepIndex(selectedOrder.status) / (statusSteps.length - 1)) * 100}%` }}
                      />
                    </div>

                    {/* Steps */}
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4 relative z-10">
                      {statusSteps.map((step, idx) => {
                        const activeIdx = getStepIndex(selectedOrder.status);
                        const isDone = idx <= activeIdx;
                        const isCurrent = idx === activeIdx;

                        return (
                          <div key={step.key} className="flex md:flex-col items-center gap-3 md:text-center" aria-current={isCurrent ? 'step' : undefined}>
                            <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 transition-all shadow-sm ${
                              isDone
                                ? isCurrent
                                  ? 'bg-indigo-500 text-slate-950 ring-4 ring-indigo-500/20'
                                  : 'bg-indigo-600 text-white'
                                : isDark ? 'bg-slate-800 text-slate-500' : 'bg-slate-100 text-slate-400'
                            }`}>
                              {isDone ? <Check className="w-4 h-4 stroke-[3]" /> : idx + 1}
                            </div>
                            <div className="min-w-0">
                              <h4 className={`text-xs font-extrabold ${isDone ? 'text-slate-900 dark:text-white' : 'text-slate-400'}`}>
                                {lang === 'am' ? step.labelAm : step.labelEn}
                              </h4>
                              <p className="text-[10px] text-slate-400 leading-tight hidden md:block mt-0.5">
                                {lang === 'am' ? step.descAm : step.descEn}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Estimated Delivery & Dispatch Rider Card */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  
                  {/* Courier & Rider Info */}
                  <div className={`p-4 rounded-2xl border space-y-2 ${
                    isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <Truck className="w-4 h-4 text-indigo-500" />
                        <span>{lang === 'am' ? 'የማድረሻ ምሳሌ መረጃ' : 'Sample courier information'}</span>
                      </span>
                      <span className="text-amber-500 text-[10px] font-bold">
                        {lang === 'am' ? 'አልተመደበም' : 'Not assigned'}
                      </span>
                    </div>

                    <div className="pt-1">
                      <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {lang === 'am' ? 'እውነተኛ መላኪያ አልተመደበም' : 'No real courier is assigned'}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {lang === 'am' ? 'ሁኔታው የሙከራ ውሂብ ነው።' : 'The displayed order status is sample data.'}
                      </p>
                    </div>
                  </div>

                  {/* Delivery Location & Address */}
                  <div className={`p-4 rounded-2xl border space-y-2 ${
                    isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-rose-500" />
                      <span>{lang === 'am' ? 'የሙከራ መድረሻ መረጃ' : 'Sample destination information'}</span>
                    </div>

                    <div className="pt-1 space-y-1 text-xs">
                      <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                        {lang === 'am'
                          ? 'የሚታየው አድራሻ የሙከራ ውሂብ ነው፤ እውነተኛ ትዕዛዝ ወይም ማድረሻ አይደለም።'
                          : 'Displayed address details are sample data; no real order or delivery exists.'}
                      </p>
                    </div>

                    <div className="pt-2 flex items-center gap-2">
                      {SUPPORT_TELEGRAM_URL && (
                        <a
                          href={SUPPORT_TELEGRAM_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>{lang === 'am' ? 'የቴሌግራም ድጋፍ (ምሳሌ)' : 'Telegram Support Concierge'}</span>
                        </a>
                      )}
                    </div>
                  </div>

                </div>

                {/* Items Purchased & Clean Customer Receipt */}
                <div className="pt-5 mt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    {lang === 'am' ? 'የትዕዛዙ እቃዎች እና የክፍያ ዝርዝር' : 'Ordered Items & Clean Invoice'}
                  </div>

                  <div className="space-y-2">
                    {selectedOrder.items.map((it, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-800/60">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-bold text-slate-400">{it.quantity}x</span>
                          <span className="font-semibold truncate text-slate-800 dark:text-slate-200">{it.name}</span>
                        </div>
                        <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0">
                          Br {(it.priceETB * it.quantity).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Clean Transparent Customer Breakdown (No MLM Overrides!) */}
                  <div className={`p-3.5 rounded-2xl border space-y-1.5 text-xs ${
                    isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="flex justify-between text-slate-500 dark:text-slate-400">
                      <span>{lang === 'am' ? 'እቃዎች ድምር' : 'Items Subtotal'}:</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-200">Br {selectedOrder.subtotalETB.toLocaleString()}</span>
                    </div>

                    <div className="flex justify-between text-slate-500 dark:text-slate-400">
                      <span>{lang === 'am' ? 'ምሳሌያዊ የማድረሻ ዋጋ (አይከፈልም)' : 'Example delivery fee (not charged)'}:</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-200">
                        {selectedOrder.deliveryFeeETB === 0 ? (selectedOrder.deliveryMethod === 'instant_digital' ? (lang === 'am' ? 'ነፃ (ዲጂታል)' : 'FREE (Digital)') : (lang === 'am' ? 'ነፃ' : 'FREE')) : `Br ${selectedOrder.deliveryFeeETB}`}
                      </span>
                    </div>

                    {selectedOrder.discountETB > 0 && (
                      <div className="flex justify-between text-indigo-500">
                        <span>{lang === 'am' ? 'የኩፖን ቅናሽ' : 'Voucher Discount'}:</span>
                        <span className="font-mono font-bold">-Br {selectedOrder.discountETB}</span>
                      </div>
                    )}

                    <div className="flex justify-between text-sm font-black pt-2 border-t border-slate-200 dark:border-slate-800">
                      <span className="text-slate-900 dark:text-white">{lang === 'am' ? 'የትዕዛዝ ድምር (አልተከፈለም፤ ሙከራ)' : 'Order total (demo, not paid)'}:</span>
                      <span className="font-mono text-indigo-600 dark:text-indigo-400">
                        Br {selectedOrder.totalETB.toLocaleString()}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-[11px] text-amber-500">
                      <span className="flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{lang === 'am' ? 'የተገኙ የደንበኛ ነጥቦች (ምሳሌ):' : 'Customer Loyalty Rewards Earned:'}</span>
                      </span>
                      <span className="font-mono font-bold">+{selectedOrder.loyaltyPointsEarned} {lang === 'am' ? 'ነጥቦች' : 'Points'}</span>
                    </div>
                    {selectedOrder.recommenderHandle && (
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>{lang === 'am' ? 'የጠቆመው ወዳጅ:' : 'Customer Recommender:'}</span>
                        <span className="font-mono font-semibold text-indigo-500">@{selectedOrder.recommenderHandle}</span>
                      </div>
                    )}
                  </div>

                  {/* Lifecycle Controls: Acceptance, Dispute Filing & Santim Partial Refund Preview */}
                  <div className="pt-3 flex flex-wrap items-center gap-2">
                    {selectedOrder.status === 'delivered' && (
                      <button
                        type="button"
                        onClick={handleConfirmAcceptance}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{lang === 'am' ? 'መረከቤን አረጋግጥ' : 'Confirm Acceptance'}</span>
                      </button>
                    )}

                    {selectedOrder.status !== 'refunded' && !selectedOrder.disputeCase && (
                      <button
                        type="button"
                        onClick={() => setIsDisputeOpen(prev => !prev)}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                          isDisputeOpen
                            ? 'bg-rose-600 text-white border-rose-600'
                            : isDark
                              ? 'bg-slate-950 border-slate-800 text-rose-400 hover:border-rose-500/40'
                              : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>{t.disputeOpen}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsRefundSimOpen(prev => !prev)}
                      className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isRefundSimOpen
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : isDark
                            ? 'bg-slate-950 border-slate-800 text-indigo-400 hover:border-indigo-500/40'
                            : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                      }`}
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      <span>{t.refundSimulator}</span>
                    </button>
                  </div>

                  {/* Active Dispute Case Card */}
                  {selectedOrder.disputeCase && (
                    <div className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${
                      isDark ? 'bg-rose-950/20 border-rose-500/30 text-rose-200' : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}>
                      <div className="flex items-center justify-between font-bold">
                        <span className="flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-rose-500" />
                          <span>{lang === 'am' ? `የክርክር መዝገብ #${selectedOrder.disputeCase.id}` : `Dispute Case #${selectedOrder.disputeCase.id}`}</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] uppercase bg-rose-500/15 border border-rose-500/30">
                          {(lang === 'am' ? DISPUTE_STATUS_AM : DISPUTE_STATUS_EN)[selectedOrder.disputeCase.status] ?? selectedOrder.disputeCase.status}
                        </span>
                      </div>
                      <p className="text-[11px] opacity-90">
                        {lang === 'am' ? 'ምክንያት:' : 'Reason:'} <span className="font-semibold">{DISPUTE_REASONS[selectedOrder.disputeCase.reason]?.[lang === 'am' ? 'am' : 'en'] ?? selectedOrder.disputeCase.reason}</span> · {selectedOrder.disputeCase.openedAt}
                      </p>
                      <p className="text-[11px] opacity-85">{!selectedOrder.disputeCase.notes || selectedOrder.disputeCase.notes === 'Customer requested inspection and partial/full refund review.'
                          ? (lang === 'am' ? 'ደንበኛው ምርመራና ተመላሽ ጠይቋል።' : 'Customer asked for an inspection and refund review.')
                          : selectedOrder.disputeCase.notes}</p>
                    </div>
                  )}

                  {/* Inline Dispute Submission Form */}
                  {isDisputeOpen && !selectedOrder.disputeCase && (
                    <form
                      onSubmit={handleSubmitDispute}
                      className={`p-4 rounded-2xl border space-y-3 text-xs ${
                        isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="font-bold text-rose-500 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4" />
                        <span>{t.disputeOpen}</span>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          {lang === 'am' ? 'የቅሬታ ምክንያት' : 'Dispute Reason'}
                        </label>
                        <select
                          value={disputeReason}
                          onChange={(e) => setDisputeReason(e.target.value as OrderDisputeCase['reason'])}
                          className={`w-full rounded-xl border px-3 py-2 text-xs ${
                            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        >
                          {Object.entries(DISPUTE_REASONS).map(([value, label]) => (
                            <option key={value} value={value}>{lang === 'am' ? label.am : label.en}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          {lang === 'am' ? 'ዝርዝር ማብራሪያ' : 'Details'}
                        </label>
                        <textarea
                          rows={2}
                          value={disputeNotes}
                          onChange={(e) => setDisputeNotes(e.target.value)}
                          placeholder={lang === 'am' ? 'ችግሩን በአጭሩ ይግለጹ...' : 'Describe the issue for partial or full refund review...'}
                          className={`w-full rounded-xl border px-3 py-2 text-xs ${
                            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setIsDisputeOpen(false)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                        >
                          {lang === 'am' ? 'ተወው' : 'Cancel'}
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs cursor-pointer"
                        >
                          {lang === 'am' ? 'ቅሬታውን መዝግብ' : 'Submit Dispute (Demo)'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Partial Refund & 7-Tier Commission Clawback Simulator */}
                  {isRefundSimOpen && (
                    <div className={`p-4 rounded-2xl border space-y-3 text-xs ${
                      isDark ? 'bg-slate-950/90 border-indigo-500/30' : 'bg-indigo-50/40 border-indigo-200'
                    }`}>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h4 className="font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                            <Calculator className="w-4 h-4" />
                            <span>{t.refundSimulator}</span>
                          </h4>
                          <p className="text-[11px] text-slate-500">
                            {lang === 'am'
                              ? 'በሳንቲም ትክክለኛነት የተሰላ ከፊል ተመላሽ፣ የኩፖን ማስተካከያ እና የ7-ደረጃ ኮሚሽን መመለስ።'
                              : 'Integer-santim pro-rata refund, coupon clawback, and commission reversal preview.'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <select
                            aria-label={lang === 'am' ? 'የሚመለሰው እቃ' : 'What to refund'}
                            value={refundItemId}
                            onChange={(e) => { setRefundItemId(e.target.value); setRefundUnits(1); setRefundPreview(null); setRefundError(null); }}
                            className={`min-w-0 max-w-[200px] rounded-lg border px-2 py-1 text-xs ${
                              isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                            }`}
                          >
                            <option value="all">{lang === 'am' ? 'ሙሉ ትዕዛዝ' : 'Whole order'}</option>
                            {totalOrderUnits > 1 && selectedOrder.items.map(item => (
                              <option key={item.productId} value={item.productId}>{item.name}</option>
                            ))}
                          </select>
                          {refundItem && <select
                            aria-label={lang === 'am' ? 'የሚመለሰው ብዛት' : 'Units to refund'}
                            value={refundUnits}
                            onChange={(e) => { setRefundUnits(Number(e.target.value)); setRefundPreview(null); setRefundError(null); }}
                            className={`rounded-lg border px-2 py-1 text-xs font-mono ${
                              isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                            }`}
                          >
                            {Array.from({ length: refundItem.quantity }, (_, i) => i + 1).map(n => (
                              <option key={n} value={n}>
                                {n} / {refundItem.quantity}
                              </option>
                            ))}
                          </select>}
                          <button
                            type="button"
                            onClick={handleSimulateRefund}
                            disabled={isLoadingRefund}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs cursor-pointer"
                          >
                            {isLoadingRefund ? '...' : (lang === 'am' ? 'አስላ' : 'Calculate')}
                          </button>
                        </div>
                      </div>

                      {refundError && (
                        <p role="alert" className="text-xs text-rose-500">{refundError}</p>
                      )}

                      {refundPreview && (
                        <div className={`p-3 rounded-xl border space-y-2 text-[11px] ${
                          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                        }`}>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
                            <div>
                              <span className="text-[10px] text-slate-400 block font-sans">{lang === 'am' ? 'የደንበኛ ተመላሽ' : 'Customer Refund'}</span>
                              <strong className="text-indigo-500 text-xs">Br {refundPreview.totalCustomerRefundETB.toLocaleString()}</strong>
                              <span className="block text-[9px] text-slate-400">{refundPreview.totalCustomerRefundSantim} {lang === 'am' ? 'ሳንቲም' : 'santim'}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block font-sans">{lang === 'am' ? 'የተመለሱ ነጥቦች' : 'Loyalty Reversed'}</span>
                              <strong className="text-amber-500 text-xs">-{refundPreview.loyaltyPointsReversed} {lang === 'am' ? 'ነጥቦች' : 'pts'}</strong>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block font-sans">{lang === 'am' ? 'የአጋር ኮሚሽን መመለስ' : 'Affiliate Clawback'}</span>
                              <strong className="text-rose-500 text-xs">-Br {refundPreview.commissionClawbackETB.toLocaleString()}</strong>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-400 block font-sans">{lang === 'am' ? 'የሻጭ ተቀናሽ' : 'Seller Debit'}</span>
                              <strong className="text-slate-600 dark:text-slate-200 text-xs">-Br {refundPreview.sellerDebitETB.toLocaleString()}</strong>
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1 border-t border-slate-100 dark:border-slate-800">
                            {lang === 'am' ? refundPreview.explanationAm : refundPreview.explanationEn}
                          </p>

                          {onUpdateOrder && selectedOrder.status !== 'refunded' && (
                            <div className="flex justify-end pt-1">
                              <button
                                type="button"
                                onClick={() => onUpdateOrder({ ...selectedOrder, status: 'refunded' })}
                                className="px-3 py-1 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold text-[11px] cursor-pointer hover:bg-amber-500/20"
                              >
                                {lang === 'am' ? 'እንደተመለሰ ምልክት አድርግ (ሙከራ)' : 'Mark Refunded (Demo)'}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
};


