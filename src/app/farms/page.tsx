'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CloudSun, Droplets, Plus, Sprout, Trash2 } from 'lucide-react';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { WorkspaceGuard } from '@/components/WorkspaceGuard';
import { StatusBadge } from '@/components/StatusBadge';

interface FarmerProfile {
  full_name: string;
  experience_years: number;
  region: string;
  zone: string;
  woreda: string;
  kebele: string;
}

interface FarmRow {
  id: string;
  farm_name: string;
  location: string;
  land_size_hectares: string;
  soil_type: string;
  irrigation_available: boolean;
  crop_count: number;
}

interface CropCatalogRow {
  id: string;
  code: string;
  name: string;
}

interface FarmCropRow {
  id: string;
  crop_code: string;
  planting_date: string;
  expected_harvest_date: string | null;
  cultivated_area: string;
  expected_yield: string | null;
  yield_unit: string;
  status: string;
}

interface ExpenseRow {
  id: string;
  category: string;
  description: string;
  amount: string;
  expense_date: string;
}

interface LivestockRow {
  id: string;
  animal_type: string;
  breed: string;
  head_count: number;
  health_status: string;
  notes: string;
}

interface CropCalendarRow {
  cropCode: string;
  season: string;
  regions: string;
  plantingWindow: string;
  harvestWindow: string;
  fertilizerNote: string;
  source: string;
}

const REGIONS = ['Oromia', 'Amhara', 'Sidama', 'Central Ethiopia', 'South Ethiopia', 'Tigray', 'Somali', 'Afar', 'Benishangul-Gumuz', 'Gambella', 'Harari', 'Addis Ababa', 'Dire Dawa'];
const SOIL_TYPES = ['VERTISOL', 'CLAY_LOAM', 'SANDY_LOAM', 'NITISOL', 'LOAM'];

export default function FarmsPage() {
  const { t, tr, trError } = useI18n();
  const { user } = useAuth();

  const [profile, setProfile] = useState<FarmerProfile>({
    full_name: '',
    experience_years: 0,
    region: 'Oromia',
    zone: '',
    woreda: '',
    kebele: '',
  });
  const [farms, setFarms] = useState<FarmRow[]>([]);
  const [cropsCatalog, setCropsCatalog] = useState<CropCatalogRow[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState<string | null>(null);
  const [farmCrops, setFarmCrops] = useState<FarmCropRow[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [livestock, setLivestock] = useState<LivestockRow[]>([]);
  const [calendar, setCalendar] = useState<CropCalendarRow[]>([]);
  const [regionsList, setRegionsList] = useState<string[]>(REGIONS);
  const [weatherData, setWeatherData] = useState<{
    forecasts: { id: string; region: string; condition_code: string; temp_min: string; temp_max: string; rainfall_mm: string; humidity_pct: number; advisory_code: string; forecast_date: string }[];
    alerts: { id: string; region: string; severity: string }[];
  }>({ forecasts: [], alerts: [] });
  const [livestockForm, setLivestockForm] = useState({
    animalType: 'CATTLE',
    breed: '',
    headCount: '2',
    healthStatus: 'HEALTHY',
    notes: '',
  });

  const [farmForm, setFarmForm] = useState({
    farmName: '',
    location: '',
    landSizeHectares: '1.5',
    soilType: 'VERTISOL',
    irrigationAvailable: false,
  });
  const [editingFarmId, setEditingFarmId] = useState<string | null>(null);
  const [editFarmDraft, setEditFarmDraft] = useState({ farmName: '', location: '', landSizeHectares: '', soilType: 'VERTISOL', irrigationAvailable: false });
  const [cropForm, setCropForm] = useState({
    cropId: '',
    plantingDate: new Date().toISOString().slice(0, 10),
    expectedHarvestDate: '',
    cultivatedArea: '1.0',
    expectedYield: '',
    yieldUnit: 'quintal',
  });
  const [expenseForm, setExpenseForm] = useState({
    category: 'SEEDS',
    description: '',
    amount: '',
    expenseDate: new Date().toISOString().slice(0, 10),
  });

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [loadingData, setLoadingData] = useState(true);

  const loadFarmDetails = useCallback(async (farmId: string) => {
    setSelectedFarmId(farmId);
    const [fc, ex] = await Promise.all([
      apiRequest<FarmCropRow[]>(`/farms/${farmId}/crops`).catch(() => []),
      apiRequest<ExpenseRow[]>(`/farms/${farmId}/expenses`).catch(() => []),
    ]);
    setFarmCrops(fc);
    setExpenses(ex);
  }, []);

  const loadAll = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      const [p, f, c, ls, cal, locs, wRes] = await Promise.all([
        apiRequest<FarmerProfile>('/farmers/profile'),
        apiRequest<FarmRow[]>('/farms'),
        apiRequest<CropCatalogRow[]>('/crops'),
        apiRequest<LivestockRow[]>('/livestock').catch(() => []),
        apiRequest<CropCalendarRow[]>('/crops/calendar').catch(() => []),
        apiRequest<{ name_en: string }[]>('/locations?level=REGION').catch(() => []),
        apiRequest<{ forecasts: typeof weatherData.forecasts; alerts: typeof weatherData.alerts }>('/weather/forecast').catch(() => ({ forecasts: [], alerts: [] })),
      ]);
      setLivestock(ls);
      setCalendar(cal);
      if (locs.length > 0) setRegionsList(locs.map((r) => r.name_en));
      setWeatherData(wRes);
      setProfile({
        full_name: p.full_name || '',
        experience_years: p.experience_years || 0,
        region: p.region || 'Oromia',
        zone: p.zone || '',
        woreda: p.woreda || '',
        kebele: p.kebele || '',
      });
      setFarms(f);
      setCropsCatalog(c);
      if (c.length > 0) setCropForm((prev) => ({ ...prev, cropId: prev.cropId || c[0].id }));
      if (f.length > 0 && !selectedFarmId) {
        await loadFarmDetails(f[0].id);
      }
    } finally {
      setLoadingData(false);
    }
  }, [user, loadFarmDetails, selectedFarmId]);

  useEffect(() => {
    loadAll().catch(() => {});
  }, [loadAll]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/farmers/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: profile.full_name,
          experienceYears: Number(profile.experience_years),
          region: profile.region,
          zone: profile.zone,
          woreda: profile.woreda,
          kebele: profile.kebele,
        }),
      });
      setFeedback({ type: 'ok', text: t.farms.profileSaved });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleCreateFarm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const created = await apiRequest<FarmRow>('/farms', {
        method: 'POST',
        body: JSON.stringify({
          farmName: farmForm.farmName,
          location: farmForm.location,
          landSizeHectares: Number(farmForm.landSizeHectares),
          soilType: farmForm.soilType,
          irrigationAvailable: farmForm.irrigationAvailable,
        }),
      });
      setFarmForm({ farmName: '', location: '', landSizeHectares: '1.5', soilType: 'VERTISOL', irrigationAvailable: false });
      setFeedback({ type: 'ok', text: t.farms.farmCreated });
      await loadAll();
      await loadFarmDetails(created.id);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleArchiveFarm = async (id: string) => {
    setFeedback(null);
    try {
      await apiRequest(`/farms/${id}`, { method: 'DELETE' });
      if (selectedFarmId === id) setSelectedFarmId(null);
      setFeedback({ type: 'ok', text: t.common.archive });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleAddCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFarmId) return;
    try {
      await apiRequest(`/farms/${selectedFarmId}/crops`, {
        method: 'POST',
        body: JSON.stringify({
          cropId: cropForm.cropId,
          plantingDate: cropForm.plantingDate,
          expectedHarvestDate: cropForm.expectedHarvestDate || null,
          cultivatedArea: Number(cropForm.cultivatedArea),
          expectedYield: cropForm.expectedYield ? Number(cropForm.expectedYield) : null,
          yieldUnit: cropForm.yieldUnit,
        }),
      });
      await loadFarmDetails(selectedFarmId);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFarmId) return;
    try {
      await apiRequest(`/farms/${selectedFarmId}/expenses`, {
        method: 'POST',
        body: JSON.stringify({
          category: expenseForm.category,
          description: expenseForm.description,
          amount: Number(expenseForm.amount),
          expenseDate: expenseForm.expenseDate,
        }),
      });
      setExpenseForm((p) => ({ ...p, description: '', amount: '' }));
      await loadFarmDetails(selectedFarmId);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleAddLivestock = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/livestock', {
        method: 'POST',
        body: JSON.stringify({
          animalType: livestockForm.animalType,
          breed: livestockForm.breed,
          headCount: Number(livestockForm.headCount),
          healthStatus: livestockForm.healthStatus,
          notes: livestockForm.notes,
        }),
      });
      setLivestockForm((p) => ({ ...p, breed: '', notes: '' }));
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const totalExpenseSum = expenses.reduce((acc, item) => acc + Number(item.amount || 0), 0);

  return (
    <WorkspaceGuard allowedRoles={['FARMER']}>
      <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t.farms.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.farms.subtitle}</p>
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

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Register New Farm */}
        <form onSubmit={handleCreateFarm} className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Plus className="h-5 w-5 text-brand-700" />
            <span>{t.farms.addFarmTitle}</span>
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-600">{t.farms.farmName}</label>
            <input
              type="text"
              required
              value={farmForm.farmName}
              onChange={(e) => setFarmForm({ ...farmForm, farmName: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">{t.farms.location}</label>
            <input
              type="text"
              required
              value={farmForm.location}
              onChange={(e) => setFarmForm({ ...farmForm, location: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col justify-between">
              <label className="block text-xs font-semibold text-slate-600">{t.farms.landSize}</label>
              <input
                type="number"
                step="0.01"
                min="0.05"
                required
                value={farmForm.landSizeHectares}
                onChange={(e) => setFarmForm({ ...farmForm, landSizeHectares: e.target.value })}
                className="mt-1 w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex flex-col justify-between">
              <label className="block text-xs font-semibold text-slate-600">{t.farms.soilType}</label>
              <select
                value={farmForm.soilType}
                onChange={(e) => setFarmForm({ ...farmForm, soilType: e.target.value })}
                className="mt-1 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {SOIL_TYPES.map((s) => (
                  <option key={s} value={s}>
                    {tr(t.soilTypes as Record<string, string>, s)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={farmForm.irrigationAvailable}
              onChange={(e) => setFarmForm({ ...farmForm, irrigationAvailable: e.target.checked })}
              className="h-4 w-4"
            />
            <span>{t.farms.irrigationAvailable}</span>
          </label>
          <button type="submit" className="w-full rounded-xl bg-brand-600 px-4 py-2 text-sm font-bold text-white hover:bg-brand-700">
            {t.farms.registerFarmBtn}
          </button>
        </form>

        {/* Farms List & Selected Farm Crops/Expenses */}
        <div className="lg:col-span-2 space-y-4">
          {loadingData ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">{t.common.loading}</div>
          ) : farms.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">{t.farms.noFarms}</div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {farms.map((f) => (
                <div
                  key={f.id}
                  onClick={() => loadFarmDetails(f.id)}
                  className={`cursor-pointer rounded-xl border p-4 shadow-sm transition ${
                    selectedFarmId === f.id ? 'border-brand-600 bg-brand-50/40' : 'border-emerald-100 bg-white hover:border-brand-400'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="flex items-center gap-1.5 font-bold text-slate-900">
                        <Sprout className="h-4 w-4 shrink-0 text-brand-700" />
                        <span className="truncate">{f.farm_name}</span>
                      </h3>
                      <p className="text-xs text-slate-600 truncate">{f.location}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (editingFarmId === f.id) {
                            setEditingFarmId(null);
                          } else {
                            setEditingFarmId(f.id);
                            setEditFarmDraft({
                              farmName: f.farm_name,
                              location: f.location,
                              landSizeHectares: String(f.land_size_hectares),
                              soilType: f.soil_type || 'VERTISOL',
                              irrigationAvailable: Boolean(f.irrigation_available),
                            });
                          }
                        }}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {t.common.edit}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleArchiveFarm(f.id);
                        }}
                        title={t.common.archive}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {editingFarmId === f.id && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-3 rounded-lg border border-emerald-200 bg-white p-2.5 space-y-2 text-xs"
                    >
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input type="text" value={editFarmDraft.farmName} onChange={(e) => setEditFarmDraft((d) => ({ ...d, farmName: e.target.value }))} placeholder={t.farms.farmName} className="w-full min-w-0 rounded border border-slate-300 px-2 py-1" />
                        <input type="text" value={editFarmDraft.location} onChange={(e) => setEditFarmDraft((d) => ({ ...d, location: e.target.value }))} placeholder={t.farms.location} className="w-full min-w-0 rounded border border-slate-300 px-2 py-1" />
                        <input type="number" min="0.1" step="0.1" value={editFarmDraft.landSizeHectares} onChange={(e) => setEditFarmDraft((d) => ({ ...d, landSizeHectares: e.target.value }))} placeholder={t.farms.landSize} className="w-full min-w-0 rounded border border-slate-300 px-2 py-1" />
                        <label className="sm:col-span-2 flex items-center gap-1.5 text-slate-700">
                          <input type="checkbox" checked={editFarmDraft.irrigationAvailable} onChange={(e) => setEditFarmDraft((d) => ({ ...d, irrigationAvailable: e.target.checked }))} />
                          <span>{t.farms.irrigationAvailable}</span>
                        </label>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/farms/${f.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({
                                farmName: editFarmDraft.farmName,
                                location: editFarmDraft.location,
                                landSizeHectares: Number(editFarmDraft.landSizeHectares),
                                soilType: editFarmDraft.soilType,
                                irrigationAvailable: editFarmDraft.irrigationAvailable,
                              }),
                            });
                            setEditingFarmId(null);
                            await loadAll();
                          }}
                          className="rounded bg-brand-700 px-2.5 py-1 font-bold text-white"
                        >
                          {t.common.save}
                        </button>
                        <button type="button" onClick={() => setEditingFarmId(null)} className="rounded border border-slate-300 px-2.5 py-1 font-semibold">
                          {t.common.cancel}
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-700">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-medium">
                      {f.land_size_hectares} {t.common.hectares}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-medium">
                      {tr(t.soilTypes as Record<string, string>, f.soil_type)}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-medium">
                      {t.farms.irrigationAvailable}: {f.irrigation_available ? t.common.yes : t.common.no}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {selectedFarmId && (
            <div className="grid gap-4 md:grid-cols-2">
              {/* Crops on Selected Farm */}
              <div className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm space-y-3">
                <h3 className="font-bold text-slate-900">{t.farms.cropsOnFarm}</h3>
                {farmCrops.map((fc) => (
                  <div key={fc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-900">{tr(t.crops as Record<string, string>, fc.crop_code)}</p>
                      <p className="text-slate-600">
                        {fc.cultivated_area} {t.common.hectares} · {fc.planting_date?.slice(0, 10)}
                      </p>
                    </div>
                    <div className="flex flex-wrap shrink-0 items-center gap-1.5">
                      <StatusBadge status={fc.status} />
                      {fc.status !== 'HARVESTED' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/farms/crops/${fc.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: fc.status === 'PLANTED' ? 'GROWING' : 'HARVESTED' }),
                            });
                            if (selectedFarmId) await loadFarmDetails(selectedFarmId);
                          }}
                          className="rounded border border-emerald-200 bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-50"
                        >
                          {fc.status === 'PLANTED' ? tr(t.statuses, 'GROWING') : tr(t.statuses, 'HARVESTED')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/farms/crops/${fc.id}`, { method: 'DELETE' });
                          if (selectedFarmId) await loadFarmDetails(selectedFarmId);
                        }}
                        className="rounded border border-rose-200 bg-white px-2 py-0.5 text-[10px] font-bold text-rose-700 hover:bg-rose-50"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}

                <form onSubmit={handleAddCrop} className="space-y-2 border-t border-slate-100 pt-3">
                  <select
                    value={cropForm.cropId}
                    onChange={(e) => setCropForm({ ...cropForm, cropId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    {cropsCatalog.map((c) => (
                      <option key={c.id} value={c.id}>
                        {tr(t.crops as Record<string, string>, c.code, c.name)}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="date"
                      required
                      value={cropForm.plantingDate}
                      onChange={(e) => setCropForm({ ...cropForm, plantingDate: e.target.value })}
                      className="w-full min-w-0 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="0.05"
                      required
                      placeholder={t.farms.cultivatedArea}
                      value={cropForm.cultivatedArea}
                      onChange={(e) => setCropForm({ ...cropForm, cultivatedArea: e.target.value })}
                      className="w-full min-w-0 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </div>
                  <button type="submit" className="w-full rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white">
                    {t.farms.addCropBtn}
                  </button>
                </form>
              </div>

              {/* Expenses on Selected Farm */}
              <div className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900">{t.farms.expensesTitle}</h3>
                  <span className="text-xs font-bold text-brand-700">
                    {totalExpenseSum.toLocaleString()} {t.common.etb}
                  </span>
                </div>
                {expenses.map((ex) => (
                  <div key={ex.id} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-900">{tr(t.inputCategories as Record<string, string>, ex.category, ex.category)}</p>
                      <p className="text-slate-500 break-words">{ex.description || ex.expense_date?.slice(0, 10)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-bold text-slate-900">{Number(ex.amount).toLocaleString()} {t.common.etb}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/farms/expenses/${ex.id}`, { method: 'DELETE' });
                          if (selectedFarmId) await loadFarmDetails(selectedFarmId);
                        }}
                        className="text-rose-600 hover:text-rose-800"
                        aria-label={t.common.archive}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                <form onSubmit={handleAddExpense} className="space-y-2 border-t border-slate-100 pt-3">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={expenseForm.category}
                      onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                      className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                    >
                      <option value="SEEDS">{t.inputCategories.SEEDS}</option>
                      <option value="FERTILIZER">{t.inputCategories.FERTILIZER}</option>
                      <option value="CROP_PROTECTION">{t.inputCategories.CROP_PROTECTION}</option>
                      <option value="TOOLS">{t.inputCategories.TOOLS}</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      required
                      placeholder={t.farms.expenseAmount}
                      value={expenseForm.amount}
                      onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                      className="w-full min-w-0 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder={t.farms.expenseDescription}
                    value={expenseForm.description}
                    onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <button type="submit" className="w-full rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white">
                    {t.farms.addExpenseBtn}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Livestock Management Section (EAP-MASTER-001 Section 7.4) */}
      <section className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-4">
        <h2 className="text-lg font-bold text-slate-900">{t.farms.livestockTitle}</h2>
        <div className="grid gap-6 lg:grid-cols-3">
          <form onSubmit={handleAddLivestock} className="space-y-3 rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col justify-between">
                <label className="block text-xs font-semibold text-slate-600">{t.farms.animalType}</label>
                <select
                  value={livestockForm.animalType}
                  onChange={(e) => setLivestockForm({ ...livestockForm, animalType: e.target.value })}
                  className="mt-1 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  {(['CATTLE', 'SHEEP', 'GOAT', 'POULTRY', 'BEEHIVES', 'EQUINE', 'OTHER'] as const).map((a) => (
                    <option key={a} value={a}>{tr(t.animalTypes as Record<string, string>, a)}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col justify-between">
                <label className="block text-xs font-semibold text-slate-600">{t.farms.headCount}</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={livestockForm.headCount}
                  onChange={(e) => setLivestockForm({ ...livestockForm, headCount: e.target.value })}
                  className="mt-1 w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder={t.farms.breed}
                value={livestockForm.breed}
                onChange={(e) => setLivestockForm({ ...livestockForm, breed: e.target.value })}
                className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <select
                value={livestockForm.healthStatus}
                onChange={(e) => setLivestockForm({ ...livestockForm, healthStatus: e.target.value })}
                className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
              >
                {(['HEALTHY', 'VACCINATED', 'NEEDS_CARE', 'UNDER_TREATMENT'] as const).map((hs) => (
                  <option key={hs} value={hs}>{tr(t.statuses as Record<string, string>, hs)}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="w-full rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white">
              {t.farms.addLivestockBtn}
            </button>
          </form>

          <div className="lg:col-span-2 grid gap-3 sm:grid-cols-2">
            {livestock.length === 0 ? (
              <p className="text-sm text-slate-500">{t.farms.noLivestock}</p>
            ) : (
              livestock.map((ls) => (
                <div key={ls.id} className="rounded-xl border border-emerald-100 bg-slate-50/70 p-4 text-xs space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-sm text-slate-900">
                      {tr(t.animalTypes as Record<string, string>, ls.animal_type)} ({ls.head_count})
                    </strong>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge status={ls.health_status} />
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/livestock/${ls.id}`, { method: 'DELETE' });
                          await loadAll();
                        }}
                        className="rounded border border-rose-200 bg-white px-2 py-0.5 text-[10px] font-bold text-rose-700 hover:bg-rose-50"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                  {ls.breed && <p className="font-medium text-brand-800">{ls.breed}</p>}
                  {ls.notes && <p className="text-slate-600">{ls.notes}</p>}
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Regional Weather Forecast & Advisories directly on Farmer Workspace */}
      <section className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <CloudSun className="h-5 w-5 text-amber-600" />
            <span>{t.portals.farmerWeatherTitle}</span>
          </h2>
          <span className="text-xs text-slate-500">{t.weatherCodes.limitationNotice}</span>
        </div>
        {weatherData.alerts.length > 0 && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
            <p className="font-bold">{t.weatherCodes.ALERT_RAIN_TITLE}</p>
            <p className="mt-0.5">{t.weatherCodes.ALERT_RAIN_BODY}</p>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {weatherData.forecasts.map((w) => (
            <div key={w.id} className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between font-bold text-slate-900">
                <span>{tr(t.regions as Record<string, string>, w.region)}</span>
                <span className="text-amber-800">{w.temp_min}°–{w.temp_max}°C</span>
              </div>
              <p className="font-semibold text-brand-700">{tr(t.weatherCodes as Record<string, string>, w.condition_code)}</p>
              <p className="flex items-center gap-1 text-slate-600">
                <Droplets className="h-3.5 w-3.5 text-brand-600" />
                <span>{w.rainfall_mm} mm · {t.services.humidity}: {w.humidity_pct}%</span>
              </p>
              <p className="text-slate-700">{tr(t.weatherCodes as Record<string, string>, w.advisory_code)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Ethiopian Crop Calendar */}
      <section className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-slate-900">{t.farms.cropCalendarTitle}</h2>
          <span className="text-xs text-slate-500">{calendar[0]?.source || ''}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-emerald-100 bg-brand-50/50 font-bold text-slate-700">
              <tr>
                <th className="px-3 py-2.5">{t.farms.cropLabel}</th>
                <th className="px-3 py-2.5">{t.farms.seasonLabel}</th>
                <th className="px-3 py-2.5">{t.auth.regionLabel}</th>
                <th className="px-3 py-2.5">{t.farms.plantingWindowLabel}</th>
                <th className="px-3 py-2.5">{t.farms.harvestWindowLabel}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {calendar.map((cal) => (
                <tr key={cal.cropCode}>
                  <td className="px-3 py-2.5 font-bold text-brand-900">{tr(t.crops as Record<string, string>, cal.cropCode)}</td>
                  <td className="px-3 py-2.5 text-slate-700">{cal.season}</td>
                  <td className="px-3 py-2.5 text-slate-600">{cal.regions}</td>
                  <td className="px-3 py-2.5 text-emerald-800 font-medium">{cal.plantingWindow}</td>
                  <td className="px-3 py-2.5 text-amber-800 font-medium">{cal.harvestWindow}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      </div>
    </WorkspaceGuard>
  );
}
