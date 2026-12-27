'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Briefcase, Package, Store, Truck, Warehouse } from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { WorkspaceGuard } from '@/components/WorkspaceGuard';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface CoopData {
  profile: {
    id: string;
    cooperative_name: string;
    location: string;
    representative_name: string;
    registration_number: string;
    verification_status: string;
  } | null;
  members: {
    id: string;
    member_name: string;
    phone_number: string;
    woreda: string;
    farm_size_hectares: string;
    primary_crop: string;
    membership_status: string;
  }[];
  aggregations: {
    id: string;
    crop_code: string;
    total_quintals: string;
    target_price_etb: string;
    collection_location: string;
    status: string;
  }[];
}

export default function CooperativePortalPage() {
  const { t, tr, trError } = useI18n();
  const { user } = useAuth();

  const [coop, setCoop] = useState<CoopData | null>(null);
  const [categories, setCategories] = useState<{ id: string; code: string; name: string }[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [profileForm, setProfileForm] = useState({
    cooperativeName: '',
    location: '',
    representativeName: '',
    registrationNumber: '',
  });
  const [memberForm, setMemberForm] = useState({
    memberName: '',
    phoneNumber: '',
    woreda: '',
    farmSizeHectares: '2',
    primaryCrop: 'TEFF',
  });
  const [lotForm, setLotForm] = useState({
    cropCode: 'TEFF',
    totalQuintals: '100',
    targetPriceEtb: '7800',
    collectionLocation: '',
  });

  const loadAll = useCallback(async () => {
    if (!user) return;
    const [data, cats] = await Promise.all([
      apiRequest<CoopData>('/cooperatives/my').catch(() => null),
      apiRequest<{ id: string; code: string; name: string }[]>('/categories').catch(() => []),
    ]);
    setCategories(cats);
    if (data) {
      setCoop(data);
      if (data.profile) {
        setProfileForm({
          cooperativeName: data.profile.cooperative_name || '',
          location: data.profile.location || '',
          representativeName: data.profile.representative_name || '',
          registrationNumber: data.profile.registration_number || '',
        });
      }
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/cooperatives/my', { method: 'PATCH', body: JSON.stringify(profileForm) });
      setFeedback({ type: 'ok', text: t.common.save });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/cooperatives/my/members', {
        method: 'POST',
        body: JSON.stringify({ ...memberForm, farmSizeHectares: Number(memberForm.farmSizeHectares) }),
      });
      setMemberForm({ memberName: '', phoneNumber: '', woreda: '', farmSizeHectares: '2', primaryCrop: 'TEFF' });
      setFeedback({ type: 'ok', text: t.services.addCoopMemberBtn });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleToggleMember = async (id: string, current: string) => {
    setFeedback(null);
    try {
      const next = current === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      await apiRequest(`/cooperatives/my/members/${id}`, { method: 'PATCH', body: JSON.stringify({ membershipStatus: next }) });
      setFeedback({ type: 'ok', text: t.common.save });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleCreateLot = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/cooperatives/my/aggregations', {
        method: 'POST',
        body: JSON.stringify({
          cropCode: lotForm.cropCode,
          totalQuintals: Number(lotForm.totalQuintals),
          targetPriceEtb: Number(lotForm.targetPriceEtb),
          collectionLocation: lotForm.collectionLocation,
        }),
      });
      setLotForm((p) => ({ ...p, collectionLocation: '' }));
      setFeedback({ type: 'ok', text: t.services.publishBulkLotBtn });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleUpdateLotStatus = async (id: string, status: 'COLLECTING' | 'READY_FOR_BULK_SALE' | 'SOLD' | 'CLOSED') => {
    setFeedback(null);
    try {
      await apiRequest(`/cooperatives/my/aggregations/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setFeedback({ type: 'ok', text: t.common.save });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handlePublishToMarketplace = async (lot: CoopData['aggregations'][number]) => {
    setFeedback(null);
    try {
      const codeUpper = (lot.crop_code || 'TEFF').toUpperCase();
      const targetCatCode =
        codeUpper === 'COFFEE'
          ? 'COFFEE'
          : codeUpper.includes('BEAN')
            ? 'PULSES'
            : ['ONION', 'TOMATO', 'POTATO'].includes(codeUpper)
              ? 'VEGETABLES'
              : codeUpper === 'SESAME'
                ? 'OILSEEDS'
                : 'CEREALS';
      const cat = categories.find((c) => c.code === targetCatCode) || categories[0];
      if (!cat) {
        setFeedback({ type: 'err', text: t.common.networkError });
        return;
      }
      await apiRequest('/listings', {
        method: 'POST',
        body: JSON.stringify({
          categoryId: cat.id,
          cropCode: codeUpper,
          productName: `${coop?.profile?.cooperative_name || 'Cooperative'} — ${lot.crop_code} Bulk Lot`,
          description: `Cooperative aggregated harvest lot from ${lot.collection_location}.`,
          quantity: Number(lot.total_quintals),
          unit: 'quintal',
          pricePerUnit: Number(lot.target_price_etb),
          location: lot.collection_location || coop?.profile?.location || 'Oromia',
          status: 'ACTIVE',
        }),
      });
      if (lot.status === 'COLLECTING') {
        await apiRequest(`/cooperatives/my/aggregations/${lot.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'READY_FOR_BULK_SALE' }),
        });
      }
      setFeedback({ type: 'ok', text: t.services.publishBulkLotBtn });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  return (
    <WorkspaceGuard allowedRoles={['COOPERATIVE_MANAGER', 'SUPER_ADMIN']}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
              <Briefcase className="h-6 w-6 text-brand-700" />
              <span>{t.portals.cooperativeTitle}</span>
            </h1>
            <p className="mt-1 text-sm text-slate-600">{t.portals.cooperativeSubtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/services?tab=inputs" className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-brand-800 hover:bg-emerald-50">
              <Package className="h-3.5 w-3.5" /> {t.nav.orderInputs}
            </Link>
            <Link href="/services?tab=warehouses" className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-brand-800 hover:bg-emerald-50">
              <Warehouse className="h-3.5 w-3.5" /> {t.nav.bookWarehouse}
            </Link>
            <Link href="/services?tab=transport" className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-brand-800 hover:bg-emerald-50">
              <Truck className="h-3.5 w-3.5" /> {t.services.tabTransport}
            </Link>
            <Link href="/listings" className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-brand-800 hover:bg-emerald-50">
              <Package className="h-3.5 w-3.5" /> {t.nav.myListings}
            </Link>
            <Link href="/orders" className="inline-flex items-center gap-1 rounded-lg bg-brand-700 px-3 py-2 text-xs font-bold text-white hover:bg-brand-800">
              <Store className="h-3.5 w-3.5" /> {t.nav.orders}
            </Link>
          </div>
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

        {/* Member Management & Bulk Lots */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900">{t.services.coopMembersLabel}</h2>
            <form onSubmit={handleAddMember} className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                value={memberForm.memberName}
                onChange={(e) => setMemberForm((p) => ({ ...p, memberName: e.target.value }))}
                placeholder={t.auth.fullNameLabel}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={memberForm.phoneNumber}
                onChange={(e) => setMemberForm((p) => ({ ...p, phoneNumber: e.target.value }))}
                placeholder="+2519..."
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={memberForm.woreda}
                onChange={(e) => setMemberForm((p) => ({ ...p, woreda: e.target.value }))}
                placeholder={t.farms.woreda}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.5"
                  value={memberForm.farmSizeHectares}
                  onChange={(e) => setMemberForm((p) => ({ ...p, farmSizeHectares: e.target.value }))}
                  placeholder="ha"
                  className="w-20 rounded-lg border border-slate-300 px-2 py-2 text-xs"
                />
                <input
                  type="text"
                  value={memberForm.primaryCrop}
                  onChange={(e) => setMemberForm((p) => ({ ...p, primaryCrop: e.target.value }))}
                  placeholder="TEFF"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-2 text-xs"
                />
              </div>
              <button type="submit" className="sm:col-span-2 rounded-lg bg-brand-600 px-3 py-2 text-xs font-bold text-white">
                {t.services.addCoopMemberBtn}
              </button>
            </form>

            <div className="space-y-2">
              {(coop?.members || []).map((m) => (
                <div key={m.id} className="rounded-lg border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900">{m.member_name}</p>
                    <p className="text-slate-600">
                      {m.woreda || '—'} · {m.farm_size_hectares} {t.common.hectares} · {m.primary_crop}
                    </p>
                  </div>
                  <div className="flex flex-wrap shrink-0 items-center gap-2">
                    <StatusBadge status={m.membership_status} />
                    <button
                      type="button"
                      onClick={() => handleToggleMember(m.id, m.membership_status)}
                      className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold"
                    >
                      {m.membership_status === 'ACTIVE' ? t.common.archive : t.marketplace.activateBtn}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/cooperatives/my/members/${m.id}`, { method: 'DELETE' });
                        await loadAll();
                      }}
                      className="rounded border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-700"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-slate-900">{t.services.bulkLotsTitle}</h2>
            <form onSubmit={handleCreateLot} className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                value={lotForm.cropCode}
                onChange={(e) => setLotForm((p) => ({ ...p, cropCode: e.target.value }))}
                placeholder="TEFF / COFFEE"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="number"
                min="1"
                required
                value={lotForm.totalQuintals}
                onChange={(e) => setLotForm((p) => ({ ...p, totalQuintals: e.target.value }))}
                placeholder="Quintals"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="number"
                min="1"
                required
                value={lotForm.targetPriceEtb}
                onChange={(e) => setLotForm((p) => ({ ...p, targetPriceEtb: e.target.value }))}
                placeholder="Target ETB/q"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={lotForm.collectionLocation}
                onChange={(e) => setLotForm((p) => ({ ...p, collectionLocation: e.target.value }))}
                placeholder={t.farms.location}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <button type="submit" className="sm:col-span-2 rounded-lg bg-brand-600 px-3 py-2 text-xs font-bold text-white">
                {t.services.publishBulkLotBtn}
              </button>
            </form>

            <div className="space-y-2">
              {(coop?.aggregations || []).map((lot) => (
                <div key={lot.id} className="rounded-lg border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">
                      {lot.crop_code} · {lot.total_quintals} q · {Number(lot.target_price_etb).toLocaleString()} {t.common.etb}
                    </p>
                    <p className="text-slate-600">{lot.collection_location}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={lot.status} />
                    {['COLLECTING', 'READY_FOR_BULK_SALE'].includes(lot.status) && (
                      <button
                        type="button"
                        onClick={() => handlePublishToMarketplace(lot)}
                        className="rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
                      >
                        {t.nav.marketplace}
                      </button>
                    )}
                    {lot.status === 'COLLECTING' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateLotStatus(lot.id, 'READY_FOR_BULK_SALE')}
                        className="rounded bg-brand-600 px-2 py-1 text-[11px] font-bold text-white"
                      >
                        {tr(t.statuses, 'READY_FOR_BULK_SALE')}
                      </button>
                    )}
                    {lot.status === 'READY_FOR_BULK_SALE' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateLotStatus(lot.id, 'SOLD')}
                        className="rounded bg-emerald-700 px-2 py-1 text-[11px] font-bold text-white"
                      >
                        {tr(t.statuses, 'SOLD')}
                      </button>
                    )}
                    {lot.status !== 'CLOSED' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateLotStatus(lot.id, 'CLOSED')}
                        className="rounded border border-slate-300 px-2 py-1 text-[11px] font-semibold text-slate-700"
                      >
                        {tr(t.statuses, 'CLOSED')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await apiRequest(`/cooperatives/my/aggregations/${lot.id}`, { method: 'DELETE' });
                        await loadAll();
                      }}
                      className="rounded border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-700"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </WorkspaceGuard>
  );
}
