'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Upload, Warehouse } from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { AuthorizedAsset } from '@/components/AuthorizedAsset';
import { WorkspaceGuard } from '@/components/WorkspaceGuard';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest, apiUpload, resolveAssetUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface WarehouseRow {
  id: string;
  facility_name: string;
  location: string;
  total_capacity_tons: string;
  available_capacity_tons: string;
  supported_products: string;
  fee_per_ton_month_etb: string;
  image_url?: string | null;
  is_active: boolean;
}

interface StorageBookingRow {
  id: string;
  facility_name: string;
  requester_name: string;
  product_name: string;
  quantity_tons: string;
  months_count: number;
  estimated_fee_etb: string;
  status: string;
  payment_status?: string;
  payment_ref?: string | null;
  receipt_url?: string | null;
}

interface InventoryLotRow {
  id: string;
  facility_name: string;
  depositor_name: string;
  batch_code: string;
  product_name: string;
  quantity_tons: string;
  condition_notes: string;
  status: 'STORED' | 'INSPECTED' | 'RELEASED';
  checked_in_at: string;
}

function WarehousePortalContent() {
  const { t, trError } = useI18n();
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab: 'resources' | 'requests' | 'stored' =
    tabParam === 'requests' ? 'requests' : tabParam === 'stored' ? 'stored' : 'resources';

  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [bookings, setBookings] = useState<StorageBookingRow[]>([]);
  const [lots, setLots] = useState<InventoryLotRow[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [editingWhId, setEditingWhId] = useState<string | null>(null);
  const [editWhDraft, setEditWhDraft] = useState({ facilityName: '', location: '', totalCapacityTons: '', feePerTonMonthEtb: '', supportedProducts: '', imageUrl: '' });

  const [whForm, setWhForm] = useState({
    facilityName: '',
    location: 'Adama, Oromia',
    totalCapacityTons: '250',
    supportedProducts: 'Cereals, Pulses, Oilseeds',
    feePerTonMonthEtb: '180',
    imageUrl: '',
  });

  const [lotForm, setLotForm] = useState({
    warehouseId: '',
    depositorName: '',
    batchCode: '',
    productName: '',
    quantityTons: '5',
    conditionNotes: 'Dry, sealed in polypropylene bags',
  });

  const loadAll = useCallback(async () => {
    if (!user) return;
    const [whs, bks, lts] = await Promise.all([
      apiRequest<WarehouseRow[]>('/warehouses/my').catch(() => []),
      apiRequest<StorageBookingRow[]>('/warehouses/bookings').catch(() => []),
      apiRequest<InventoryLotRow[]>('/warehouses/lots').catch(() => []),
    ]);
    setWarehouses(whs);
    setBookings(bks);
    setLots(lts);
    if (whs.length > 0) {
      setLotForm((p) => ({ ...p, warehouseId: p.warehouseId || whs[0].id }));
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/warehouses', {
        method: 'POST',
        body: JSON.stringify({
          facilityName: whForm.facilityName,
          location: whForm.location,
          totalCapacityTons: Number(whForm.totalCapacityTons),
          supportedProducts: whForm.supportedProducts,
          feePerTonMonthEtb: Number(whForm.feePerTonMonthEtb),
          imageUrl: whForm.imageUrl || undefined,
        }),
      });
      setWhForm((p) => ({ ...p, facilityName: '', imageUrl: '' }));
      setFeedback({ type: 'ok', text: t.common.save });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleToggleFacility = async (w: WarehouseRow) => {
    setFeedback(null);
    try {
      await apiRequest(`/warehouses/${w.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: !w.is_active }) });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleBookingStatus = async (id: string, status: 'APPROVED' | 'REJECTED' | 'STORED' | 'RELEASED') => {
    setFeedback(null);
    try {
      await apiRequest(`/warehouses/bookings/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleAddLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lotForm.warehouseId) return;
    setFeedback(null);
    try {
      await apiRequest(`/warehouses/${lotForm.warehouseId}/lots`, {
        method: 'POST',
        body: JSON.stringify({
          depositorName: lotForm.depositorName,
          batchCode: lotForm.batchCode || undefined,
          productName: lotForm.productName,
          quantityTons: Number(lotForm.quantityTons),
          conditionNotes: lotForm.conditionNotes,
        }),
      });
      setLotForm((p) => ({ ...p, depositorName: '', batchCode: '', productName: '' }));
      setFeedback({ type: 'ok', text: t.portals.addLotBtn });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleLotStatus = async (lotId: string, status: 'INSPECTED' | 'RELEASED') => {
    setFeedback(null);
    try {
      await apiRequest(`/warehouses/lots/${lotId}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const totalAvail = warehouses.reduce((s, w) => s + Number(w.available_capacity_tons || 0), 0);
  const estRevenue = bookings
    .filter((b) => ['APPROVED', 'STORED', 'RELEASED'].includes(b.status))
    .reduce((s, b) => s + Number(b.estimated_fee_etb || 0), 0);

  return (
    <WorkspaceGuard allowedRoles={['WAREHOUSE_PROVIDER', 'SUPER_ADMIN']}>
      <div className="space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Warehouse className="h-6 w-6 text-brand-700" />
            <span>
              {activeTab === 'requests'
                ? t.nav.warehouseRequests
                : activeTab === 'stored'
                  ? t.nav.warehouseStored
                  : t.nav.warehousePortal}
            </span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.portals.warehouseSubtitle}</p>
        </div>

        {activeTab === 'resources' && (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-500">{t.services.capacityTons}</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{totalAvail.toFixed(1)} t</p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-500">{t.services.myBookings}</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{bookings.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-500">{t.common.etb}</p>
              <p className="mt-1 text-2xl font-extrabold text-brand-800">{estRevenue.toLocaleString()}</p>
            </div>
          </div>
        )}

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

        {activeTab === 'resources' && (
          <>
        {/* Add Facility */}
        <form onSubmit={handleAddWarehouse} className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-slate-900">{t.services.facilityName}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="text"
              required
              value={whForm.facilityName}
              onChange={(e) => setWhForm((p) => ({ ...p, facilityName: e.target.value }))}
              placeholder="e.g. Adama Grain Silo"
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={whForm.location}
              onChange={(e) => setWhForm((p) => ({ ...p, location: e.target.value }))}
              placeholder={t.farms.region}
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min="1"
              required
              value={whForm.totalCapacityTons}
              onChange={(e) => setWhForm((p) => ({ ...p, totalCapacityTons: e.target.value }))}
              placeholder="Capacity (tons)"
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min="1"
              required
              value={whForm.feePerTonMonthEtb}
              onChange={(e) => setWhForm((p) => ({ ...p, feePerTonMonthEtb: e.target.value }))}
              placeholder={t.services.feePerTonMonth}
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={whForm.supportedProducts}
              onChange={(e) => setWhForm((p) => ({ ...p, supportedProducts: e.target.value }))}
              placeholder="Cereals, Pulses"
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadingPhoto ? t.common.uploading : whForm.imageUrl ? t.common.fileUploaded : t.portals.uploadAssetPhotoBtn}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploadingPhoto(true);
                  try {
                    const up = await apiUpload(file, 'WAREHOUSE_IMAGE');
                    setWhForm((p) => ({ ...p, imageUrl: up.url }));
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

        {/* My Facilities */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">{t.portals.myFacilitiesTitle}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {warehouses.map((w) => {
              const wImg = resolveAssetUrl(w.image_url);
              return (
              <div key={w.id} className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {wImg && <img src={wImg} alt={w.facility_name} className="h-16 w-20 shrink-0 rounded-lg object-cover border border-slate-200" />}
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{w.facility_name}</p>
                      <p className="text-xs text-slate-600">
                        {w.location} · {w.available_capacity_tons}/{w.total_capacity_tons} t · {Number(w.fee_per_ton_month_etb).toLocaleString()} {t.services.feePerTonMonth}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <StatusBadge status={w.is_active ? 'ACTIVE' : 'ARCHIVED'} />
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (editingWhId === w.id) {
                            setEditingWhId(null);
                          } else {
                            setEditingWhId(w.id);
                            setEditWhDraft({
                              facilityName: w.facility_name,
                              location: w.location,
                              totalCapacityTons: w.total_capacity_tons,
                              feePerTonMonthEtb: w.fee_per_ton_month_etb,
                              supportedProducts: w.supported_products,
                              imageUrl: w.image_url || '',
                            });
                          }
                        }}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {t.common.edit}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleFacility(w)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {t.portals.toggleAvailability}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setFeedback(null);
                          try {
                            await apiRequest(`/warehouses/${w.id}`, { method: 'DELETE' });
                            setFeedback({ type: 'ok', text: t.common.save });
                            await loadAll();
                          } catch (err) {
                            setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                          }
                        }}
                        className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                </div>
                {editingWhId === w.id && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 space-y-2 text-xs">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input type="text" value={editWhDraft.facilityName} onChange={(e) => setEditWhDraft((d) => ({ ...d, facilityName: e.target.value }))} placeholder="Facility Name" className="rounded border border-slate-300 bg-white px-2.5 py-1.5" />
                      <input type="text" value={editWhDraft.location} onChange={(e) => setEditWhDraft((d) => ({ ...d, location: e.target.value }))} placeholder="Location" className="rounded border border-slate-300 bg-white px-2.5 py-1.5" />
                      <input type="number" min="1" value={editWhDraft.totalCapacityTons} onChange={(e) => setEditWhDraft((d) => ({ ...d, totalCapacityTons: e.target.value }))} placeholder="Total Tons" className="rounded border border-slate-300 bg-white px-2.5 py-1.5" />
                      <input type="number" min="1" value={editWhDraft.feePerTonMonthEtb} onChange={(e) => setEditWhDraft((d) => ({ ...d, feePerTonMonthEtb: e.target.value }))} placeholder="Fee ETB/t/mo" className="rounded border border-slate-300 bg-white px-2.5 py-1.5" />
                    </div>
                    <input type="text" value={editWhDraft.supportedProducts} onChange={(e) => setEditWhDraft((d) => ({ ...d, supportedProducts: e.target.value }))} placeholder="Supported Products" className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5" />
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
                            const up = await apiUpload(f, 'WAREHOUSE_IMAGE');
                            setEditWhDraft((d) => ({ ...d, imageUrl: up.url }));
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        disabled={!editWhDraft.facilityName.trim() || !editWhDraft.location.trim() || !Number(editWhDraft.totalCapacityTons) || Number(editWhDraft.totalCapacityTons) <= 0 || !Number(editWhDraft.feePerTonMonthEtb) || Number(editWhDraft.feePerTonMonthEtb) <= 0}
                        onClick={async () => {
                          if (!editWhDraft.facilityName.trim() || !editWhDraft.location.trim() || Number(editWhDraft.totalCapacityTons) <= 0 || Number(editWhDraft.feePerTonMonthEtb) <= 0) return;
                          setFeedback(null);
                          try {
                            await apiRequest(`/warehouses/${w.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({
                                facilityName: editWhDraft.facilityName.trim(),
                                location: editWhDraft.location.trim(),
                                totalCapacityTons: Number(editWhDraft.totalCapacityTons),
                                feePerTonMonthEtb: Number(editWhDraft.feePerTonMonthEtb),
                                supportedProducts: editWhDraft.supportedProducts,
                                ...(editWhDraft.imageUrl ? { imageUrl: editWhDraft.imageUrl } : {}),
                              }),
                            });
                            setEditingWhId(null);
                            setFeedback({ type: 'ok', text: t.common.save });
                            await loadAll();
                          } catch (err) {
                            setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                          }
                        }}
                        className="rounded bg-brand-700 px-3 py-1 font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {t.common.save}
                      </button>
                      <button type="button" onClick={() => setEditingWhId(null)} className="rounded border border-slate-300 px-2.5 py-1 font-semibold">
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
          </>
        )}

        {activeTab === 'requests' && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">{t.services.myBookings}</h2>
          {bookings.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">{t.common.noData}</div>
          ) : (
            <div className="space-y-3">
              {bookings.map((b) => {
                const payHref = resolveAssetUrl(b.receipt_url);
                return (
                <div key={b.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-slate-900">
                      {b.facility_name} — {b.product_name} ({b.quantity_tons} t · {b.months_count}m)
                    </p>
                    <p className="text-xs text-slate-600">
                      {b.requester_name} · {Number(b.estimated_fee_etb).toLocaleString()} {t.common.etb}
                    </p>
                    {payHref && (
                      <div className="mt-1">
                        <AuthorizedAsset url={b.receipt_url} label={`${t.portals.uploadReceiptBtn} (${b.payment_ref || ''})`} compact />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={b.status} />
                    {b.payment_status && <StatusBadge status={b.payment_status} />}
                    {b.payment_status === 'SUBMITTED' && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await apiRequest(`/warehouses/bookings/${b.id}/payment/verify`, { method: 'PATCH', body: JSON.stringify({ status: 'VERIFIED' }) });
                              setFeedback({ type: 'ok', text: t.portals.confirmPaymentReceivedBtn });
                              await loadAll();
                            } catch (err) {
                              setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                            }
                          }}
                          className="rounded-lg bg-emerald-700 px-3 py-1 text-xs font-bold text-white"
                        >
                          {t.portals.confirmPaymentReceivedBtn}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await apiRequest(`/warehouses/bookings/${b.id}/payment/verify`, { method: 'PATCH', body: JSON.stringify({ status: 'REJECTED' }) });
                              setFeedback({ type: 'ok', text: t.portals.rejectPaymentBtn });
                              await loadAll();
                            } catch (err) {
                              setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                            }
                          }}
                          className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white"
                        >
                          {t.portals.rejectPaymentBtn}
                        </button>
                      </div>
                    )}
                    {b.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleBookingStatus(b.id, 'APPROVED')}
                          className="rounded-lg bg-brand-600 px-3 py-1 text-xs font-bold text-white"
                        >
                          {t.offers.accept}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBookingStatus(b.id, 'REJECTED')}
                          className="rounded-lg border border-rose-200 px-3 py-1 text-xs font-semibold text-rose-700"
                        >
                          {t.offers.reject}
                        </button>
                      </>
                    )}
                    {b.status === 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => handleBookingStatus(b.id, 'STORED')}
                        className="rounded-lg bg-emerald-700 px-3 py-1 text-xs font-bold text-white"
                      >
                        STORED
                      </button>
                    )}
                    {['APPROVED', 'STORED'].includes(b.status) && (
                      <button
                        type="button"
                        onClick={() => handleBookingStatus(b.id, 'RELEASED')}
                        className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700"
                      >
                        {t.portals.releaseLotBtn}
                      </button>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </section>
        )}

        {activeTab === 'stored' && (
        <section className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-slate-900">{t.portals.storedLotsTitle}</h2>
          {warehouses.length > 0 && (
            <form onSubmit={handleAddLot} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <select
                value={lotForm.warehouseId}
                onChange={(e) => setLotForm((p) => ({ ...p, warehouseId: e.target.value }))}
                className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.facility_name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={lotForm.depositorName}
                onChange={(e) => setLotForm((p) => ({ ...p, depositorName: e.target.value }))}
                placeholder="Depositor / Cooperative"
                className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={lotForm.productName}
                onChange={(e) => setLotForm((p) => ({ ...p, productName: e.target.value }))}
                placeholder="White Teff"
                className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="number"
                min="0.1"
                step="0.1"
                required
                value={lotForm.quantityTons}
                onChange={(e) => setLotForm((p) => ({ ...p, quantityTons: e.target.value }))}
                placeholder="Tons"
                className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={lotForm.conditionNotes}
                onChange={(e) => setLotForm((p) => ({ ...p, conditionNotes: e.target.value }))}
                placeholder={t.offers.notePlaceholder}
                className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <button type="submit" className="rounded-lg bg-brand-600 px-3 py-2 text-xs font-bold text-white hover:bg-brand-700">
                {t.portals.addLotBtn}
              </button>
            </form>
          )}

          {lots.length === 0 ? (
            <p className="text-sm text-slate-500">{t.common.noData}</p>
          ) : (
            <div className="space-y-2.5">
              {lots.map((l) => (
                <div key={l.id} className="rounded-lg border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">
                      [{l.batch_code}] {l.product_name} · {l.quantity_tons} t
                    </p>
                    <p className="text-slate-600">
                      {l.facility_name} · {l.depositor_name} · {l.condition_notes}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={l.status} />
                    {l.status === 'STORED' && (
                      <button
                        type="button"
                        onClick={() => handleLotStatus(l.id, 'INSPECTED')}
                        className="rounded-lg border border-emerald-200 px-2.5 py-1 font-semibold text-emerald-800"
                      >
                        {t.portals.inspectLotBtn}
                      </button>
                    )}
                    {l.status !== 'RELEASED' && (
                      <button
                        type="button"
                        onClick={() => handleLotStatus(l.id, 'RELEASED')}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold text-slate-700"
                      >
                        {t.portals.releaseLotBtn}
                      </button>
                    )}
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

export default function WarehousePortalPage() {
  return (
    <Suspense fallback={null}>
      <WarehousePortalContent />
    </Suspense>
  );
}
