'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Flag, MapPin, ShoppingBag, Truck, X } from 'lucide-react';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest, resolveAssetUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ETHIOPIAN_HUBS, matchRoutePrices, type RoutePriceRow } from '@/lib/transport';
import { getActiveRole } from '@/lib/workspaces';
import { getProductFallbackImage } from '@/lib/product-images';
import { StatusBadge } from '@/components/StatusBadge';

interface ListingDetail {
  id: string;
  product_name: string;
  description: string;
  category_code: string;
  crop_code: string | null;
  quantity: string;
  available_quantity: string;
  unit: string;
  price_per_unit: string;
  location: string;
  harvest_date: string | null;
  availability_date: string | null;
  status: string;
  seller_name: string;
  seller_verified: boolean;
  seller_region: string;
  images?: string[];
}

export default function ListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, tr, trError } = useI18n();
  const { user } = useAuth();
  const router = useRouter();

  const [item, setItem] = useState<ListingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [orderQty, setOrderQty] = useState('1');
  const [dropoffTown, setDropoffTown] = useState('Addis Ababa');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<'PLATFORM_ASSISTED' | 'BUYER_ARRANGED' | 'FARMER_ARRANGED'>('PLATFORM_ASSISTED');
  const [routePrices, setRoutePrices] = useState<RoutePriceRow[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string>('');
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [data, rPrices] = await Promise.all([
        apiRequest<ListingDetail>(`/listings/${id}`),
        apiRequest<RoutePriceRow[]>('/transport/route-prices').catch(() => []),
      ]);
      setItem(data);
      setRoutePrices(rPrices);
      setOrderQty('1');
    } catch {
      setItem(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const activeRole = getActiveRole(user);
  const isBuyer = activeRole === 'BUYER' || activeRole === 'COOPERATIVE_MANAGER';

  const qtyNum = Number(orderQty || 0);
  const weightQuintals = item?.unit === 'kg' ? Number((qtyNum / 100).toFixed(2)) : Number(qtyNum.toFixed(2));
  const matchingRoutes = item ? matchRoutePrices(routePrices, item.location, dropoffTown) : [];
  const chosenRoute = matchingRoutes.find((r) => r.id === selectedRouteId) || routePrices.find((r) => r.id === selectedRouteId) || null;
  const productSubtotal = qtyNum * Number(item?.price_per_unit || 0);
  const transportFee = deliveryMethod === 'PLATFORM_ASSISTED' && chosenRoute ? Number(chosenRoute.price_etb) : 0;

  const handleDirectOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item) return;
    setFeedback(null);
    setSubmittingOrder(true);
    try {
      const finalDeliveryAddress =
        deliveryMethod === 'BUYER_ARRANGED'
          ? `Self-Pickup (${item.location})`
          : deliveryLocation.trim()
            ? `${dropoffTown} — ${deliveryLocation.trim()}`
            : dropoffTown;
      const created = await apiRequest<{ id: string }>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          listingId: id,
          quantity: qtyNum,
          deliveryLocation: finalDeliveryAddress,
        }),
      });

      let arr: { id: string };
      try {
        arr = await apiRequest<{ id: string }>(`/orders/${created.id}/delivery-arrangements`, {
          method: 'POST',
          body: JSON.stringify({
            arrangementType: deliveryMethod,
            transportationPayer: deliveryMethod === 'FARMER_ARRANGED' ? 'FARMER_PAYS' : 'BUYER_PAYS',
            costInclusionType: 'SEPARATE',
            pickupTown: item.location,
            dropoffTown: deliveryMethod === 'BUYER_ARRANGED' ? item.location : dropoffTown,
            dropoffLandmark: deliveryMethod === 'BUYER_ARRANGED' ? 'Buyer Self-Pickup' : deliveryLocation.trim(),
            cargoWeightQuintals: Math.max(0.1, weightQuintals),
            ...(deliveryMethod === 'PLATFORM_ASSISTED' && chosenRoute
              ? { publishedRoutePriceId: chosenRoute.id, transportCostEtb: Number(chosenRoute.price_etb) }
              : {}),
          }),
        });
      } catch (arrErr) {
        await apiRequest(`/orders/${created.id}`, { method: 'DELETE' }).catch(() => undefined);
        throw arrErr;
      }

      if (deliveryMethod === 'PLATFORM_ASSISTED' && !chosenRoute) {
        await apiRequest('/transport/requests', {
          method: 'POST',
          body: JSON.stringify({
            deliveryArrangementId: arr.id,
            cargoSummary: `${item.product_name} (${qtyNum} ${item.unit})`,
            cargoQuintals: Math.max(0.1, weightQuintals),
          }),
        }).catch(() => undefined);
      }

      setShowCheckoutModal(false);
      setFeedback({ type: 'ok', text: t.marketplace.orderPlaced });
      router.push('/orders');
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportReason.trim()) return;
    setFeedback(null);
    try {
      await apiRequest('/complaints', {
        method: 'POST',
        body: JSON.stringify({ targetType: 'LISTING', targetId: id, reason: reportReason.trim() }),
      });
      setReportReason('');
      setFeedback({ type: 'ok', text: t.marketplace.reportSubmitted });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  if (loading) return <p className="text-sm text-slate-600">{t.common.loading}</p>;
  if (!item) return <p className="text-sm text-rose-700">{t.errors.PRODUCT_NOT_FOUND}</p>;

  return (
    <div className="space-y-6">
      <Link href="/marketplace" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
        <ArrowLeft className="h-4 w-4" />
        <span>{t.common.back}</span>
      </Link>

      {feedback && (
        <div
          className={`rounded-xl border p-3 text-sm font-medium ${
            feedback.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="mx-auto max-w-2xl space-y-3">
        <div className="overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm sm:grid sm:grid-cols-[220px_1fr]">
          <div className="relative h-44 w-full overflow-hidden bg-slate-100 sm:h-full">
            <img
              src={
                item.images && item.images.length > 0
                  ? resolveAssetUrl(item.images[0]) || item.images[0]
                  : getProductFallbackImage(item.category_code, item.crop_code, item.product_name)
              }
              alt={item.product_name}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
            <div className="absolute left-3 top-3">
              <span className="rounded-md bg-white/95 px-2 py-0.5 text-[11px] font-bold text-brand-900 shadow-sm">
                {tr(t.categories as Record<string, string>, item.category_code)}
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between space-y-3 p-4">
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h1 className="text-lg font-bold leading-snug text-slate-900">{item.product_name}</h1>
                  {item.crop_code && (
                    <p className="text-xs font-semibold text-brand-700">
                      {tr(t.crops as Record<string, string>, item.crop_code)}
                    </p>
                  )}
                </div>
                <StatusBadge status={item.status} />
              </div>
              <p className="text-xs leading-relaxed text-slate-600">{item.description}</p>
            </div>

            {item.images && item.images.length > 1 && (
              <div className="grid grid-cols-4 gap-1.5">
                {item.images.slice(1).map((imgUrl) => (
                  <img
                    key={imgUrl}
                    src={resolveAssetUrl(imgUrl) || imgUrl}
                    alt={item.product_name}
                    className="h-12 w-full rounded-md border border-emerald-100 object-cover"
                  />
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl bg-slate-50 p-3 text-xs">
              <div>
                <p className="text-[11px] text-slate-500">{t.marketplace.pricePerUnit}</p>
                <p className="text-sm font-bold text-brand-800">
                  {Number(item.price_per_unit).toLocaleString()} {t.common.etb} / {tr(t.units as Record<string, string>, item.unit)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">{t.marketplace.availableStock}</p>
                <p className="text-xs font-bold text-slate-900">
                  {item.available_quantity} / {item.quantity} {tr(t.units as Record<string, string>, item.unit)}
                </p>
              </div>
              <div className="flex items-center gap-1 text-slate-700">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-700" />
                <span className="truncate">{item.location}</span>
              </div>
              <div className="flex items-center gap-1 text-slate-700">
                <span>{t.marketplace.sellerLabel}:</span>
                <strong className="truncate">{item.seller_name}</strong>
                {item.seller_verified && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2.5">
              {!isBuyer ? (
                <div className="flex flex-wrap w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  <span>{t.marketplace.loginToTrade}</span>
                  {!user && (
                    <Link
                      href="/login"
                      className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-brand-600 px-3.5 py-1.5 font-bold text-white hover:bg-brand-700 transition"
                    >
                      {t.nav.login}
                    </Link>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCheckoutModal(true)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-brand-700 transition"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>{t.marketplace.placeOrderBtn}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {user && (
          <form onSubmit={handleReport} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-4">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Flag className="h-3.5 w-3.5 text-rose-600" />
              <span>{t.marketplace.reportListingBtn}:</span>
            </span>
            <input
              type="text"
              required
              placeholder={t.marketplace.reportReason}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="min-w-[200px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={!reportReason.trim()}
              className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {t.common.submit}
            </button>
          </form>
        )}
      </div>

      {/* Centered, Compact Medium Checkout Modal */}
      {showCheckoutModal && isBuyer && (
        <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center bg-slate-900/50 p-3 backdrop-blur-sm overflow-y-auto">
          <form
            onSubmit={handleDirectOrder}
            className="my-auto w-full max-w-md rounded-xl border border-emerald-200 bg-white p-4 shadow-2xl space-y-2.5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">{t.marketplace.directOrderTitle}</h2>
                <p className="text-[11px] text-slate-500">
                  {item.product_name} · {Number(item.price_per_unit).toLocaleString()} {t.common.etb} / {tr(t.units as Record<string, string>, item.unit)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label={t.common.close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700">
                  {t.marketplace.quantity} ({tr(t.units as Record<string, string>, item.unit)})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.1"
                  max={Number(item.available_quantity)}
                  required
                  value={orderQty}
                  onChange={(e) => setOrderQty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <p className="mt-0.5 text-[10px] font-medium text-brand-700">
                  {weightQuintals.toFixed(2)} {t.units.quintal}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 flex flex-col justify-center">
                <span className="text-[10px] font-semibold text-slate-500">{t.portals.pickupLocationHeader}</span>
                <span className="text-xs font-bold text-slate-900">{item.location}</span>
              </div>
            </div>

            {/* Delivery Choice First */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                <Truck className="h-3.5 w-3.5 text-brand-700" />
                <span>{t.portals.howTransportedQuestion}</span>
              </label>
              <div className="grid gap-1.5 sm:grid-cols-3 text-[11px]">
                <label className={`flex flex-col justify-between rounded-lg border p-2 cursor-pointer transition ${deliveryMethod === 'PLATFORM_ASSISTED' ? 'border-brand-600 bg-emerald-50/70' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <span className="flex items-center gap-1.5 font-bold text-slate-900">
                    <input
                      type="radio"
                      name="deliveryMethod"
                      checked={deliveryMethod === 'PLATFORM_ASSISTED'}
                      onChange={() => setDeliveryMethod('PLATFORM_ASSISTED')}
                    />
                    {t.portals.choiceUseProvider}
                  </span>
                  <span className="mt-0.5 text-[10px] font-semibold text-brand-700">
                    {chosenRoute ? `${Number(chosenRoute.price_etb).toLocaleString()} ${t.common.etb}` : t.portals.requestQuotationBtn}
                  </span>
                </label>

                <label className={`flex flex-col justify-between rounded-lg border p-2 cursor-pointer transition ${deliveryMethod === 'BUYER_ARRANGED' ? 'border-brand-600 bg-emerald-50/70' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <span className="flex items-center gap-1.5 font-bold text-slate-900">
                    <input
                      type="radio"
                      name="deliveryMethod"
                      checked={deliveryMethod === 'BUYER_ARRANGED'}
                      onChange={() => { setDeliveryMethod('BUYER_ARRANGED'); setSelectedRouteId(''); }}
                    />
                    {t.portals.choiceBuyerCollects}
                  </span>
                  <span className="mt-0.5 text-[10px] font-semibold text-slate-500">0 {t.common.etb}</span>
                </label>

                <label className={`flex flex-col justify-between rounded-lg border p-2 cursor-pointer transition ${deliveryMethod === 'FARMER_ARRANGED' ? 'border-brand-600 bg-emerald-50/70' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <span className="flex items-center gap-1.5 font-bold text-slate-900">
                    <input
                      type="radio"
                      name="deliveryMethod"
                      checked={deliveryMethod === 'FARMER_ARRANGED'}
                      onChange={() => { setDeliveryMethod('FARMER_ARRANGED'); setSelectedRouteId(''); }}
                    />
                    {t.portals.choiceSellerDelivers}
                  </span>
                  <span className="mt-0.5 text-[10px] font-semibold text-slate-500">0 {t.common.etb}</span>
                </label>
              </div>
            </div>

            {/* Drop-off fields ONLY shown when NOT Buyer Self-Pickup */}
            {deliveryMethod !== 'BUYER_ARRANGED' && (
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700">{t.portals.dropoffLocationHeader}</label>
                  <select
                    value={dropoffTown}
                    onChange={(e) => {
                      setDropoffTown(e.target.value);
                      setSelectedRouteId('');
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                  >
                    {ETHIOPIAN_HUBS.map((hub) => (
                      <option key={hub} value={hub}>{hub}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700">Exact Street / Landmark</label>
                  <input
                    type="text"
                    required
                    placeholder="Kebele / Market / Landmark"
                    value={deliveryLocation}
                    onChange={(e) => setDeliveryLocation(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            )}

            {deliveryMethod === 'PLATFORM_ASSISTED' && (
              <div className="rounded-lg border border-emerald-100 bg-slate-50 p-2 space-y-1">
                <label className="block text-[11px] font-semibold text-slate-700">
                  {t.portals.publishedRoutePricesTitle}
                </label>
                <select
                  value={selectedRouteId}
                  onChange={(e) => setSelectedRouteId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">{t.portals.requestQuotationBtn} (Custom / Rural Route)</option>
                  {(matchingRoutes.length > 0 ? matchingRoutes : routePrices).map((rp) => (
                    <option key={rp.id} value={rp.id}>
                      {rp.pickup_area} → {rp.destination_area} ({rp.provider_name} · {Number(rp.price_etb).toLocaleString()} {t.common.etb})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Clean Order Summary */}
            <div className="rounded-lg bg-emerald-50/80 p-2.5 text-xs border border-emerald-100 space-y-1">
              <div className="flex justify-between text-slate-600">
                <span>{t.portals.totalAgreedAmount}:</span>
                <span className="font-semibold text-slate-900">{productSubtotal.toLocaleString()} {t.common.etb}</span>
              </div>
              {deliveryMethod === 'PLATFORM_ASSISTED' && chosenRoute && (
                <div className="flex justify-between text-slate-600">
                  <span>{t.orders.transportCostLabel}:</span>
                  <span className="font-semibold text-slate-900">{transportFee.toLocaleString()} {t.common.etb}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-emerald-200 pt-1 text-xs font-bold text-brand-900">
                <span>{t.orders.totalPayableLabel}:</span>
                <span>{(productSubtotal + transportFee).toLocaleString()} {t.common.etb}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={submittingOrder}
                className="rounded-lg bg-brand-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60"
              >
                {submittingOrder ? t.common.loading : t.marketplace.placeOrderBtn}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
