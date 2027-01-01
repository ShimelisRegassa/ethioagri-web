'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Banknote,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MapPin,
  Search,
  ShieldCheck,
  Star,
  Truck,
  Upload,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest, apiUpload, notifyNotificationsChanged } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { getActiveRole } from '@/lib/workspaces';
import { ETHIOPIAN_HUBS, type RoutePriceRow } from '@/lib/transport';
import { AuthorizedAsset } from '@/components/AuthorizedAsset';
import { DirectPaymentCard } from '@/components/DirectPaymentCard';
import { InlineFeedback, type InlineFeedbackState } from '@/components/InlineFeedback';
import { StatusBadge } from '@/components/StatusBadge';
import { WorkspaceGuard } from '@/components/WorkspaceGuard';

interface OrderRow {
  id: string;
  buyer_id: string;
  farmer_user_id: string;
  buyer_name: string;
  farmer_name: string;
  product_name: string;
  quantity: string;
  unit: string;
  total_amount: string;
  order_status: string;
  payment_status: string;
  delivery_location: string;
  delivery_otp_code?: string | null;
  selected_bank_account_id?: string | null;
  selected_bank_name?: string | null;
  selected_account_holder?: string | null;
  selected_account_number?: string | null;
  arrangement_id?: string | null;
  delivery_status?: string | null;
  arrangement_type?: string | null;
  transport_payment_status?: string | null;
  farmer_handover_confirmed_at?: string | null;
  created_at: string;
}

interface DeliveryBundle {
  arrangements: {
    id: string;
    arrangement_type: string;
    transportation_payer: string;
    transport_cost_etb: string;
    agreed_pickup_location: string;
    agreed_delivery_location: string;
    pickup_town?: string | null;
    pickup_road_distance?: string | null;
    pickup_landmark?: string | null;
    pickup_map_url?: string | null;
    dropoff_town?: string | null;
    dropoff_road_distance?: string | null;
    dropoff_landmark?: string | null;
    dropoff_map_url?: string | null;
    farmer_handover_confirmed_at?: string | null;
    pickup_photo_url?: string | null;
    delivery_photo_url?: string | null;
    vehicle_info: string;
    handling_notes?: string;
    cargo_weight_quintals?: string | null;
    selected_transport_provider_name?: string | null;
    selected_transport_provider_user_id?: string | null;
    delivery_status: string;
    transport_payment_status?: string;
    transport_payment_method?: string | null;
    transport_payment_ref?: string | null;
    transport_receipt_url?: string | null;
  }[];
  transportRequests: { id: string; status: string; cargo_summary: string; cargo_quintals: string }[];
  transportOffers: {
    id: string;
    provider_name: string;
    vehicle_description: string;
    offered_fee_etb: string;
    estimated_delivery_hours: number;
    pickup_window?: string | null;
    status: string;
  }[];
  transportBookings: {
    id: string;
    transport_provider_id?: string;
    provider_name: string;
    agreed_transport_fee: string;
    booking_status: string;
  }[];
  events: {
    id: string;
    event_type: string;
    event_description: string;
    evidence_reference: string;
  }[];
}

interface PaymentRow {
  id: string;
  amount: string;
  provider: string;
  provider_reference: string | null;
  status: string;
  receipt_url: string | null;
}

interface BankAccountRow {
  id: string;
  account_holder_name: string;
  bank_name: string;
  masked_account_number: string;
  account_number?: string;
  is_active?: boolean;
}

interface RefundRow {
  id: string;
  amount: string;
  reason: string;
  status: string;
}

interface ReviewRow {
  id: string;
  reviewer_name: string;
  rating: number;
  comment: string;
}

function maskAcct(num: string | undefined | null): string {
  if (!num) return '••••••••';
  const clean = num.trim();
  if (clean.length <= 6) return clean;
  return `${clean.slice(0, 4)}•••••${clean.slice(-4)}`;
}

function formatWeightDisplay(quantity: string, unit: string): string {
  const q = Number(quantity || 0);
  if (unit === 'quintal') {
    const kg = Math.round(q * 100);
    return `${q.toFixed(2)} quintals (${kg.toLocaleString()} kg total)`;
  }
  if (unit === 'kg') {
    const quintals = q / 100;
    return `${quintals.toFixed(2)} quintals (${Math.round(q).toLocaleString()} kg total)`;
  }
  return `${q.toLocaleString()} ${unit}`;
}

export default function OrdersPage() {
  const { t, tr, trError } = useI18n();
  const { user } = useAuth();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [filterTab, setFilterTab] = useState<'ALL' | 'NEEDS_TRANSPORT' | 'AWAITING_PAYMENT' | 'IN_TRANSIT' | 'COMPLETED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [bundles, setBundles] = useState<Record<string, DeliveryBundle>>({});
  const [orderPayments, setOrderPayments] = useState<Record<string, PaymentRow[]>>({});
  const [recipientBanks, setRecipientBanks] = useState<Record<string, BankAccountRow[]>>({});
  const [providerBanks, setProviderBanks] = useState<Record<string, BankAccountRow[]>>({});
  const [myBanks, setMyBanks] = useState<BankAccountRow[]>([]);
  const [routePrices, setRoutePrices] = useState<RoutePriceRow[]>([]);
  const [orderRefunds, setOrderRefunds] = useState<Record<string, RefundRow[]>>({});
  const [orderReviews, setOrderReviews] = useState<Record<string, ReviewRow[]>>({});

  // Reveal / Copy states
  const [revealedAccounts, setRevealedAccounts] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Product Payment state
  const [sellerBankDraft, setSellerBankDraft] = useState<Record<string, string>>({});
  const [payForm, setPayForm] = useState<Record<string, { provider: string; ref: string; receiptUrl: string }>>({});

  // Flexible Location Picker & Transport Arrangement State
  const [arrangeDraft, setArrangeDraft] = useState<
    Record<
      string,
      {
        arrangementType: 'PLATFORM_ASSISTED' | 'BUYER_ARRANGED' | 'FARMER_ARRANGED';
        pickupTown: string;
        pickupRoadDistance: string;
        pickupLandmark: string;
        pickupMapUrl: string;
        dropoffTown: string;
        dropoffRoadDistance: string;
        dropoffLandmark: string;
        dropoffMapUrl: string;
        weightQuintals: string;
        handlingNotes: string;
        selectedRouteId: string;
      }
    >
  >({});
  const [transPayForm, setTransPayForm] = useState<Record<string, { method: string; ref: string; receiptUrl: string }>>({});
  const [evidenceInput, setEvidenceInput] = useState<Record<string, string>>({});
  const [refundForm, setRefundForm] = useState<Record<string, { amount: string; reason: string }>>({});
  const [reviewForm, setReviewForm] = useState<Record<string, { rating: number; comment: string }>>({});

  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [orderFeedback, setOrderFeedback] = useState<Record<string, InlineFeedbackState | null>>({});

  const load = useCallback(async () => {
    if (!user) return;
    const [data, myBk, rPrices] = await Promise.all([
      apiRequest<OrderRow[]>('/orders'),
      apiRequest<BankAccountRow[]>('/bank-accounts/me').catch(() => []),
      apiRequest<RoutePriceRow[]>('/transport/route-prices').catch(() => []),
    ]);
    setOrders(data);
    setMyBanks(myBk.filter((b) => b.is_active !== false));
    setRoutePrices(rPrices);
  }, [user]);

  const loadBundle = useCallback(async (orderId: string, farmerUserId?: string) => {
    const [bundle, payBundle, refunds, reviews, banks] = await Promise.all([
      apiRequest<DeliveryBundle>(`/orders/${orderId}/delivery-arrangements`).catch(() => null),
      apiRequest<{ payments: PaymentRow[] }>(`/orders/${orderId}/payments`).catch(() => null),
      apiRequest<RefundRow[]>(`/orders/${orderId}/refunds`).catch(() => []),
      apiRequest<ReviewRow[]>(`/reviews?targetType=ORDER&targetId=${orderId}`).catch(() => []),
      farmerUserId ? apiRequest<BankAccountRow[]>(`/bank-accounts/recipient/${farmerUserId}?orderId=${orderId}`).catch(() => []) : Promise.resolve([]),
    ]);
    if (bundle) {
      setBundles((prev) => ({ ...prev, [orderId]: bundle }));
      const arr = bundle.arrangements?.[0];
      const provUserId = arr?.selected_transport_provider_user_id || bundle.transportBookings?.[0]?.transport_provider_id;
      if (provUserId) {
        const pBanks = await apiRequest<BankAccountRow[]>(`/bank-accounts/recipient/${provUserId}`).catch(() => []);
        setProviderBanks((prev) => ({ ...prev, [orderId]: pBanks }));
      }
    }
    if (payBundle) setOrderPayments((prev) => ({ ...prev, [orderId]: payBundle.payments }));
    setOrderRefunds((prev) => ({ ...prev, [orderId]: refunds }));
    setOrderReviews((prev) => ({ ...prev, [orderId]: reviews }));
    if (farmerUserId) setRecipientBanks((prev) => ({ ...prev, [orderId]: banks }));
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const delSt = bundles[o.id]?.arrangements?.[0]?.delivery_status || o.delivery_status || 'NOT_ARRANGED';
      if (filterTab === 'NEEDS_TRANSPORT') {
        if (['REJECTED', 'CANCELLED', 'COMPLETED'].includes(o.order_status)) return false;
        if (!['NOT_ARRANGED', 'REQUESTED', 'OFFERS_RECEIVED'].includes(delSt)) return false;
      } else if (filterTab === 'AWAITING_PAYMENT') {
        if (['REJECTED', 'CANCELLED', 'COMPLETED'].includes(o.order_status)) return false;
        if (o.payment_status === 'PAID' && (o.transport_payment_status === 'VERIFIED' || o.arrangement_type === 'BUYER_ARRANGED')) {
          return false;
        }
      } else if (filterTab === 'IN_TRANSIT') {
        if (!['IN_TRANSIT', 'SHIPPED', 'AWAITING_PICKUP', 'AWAITING_CONFIRMATION'].includes(delSt) && o.order_status !== 'SHIPPED') {
          return false;
        }
      } else if (filterTab === 'COMPLETED') {
        if (o.order_status !== 'COMPLETED' && delSt !== 'COMPLETED') return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const shortId = `#ord-${o.id.slice(0, 8)}`.toLowerCase();
        return (
          o.product_name.toLowerCase().includes(q) ||
          o.id.toLowerCase().includes(q) ||
          shortId.includes(q) ||
          o.buyer_name.toLowerCase().includes(q) ||
          o.farmer_name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, filterTab, searchQuery, bundles]);

  if (!user) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
        <p className="text-sm">{t.errors.UNAUTHORIZED}</p>
        <Link href="/login" className="mt-3 inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-bold text-white">
          {t.nav.login}
        </Link>
      </div>
    );
  }

  const copyValue = async (key: string, value: string | undefined | null) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const runAction = async (orderId: string, fn: () => Promise<unknown>, farmerUserId?: string, successText?: string) => {
    setBusyOrderId(orderId);
    setOrderFeedback((p) => ({ ...p, [orderId]: null }));
    try {
      await fn();
      await load();
      await loadBundle(orderId, farmerUserId);
      setOrderFeedback((p) => ({ ...p, [orderId]: { type: 'ok', text: successText || t.common.save } }));
      notifyNotificationsChanged();
    } catch (err) {
      setOrderFeedback((p) => ({
        ...p,
        [orderId]: { type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError },
      }));
    } finally {
      setBusyOrderId(null);
    }
  };

  const filterButtons: { id: typeof filterTab; label: string }[] = [
    { id: 'ALL', label: t.portals.filterAllOrders },
    { id: 'NEEDS_TRANSPORT', label: t.portals.filterNeedsTransport },
    { id: 'AWAITING_PAYMENT', label: t.portals.filterAwaitingPayment },
    { id: 'IN_TRANSIT', label: t.portals.filterInTransit },
    { id: 'COMPLETED', label: t.portals.filterCompleted },
  ];

  return (
    <WorkspaceGuard allowedRoles={['FARMER', 'BUYER', 'COOPERATIVE_MANAGER', 'SUPER_ADMIN', 'FINANCE_ADMIN', 'SUPPORT_ADMIN', 'LOGISTICS_ADMIN']}>
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t.orders.title}</h1>
          <p className="mt-1 text-sm text-slate-600">{t.orders.subtitle}</p>
        </div>
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.portals.searchOrdersPlaceholder}
            className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {filterButtons.map((fb) => (
          <button
            key={fb.id}
            type="button"
            onClick={() => setFilterTab(fb.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              filterTab === fb.id
                ? 'bg-brand-700 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-emerald-50'
            }`}
          >
            {fb.label}
          </button>
        ))}
      </div>

      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {t.orders.noOrders}
        </div>
      ) : (
        <div className="space-y-6">
          {filteredOrders.map((o) => {
            const isFarmer = o.farmer_user_id === user.id;
            const isBuyer = o.buyer_id === user.id;
            const activeRole = getActiveRole(user);
            const isFinanceOrAdmin =
              ['SUPER_ADMIN', 'FINANCE_ADMIN', 'SUPPORT_ADMIN', 'LOGISTICS_ADMIN'].includes(activeRole || '') ||
              user.roles.some((r) => ['FINANCE_ADMIN', 'SUPER_ADMIN', 'ADMIN'].includes(r));
            const isOpen = expandedOrder === o.id;
            const bundle = bundles[o.id];
            const latestArr = bundle?.arrangements?.[0];
            const effectiveDeliveryStatus = latestArr?.delivery_status || o.delivery_status || 'NOT_ARRANGED';

            const pf = payForm[o.id] || { provider: 'TELEBIRR', ref: '', receiptUrl: '' };
            const tpf = transPayForm[o.id] || { method: 'TELEBIRR', ref: '', receiptUrl: '' };
            const defaultWeight =
              o.unit === 'kg'
                ? String(Math.max(1, Number(o.quantity || 100) / 100))
                : String(o.quantity || 1);
            const ad = arrangeDraft[o.id] || {
              arrangementType: 'PLATFORM_ASSISTED',
              pickupTown: 'Adama',
              pickupRoadDistance: 'INSIDE_TOWN',
              pickupLandmark: '',
              pickupMapUrl: '',
              dropoffTown: o.delivery_location || 'Addis Ababa',
              dropoffRoadDistance: 'INSIDE_TOWN',
              dropoffLandmark: '',
              dropoffMapUrl: '',
              weightQuintals: defaultWeight,
              handlingNotes: '',
              selectedRouteId: '',
            };
            const orderWeightNum = Number(ad.weightQuintals || defaultWeight || 1);
            const matchingRoutes = routePrices.filter((rp) => {
              const capOk = Number(rp.capacity_quintals) >= orderWeightNum;
              const destMatch =
                !ad.dropoffTown.trim() ||
                ad.dropoffTown.toLowerCase().includes(rp.destination_area.toLowerCase()) ||
                rp.destination_area.toLowerCase().includes(ad.dropoffTown.toLowerCase());
              return capOk && destMatch;
            });

            const fallbackBank = (recipientBanks[o.id] || [])[0];
            const showBankName = o.selected_bank_name || fallbackBank?.bank_name;
            const showBankHolder = o.selected_account_holder || fallbackBank?.account_holder_name;
            const rawBankNum = o.selected_account_number || fallbackBank?.account_number || fallbackBank?.masked_account_number;
            const revealedA = Boolean(revealedAccounts[`cardA-${o.id}`]);
            const selectedDraftBank = sellerBankDraft[o.id] ?? o.selected_bank_account_id ?? myBanks[0]?.id ?? '';
            const provAccount = (providerBanks[o.id] || [])[0];
            const rawProvNum = provAccount?.account_number || provAccount?.masked_account_number;
            const revealedB = Boolean(revealedAccounts[`cardB-${o.id}`]);

            const isSelfArranged = latestArr?.arrangement_type === 'BUYER_ARRANGED';
            const cropPaid = o.payment_status === 'PAID';
            const transportPaid =
              isSelfArranged ||
              latestArr?.arrangement_type === 'FARMER_ARRANGED' ||
              latestArr?.transport_payment_status === 'VERIFIED' ||
              Number(latestArr?.transport_cost_etb || 0) === 0;
            const bothPaymentsVerified = cropPaid && Boolean(latestArr) && transportPaid;

            const stepTransporterDone =
              Boolean(latestArr) &&
              ['BUYER_ARRANGED', 'FARMER_ARRANGED'].includes(latestArr?.arrangement_type || '') ||
              Boolean(latestArr?.selected_transport_provider_user_id) ||
              ['PROVIDER_SELECTED', 'BOOKING_CONFIRMED', 'AWAITING_PICKUP', 'IN_TRANSIT', 'AWAITING_CONFIRMATION', 'COMPLETED'].includes(
                effectiveDeliveryStatus,
              );
            const stepInTransitDone = ['IN_TRANSIT', 'AWAITING_CONFIRMATION', 'COMPLETED'].includes(effectiveDeliveryStatus) || o.order_status === 'SHIPPED';
            const stepDeliveredDone = effectiveDeliveryStatus === 'COMPLETED' || o.order_status === 'COMPLETED';
            const activeStep = stepDeliveredDone
              ? 5
              : stepInTransitDone
              ? 4
              : bothPaymentsVerified
              ? 3
              : stepTransporterDone
              ? 2
              : 1;

            const shortOrd = `#ORD-${o.id.slice(0, 8).toUpperCase()}`;
            const formattedDate = new Date(o.created_at).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });

            const canFarmerHandover =
              isFarmer &&
              Boolean(latestArr) &&
              !latestArr?.farmer_handover_confirmed_at &&
              cropPaid &&
              ['AWAITING_PICKUP', 'BOOKING_CONFIRMED', 'PROVIDER_SELECTED'].includes(effectiveDeliveryStatus);
            const canBuyerConfirmDelivery =
              (isBuyer || isFinanceOrAdmin) &&
              Boolean(latestArr) &&
              ['IN_TRANSIT', 'AWAITING_CONFIRMATION'].includes(effectiveDeliveryStatus);

            return (
              <div key={o.id} className="rounded-2xl border-2 border-emerald-200/80 bg-white p-5 shadow-md space-y-3">
                {/* Order Summary Row */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-bold text-brand-900 border border-emerald-200">
                        Order {shortOrd} · {formattedDate}
                      </span>
                      <StatusBadge status={o.order_status} />
                    </div>
                    <h2 className="text-lg font-bold text-slate-900">{o.product_name}</h2>
                    <p className="text-xs text-slate-600">
                      {formatWeightDisplay(o.quantity, o.unit)} ·{' '}
                      <strong className="text-brand-800">
                        {Number(o.total_amount).toLocaleString()} {t.common.etb}
                      </strong>{' '}
                      · {t.orders.buyer}: {o.buyer_name} · {t.orders.farmer}: {o.farmer_name}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {t.portals.paymentStateLabel}
                      </span>
                      <StatusBadge status={o.payment_status} />
                    </div>
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {t.portals.deliveryStateLabel}
                      </span>
                      <StatusBadge status={effectiveDeliveryStatus} />
                    </div>
                  </div>
                </div>

                {/* Order Status Actions + Open Payment & Transport Workspace */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap gap-2">
                    {o.order_status === 'PENDING' && isFarmer && (
                      <>
                        <button
                          type="button"
                          onClick={() => runAction(o.id, () => apiRequest(`/orders/${o.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'ACCEPTED' }) }), o.farmer_user_id)}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                        >
                          {t.orders.acceptOrder}
                        </button>
                        <button
                          type="button"
                          onClick={() => runAction(o.id, () => apiRequest(`/orders/${o.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'REJECTED' }) }), o.farmer_user_id)}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                        >
                          {t.orders.rejectOrder}
                        </button>
                      </>
                    )}
                    {o.order_status === 'PENDING' && (isBuyer || isFinanceOrAdmin) && (
                      <button
                        type="button"
                        onClick={() => runAction(o.id, () => apiRequest(`/orders/${o.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'CANCELLED' }) }), o.farmer_user_id)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        {t.orders.cancelOrder}
                      </button>
                    )}
                    {!['SHIPPED', 'IN_TRANSIT'].includes(o.order_status) && (
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            o.id,
                            () => apiRequest(`/orders/${o.id}`, { method: 'DELETE' }),
                            o.farmer_user_id,
                          )
                        }
                        className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        {t.common.delete}
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      if (isOpen) {
                        setExpandedOrder(null);
                      } else {
                        setExpandedOrder(o.id);
                        await loadBundle(o.id, o.farmer_user_id);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-xs font-bold text-brand-800 hover:bg-brand-100"
                  >
                    <Banknote className="h-3.5 w-3.5" />
                    <span>{t.portals.orderWorkspaceTitle}</span>
                    {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                </div>

                {/* EXPANDED ORDER WORKSPACE */}
                {isOpen && (
                  <div className="mt-3 space-y-3.5 rounded-xl border border-emerald-200 bg-emerald-50/20 p-3.5 text-xs">
                    {/* Filled Order Summary */}
                    <div className="grid gap-2.5 rounded-lg border border-emerald-100 bg-white p-3 sm:grid-cols-4">
                      <div>
                        <p className="text-[11px] text-slate-500">{t.portals.pickupLocationHeader}</p>
                        <p className="font-bold text-slate-900">{latestArr?.agreed_pickup_location || latestArr?.pickup_town || o.farmer_name}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">{t.marketplace.deliveryLocation}</p>
                        <p className="font-bold text-slate-900">{o.delivery_location || '—'}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">{t.marketplace.quantity}</p>
                        <p className="font-bold text-slate-900">{o.quantity} {tr(t.units as Record<string, string>, o.unit)}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">{t.orders.totalPayableLabel}</p>
                        <p className="font-extrabold text-brand-900">{Number(o.total_amount).toLocaleString()} {t.common.etb}</p>
                      </div>
                    </div>

                    {/* 5-Step Horizontal Progress Stepper + Subtle Dispute Link */}
                    <div className="rounded-lg border border-emerald-100 bg-white p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="w-full overflow-x-auto lg:flex-1">
                          <div className="grid min-w-[380px] grid-cols-5 gap-2">
                          {[
                            { n: 1, label: t.portals.stepOrdered },
                            { n: 2, label: t.portals.stepTransporterSelected },
                            { n: 3, label: t.portals.stepPaymentVerified },
                            { n: 4, label: t.portals.stepInTransit },
                            { n: 5, label: t.portals.stepDelivered },
                          ].map((st) => {
                            const done = activeStep >= st.n;
                            return (
                              <div key={st.n} className="flex flex-col items-center text-center gap-1">
                                <div
                                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ${
                                    done
                                      ? 'bg-brand-700 text-white shadow-sm'
                                      : 'border border-slate-300 bg-slate-50 text-slate-400'
                                  }`}
                                >
                                  {done ? <Check className="h-3.5 w-3.5" /> : st.n}
                                </div>
                                <span className={`text-[11px] font-semibold leading-tight ${done ? 'text-brand-900' : 'text-slate-400'}`}>
                                  {st.label}
                                </span>
                              </div>
                            );
                          })}
                          </div>
                        </div>
                        <Link
                          href={`/complaints?orderId=${o.id}&tab=complaints`}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                        >
                          <AlertCircle className="h-3.5 w-3.5" />
                          <span>{t.portals.reportIssueDispute}</span>
                        </Link>
                      </div>
                    </div>

                    {/* Gate Payment & Transport until Seller Accepts the Order */}
                    {['PENDING', 'REJECTED', 'CANCELLED'].includes(o.order_status) ? (
                      <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-xs font-medium text-amber-950">
                        {o.order_status === 'PENDING'
                          ? 'Awaiting Seller Confirmation — payment and delivery options will open once the seller accepts this order.'
                          : `Order ${o.order_status.toLowerCase()} — no payment or delivery actions are available.`}
                      </div>
                    ) : (
                    <>
                    {/* STAGE 1 & 2: FLEXIBLE LOCATION PICKER & TRANSPORT QUOTES */}
                    <div className="rounded-lg border border-sky-200 bg-white p-3.5 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                        <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                          <Truck className="h-4 w-4 text-sky-700" />
                          <span>{t.orders.deliverySectionTitle}</span>
                        </h3>
                        <StatusBadge status={effectiveDeliveryStatus} />
                      </div>

                      {!latestArr ? (
                        isFarmer ? (
                          <div className="rounded-lg border border-sky-100 bg-sky-50/50 p-3 text-slate-700">
                            <p className="font-semibold text-sky-950">{t.portals.buyerArrangesNotice}</p>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {/* 3 Arrangement Mode Choices */}
                            <div className="grid gap-2 sm:grid-cols-3">
                              {[
                                { id: 'PLATFORM_ASSISTED' as const, label: t.portals.optRequestPlatformTransporter },
                                { id: 'BUYER_ARRANGED' as const, label: t.portals.optBuyerSelfArranged },
                                { id: 'FARMER_ARRANGED' as const, label: t.portals.optFarmerDelivers },
                              ].map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setArrangeDraft((p) => ({ ...p, [o.id]: { ...ad, arrangementType: opt.id } }))}
                                  className={`rounded-xl border p-3 text-left font-bold transition ${
                                    ad.arrangementType === opt.id
                                      ? 'border-brand-600 bg-emerald-50 text-brand-900'
                                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>

                            {/* Simple Route & Address Summary (Pre-filled from order) */}
                            <div className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-3 text-xs">
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-500">{t.portals.pickupLocationHeader}</label>
                                <select
                                  value={ad.pickupTown}
                                  onChange={(e) => setArrangeDraft((p) => ({ ...p, [o.id]: { ...ad, pickupTown: e.target.value } }))}
                                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                                >
                                  {ETHIOPIAN_HUBS.map((h) => (
                                    <option key={h} value={h}>{h}</option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-500">{t.portals.dropoffLocationHeader}</label>
                                <select
                                  value={ad.dropoffTown}
                                  onChange={(e) => setArrangeDraft((p) => ({ ...p, [o.id]: { ...ad, dropoffTown: e.target.value } }))}
                                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                                >
                                  {ETHIOPIAN_HUBS.map((h) => (
                                    <option key={h} value={h}>{h}</option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-500">{t.portals.kebeleLandmarkLabel}</label>
                                <input
                                  type="text"
                                  placeholder="Kebele / Landmark"
                                  value={ad.dropoffLandmark}
                                  onChange={(e) => setArrangeDraft((p) => ({ ...p, [o.id]: { ...ad, dropoffLandmark: e.target.value } }))}
                                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                                />
                              </div>
                            </div>

                            {ad.arrangementType === 'PLATFORM_ASSISTED' ? (
                              <div className="space-y-3">
                                {matchingRoutes.length > 0 && (
                                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 space-y-2">
                                    <p className="font-bold text-slate-900">{t.portals.publishedRoutePricesTitle}</p>
                                    {matchingRoutes.map((rp) => (
                                      <label
                                        key={rp.id}
                                        className={`flex flex-wrap cursor-pointer items-center justify-between gap-2 rounded-lg border p-2.5 ${
                                          ad.selectedRouteId === rp.id ? 'border-brand-600 bg-white font-bold' : 'border-slate-200 bg-white/70'
                                        }`}
                                      >
                                        <div className="flex min-w-0 flex-1 items-center gap-2">
                                          <input
                                            type="radio"
                                            name={`route-${o.id}`}
                                            checked={ad.selectedRouteId === rp.id}
                                            onChange={() => setArrangeDraft((p) => ({ ...p, [o.id]: { ...ad, selectedRouteId: rp.id } }))}
                                          />
                                          <span>
                                            {rp.provider_name} · {rp.vehicle_title} ({rp.pickup_area} → {rp.destination_area})
                                          </span>
                                        </div>
                                        <strong className="shrink-0 text-brand-800">{Number(rp.price_etb).toLocaleString()} ETB</strong>
                                      </label>
                                    ))}
                                    <button
                                      type="button"
                                      disabled={!ad.selectedRouteId || busyOrderId === o.id || ['PENDING', 'REJECTED', 'CANCELLED'].includes(o.order_status)}
                                      onClick={() =>
                                        runAction(
                                          o.id,
                                          () =>
                                            apiRequest(`/orders/${o.id}/delivery-arrangements`, {
                                              method: 'POST',
                                              body: JSON.stringify({
                                                arrangementType: 'PLATFORM_ASSISTED',
                                                transportationPayer: 'BUYER_PAYS',
                                                pickupTown: ad.pickupTown,
                                                pickupRoadDistance: ad.pickupRoadDistance,
                                                pickupLandmark: ad.pickupLandmark,
                                                pickupMapUrl: ad.pickupMapUrl || undefined,
                                                dropoffTown: ad.dropoffTown,
                                                dropoffRoadDistance: ad.dropoffRoadDistance,
                                                dropoffLandmark: ad.dropoffLandmark,
                                                dropoffMapUrl: ad.dropoffMapUrl || undefined,
                                                agreedPickupLocation: `${ad.pickupTown}${ad.pickupLandmark ? ` (${ad.pickupLandmark})` : ''}`,
                                                agreedDeliveryLocation: `${ad.dropoffTown}${ad.dropoffLandmark ? ` (${ad.dropoffLandmark})` : ''}`,
                                                cargoWeightQuintals: orderWeightNum,
                                                handlingNotes: ad.handlingNotes,
                                                publishedRoutePriceId: ad.selectedRouteId,
                                              }),
                                            }),
                                          o.farmer_user_id,
                                          t.portals.confirmTransportBtn,
                                        )
                                      }
                                      className="w-full rounded-lg bg-brand-700 px-3 py-2 font-bold text-white disabled:opacity-50"
                                    >
                                      {t.portals.confirmTransportBtn}
                                    </button>
                                  </div>
                                )}

                                <button
                                  type="button"
                                  disabled={busyOrderId === o.id || ['PENDING', 'REJECTED', 'CANCELLED'].includes(o.order_status)}
                                  onClick={() =>
                                    runAction(
                                      o.id,
                                      async () => {
                                        const arr = await apiRequest<{ id: string }>(`/orders/${o.id}/delivery-arrangements`, {
                                          method: 'POST',
                                          body: JSON.stringify({
                                            arrangementType: 'PLATFORM_ASSISTED',
                                            transportationPayer: 'BUYER_PAYS',
                                            pickupTown: ad.pickupTown,
                                            pickupRoadDistance: ad.pickupRoadDistance,
                                            pickupLandmark: ad.pickupLandmark,
                                            pickupMapUrl: ad.pickupMapUrl || undefined,
                                            dropoffTown: ad.dropoffTown,
                                            dropoffRoadDistance: ad.dropoffRoadDistance,
                                            dropoffLandmark: ad.dropoffLandmark,
                                            dropoffMapUrl: ad.dropoffMapUrl || undefined,
                                            agreedPickupLocation: `${ad.pickupTown}${ad.pickupLandmark ? ` (${ad.pickupLandmark})` : ''}`,
                                            agreedDeliveryLocation: `${ad.dropoffTown}${ad.dropoffLandmark ? ` (${ad.dropoffLandmark})` : ''}`,
                                            cargoWeightQuintals: orderWeightNum,
                                            handlingNotes: ad.handlingNotes,
                                          }),
                                        });
                                        await apiRequest('/transport/requests', {
                                          method: 'POST',
                                          body: JSON.stringify({
                                            deliveryArrangementId: arr.id,
                                            cargoQuintals: orderWeightNum,
                                          }),
                                        });
                                      },
                                      o.farmer_user_id,
                                      t.portals.requestQuotationBtn,
                                    )
                                  }
                                  className="w-full rounded-lg border border-sky-600 bg-sky-50 px-3 py-2 font-bold text-sky-900 hover:bg-sky-100 disabled:opacity-50"
                                >
                                  {t.portals.requestQuotationBtn}
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={busyOrderId === o.id || ['PENDING', 'REJECTED', 'CANCELLED'].includes(o.order_status)}
                                onClick={() =>
                                  runAction(
                                    o.id,
                                    () =>
                                      apiRequest(`/orders/${o.id}/delivery-arrangements`, {
                                        method: 'POST',
                                        body: JSON.stringify({
                                          arrangementType: ad.arrangementType,
                                          transportationPayer: ad.arrangementType === 'FARMER_ARRANGED' ? 'FARMER_PAYS' : 'BUYER_PAYS',
                                          pickupTown: ad.pickupTown,
                                          pickupRoadDistance: ad.pickupRoadDistance,
                                          pickupLandmark: ad.pickupLandmark,
                                          pickupMapUrl: ad.pickupMapUrl || undefined,
                                          dropoffTown: ad.dropoffTown,
                                          dropoffRoadDistance: ad.dropoffRoadDistance,
                                          dropoffLandmark: ad.dropoffLandmark,
                                          dropoffMapUrl: ad.dropoffMapUrl || undefined,
                                          agreedPickupLocation: `${ad.pickupTown}${ad.pickupLandmark ? ` (${ad.pickupLandmark})` : ''}`,
                                          agreedDeliveryLocation: `${ad.dropoffTown}${ad.dropoffLandmark ? ` (${ad.dropoffLandmark})` : ''}`,
                                          cargoWeightQuintals: orderWeightNum,
                                          handlingNotes: ad.handlingNotes,
                                        }),
                                      }),
                                    o.farmer_user_id,
                                    t.portals.confirmTransportBtn,
                                  )
                                }
                                className="w-full rounded-lg bg-brand-700 px-3 py-2 font-bold text-white disabled:opacity-50"
                              >
                                {t.portals.confirmTransportBtn}
                              </button>
                            )}
                          </div>
                        )
                      ) : (
                        <div className="space-y-3">
                          <div className="rounded-lg border border-sky-100 bg-sky-50/50 p-3 space-y-1">
                            {latestArr.selected_transport_provider_name && (
                              <p className="inline-flex items-center gap-1.5 font-bold text-sky-950">
                                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                                <span>
                                  {latestArr.selected_transport_provider_name}{' '}
                                  {latestArr.vehicle_info ? `(${latestArr.vehicle_info})` : ''}
                                </span>
                              </p>
                            )}
                            <p className="text-slate-700">
                              <strong>{t.portals.howTransportedQuestion}:</strong>{' '}
                              {latestArr.arrangement_type === 'PLATFORM_ASSISTED'
                                ? t.portals.choiceUseProvider
                                : latestArr.arrangement_type === 'BUYER_ARRANGED'
                                  ? t.portals.choiceBuyerCollects
                                  : t.portals.choiceSellerDelivers}
                            </p>
                            {!isSelfArranged && Number(latestArr.transport_cost_etb) > 0 && (
                              <p className="text-slate-700">
                                {t.orders.transportCostLabel}:{' '}
                                <strong>
                                  {Number(latestArr.transport_cost_etb).toLocaleString()} {t.common.etb}
                                </strong>
                              </p>
                            )}
                            {isSelfArranged && (
                              <p className="font-semibold text-slate-700">{t.portals.selfArrangedPaidDirect}</p>
                            )}
                          </div>

                          {/* Incoming Verified Transporter Quotes */}
                          {isBuyer && (bundle?.transportOffers || []).some((of) => of.status === 'PENDING') && (
                            <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                              <p className="font-bold text-slate-900">{t.portals.incomingQuotesTitle}</p>
                              {(bundle?.transportOffers || [])
                                .filter((of) => of.status === 'PENDING')
                                .map((of) => (
                                  <div key={of.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-2.5 border border-slate-200">
                                    <div className="space-y-0.5">
                                      <p className="flex items-center gap-1.5 font-bold text-slate-900">
                                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                                        <span>{of.provider_name}</span>
                                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200">
                                          {t.portals.verifiedTransporterBadge}
                                        </span>
                                      </p>
                                      <p className="text-[11px] text-slate-600">
                                        {of.vehicle_description} · <strong>{Number(of.offered_fee_etb).toLocaleString()} ETB</strong> ({of.estimated_delivery_hours}h)
                                        {of.pickup_window ? ` · ${of.pickup_window}` : ''}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        runAction(
                                          o.id,
                                          () => apiRequest('/transport/order-bookings', { method: 'POST', body: JSON.stringify({ transportOfferId: of.id }) }),
                                          o.farmer_user_id,
                                          t.portals.acceptQuoteBtn,
                                        )
                                      }
                                      className="rounded-lg bg-brand-700 px-3 py-1.5 font-bold text-white hover:bg-brand-800"
                                    >
                                      {t.portals.acceptQuoteBtn}
                                    </button>
                                  </div>
                                ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* STAGE 3: DIRECT SPLIT-PAYMENT — TWO SEPARATE TRANSFERS & CONFIRMATIONS */}
                    <div className="grid gap-4 lg:grid-cols-2">
                      {/* CARD A — CROP PAYMENT TO FARMER */}
                      <div className="space-y-3">
                        {isFarmer && o.payment_status !== 'PAID' && (
                          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
                            <label className="block font-bold text-slate-800">{t.portals.selectPayoutAccount}</label>
                            {myBanks.length === 0 ? (
                              <p className="text-slate-600">
                                {t.portals.noRegisteredAccounts}{' '}
                                <Link href="/bank-accounts" className="font-bold text-brand-700 underline">
                                  {t.portals.manageBankAccountsLink}
                                </Link>
                              </p>
                            ) : (
                              <div className="flex flex-wrap gap-2">
                                <select
                                  value={selectedDraftBank}
                                  onChange={(e) => setSellerBankDraft((p) => ({ ...p, [o.id]: e.target.value }))}
                                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                                >
                                  {myBanks.map((b) => (
                                    <option key={b.id} value={b.id}>
                                      {b.bank_name} — {b.account_holder_name} ({b.masked_account_number})
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  disabled={!selectedDraftBank || busyOrderId === o.id}
                                  onClick={() =>
                                    runAction(
                                      o.id,
                                      () =>
                                        apiRequest(`/orders/${o.id}/payment-account`, {
                                          method: 'PATCH',
                                          body: JSON.stringify({ bankAccountId: selectedDraftBank }),
                                        }),
                                      o.farmer_user_id,
                                      t.portals.savePayoutAccountBtn,
                                    )
                                  }
                                  className="rounded-lg bg-brand-700 px-3 py-1.5 font-bold text-white disabled:opacity-50"
                                >
                                  {t.portals.savePayoutAccountBtn}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                        {(() => {
                          const latestPay = (orderPayments[o.id] || [])[0];
                          const effectiveCropStatus =
                            o.payment_status === 'PAID'
                              ? 'PAID'
                              : latestPay?.status === 'PENDING'
                              ? 'SUBMITTED'
                              : latestPay?.status === 'FAILED' || latestPay?.status === 'REJECTED'
                              ? 'REJECTED'
                              : o.payment_status;
                          return (
                            <DirectPaymentCard
                              title={t.portals.cardACropPaymentTitle}
                              amountEtb={o.total_amount}
                              recipientName={o.farmer_name}
                              account={
                                showBankName
                                  ? {
                                      bankName: showBankName,
                                      accountHolder: showBankHolder,
                                      accountNumber: rawBankNum,
                                    }
                                  : null
                              }
                              status={effectiveCropStatus}
                              receiptUrl={latestPay?.receipt_url}
                              paymentRef={latestPay?.provider_reference}
                              canPay={(isBuyer || isFinanceOrAdmin) && !['REJECTED', 'CANCELLED'].includes(o.order_status)}
                              canVerify={Boolean(latestPay?.status === 'PENDING' && (isFarmer || isFinanceOrAdmin))}
                              busy={busyOrderId === o.id}
                              awaitingAccountText={!isFarmer ? t.portals.awaitingSellerAccount : undefined}
                              onSubmitReceipt={async ({ receiptUrl, reference }) => {
                                await runAction(
                                  o.id,
                                  () =>
                                    apiRequest(`/orders/${o.id}/payments`, {
                                      method: 'POST',
                                      body: JSON.stringify({
                                        provider: 'BANK_TRANSFER',
                                        providerReference: reference || '',
                                        amount: Number(o.total_amount),
                                        receiptUrl,
                                      }),
                                    }),
                                  o.farmer_user_id,
                                  t.portals.receiptPendingVerify,
                                );
                              }}
                              onVerify={
                                latestPay
                                  ? async (decision, note) => {
                                      await runAction(
                                        o.id,
                                        () =>
                                          apiRequest(`/payments/${latestPay.id}/confirm`, {
                                            method: 'PATCH',
                                            body: JSON.stringify({
                                              status: decision === 'VERIFIED' ? 'VERIFIED' : 'FAILED',
                                              note: note || decision,
                                            }),
                                          }),
                                        o.farmer_user_id,
                                        decision === 'VERIFIED' ? t.portals.confirmPaymentReceivedBtn : t.portals.rejectPaymentBtn,
                                      );
                                    }
                                  : undefined
                              }
                            />
                          );
                        })()}
                      </div>

                      {/* CARD B — TRANSPORT PAYMENT TO VERIFIED TRANSPORTER (Only shown when a transport fee > 0 exists) */}
                      <div>
                        {!latestArr ? (
                          <div className="rounded-xl border border-sky-200 bg-white p-4 text-slate-600 shadow-sm">
                            <p className="font-bold text-slate-900 mb-1">{t.portals.cardBTransportPaymentTitle}</p>
                            <p>{t.portals.stepRouteSetup}</p>
                          </div>
                        ) : isSelfArranged || latestArr.arrangement_type === 'FARMER_ARRANGED' ? (
                          <div className="rounded-xl border border-sky-200 bg-white p-4 shadow-sm space-y-1.5">
                            <p className="font-bold text-slate-900">{t.portals.cardBTransportPaymentTitle}</p>
                            <p className="rounded-lg border border-sky-100 bg-sky-50/50 p-3 text-sky-900 font-semibold">
                              {latestArr.arrangement_type === 'FARMER_ARRANGED'
                                ? `${t.portals.choiceSellerDelivers} — no separate platform transport payment.`
                                : t.portals.selfArrangedPaidDirect}
                            </p>
                          </div>
                        ) : Number(latestArr.transport_cost_etb || 0) <= 0 ? (
                          <div className="rounded-xl border border-sky-200 bg-white p-4 shadow-sm space-y-1.5">
                            <p className="font-bold text-slate-900">{t.portals.cardBTransportPaymentTitle}</p>
                            <p className="rounded-lg border border-amber-100 bg-amber-50/60 p-3 text-amber-900 font-medium">
                              Awaiting Transport Provider quote. Transport payment will appear once a quote is accepted.
                            </p>
                          </div>
                        ) : (
                          <DirectPaymentCard
                            title={t.portals.cardBTransportPaymentTitle}
                            amountEtb={latestArr.transport_cost_etb}
                            recipientName={latestArr.selected_transport_provider_name || 'Transport Provider'}
                            account={
                              provAccount
                                ? {
                                    bankName: provAccount.bank_name,
                                    accountHolder: provAccount.account_holder_name,
                                    accountNumber: rawProvNum,
                                  }
                                : null
                            }
                            status={latestArr.transport_payment_status || 'UNPAID'}
                            receiptUrl={latestArr.transport_receipt_url}
                            paymentRef={latestArr.transport_payment_ref}
                            canPay={Number(latestArr.transport_cost_etb) > 0 && isBuyer}
                            canVerify={latestArr.transport_payment_status === 'SUBMITTED' && isFinanceOrAdmin}
                            busy={busyOrderId === o.id}
                            onSubmitReceipt={async ({ receiptUrl, reference }) => {
                              await runAction(
                                o.id,
                                () =>
                                  apiRequest(`/deliveries/${latestArr.id}/transport-payment`, {
                                    method: 'POST',
                                    body: JSON.stringify({
                                      method: 'BANK_TRANSFER',
                                      reference: reference || '',
                                      receiptUrl,
                                    }),
                                  }),
                                o.farmer_user_id,
                                t.portals.submitTransportPaymentBtn,
                              );
                            }}
                            onVerify={async (decision, note) => {
                              await runAction(
                                o.id,
                                () =>
                                  apiRequest(`/deliveries/${latestArr.id}/transport-payment/verify`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ status: decision, note }),
                                  }),
                                o.farmer_user_id,
                                decision === 'VERIFIED' ? t.portals.confirmPaymentReceivedBtn : t.portals.rejectPaymentBtn,
                              );
                            }}
                          />
                        )}
                      </div>
                    </div>

                    {/* STAGE 4 & 5: STEP-BY-STEP FULFILLMENT, HANDOVER & 4-DIGIT DELIVERY OTP */}
                    {latestArr && (
                      <div className="rounded-xl border border-emerald-200 bg-white p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {isFarmer && (
                              <button
                                type="button"
                                disabled={!canFarmerHandover || busyOrderId === o.id}
                                onClick={() =>
                                  runAction(
                                    o.id,
                                    () =>
                                      apiRequest(`/deliveries/${latestArr.id}/farmer-handover`, {
                                        method: 'POST',
                                        body: JSON.stringify({ conditionNotes: 'Handed over in good condition' }),
                                      }),
                                    o.farmer_user_id,
                                    t.portals.handoverConfirmedLabel,
                                  )
                                }
                                className="rounded-lg bg-brand-700 px-3.5 py-2 font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                {latestArr.farmer_handover_confirmed_at
                                  ? t.portals.handoverConfirmedLabel
                                  : t.portals.confirmHandoverDriverBtn}
                              </button>
                            )}

                            {(isBuyer || isFinanceOrAdmin) && (
                              <>
                                <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700">
                                  <Upload className="h-3.5 w-3.5" />
                                  <span>{evidenceInput[latestArr.id] ? t.common.fileUploaded : t.common.uploadFileBtn}</span>
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,application/pdf"
                                    className="sr-only"
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0];
                                      if (!file) return;
                                      const up = await apiUpload(file, 'DELIVERY_EVIDENCE');
                                      setEvidenceInput((p) => ({ ...p, [latestArr.id]: up.url }));
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                                <button
                                  type="button"
                                  disabled={!canBuyerConfirmDelivery || busyOrderId === o.id}
                                  onClick={() =>
                                    runAction(
                                      o.id,
                                      () =>
                                        apiRequest(`/deliveries/${latestArr.id}/delivery-confirmation`, {
                                          method: 'POST',
                                          body: JSON.stringify({
                                            location: latestArr.agreed_delivery_location,
                                            evidenceReference: evidenceInput[latestArr.id] || '',
                                          }),
                                        }),
                                      o.farmer_user_id,
                                      t.portals.confirmDeliveryReceivedBtn,
                                    )
                                  }
                                  className="rounded-lg bg-emerald-700 px-3.5 py-2 font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  {t.portals.confirmDeliveryReceivedBtn}
                                </button>
                              </>
                            )}
                          </div>

                          {/* 4-Digit Delivery OTP shown strictly to Buyer */}
                          {isBuyer && o.delivery_otp_code && o.order_status !== 'COMPLETED' && (
                            <div className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2">
                              <KeyRound className="h-4 w-4 text-amber-700 shrink-0" />
                              <div>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                                  {t.portals.buyerDeliveryOtpLabel}
                                </p>
                                <p className="font-mono text-lg font-extrabold tracking-widest text-slate-900">
                                  {o.delivery_otp_code}
                                </p>
                                <p className="text-[10px] text-amber-900">{t.portals.buyerDeliveryOtpHint}</p>
                              </div>
                            </div>
                          )}
                        </div>

                        {(latestArr.pickup_photo_url || latestArr.delivery_photo_url) && (
                          <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-2">
                            {latestArr.pickup_photo_url && (
                              <AuthorizedAsset url={latestArr.pickup_photo_url} label={t.portals.loadedTruckPhotoLabel} compact />
                            )}
                            {latestArr.delivery_photo_url && (
                              <AuthorizedAsset url={latestArr.delivery_photo_url} label={t.portals.unloadingPhotoOptional} compact />
                            )}
                          </div>
                        )}

                        {bundle?.events && bundle.events.length > 0 && (
                          <div className="space-y-1 border-t border-slate-100 pt-2">
                            {bundle.events.slice(0, 4).map((ev) => (
                              <div key={ev.id} className="text-[11px] text-slate-600 space-y-0.5">
                                <span><strong>{ev.event_type.replace(/_/g, ' ')}</strong> — {ev.event_description}</span>
                                {ev.evidence_reference?.startsWith('/api/v1/uploads/') && (
                                  <AuthorizedAsset url={ev.evidence_reference} compact />
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    </>
                    )}

                    {/* Refunds (only when paid/submitted) & 1–5 Star Ratings (only when Completed) */}
                    {(o.payment_status === 'PAID' || o.payment_status === 'SUBMITTED' || (orderRefunds[o.id] || []).length > 0 || stepDeliveredDone) && (
                    <div className="grid gap-3 md:grid-cols-2 border-t border-emerald-200/70 pt-3">
                      {(o.payment_status === 'PAID' || o.payment_status === 'SUBMITTED' || (orderRefunds[o.id] || []).length > 0) && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const rf = refundForm[o.id] || { amount: o.total_amount, reason: '' };
                          runAction(o.id, async () => {
                            await apiRequest(`/orders/${o.id}/refunds`, {
                              method: 'POST',
                              body: JSON.stringify({ amount: Number(rf.amount || o.total_amount), reason: rf.reason }),
                            });
                            setRefundForm((p) => ({ ...p, [o.id]: { amount: o.total_amount, reason: '' } }));
                          }, o.farmer_user_id);
                        }}
                        className="rounded-lg bg-white p-3 border border-slate-200 flex flex-wrap items-center gap-2"
                      >
                        <span className="font-bold text-slate-800">{t.portals.requestRefundBtn}:</span>
                        <input
                          type="text"
                          required
                          placeholder={t.portals.refundReasonPlaceholder}
                          value={refundForm[o.id]?.reason ?? ''}
                          onChange={(e) => setRefundForm((p) => ({ ...p, [o.id]: { amount: p[o.id]?.amount || o.total_amount, reason: e.target.value } }))}
                          className="min-w-0 flex-1 rounded border border-slate-300 px-2 py-1"
                        />
                        <button
                          type="submit"
                          disabled={busyOrderId === o.id || !(refundForm[o.id]?.reason || '').trim()}
                          className="rounded bg-amber-600 px-2.5 py-1 font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {t.common.submit}
                        </button>
                        {(orderRefunds[o.id] || []).map((rf) => (
                          <div key={rf.id} className="w-full flex items-center justify-between text-[11px] text-slate-700 pt-1">
                            <span>{Number(rf.amount).toLocaleString()} ETB · {rf.reason}</span>
                            <StatusBadge status={rf.status} />
                          </div>
                        ))}
                      </form>
                      )}

                      {stepDeliveredDone && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const rv = reviewForm[o.id] || { rating: 5, comment: '' };
                            runAction(o.id, async () => {
                              await apiRequest('/reviews', {
                                method: 'POST',
                                body: JSON.stringify({ targetType: 'ORDER', targetId: o.id, orderId: o.id, rating: rv.rating, comment: rv.comment }),
                              });
                              setReviewForm((p) => ({ ...p, [o.id]: { rating: 5, comment: '' } }));
                            }, o.farmer_user_id);
                          }}
                          className="rounded-lg bg-white p-3 border border-emerald-200 space-y-2"
                        >
                          <p className="font-bold text-slate-800">{t.portals.rateStakeholdersTitle}</p>
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="flex gap-1">
                              {[1, 2, 3, 4, 5].map((starVal) => {
                                const current = reviewForm[o.id]?.rating ?? 5;
                                const active = current >= starVal;
                                return (
                                  <button
                                    key={starVal}
                                    type="button"
                                    onClick={() => setReviewForm((p) => ({ ...p, [o.id]: { rating: starVal, comment: p[o.id]?.comment || '' } }))}
                                    className="rounded p-1 hover:bg-amber-50"
                                  >
                                    <Star className={`h-4 w-4 ${active ? 'fill-amber-400 text-amber-500' : 'text-slate-300'}`} />
                                  </button>
                                );
                              })}
                            </div>
                            <input
                              type="text"
                              value={reviewForm[o.id]?.comment ?? ''}
                              onChange={(e) => setReviewForm((p) => ({ ...p, [o.id]: { rating: p[o.id]?.rating || 5, comment: e.target.value } }))}
                              placeholder={t.portals.submitReviewBtn}
                              className="min-w-0 flex-1 rounded border border-slate-300 px-2 py-1"
                            />
                            <button type="submit" className="rounded bg-brand-700 px-2.5 py-1 font-bold text-white">
                              {t.common.submit}
                            </button>
                          </div>
                          {(orderReviews[o.id] || []).map((rv) => (
                            <div key={rv.id} className="w-full text-[11px] text-slate-600 pt-1">
                              <strong>{rv.rating}/5</strong> · {rv.reviewer_name}: {rv.comment}
                            </div>
                          ))}
                        </form>
                      )}
                    </div>
                    )}

                    <InlineFeedback feedback={orderFeedback[o.id]} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
    </WorkspaceGuard>
  );
}
