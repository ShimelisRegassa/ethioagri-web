'use client';

import { useCallback, useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, Truck, Upload, X } from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { AuthorizedAsset } from '@/components/AuthorizedAsset';
import { WorkspaceGuard } from '@/components/WorkspaceGuard';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest, apiUpload, resolveAssetUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface TransportVehicleRow {
  id: string;
  vehicle_title: string;
  vehicle_type: string;
  capacity_quintals: string;
  service_region: string;
  base_rate_etb: string;
  image_url?: string | null;
  is_available: boolean;
}

interface RoutePriceRow {
  id: string;
  transport_service_id: string;
  vehicle_title: string;
  pickup_area: string;
  destination_area: string;
  vehicle_type: string;
  capacity_quintals: string;
  price_etb: string;
  is_active: boolean;
}

interface TransportBookingRow {
  id: string;
  vehicle_title: string;
  requester_name: string;
  pickup_location: string;
  destination_location: string;
  cargo_description: string;
  cargo_quintals: string;
  requested_date: string;
  status: string;
  payment_status?: string;
  payment_ref?: string | null;
  receipt_url?: string | null;
  delivery_evidence_url?: string | null;
}

interface OpenTransportReqRow {
  id: string;
  requester_name: string;
  pickup_location: string;
  delivery_location: string;
  pickup_town?: string | null;
  pickup_road_distance?: string | null;
  pickup_landmark?: string | null;
  dropoff_town?: string | null;
  dropoff_road_distance?: string | null;
  dropoff_landmark?: string | null;
  handling_notes?: string | null;
  cargo_summary: string;
  cargo_quintals: string;
  status: string;
}

interface OrderAssignmentRow {
  id: string;
  arrangement_id: string;
  order_id: string;
  arrangement_type?: string;
  agreed_pickup_location: string;
  agreed_delivery_location: string;
  pickup_town?: string | null;
  pickup_road_distance?: string | null;
  dropoff_town?: string | null;
  dropoff_road_distance?: string | null;
  farmer_handover_confirmed_at?: string | null;
  pickup_photo_url?: string | null;
  delivery_photo_url?: string | null;
  delivery_status: string;
  booking_status: string;
  agreed_fee_etb: string;
  cargo_summary: string;
  cargo_quintals: string;
  buyer_name: string;
  farmer_name: string;
  transport_payment_status?: string;
  transport_payment_method?: string | null;
  transport_payment_ref?: string | null;
  transport_receipt_url?: string | null;
}

export default function TransportPortalPage() {
  const { t, tr, trError } = useI18n();
  const { user } = useAuth();

  const [vehicles, setVehicles] = useState<TransportVehicleRow[]>([]);
  const [tpTab, setTpTab] = useState<'requests' | 'vehicles' | 'prices' | 'active' | 'history'>('requests');
  const [routePrices, setRoutePrices] = useState<RoutePriceRow[]>([]);
  const [routeForm, setRouteForm] = useState({ transportServiceId: '', pickupArea: '', destinationArea: '', priceEtb: '' });
  const [bookings, setBookings] = useState<TransportBookingRow[]>([]);
  const [openReqs, setOpenReqs] = useState<OpenTransportReqRow[]>([]);
  const [assignments, setAssignments] = useState<OrderAssignmentRow[]>([]);
  const [assignEvidence, setAssignEvidence] = useState<Record<string, string>>({});
  const [assignOtp, setAssignOtp] = useState<Record<string, string>>({});
  const [bookingEvidence, setBookingEvidence] = useState<Record<string, string>>({});
  const [editingVehId, setEditingVehId] = useState<string | null>(null);
  const [editVehDraft, setEditVehDraft] = useState({ vehicleTitle: '', capacityQuintals: '', serviceRegion: '', baseRateEtb: '', imageUrl: '' });
  const [quoteModalReq, setQuoteModalReq] = useState<OpenTransportReqRow | null>(null);
  const [quoteForm, setQuoteForm] = useState({
    vehicleId: '',
    priceEtb: '4500',
    estimatedHours: '6',
    pickupWindow: 'Tomorrow 08:00 AM - 12:00 PM',
    notes: '',
    ack: true,
  });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [vehicleForm, setVehicleForm] = useState({
    vehicleTitle: '',
    vehicleType: 'MEDIUM_TRUCK',
    capacityQuintals: '60',
    serviceRegion: 'Oromia',
    baseRateEtb: '3500',
    imageUrl: '',
  });

  const loadAll = useCallback(async () => {
    if (!user) return;
    const [v, rp, b, r, a] = await Promise.all([
      apiRequest<TransportVehicleRow[]>('/transport/my').catch(() => []),
      apiRequest<RoutePriceRow[]>('/transport/route-prices/my').catch(() => []),
      apiRequest<TransportBookingRow[]>('/transport/bookings').catch(() => []),
      apiRequest<OpenTransportReqRow[]>('/transport/requests').catch(() => []),
      apiRequest<OrderAssignmentRow[]>('/deliveries/my-assignments').catch(() => []),
    ]);
    setVehicles(v);
    setRoutePrices(rp);
    if (v.length > 0) setRouteForm((p) => ({ ...p, transportServiceId: p.transportServiceId || v[0].id }));
    setBookings(b);
    setOpenReqs(r);
    setAssignments(a);
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/transport', {
        method: 'POST',
        body: JSON.stringify({
          vehicleTitle: vehicleForm.vehicleTitle,
          vehicleType: vehicleForm.vehicleType,
          capacityQuintals: Number(vehicleForm.capacityQuintals),
          serviceRegion: vehicleForm.serviceRegion,
          baseRateEtb: Number(vehicleForm.baseRateEtb),
          imageUrl: vehicleForm.imageUrl || undefined,
        }),
      });
      setVehicleForm((p) => ({ ...p, vehicleTitle: '', imageUrl: '' }));
      setFeedback({ type: 'ok', text: t.common.save });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleToggleVehicle = async (v: TransportVehicleRow) => {
    setFeedback(null);
    try {
      await apiRequest(`/transport/${v.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isAvailable: !v.is_available }),
      });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleUpdateBooking = async (id: string, status: 'CONFIRMED' | 'IN_TRANSIT' | 'DELIVERED') => {
    setFeedback(null);
    try {
      await apiRequest(`/transport/bookings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          deliveryEvidenceUrl: bookingEvidence[id] || undefined,
        }),
      });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleSubmitQuoteModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(quoteForm.priceEtb);
    const hoursNum = Number(quoteForm.estimatedHours);
    if (!quoteModalReq || !Number.isFinite(priceNum) || priceNum <= 0 || !Number.isFinite(hoursNum) || hoursNum < 1 || !quoteForm.pickupWindow.trim() || !quoteForm.ack) return;
    setFeedback(null);
    const chosenVehicle = vehicles.find((v) => v.id === quoteForm.vehicleId) || vehicles[0];
    try {
      await apiRequest(`/transport/requests/${quoteModalReq.id}/offers`, {
        method: 'POST',
        body: JSON.stringify({
          vehicleId: chosenVehicle?.id,
          vehicleDescription: chosenVehicle?.vehicle_title || 'Cargo Truck',
          offeredFeeEtb: priceNum,
          estimatedDeliveryHours: hoursNum,
          pickupWindow: quoteForm.pickupWindow.trim(),
          termsAcknowledged: quoteForm.ack,
          notes: quoteForm.notes,
        }),
      });
      setQuoteModalReq(null);
      setFeedback({ type: 'ok', text: t.orders.submitTransportOfferBtn });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleAddRoutePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/transport/route-prices', {
        method: 'POST',
        body: JSON.stringify({
          transportServiceId: routeForm.transportServiceId,
          pickupArea: routeForm.pickupArea,
          destinationArea: routeForm.destinationArea,
          priceEtb: Number(routeForm.priceEtb),
        }),
      });
      setRouteForm((p) => ({ ...p, pickupArea: '', destinationArea: '', priceEtb: '' }));
      setFeedback({ type: 'ok', text: t.common.save });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleAssignmentAction = async (fn: () => Promise<unknown>, okMsg: string) => {
    setFeedback(null);
    try {
      await fn();
      setFeedback({ type: 'ok', text: okMsg });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const activeAssignments = assignments.filter((a) => !['COMPLETED', 'CANCELLED'].includes(a.delivery_status));
  const completedHistory = [
    ...assignments.filter((a) => ['COMPLETED', 'CANCELLED'].includes(a.delivery_status)),
    ...bookings.filter((b) => ['DELIVERED', 'CANCELLED'].includes(b.status)),
  ];
  const pendingPayCount =
    assignments.filter((a) => a.transport_payment_status === 'SUBMITTED').length +
    bookings.filter((b) => b.payment_status === 'SUBMITTED').length;
  const totalEarnings = assignments
    .filter((a) => a.transport_payment_status === 'VERIFIED')
    .reduce((sum, a) => sum + Number(a.agreed_fee_etb || 0), 0);

  return (
    <WorkspaceGuard allowedRoles={['TRANSPORT_PROVIDER', 'SUPER_ADMIN']}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
              <Truck className="h-6 w-6 text-brand-700" />
              <span>{t.portals.transportTitle}</span>
            </h1>
            <p className="mt-1 text-sm text-slate-600">{t.portals.transportSubtitle}</p>
          </div>
        </div>

        {/* Real DB Dashboard KPIs */}
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          <div className="flex flex-col justify-between rounded-xl border border-amber-200 bg-white p-3.5 shadow-sm">
            <p className="text-[11px] font-semibold uppercase text-slate-500">New Requests</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{openReqs.length}</p>
          </div>
          <div className="flex flex-col justify-between rounded-xl border border-sky-200 bg-white p-3.5 shadow-sm">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Active Deliveries</p>
            <p className="mt-1 text-xl font-extrabold text-sky-800">{activeAssignments.length}</p>
          </div>
          <div className="flex flex-col justify-between rounded-xl border border-emerald-200 bg-white p-3.5 shadow-sm">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Completed</p>
            <p className="mt-1 text-xl font-extrabold text-emerald-700">{completedHistory.length}</p>
          </div>
          <div className="flex flex-col justify-between rounded-xl border border-amber-200 bg-white p-3.5 shadow-sm">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Pending Payment</p>
            <p className="mt-1 text-xl font-extrabold text-amber-800">{pendingPayCount}</p>
          </div>
          <div className="flex flex-col justify-between rounded-xl border border-emerald-200 bg-white p-3.5 shadow-sm">
            <p className="text-[11px] font-semibold uppercase text-slate-500">Total Earnings</p>
            <p className="mt-1 text-xl font-extrabold text-brand-800">{totalEarnings.toLocaleString()} {t.common.etb}</p>
          </div>
        </div>

        {/* 4-Tab Transport Management + History & Payments */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {[
            { id: 'requests' as const, label: `Delivery Requests (${openReqs.length})` },
            { id: 'vehicles' as const, label: `My Vehicles (${vehicles.length})` },
            { id: 'prices' as const, label: `Route Prices (${routePrices.length})` },
            { id: 'active' as const, label: `Active Deliveries (${activeAssignments.length})` },
            { id: 'history' as const, label: `Delivery History (${completedHistory.length})` },
          ].map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => setTpTab(tb.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tpTab === tb.id
                  ? 'bg-brand-700 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-emerald-50'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>

        {feedback && (
          <div
            className={`sticky top-20 z-30 rounded-xl border p-3 text-sm font-medium shadow-md ${
              feedback.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Register Vehicle + My Vehicles */}
        {tpTab === 'vehicles' && (
        <div className="space-y-6">
        <form onSubmit={handleAddVehicle} className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-slate-900">{t.services.vehicleTitle}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="text"
              required
              value={vehicleForm.vehicleTitle}
              onChange={(e) => setVehicleForm((p) => ({ ...p, vehicleTitle: e.target.value }))}
              placeholder="e.g. Isuzu FSR Cargo"
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={vehicleForm.vehicleType}
              onChange={(e) => setVehicleForm((p) => ({ ...p, vehicleType: e.target.value }))}
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {Object.keys(t.vehicleTypes).map((vt) => (
                <option key={vt} value={vt}>
                  {tr(t.vehicleTypes as Record<string, string>, vt)}
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              required
              value={vehicleForm.capacityQuintals}
              onChange={(e) => setVehicleForm((p) => ({ ...p, capacityQuintals: e.target.value }))}
              placeholder={t.services.capacityQuintals}
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={vehicleForm.serviceRegion}
              onChange={(e) => setVehicleForm((p) => ({ ...p, serviceRegion: e.target.value }))}
              placeholder={t.farms.region}
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min="1"
              required
              value={vehicleForm.baseRateEtb}
              onChange={(e) => setVehicleForm((p) => ({ ...p, baseRateEtb: e.target.value }))}
              placeholder={t.common.etb}
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadingPhoto ? t.common.uploading : vehicleForm.imageUrl ? t.common.fileUploaded : t.portals.uploadAssetPhotoBtn}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploadingPhoto(true);
                  try {
                    const up = await apiUpload(file, 'VEHICLE_IMAGE');
                    setVehicleForm((p) => ({ ...p, imageUrl: up.url }));
                    setFeedback({ type: 'ok', text: t.common.fileUploaded });
                  } catch {
                    setFeedback({ type: 'err', text: t.common.networkError });
                  } finally {
                    setUploadingPhoto(false);
                    e.target.value = '';
                  }
                }}
              />
            </label>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700">
              {t.common.save}
            </button>
          </div>
        </form>

        {/* My Vehicles */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">{t.portals.myVehiclesTitle}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {vehicles.map((v) => {
              const vImg = resolveAssetUrl(v.image_url);
              return (
              <div key={v.id} className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {vImg && <img src={vImg} alt={v.vehicle_title} className="h-16 w-20 shrink-0 rounded-lg object-cover border border-slate-200" />}
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{v.vehicle_title}</p>
                      <p className="text-xs text-slate-600">
                        {tr(t.vehicleTypes, v.vehicle_type)} · {v.capacity_quintals} q · {v.service_region}
                      </p>
                      <p className="mt-1 text-sm font-extrabold text-brand-800">
                        {Number(v.base_rate_etb).toLocaleString()} {t.common.etb}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-start sm:items-end gap-2">
                    <StatusBadge status={v.is_available ? 'ACTIVE' : 'ARCHIVED'} />
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (editingVehId === v.id) {
                            setEditingVehId(null);
                          } else {
                            setEditingVehId(v.id);
                            setEditVehDraft({
                              vehicleTitle: v.vehicle_title,
                              capacityQuintals: v.capacity_quintals,
                              serviceRegion: v.service_region,
                              baseRateEtb: v.base_rate_etb,
                              imageUrl: v.image_url || '',
                            });
                          }
                        }}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {t.common.edit}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleVehicle(v)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {t.portals.toggleAvailability}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleAssignmentAction(
                            () => apiRequest(`/transport/${v.id}`, { method: 'DELETE' }),
                            t.common.save,
                          )
                        }
                        className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                </div>
                {editingVehId === v.id && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 space-y-2 text-xs">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input type="text" value={editVehDraft.vehicleTitle} onChange={(e) => setEditVehDraft((d) => ({ ...d, vehicleTitle: e.target.value }))} placeholder="Vehicle Title" className="rounded border border-slate-300 bg-white px-2.5 py-1.5" />
                      <input type="number" min="1" value={editVehDraft.capacityQuintals} onChange={(e) => setEditVehDraft((d) => ({ ...d, capacityQuintals: e.target.value }))} placeholder="Capacity (q)" className="rounded border border-slate-300 bg-white px-2.5 py-1.5" />
                      <input type="text" value={editVehDraft.serviceRegion} onChange={(e) => setEditVehDraft((d) => ({ ...d, serviceRegion: e.target.value }))} placeholder="Service Region" className="rounded border border-slate-300 bg-white px-2.5 py-1.5" />
                      <input type="number" min="1" value={editVehDraft.baseRateEtb} onChange={(e) => setEditVehDraft((d) => ({ ...d, baseRateEtb: e.target.value }))} placeholder="Base Rate ETB" className="rounded border border-slate-300 bg-white px-2.5 py-1.5" />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="cursor-pointer inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-semibold">
                        <Upload className="h-3 w-3" />
                        <span>{t.portals.uploadAssetPhotoBtn}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const up = await apiUpload(f, 'VEHICLE_IMAGE');
                            setEditVehDraft((d) => ({ ...d, imageUrl: up.url }));
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        disabled={!editVehDraft.vehicleTitle.trim() || !editVehDraft.serviceRegion.trim() || !Number(editVehDraft.capacityQuintals) || Number(editVehDraft.capacityQuintals) <= 0 || !Number(editVehDraft.baseRateEtb) || Number(editVehDraft.baseRateEtb) <= 0}
                        onClick={() => {
                          if (!editVehDraft.vehicleTitle.trim() || !editVehDraft.serviceRegion.trim() || Number(editVehDraft.capacityQuintals) <= 0 || Number(editVehDraft.baseRateEtb) <= 0) return;
                          void handleAssignmentAction(async () => {
                            await apiRequest(`/transport/${v.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({
                                vehicleTitle: editVehDraft.vehicleTitle.trim(),
                                capacityQuintals: Number(editVehDraft.capacityQuintals),
                                serviceRegion: editVehDraft.serviceRegion.trim(),
                                baseRateEtb: Number(editVehDraft.baseRateEtb),
                                ...(editVehDraft.imageUrl ? { imageUrl: editVehDraft.imageUrl } : {}),
                              }),
                            });
                            setEditingVehId(null);
                          }, t.common.save);
                        }}
                        className="rounded bg-brand-700 px-3 py-1 font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {t.common.save}
                      </button>
                      <button type="button" onClick={() => setEditingVehId(null)} className="rounded border border-slate-300 px-2.5 py-1 font-semibold">
                        {t.common.cancel}
                      </button>
                    </div>
                  </div>
                )}
              </div>
              );
            })}
          </div>
        </section>
        </div>
        )}

        {/* Published Fixed Route Prices (Method A) */}
        {tpTab === 'prices' && (
        <section className="space-y-3 rounded-xl border border-emerald-100 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">{t.portals.publishedRoutePricesTitle}</h2>
          {vehicles.length > 0 && (
            <form onSubmit={handleAddRoutePrice} className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              <select
                value={routeForm.transportServiceId}
                onChange={(e) => setRouteForm((p) => ({ ...p, transportServiceId: e.target.value }))}
                className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.vehicle_title} ({v.capacity_quintals} q)</option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder={t.portals.pickupAreaLabel}
                value={routeForm.pickupArea}
                onChange={(e) => setRouteForm((p) => ({ ...p, pickupArea: e.target.value }))}
                className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                required
                placeholder={t.portals.destinationAreaLabel}
                value={routeForm.destinationArea}
                onChange={(e) => setRouteForm((p) => ({ ...p, destinationArea: e.target.value }))}
                className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                type="number"
                min="1"
                required
                placeholder={`${t.orders.transportCostLabel} (ETB)`}
                value={routeForm.priceEtb}
                onChange={(e) => setRouteForm((p) => ({ ...p, priceEtb: e.target.value }))}
                className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={!routeForm.transportServiceId || !routeForm.pickupArea.trim() || !routeForm.destinationArea.trim() || !routeForm.priceEtb || Number(routeForm.priceEtb) <= 0}
                className="rounded-lg bg-brand-600 px-3 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {t.portals.addRoutePriceBtn}
              </button>
            </form>
          )}
          {routePrices.length > 0 && (
            <div className="grid gap-2.5 md:grid-cols-2">
              {routePrices.map((rp) => (
                <div key={rp.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">{rp.pickup_area} → {rp.destination_area}</p>
                    <p className="text-slate-600">
                      {rp.vehicle_title} ({rp.capacity_quintals} q) · <strong className="text-brand-800">{Number(rp.price_etb).toLocaleString()} ETB</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={rp.is_active ? 'ACTIVE' : 'PAUSED'} />
                    <button
                      type="button"
                      onClick={() => handleAssignmentAction(() => apiRequest(`/transport/route-prices/${rp.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: !rp.is_active }) }), t.common.save)}
                      className="rounded border border-slate-300 bg-white px-2 py-1 font-semibold text-slate-700"
                    >
                      {rp.is_active ? t.portals.listingPauseBtn : t.portals.listingPublishBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAssignmentAction(() => apiRequest(`/transport/route-prices/${rp.id}`, { method: 'DELETE' }), t.common.save)}
                      className="rounded border border-rose-200 bg-white px-2 py-1 font-semibold text-rose-700"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        )}

        {/* Available Loads for Verified Transporters */}
        {tpTab === 'requests' && (
        <>
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-slate-900">{t.orders.openTransportRequestsTitle}</h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{t.portals.verifiedTransporterBadge}</span>
            </span>
          </div>
          {openReqs.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">{t.common.noData}</div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {openReqs.map((reqItem) => {
                return (
                  <div key={reqItem.id} className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900">{reqItem.cargo_summary}</p>
                        <p className="text-xs font-semibold text-brand-800">
                          {Number(reqItem.cargo_quintals || 0).toFixed(2)} quintals ({Math.round(Number(reqItem.cargo_quintals || 0) * 100).toLocaleString()} kg) · {reqItem.requester_name}
                        </p>
                      </div>
                      <StatusBadge status={reqItem.status} />
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700 space-y-1">
                      <p>
                        <strong>{t.portals.pickupLocationHeader}:</strong> {reqItem.pickup_town || reqItem.pickup_location}
                        {reqItem.pickup_road_distance ? ` (${reqItem.pickup_road_distance.replace(/_/g, ' ')})` : ''}
                        {reqItem.pickup_landmark ? ` · ${reqItem.pickup_landmark}` : ''}
                      </p>
                      <p>
                        <strong>{t.portals.dropoffLocationHeader}:</strong> {reqItem.dropoff_town || reqItem.delivery_location}
                        {reqItem.dropoff_road_distance ? ` (${reqItem.dropoff_road_distance.replace(/_/g, ' ')})` : ''}
                        {reqItem.dropoff_landmark ? ` · ${reqItem.dropoff_landmark}` : ''}
                      </p>
                      {reqItem.handling_notes && (
                        <p className="text-slate-500">{t.portals.handlingNotesLabel}: {reqItem.handling_notes}</p>
                      )}
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setQuoteForm({
                            vehicleId: vehicles[0]?.id || '',
                            priceEtb: '1200',
                            estimatedHours: '6',
                            pickupWindow: 'Tomorrow 08:00 AM - 12:00 PM',
                            notes: '',
                            ack: true,
                          });
                          setQuoteModalReq(reqItem);
                        }}
                        className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800"
                      >
                        {t.portals.submitQuoteBtn}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Submit Quote Modal */}
        {quoteModalReq && (
          <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
            <form
              onSubmit={handleSubmitQuoteModal}
              className="my-auto max-h-[90vh] overflow-y-auto w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 shadow-xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{t.portals.submitQuoteBtn}</h3>
                  <p className="text-xs text-slate-600">{quoteModalReq.cargo_summary} ({quoteModalReq.cargo_quintals} quintals)</p>
                </div>
                <button type="button" onClick={() => setQuoteModalReq(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700">{t.portals.selectVehicleLabel}</label>
                  <select
                    value={quoteForm.vehicleId}
                    onChange={(e) => setQuoteForm((p) => ({ ...p, vehicleId: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
                  >
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.vehicle_title} ({v.capacity_quintals} q)
                      </option>
                    ))}
                    {vehicles.length === 0 && <option value="">Standard Cargo Truck</option>}
                  </select>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block font-semibold text-slate-700">{t.orders.transportCostLabel} (ETB)</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={quoteForm.priceEtb}
                      onChange={(e) => setQuoteForm((p) => ({ ...p, priceEtb: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                    />
                    <p className="mt-1 text-[11px] font-semibold text-brand-800">
                      ≈ {(Number(quoteForm.priceEtb || 0) / Math.max(1, Number(quoteModalReq.cargo_quintals || 1))).toFixed(0)} {t.portals.perQuintalLabel}
                    </p>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700">Est. Hours</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={quoteForm.estimatedHours}
                      onChange={(e) => setQuoteForm((p) => ({ ...p, estimatedHours: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">{t.portals.pickupWindowLabel}</label>
                  <input
                    type="text"
                    required
                    value={quoteForm.pickupWindow}
                    onChange={(e) => setQuoteForm((p) => ({ ...p, pickupWindow: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700">{t.offers.notePlaceholder}</label>
                  <input
                    type="text"
                    value={quoteForm.notes}
                    onChange={(e) => setQuoteForm((p) => ({ ...p, notes: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
                <label className="flex items-center gap-2 text-slate-700">
                  <input
                    type="checkbox"
                    checked={quoteForm.ack}
                    onChange={(e) => setQuoteForm((p) => ({ ...p, ack: e.target.checked }))}
                  />
                  <span>{t.orders.liabilityNotice}</span>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setQuoteModalReq(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700">
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={!quoteForm.priceEtb || Number(quoteForm.priceEtb) <= 0 || !quoteForm.estimatedHours || Number(quoteForm.estimatedHours) < 1 || !quoteForm.pickupWindow.trim() || !quoteForm.ack}
                  className="rounded-xl bg-brand-700 px-4 py-2 text-xs font-bold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {t.portals.submitQuoteBtn}
                </button>
              </div>
            </form>
          </div>
        )}
        </>
        )}

        {/* Assigned Platform Order Deliveries */}
        {tpTab === 'active' && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">{t.portals.activeHaulsTitle}</h2>
          {assignments.length > 0 && (
            <div className="space-y-3">
              {assignments.map((a) => {
                const evUrl = resolveAssetUrl(assignEvidence[a.arrangement_id]);
                return (
                  <div key={a.id} className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900">
                          {a.cargo_summary} ({a.cargo_quintals} q) · {Number(a.agreed_fee_etb).toLocaleString()} {t.common.etb}
                        </p>
                        <p className="text-xs text-slate-600">
                          {a.agreed_pickup_location} → {a.agreed_delivery_location} · {a.farmer_name} → {a.buyer_name}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <StatusBadge status={a.booking_status} />
                        <StatusBadge status={a.delivery_status} />
                        {a.transport_payment_status && <StatusBadge status={a.transport_payment_status} />}
                      </div>
                    </div>
                    {a.transport_payment_ref && (
                      <div className="rounded-lg bg-sky-50/70 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                        <span>
                          {t.portals.transportPaymentTitle}: <strong className="font-mono">{a.transport_payment_ref}</strong>
                          {a.transport_receipt_url && (
                            <div className="mt-1">
                              <AuthorizedAsset url={a.transport_receipt_url} label={t.portals.uploadReceiptBtn} compact />
                            </div>
                          )}
                        </span>
                        {a.transport_payment_status === 'SUBMITTED' && (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleAssignmentAction(
                                  () =>
                                    apiRequest(`/deliveries/${a.arrangement_id}/transport-payment/verify`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ status: 'VERIFIED' }),
                                    }),
                                  t.portals.confirmPaymentReceivedBtn,
                                )
                              }
                              className="rounded bg-emerald-700 px-3 py-1.5 font-bold text-white"
                            >
                              {t.portals.confirmPaymentReceivedBtn}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleAssignmentAction(
                                  () =>
                                    apiRequest(`/deliveries/${a.arrangement_id}/transport-payment/verify`, {
                                      method: 'PATCH',
                                      body: JSON.stringify({ status: 'REJECTED' }),
                                    }),
                                  t.portals.rejectTransportPaymentBtn,
                                )
                              }
                              className="rounded border border-rose-200 px-2.5 py-1.5 font-bold text-rose-700"
                            >
                              {t.portals.rejectTransportPaymentBtn}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{t.common.uploadFileBtn}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          className="sr-only"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              const up = await apiUpload(f, 'DELIVERY_EVIDENCE');
                              setAssignEvidence((p) => ({ ...p, [a.arrangement_id]: up.url }));
                              setFeedback({ type: 'ok', text: t.common.fileUploaded });
                            } catch {
                              setFeedback({ type: 'err', text: t.common.networkError });
                            } finally {
                              e.target.value = '';
                            }
                          }}
                        />
                      </label>
                      {evUrl && (
                        <AuthorizedAsset url={a.arrangement_id ? assignEvidence[a.arrangement_id] : undefined} label={t.common.fileUploaded} compact />
                      )}
                      {a.booking_status === 'SELECTED' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleAssignmentAction(
                              () => apiRequest(`/transport/order-bookings/${a.id}`, { method: 'PATCH', body: JSON.stringify({ action: 'CONFIRM' }) }),
                              t.orders.confirmBookingBtn,
                            )
                          }
                          className="rounded-lg bg-brand-600 px-3 py-1.5 font-bold text-white"
                        >
                          {t.orders.confirmBookingBtn}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={!['AWAITING_PICKUP', 'BOOKING_CONFIRMED', 'PROVIDER_SELECTED'].includes(a.delivery_status)}
                        onClick={() =>
                          handleAssignmentAction(
                            () =>
                              apiRequest(`/deliveries/${a.arrangement_id}/pickup-confirmation`, {
                                method: 'POST',
                                body: JSON.stringify({ location: a.agreed_pickup_location, evidenceReference: assignEvidence[a.arrangement_id] || '' }),
                              }),
                            t.portals.confirmLoadPickedUpBtn,
                          )
                        }
                        className="rounded-lg bg-sky-600 px-3 py-1.5 font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {t.portals.confirmLoadPickedUpBtn}
                      </button>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <div className="relative">
                          <KeyRound className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-slate-400" />
                          <input
                            type="text"
                            maxLength={4}
                            placeholder={t.portals.enterOtpPrompt}
                            value={assignOtp[a.arrangement_id] || ''}
                            onChange={(e) => setAssignOtp((p) => ({ ...p, [a.arrangement_id]: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
                            disabled={!['IN_TRANSIT', 'AWAITING_CONFIRMATION'].includes(a.delivery_status)}
                            className="w-44 rounded-lg border border-slate-300 bg-white pl-7 pr-2.5 py-1.5 font-mono text-xs disabled:bg-slate-100"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={
                            !['IN_TRANSIT', 'AWAITING_CONFIRMATION'].includes(a.delivery_status) ||
                            (assignOtp[a.arrangement_id] || '').length !== 4
                          }
                          onClick={() =>
                            handleAssignmentAction(
                              () =>
                                apiRequest(`/deliveries/${a.arrangement_id}/delivery-confirmation`, {
                                  method: 'POST',
                                  body: JSON.stringify({
                                    location: a.agreed_delivery_location,
                                    otpCode: assignOtp[a.arrangement_id] || '',
                                    evidenceReference: assignEvidence[a.arrangement_id] || '',
                                  }),
                                }),
                              t.portals.confirmDeliveryOtpBtn,
                            )
                          }
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {t.portals.confirmDeliveryOtpBtn}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Direct Transport Bookings */}
          {bookings.length === 0 && assignments.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">{t.common.noData}</div>
          ) : (
            <div className="space-y-3">
              {bookings.map((b) => {
                const payRecHref = resolveAssetUrl(b.receipt_url);
                const delivProofHref = resolveAssetUrl(bookingEvidence[b.id] || b.delivery_evidence_url);
                return (
                <div key={b.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">
                        {b.vehicle_title} — {b.cargo_description} ({b.cargo_quintals} q)
                      </p>
                      <p className="text-xs text-slate-600">
                        {b.pickup_location} → {b.destination_location} · {b.requester_name} · {b.requested_date?.slice(0, 10)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={b.status} />
                      {b.payment_status && <StatusBadge status={b.payment_status} />}
                      {b.payment_status === 'SUBMITTED' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleAssignmentAction(
                              () => apiRequest(`/transport/bookings/${b.id}/payment/verify`, { method: 'PATCH', body: JSON.stringify({ status: 'VERIFIED' }) }),
                              t.portals.verifyServicePaymentBtn,
                            )
                          }
                          className="rounded-lg bg-emerald-700 px-2.5 py-1 text-xs font-bold text-white"
                        >
                          {t.portals.verifyServicePaymentBtn}
                        </button>
                      )}
                      {b.status === 'REQUESTED' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateBooking(b.id, 'CONFIRMED')}
                          className="rounded-lg bg-brand-600 px-3 py-1 text-xs font-bold text-white"
                        >
                          {t.orders.confirmBookingBtn}
                        </button>
                      )}
                      {b.status === 'CONFIRMED' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateBooking(b.id, 'IN_TRANSIT')}
                          className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-bold text-white"
                        >
                          {tr(t.statuses, 'IN_TRANSIT')}
                        </button>
                      )}
                      {b.status === 'IN_TRANSIT' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateBooking(b.id, 'DELIVERED')}
                          className="rounded-lg bg-emerald-700 px-3 py-1 text-xs font-bold text-white"
                        >
                          {tr(t.statuses, 'DELIVERED')}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    {payRecHref && (
                      <AuthorizedAsset url={b.receipt_url} label={`${t.portals.uploadReceiptBtn} (${b.payment_ref || ''})`} compact />
                    )}
                    <label className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{t.portals.uploadDeliveryProofBtn}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="sr-only"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          try {
                            const up = await apiUpload(f, 'DELIVERY_EVIDENCE');
                            setBookingEvidence((p) => ({ ...p, [b.id]: up.url }));
                            setFeedback({ type: 'ok', text: t.common.fileUploaded });
                          } catch {
                            setFeedback({ type: 'err', text: t.common.networkError });
                          } finally {
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                    {delivProofHref && (
                      <AuthorizedAsset url={bookingEvidence[b.id] ?? b.delivery_evidence_url} label={t.common.viewDetails} compact />
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </section>
        )}

        {tpTab === 'history' && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Delivery History</h2>
            {completedHistory.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">{t.common.noData}</div>
            ) : (
              <div className="space-y-2.5">
                {assignments
                  .filter((a) => ['COMPLETED', 'CANCELLED'].includes(a.delivery_status))
                  .map((a) => (
                    <div key={a.id} className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold text-slate-900">
                          #{a.order_id.slice(0, 8).toUpperCase()} · {a.cargo_summary} ({a.cargo_quintals} q)
                        </p>
                        <p className="text-slate-600">
                          {a.agreed_pickup_location} → {a.agreed_delivery_location} · {a.farmer_name} → {a.buyer_name}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <strong className="text-brand-800">{Number(a.agreed_fee_etb).toLocaleString()} {t.common.etb}</strong>
                        <StatusBadge status={a.delivery_status} />
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </section>
        )}
      </div>
    </WorkspaceGuard>
  );
}
