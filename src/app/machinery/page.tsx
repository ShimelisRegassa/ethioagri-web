'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2, Pencil, Tractor, Trash2, Upload, Wrench } from 'lucide-react';
import { AuthorizedAsset } from '@/components/AuthorizedAsset';
import { InlineFeedback, type InlineFeedbackState } from '@/components/InlineFeedback';
import { StatusBadge } from '@/components/StatusBadge';
import { WorkspaceGuard } from '@/components/WorkspaceGuard';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest, apiUpload, notifyNotificationsChanged, resolveAssetUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface MachineryRow {
  id: string;
  equipment_name: string;
  equipment_type: string;
  service_mode?: 'RENTAL' | 'SERVICE' | 'BOTH';
  service_type?: string;
  pricing_unit?: 'PER_DAY' | 'PER_HOUR' | 'PER_HECTARE' | 'PER_QUINTAL' | 'QUOTATION';
  operator_included?: boolean;
  fuel_responsibility?: string;
  service_areas?: string;
  specifications: string;
  location: string;
  daily_rate_etb: string;
  condition?: string;
  image_url?: string | null;
  maintenance_status?: string | null;
  maintenance_notes?: string | null;
  last_maintenance_date?: string | null;
  is_available: boolean;
}

interface MachineryBookingRow {
  id: string;
  equipment_name: string;
  requester_name: string;
  booking_mode?: 'RENTAL' | 'SERVICE';
  land_size_hectares?: string | null;
  operator_requested?: boolean;
  start_date: string;
  days_count: number;
  location: string;
  total_estimated_etb: string;
  quoted_amount_etb?: string | null;
  status: string;
  payment_status?: string;
  payment_ref?: string | null;
  receipt_url?: string | null;
}

function MachineryPortalContent() {
  const { t, tr, trError } = useI18n();
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get('tab') === 'requests' ? 'requests' : 'resources';

  const [equipment, setEquipment] = useState<MachineryRow[]>([]);
  const [bookings, setBookings] = useState<MachineryBookingRow[]>([]);
  const [maintDraft, setMaintDraft] = useState<Record<string, { status: string; notes: string; date: string }>>({});
  const [editingEqId, setEditingEqId] = useState<string | null>(null);
  const [editEqDraft, setEditEqDraft] = useState<{ equipmentName: string; dailyRateEtb: string; location: string; condition: string; specifications: string; imageUrl: string }>({
    equipmentName: '',
    dailyRateEtb: '',
    location: '',
    condition: 'GOOD',
    specifications: '',
    imageUrl: '',
  });
  const [quoteDraft, setQuoteDraft] = useState<Record<string, string>>({});
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formFeedback, setFormFeedback] = useState<InlineFeedbackState | null>(null);
  const [rowFeedback, setRowFeedback] = useState<Record<string, InlineFeedbackState | null>>({});

  const [form, setForm] = useState({
    equipmentName: '',
    equipmentType: 'TRACTOR',
    serviceMode: 'SERVICE' as 'SERVICE' | 'RENTAL' | 'BOTH',
    serviceType: 'PLOUGHING',
    pricingUnit: 'PER_HECTARE' as 'PER_DAY' | 'PER_HOUR' | 'PER_HECTARE' | 'PER_QUINTAL' | 'QUOTATION',
    operatorIncluded: true,
    fuelResponsibility: 'PROVIDER',
    serviceAreas: 'East Shewa, Adaa',
    specifications: '',
    location: 'Adama, Oromia',
    dailyRateEtb: '3800',
    imageUrl: '',
  });

  const loadAll = useCallback(async () => {
    if (!user) return;
    const [eq, bk] = await Promise.all([
      apiRequest<MachineryRow[]>('/machinery/my').catch(() => []),
      apiRequest<MachineryBookingRow[]>('/machinery/bookings').catch(() => []),
    ]);
    setEquipment(eq);
    setBookings(bk);
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormFeedback(null);
    setSaving(true);
    try {
      await apiRequest('/machinery', {
        method: 'POST',
        body: JSON.stringify({
          equipmentName: form.equipmentName,
          equipmentType: form.equipmentType,
          serviceMode: form.serviceMode,
          serviceType: form.serviceMode === 'RENTAL' ? 'EQUIPMENT_RENTAL' : form.serviceType,
          pricingUnit: form.pricingUnit,
          operatorIncluded: form.operatorIncluded,
          fuelResponsibility: form.fuelResponsibility,
          serviceAreas: form.serviceAreas,
          specifications: form.specifications,
          location: form.location,
          dailyRateEtb: Number(form.dailyRateEtb),
          imageUrl: form.imageUrl || undefined,
        }),
      });
      setForm((p) => ({ ...p, equipmentName: '', specifications: '', imageUrl: '' }));
      setFormFeedback({ type: 'ok', text: t.common.save });
      await loadAll();
    } catch (err) {
      setFormFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (m: MachineryRow) => {
    setBusyId(m.id);
    setRowFeedback((p) => ({ ...p, [m.id]: null }));
    try {
      await apiRequest(`/machinery/${m.id}`, { method: 'PATCH', body: JSON.stringify({ isAvailable: !m.is_available }) });
      await loadAll();
      setRowFeedback((p) => ({ ...p, [m.id]: { type: 'ok', text: t.common.save } }));
    } catch (err) {
      setRowFeedback((p) => ({ ...p, [m.id]: { type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError } }));
    } finally {
      setBusyId(null);
    }
  };

  const handleBooking = async (
    id: string,
    status: 'QUOTED' | 'CONFIRMED' | 'RETURNED' | 'COMPLETED' | 'REJECTED',
    quotedAmountEtb?: number,
  ) => {
    setBusyId(id);
    setRowFeedback((p) => ({ ...p, [id]: null }));
    try {
      await apiRequest(`/machinery/bookings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, ...(quotedAmountEtb ? { quotedAmountEtb } : {}) }),
      });
      await loadAll();
      setRowFeedback((p) => ({ ...p, [id]: { type: 'ok', text: status } }));
      notifyNotificationsChanged();
    } catch (err) {
      setRowFeedback((p) => ({ ...p, [id]: { type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError } }));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <WorkspaceGuard allowedRoles={['MACHINERY_PROVIDER', 'SUPER_ADMIN']}>
      <div className="space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Tractor className="h-6 w-6 text-brand-700" />
            <span>{activeTab === 'requests' ? t.nav.machineryRequests : t.nav.machineryPortal}</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.portals.machinerySubtitle}</p>
        </div>

        {activeTab === 'resources' && (
          <>
        <form onSubmit={handleAdd} className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">{t.services.equipmentName}</h2>
            <div className="flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs font-bold">
              {(['SERVICE', 'RENTAL', 'BOTH'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      serviceMode: m,
                      pricingUnit: m === 'RENTAL' ? 'PER_DAY' : 'PER_HECTARE',
                      operatorIncluded: m !== 'RENTAL',
                    }))
                  }
                  className={`rounded-md px-3 py-1 ${form.serviceMode === m ? 'bg-brand-700 text-white shadow-sm' : 'text-slate-600'}`}
                >
                  {m === 'SERVICE' ? 'Field Service' : m === 'RENTAL' ? 'Equipment Rental' : 'Service + Rental'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input type="text" required value={form.equipmentName} onChange={(e) => setForm((p) => ({ ...p, equipmentName: e.target.value }))} placeholder="Massey Ferguson 85HP" className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <select value={form.equipmentType} onChange={(e) => setForm((p) => ({ ...p, equipmentType: e.target.value }))} className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              {Object.keys(t.equipmentTypes).map((k) => (
                <option key={k} value={k}>{tr(t.equipmentTypes as Record<string, string>, k)}</option>
              ))}
            </select>
            {form.serviceMode !== 'RENTAL' && (
              <select value={form.serviceType} onChange={(e) => setForm((p) => ({ ...p, serviceType: e.target.value }))} className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="PLOUGHING">Ploughing / Land Preparation</option>
                <option value="HARROWING">Harrowing</option>
                <option value="PLANTING">Planting & Seeding</option>
                <option value="HARVESTING">Harvesting</option>
                <option value="THRESHING">Threshing</option>
                <option value="SPRAYING">Crop Spraying</option>
              </select>
            )}
            <select value={form.pricingUnit} onChange={(e) => setForm((p) => ({ ...p, pricingUnit: e.target.value as typeof form.pricingUnit }))} className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="PER_HECTARE">Per Hectare (ETB)</option>
              <option value="PER_QUINTAL">Per Quintal (ETB)</option>
              <option value="PER_DAY">Per Day (ETB)</option>
              <option value="PER_HOUR">Per Hour (ETB)</option>
              <option value="QUOTATION">Custom Quotation</option>
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input type="text" value={form.specifications} onChange={(e) => setForm((p) => ({ ...p, specifications: e.target.value }))} placeholder={t.portals.machinerySpecsLabel} className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" required value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} placeholder={t.farms.region} className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="text" value={form.serviceAreas} onChange={(e) => setForm((p) => ({ ...p, serviceAreas: e.target.value }))} placeholder="Service areas (woredas/zones)" className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            <input type="number" min="1" required value={form.dailyRateEtb} onChange={(e) => setForm((p) => ({ ...p, dailyRateEtb: e.target.value }))} placeholder={t.services.dailyRate} className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
            <label className="inline-flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={form.operatorIncluded} onChange={(e) => setForm((p) => ({ ...p, operatorIncluded: e.target.checked }))} />
              <span>Operator included</span>
            </label>
            <div className="inline-flex items-center gap-2">
              <span className="font-semibold">Fuel responsibility:</span>
              <select value={form.fuelResponsibility} onChange={(e) => setForm((p) => ({ ...p, fuelResponsibility: e.target.value }))} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs">
                <option value="PROVIDER">Included / Provider</option>
                <option value="FARMER">Farmer / Renter</option>
                <option value="SHARED">Shared</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadingPhoto ? t.common.uploading : form.imageUrl ? t.common.fileUploaded : t.portals.uploadAssetPhotoBtn}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploadingPhoto(true);
                  setFormFeedback(null);
                  try {
                    const up = await apiUpload(file, 'MACHINERY_IMAGE');
                    setForm((p) => ({ ...p, imageUrl: up.url }));
                    setFormFeedback({ type: 'ok', text: t.common.fileUploaded });
                  } catch (err) {
                    setFormFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                  } finally {
                    setUploadingPhoto(false);
                    e.target.value = '';
                  }
                }}
              />
            </label>
            {form.imageUrl && <AuthorizedAsset url={form.imageUrl} compact />}
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60">
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{t.common.save}</span>
            </button>
          </div>
          <InlineFeedback feedback={formFeedback} />
        </form>

        <div className="grid gap-4 md:grid-cols-2">
          {equipment.map((eq) => {
            const img = resolveAssetUrl(eq.image_url);
            const md = maintDraft[eq.id] || {
              status: eq.maintenance_status || 'OPERATIONAL',
              notes: eq.maintenance_notes || '',
              date: eq.last_maintenance_date ? eq.last_maintenance_date.slice(0, 10) : new Date().toISOString().slice(0, 10),
            };
            return (
              <div key={eq.id} className="flex flex-col justify-between rounded-xl border border-emerald-100 bg-white p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {img && <img src={img} alt={eq.equipment_name} className="h-16 w-20 shrink-0 rounded-lg object-cover border border-slate-200" />}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-bold text-slate-900 truncate">{eq.equipment_name}</p>
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-brand-800 border border-emerald-200">
                          {eq.service_mode === 'SERVICE' ? eq.service_type || 'SERVICE' : eq.service_mode || 'RENTAL'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        {eq.location} · {eq.pricing_unit === 'QUOTATION' ? 'Quotation' : `${Number(eq.daily_rate_etb).toLocaleString()} ETB (${eq.pricing_unit || 'PER_DAY'})`}
                        {eq.condition ? ` · ${eq.condition}` : ''}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Operator: {eq.operator_included ? 'Included' : 'Excluded'} · Fuel: {eq.fuel_responsibility || 'PROVIDER'}
                      </p>
                      {eq.specifications && <p className="mt-0.5 text-xs text-slate-500">{eq.specifications}</p>}
                    </div>
                  </div>
                  <div className="flex flex-col items-start sm:items-end gap-1.5">
                    <StatusBadge status={eq.is_available ? 'ACTIVE' : 'ARCHIVED'} />
                    {eq.maintenance_status && <StatusBadge status={eq.maintenance_status} />}
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (editingEqId === eq.id) {
                            setEditingEqId(null);
                          } else {
                            setEditingEqId(eq.id);
                            setEditEqDraft({
                              equipmentName: eq.equipment_name,
                              dailyRateEtb: eq.daily_rate_etb,
                              location: eq.location,
                              condition: eq.condition || 'GOOD',
                              specifications: eq.specifications || '',
                              imageUrl: eq.image_url || '',
                            });
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-xs font-semibold hover:bg-slate-50"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>{t.common.edit}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === eq.id}
                        onClick={async () => {
                          setBusyId(eq.id);
                          setRowFeedback((p) => ({ ...p, [eq.id]: null }));
                          try {
                            await apiRequest(`/machinery/${eq.id}`, { method: 'DELETE' });
                            await loadAll();
                          } catch (err) {
                            setRowFeedback((p) => ({ ...p, [eq.id]: { type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError } }));
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded border border-rose-200 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                    <button type="button" disabled={busyId === eq.id} onClick={() => handleToggle(eq)} className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50">
                      {t.portals.toggleAvailability}
                    </button>
                  </div>
                </div>

                {editingEqId === eq.id && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 space-y-2 text-xs">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={editEqDraft.equipmentName}
                        onChange={(e) => setEditEqDraft((d) => ({ ...d, equipmentName: e.target.value }))}
                        placeholder="Equipment Name"
                        className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                      />
                      <input
                        type="number"
                        min="1"
                        value={editEqDraft.dailyRateEtb}
                        onChange={(e) => setEditEqDraft((d) => ({ ...d, dailyRateEtb: e.target.value }))}
                        placeholder="Rate ETB"
                        className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                      />
                      <input
                        type="text"
                        value={editEqDraft.location}
                        onChange={(e) => setEditEqDraft((d) => ({ ...d, location: e.target.value }))}
                        placeholder="Location"
                        className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                      />
                      <select
                        value={editEqDraft.condition}
                        onChange={(e) => setEditEqDraft((d) => ({ ...d, condition: e.target.value }))}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1.5"
                      >
                        <option value="NEW">Condition: NEW</option>
                        <option value="GOOD">Condition: GOOD</option>
                        <option value="FAIR">Condition: FAIR</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={editEqDraft.specifications}
                      onChange={(e) => setEditEqDraft((d) => ({ ...d, specifications: e.target.value }))}
                      placeholder="Specifications"
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5"
                    />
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
                            const up = await apiUpload(f, 'MACHINERY_IMAGE');
                            setEditEqDraft((d) => ({ ...d, imageUrl: up.url }));
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        disabled={busyId === eq.id}
                        onClick={async () => {
                          setBusyId(eq.id);
                          try {
                            await apiRequest(`/machinery/${eq.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({
                                equipmentName: editEqDraft.equipmentName,
                                dailyRateEtb: Number(editEqDraft.dailyRateEtb),
                                location: editEqDraft.location,
                                condition: editEqDraft.condition,
                                specifications: editEqDraft.specifications,
                                ...(editEqDraft.imageUrl ? { imageUrl: editEqDraft.imageUrl } : {}),
                              }),
                            });
                            setEditingEqId(null);
                            setRowFeedback((p) => ({ ...p, [eq.id]: { type: 'ok', text: t.common.save } }));
                            await loadAll();
                          } catch (err) {
                            setRowFeedback((p) => ({ ...p, [eq.id]: { type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError } }));
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="rounded bg-brand-700 px-3 py-1 font-bold text-white"
                      >
                        {t.common.save}
                      </button>
                      <button type="button" onClick={() => setEditingEqId(null)} className="rounded border border-slate-300 px-2.5 py-1 font-semibold">
                        {t.common.cancel}
                      </button>
                    </div>
                  </div>
                )}

                {/* Equipment Maintenance & Inspection Section */}
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2 text-xs">
                  <p className="flex items-center gap-1.5 font-bold text-slate-800">
                    <Wrench className="h-3.5 w-3.5 text-brand-700" />
                    <span>{t.portals.machineryMaintenanceTitle}</span>
                  </p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <select
                      value={md.status}
                      onChange={(e) => setMaintDraft((p) => ({ ...p, [eq.id]: { ...md, status: e.target.value } }))}
                      className="rounded border border-slate-300 bg-white px-2 py-1"
                    >
                      <option value="OPERATIONAL">OPERATIONAL</option>
                      <option value="MAINTENANCE">MAINTENANCE</option>
                      <option value="REPAIR">REPAIR</option>
                    </select>
                    <input
                      type="date"
                      value={md.date}
                      onChange={(e) => setMaintDraft((p) => ({ ...p, [eq.id]: { ...md, date: e.target.value } }))}
                      className="rounded border border-slate-300 bg-white px-2 py-1"
                    />
                    <button
                      type="button"
                      disabled={busyId === eq.id}
                      onClick={async () => {
                        setBusyId(eq.id);
                        setRowFeedback((p) => ({ ...p, [eq.id]: null }));
                        try {
                          await apiRequest(`/machinery/${eq.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({
                              maintenanceStatus: md.status,
                              maintenanceNotes: md.notes,
                              lastMaintenanceDate: md.date,
                            }),
                          });
                          setRowFeedback((p) => ({ ...p, [eq.id]: { type: 'ok', text: t.portals.updateMaintenanceBtn } }));
                          await loadAll();
                        } catch (err) {
                          setRowFeedback((p) => ({ ...p, [eq.id]: { type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError } }));
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="rounded bg-brand-700 px-2.5 py-1 font-bold text-white disabled:opacity-60"
                    >
                      {t.portals.updateMaintenanceBtn}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={md.notes}
                    onChange={(e) => setMaintDraft((p) => ({ ...p, [eq.id]: { ...md, notes: e.target.value } }))}
                    placeholder={t.portals.maintenanceNotesLabel}
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                  />
                  <InlineFeedback feedback={rowFeedback[eq.id]} />
                </div>
              </div>
            );
          })}
        </div>
          </>
        )}

        {activeTab === 'requests' && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">{t.services.myBookings}</h2>
          {bookings.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">{t.common.noData}</div>
          ) : (
            <div className="space-y-3">
              {bookings.map((b) => (
                <div key={b.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900">
                        {b.equipment_name} · {b.booking_mode || 'RENTAL'} {b.land_size_hectares ? `(${b.land_size_hectares} ha)` : `· ${b.days_count}d`}
                      </p>
                      <p className="text-xs text-slate-600">
                        {b.requester_name} · {b.location} · {b.start_date?.slice(0, 10)} · {Number(b.total_estimated_etb).toLocaleString()} {t.common.etb}
                      </p>
                      {b.receipt_url && (
                        <div className="mt-2">
                          <AuthorizedAsset url={b.receipt_url} label={b.payment_ref || t.portals.uploadReceiptBtn} compact />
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
                            disabled={busyId === b.id}
                            onClick={async () => {
                              setBusyId(b.id);
                              setRowFeedback((p) => ({ ...p, [b.id]: null }));
                              try {
                                await apiRequest(`/machinery/bookings/${b.id}/payment/verify`, { method: 'PATCH', body: JSON.stringify({ status: 'VERIFIED' }) });
                                setRowFeedback((p) => ({ ...p, [b.id]: { type: 'ok', text: t.portals.confirmPaymentReceivedBtn } }));
                                await loadAll();
                                notifyNotificationsChanged();
                              } catch (err) {
                                setRowFeedback((p) => ({ ...p, [b.id]: { type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError } }));
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="rounded-lg bg-emerald-700 px-3 py-1 text-xs font-bold text-white disabled:opacity-60"
                          >
                            {t.portals.confirmPaymentReceivedBtn}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={async () => {
                              setBusyId(b.id);
                              setRowFeedback((p) => ({ ...p, [b.id]: null }));
                              try {
                                await apiRequest(`/machinery/bookings/${b.id}/payment/verify`, { method: 'PATCH', body: JSON.stringify({ status: 'REJECTED' }) });
                                setRowFeedback((p) => ({ ...p, [b.id]: { type: 'ok', text: t.portals.rejectPaymentBtn } }));
                                await loadAll();
                                notifyNotificationsChanged();
                              } catch (err) {
                                setRowFeedback((p) => ({ ...p, [b.id]: { type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError } }));
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white disabled:opacity-60"
                          >
                            {t.portals.rejectPaymentBtn}
                          </button>
                        </div>
                      )}
                      {(b.status === 'PENDING' || b.status === 'REQUESTED' || b.status === 'QUOTED') && (
                        <>
                          {Number(b.total_estimated_etb) === 0 && (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min="1"
                                placeholder="Quote ETB"
                                value={quoteDraft[b.id] || ''}
                                onChange={(e) => setQuoteDraft((p) => ({ ...p, [b.id]: e.target.value }))}
                                className="w-24 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                              />
                              <button
                                type="button"
                                disabled={busyId === b.id}
                                onClick={() => {
                                  const q = Number(quoteDraft[b.id]);
                                  if (!(q > 0)) {
                                    setRowFeedback((p) => ({ ...p, [b.id]: { type: 'err', text: 'Enter valid quotation amount' } }));
                                    return;
                                  }
                                  handleBooking(b.id, 'QUOTED', q);
                                }}
                                className="rounded-lg bg-sky-700 px-2.5 py-1 text-xs font-bold text-white"
                              >
                                Quote
                              </button>
                            </div>
                          )}
                          <button type="button" disabled={busyId === b.id} onClick={() => handleBooking(b.id, 'CONFIRMED')} className="rounded-lg bg-brand-600 px-3 py-1 text-xs font-bold text-white">{t.offers.accept}</button>
                          <button type="button" disabled={busyId === b.id} onClick={() => handleBooking(b.id, 'REJECTED')} className="rounded-lg border border-rose-200 px-3 py-1 text-xs font-semibold text-rose-700">{t.offers.reject}</button>
                        </>
                      )}
                      {(b.status === 'CONFIRMED' || b.status === 'RETURNED') && (
                        <div className="flex flex-wrap gap-1.5">
                          {b.status === 'CONFIRMED' && (
                            <button type="button" disabled={busyId === b.id} onClick={() => handleBooking(b.id, 'RETURNED')} className="rounded-lg bg-sky-700 px-3 py-1 text-xs font-bold text-white">
                              Mark Returned
                            </button>
                          )}
                          <button type="button" disabled={busyId === b.id} onClick={() => handleBooking(b.id, 'COMPLETED')} className="rounded-lg bg-emerald-700 px-3 py-1 text-xs font-bold text-white">{tr(t.statuses, 'COMPLETED')}</button>
                        </div>
                      )}
                    </div>
                  </div>
                  <InlineFeedback feedback={rowFeedback[b.id]} />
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

export default function MachineryPortalPage() {
  return (
    <Suspense fallback={null}>
      <MachineryPortalContent />
    </Suspense>
  );
}
