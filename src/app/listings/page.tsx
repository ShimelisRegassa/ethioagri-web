'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Archive, CheckCircle2, Edit3, PauseCircle, Plus, Upload } from 'lucide-react';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest, apiUpload, resolveAssetUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { WorkspaceGuard } from '@/components/WorkspaceGuard';
import { StatusBadge } from '@/components/StatusBadge';

interface CategoryRow {
  id: string;
  code: string;
  name: string;
}

interface MyListingRow {
  id: string;
  product_name: string;
  category_code: string;
  crop_code: string | null;
  quantity: string;
  available_quantity: string;
  unit: string;
  price_per_unit: string;
  location: string;
  status: string;
  moderation_status: string;
  pending_offers: number;
}

const CROPS = ['TEFF', 'MAIZE', 'WHEAT', 'SORGHUM', 'COFFEE', 'HARICOT_BEAN', 'SESAME', 'POTATO', 'ONION', 'TOMATO'];

export default function MyListingsPage() {
  const { t, tr, trError } = useI18n();
  const { user } = useAuth();
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [listings, setListings] = useState<MyListingRow[]>([]);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ pricePerUnit: '', quantity: '', description: '' });
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [form, setForm] = useState({
    productName: '',
    categoryId: '',
    cropCode: 'TEFF',
    description: '',
    quantity: '10',
    unit: 'quintal',
    pricePerUnit: '7500',
    location: 'Oromia / East Shewa',
    status: 'ACTIVE',
  });

  const load = useCallback(async () => {
    if (!user) return;
    const [cats, my] = await Promise.all([
      apiRequest<CategoryRow[]>('/categories'),
      apiRequest<MyListingRow[]>('/listings/my'),
    ]);
    setCategories(cats);
    if (cats.length > 0) setForm((p) => ({ ...p, categoryId: p.categoryId || cats[0].id }));
    setListings(my);
  }, [user]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/listings', {
        method: 'POST',
        body: JSON.stringify({
          productName: form.productName,
          categoryId: form.categoryId,
          cropCode: form.cropCode || null,
          description: form.description,
          quantity: Number(form.quantity),
          unit: form.unit,
          pricePerUnit: Number(form.pricePerUnit),
          location: form.location,
          status: form.status,
          images: photoUrls,
        }),
      });
      setForm((p) => ({ ...p, productName: '', description: '' }));
      setPhotoUrls([]);
      setFeedback({ type: 'ok', text: t.marketplace.listingSaved });
      await load();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleArchive = async (id: string) => {
    setFeedback(null);
    try {
      await apiRequest(`/listings/${id}`, { method: 'DELETE' });
      setFeedback({ type: 'ok', text: t.marketplace.listingArchived });
      await load();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleSetStatus = async (id: string, status: string) => {
    setFeedback(null);
    try {
      await apiRequest(`/listings/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setFeedback({ type: 'ok', text: t.marketplace.listingSaved });
      await load();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleSaveEdit = async (e: React.FormEvent, id: string) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest(`/listings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          pricePerUnit: Number(editForm.pricePerUnit),
          quantity: Number(editForm.quantity),
          description: editForm.description,
        }),
      });
      setEditingId(null);
      setFeedback({ type: 'ok', text: t.marketplace.listingSaved });
      await load();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  return (
    <WorkspaceGuard allowedRoles={['FARMER', 'COOPERATIVE_MANAGER']}>
      <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">{t.marketplace.myListingsTitle}</h1>

      {feedback && (
        <div className={`sticky top-20 z-30 rounded-xl border p-3 text-sm font-medium shadow-md ${feedback.type === 'ok' ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={handleCreate} className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Plus className="h-5 w-5 text-brand-700" />
            <span>{t.marketplace.createListingTitle}</span>
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-600">{t.marketplace.productName}</label>
            <input
              type="text"
              required
              value={form.productName}
              onChange={(e) => setForm({ ...form, productName: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="flex flex-col justify-between">
              <label className="block text-xs font-semibold text-slate-600">{t.marketplace.category}</label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="mt-1 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {tr(t.categories as Record<string, string>, c.code, c.name)}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col justify-between">
              <label className="block text-xs font-semibold text-slate-600">{t.marketplace.cropOptional}</label>
              <select
                value={form.cropCode}
                onChange={(e) => setForm({ ...form, cropCode: e.target.value })}
                className="mt-1 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
              >
                <option value="">—</option>
                {CROPS.map((c) => (
                  <option key={c} value={c}>
                    {tr(t.crops as Record<string, string>, c)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="flex flex-col justify-between">
              <label className="block text-xs font-semibold text-slate-600">{t.marketplace.quantity}</label>
              <input
                type="number"
                step="0.01"
                min="0.1"
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="mt-1 w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
              />
            </div>
            <div className="flex flex-col justify-between">
              <label className="block text-xs font-semibold text-slate-600">{t.marketplace.unit}</label>
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="mt-1 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm"
              >
                {(['kg', 'quintal', 'ton', 'piece', 'liter'] as const).map((u) => (
                  <option key={u} value={u}>
                    {tr(t.units as Record<string, string>, u)}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col justify-between">
              <label className="block text-xs font-semibold text-slate-600">{t.marketplace.pricePerUnit}</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={form.pricePerUnit}
                onChange={(e) => setForm({ ...form, pricePerUnit: e.target.value })}
                className="mt-1 w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">{t.marketplace.locationLabel}</label>
            <input
              type="text"
              required
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">{t.marketplace.description}</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600">{t.marketplace.publishStatus}</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="ACTIVE">{t.statuses.ACTIVE}</option>
              <option value="DRAFT">{t.statuses.DRAFT}</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600">{t.marketplace.photoUploadLabel}</label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadingPhoto ? t.common.uploading : t.common.uploadFileBtn}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploadingPhoto(true);
                  setFeedback(null);
                  try {
                    const up = await apiUpload(file, 'LISTING_PHOTO');
                    setPhotoUrls((prev) => [...prev.slice(0, 4), up.url]);
                    setFeedback({ type: 'ok', text: `${t.common.fileUploaded}: ${up.stored_name}` });
                  } catch (err) {
                    setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                  } finally {
                    setUploadingPhoto(false);
                    e.target.value = '';
                  }
                }}
              />
            </label>
            {photoUrls.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {photoUrls.map((u) => (
                  <img key={u} src={resolveAssetUrl(u) || u} alt="Listing preview" className="h-12 w-12 rounded-lg object-cover border border-emerald-200" />
                ))}
              </div>
            )}
          </div>
          <button type="submit" className="w-full rounded-xl bg-brand-600 px-4 py-2 text-sm font-bold text-white hover:bg-brand-700">
            {t.marketplace.publishBtn}
          </button>
        </form>

        <div className="lg:col-span-2 space-y-3">
          {listings.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">{t.common.noData}</div>
          ) : (
            listings.map((item) => (
              <div key={item.id} className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm flex flex-wrap flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-slate-900">{item.product_name}</h3>
                    <StatusBadge status={item.status} />
                    <StatusBadge status={item.moderation_status} />
                    {Number(item.pending_offers) > 0 && (
                      <Link href="/offers" className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900 hover:bg-amber-200">
                        {item.pending_offers} {t.nav.offers}
                      </Link>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {tr(t.categories as Record<string, string>, item.category_code)} · {item.available_quantity}/{item.quantity}{' '}
                    {tr(t.units as Record<string, string>, item.unit)} ·{' '}
                    <strong>
                      {Number(item.price_per_unit).toLocaleString()} {t.common.etb}
                    </strong>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">{item.location}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(editingId === item.id ? null : item.id);
                      setEditForm({
                        pricePerUnit: String(item.price_per_unit),
                        quantity: String(item.quantity),
                        description: (item as { description?: string }).description || '',
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-brand-200 px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>{t.portals.listingEditBtn}</span>
                  </button>
                  {['DRAFT', 'PAUSED', 'UNAVAILABLE', 'SOLD', 'SOLD_OUT'].includes(item.status) && (
                    <button
                      type="button"
                      onClick={() => handleSetStatus(item.id, 'ACTIVE')}
                      className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1.5 text-xs font-bold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{t.portals.listingPublishBtn}</span>
                    </button>
                  )}
                  {['ACTIVE', 'PUBLISHED'].includes(item.status) && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSetStatus(item.id, 'PAUSED')}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900"
                      >
                        <PauseCircle className="h-3.5 w-3.5" />
                        <span>{t.portals.listingPauseBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetStatus(item.id, 'SOLD')}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-900"
                      >
                        <span>{t.portals.listingSoldBtn}</span>
                      </button>
                    </>
                  )}
                  {item.status !== 'ARCHIVED' && (
                    <button
                      type="button"
                      onClick={() => handleArchive(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      <span>{t.common.archive}</span>
                    </button>
                  )}
                </div>

                {editingId === item.id && (
                  <form onSubmit={(e) => handleSaveEdit(e, item.id)} className="mt-2 grid w-full gap-2 border-t border-slate-100 pt-2 sm:grid-cols-4">
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      placeholder={t.marketplace.pricePerUnit}
                      value={editForm.pricePerUnit}
                      onChange={(e) => setEditForm((p) => ({ ...p, pricePerUnit: e.target.value }))}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                    />
                    <input
                      type="number"
                      min="0.1"
                      step="0.01"
                      required
                      placeholder={t.marketplace.quantity}
                      value={editForm.quantity}
                      onChange={(e) => setEditForm((p) => ({ ...p, quantity: e.target.value }))}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                    />
                    <input
                      type="text"
                      placeholder={t.marketplace.description}
                      value={editForm.description}
                      onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                    />
                    <button type="submit" className="rounded-lg bg-brand-600 px-3 py-1 text-xs font-bold text-white">
                      {t.common.save}
                    </button>
                  </form>
                )}
              </div>
            ))
          )}
        </div>
      </div>
      </div>
    </WorkspaceGuard>
  );
}
