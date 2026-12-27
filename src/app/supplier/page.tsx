'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Banknote, Megaphone, Package, Plus, Truck, Upload } from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { AuthorizedAsset } from '@/components/AuthorizedAsset';
import { WorkspaceGuard } from '@/components/WorkspaceGuard';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest, apiUpload, notifyNotificationsChanged, resolveAssetUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface InputProductRow {
  id: string;
  name: string;
  category: string;
  description: string;
  price: string;
  stock_quantity: string;
  unit: string;
  is_active: boolean;
  status?: string;
  image_url: string | null;
}

interface MyAdRow {
  id: string;
  title: string;
  category: string;
  status: string;
  placement: string;
  view_count: number;
  click_count: number;
  expires_at: string;
}

interface InputOrderRow {
  id: string;
  product_name: string;
  buyer_name: string;
  quantity: string;
  unit: string;
  total_amount: string;
  delivery_location: string;
  status: string;
  payment_status: string;
  payment_reference: string | null;
  receipt_url?: string | null;
  delivery_arrangement_type?: string;
  transportation_payer?: string;
  transport_cost_etb?: string;
  delivery_status?: string;
  pickup_location?: string;
  delivery_vehicle_info?: string;
  transport_payment_status?: string;
  transport_payment_ref?: string | null;
  transport_receipt_url?: string | null;
  delivery_evidence_url?: string | null;
  selected_bank_account_id?: string | null;
  selected_bank_name?: string | null;
  selected_account_holder?: string | null;
  selected_account_number?: string | null;
  transport_service_id?: string | null;
  transport_provider_name?: string | null;
  created_at: string;
}

interface BankAccRow {
  id: string;
  bank_name: string;
  account_holder_name: string;
  masked_account_number: string;
  is_active?: boolean;
}

function SupplierPortalContent() {
  const { t, tr, trError } = useI18n();
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<'products' | 'requests'>(
    tabParam === 'requests' ? 'requests' : 'products',
  );

  useEffect(() => {
    if (tabParam === 'requests' || tabParam === 'products') {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const [products, setProducts] = useState<InputProductRow[]>([]);
  const [orders, setOrders] = useState<InputOrderRow[]>([]);
  const [myAds, setMyAds] = useState<MyAdRow[]>([]);
  const [myBanks, setMyBanks] = useState<BankAccRow[]>([]);
  const [supBankDraft, setSupBankDraft] = useState<Record<string, string>>({});
  const [supDelivDraft, setSupDelivDraft] = useState<Record<string, { type: string; payer: string; cost: string; pickup: string; vehicle: string }>>({});
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadingAd, setUploadingAd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({ name: '', unit: '', price: '', stockQuantity: '', description: '', imageUrl: '' });
  const [adForm, setAdForm] = useState({
    title: '',
    description: '',
    category: 'INPUTS',
    advertiserName: '',
    destinationUrl: '/services?tab=inputs',
    bannerImageUrl: '',
    expiresAt: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  });

  const [form, setForm] = useState({
    name: '',
    category: 'SEEDS',
    description: '',
    price: '',
    stockQuantity: '',
    unit: 'quintal',
    imageUrl: '',
  });

  const loadAll = useCallback(async () => {
    if (!user) return;
    const [prods, ords, ads, bks] = await Promise.all([
      apiRequest<InputProductRow[]>('/input-products/my').catch(() => []),
      apiRequest<InputOrderRow[]>('/input-orders').catch(() => []),
      apiRequest<MyAdRow[]>('/ads/my').catch(() => []),
      apiRequest<BankAccRow[]>('/bank-accounts/me').catch(() => []),
    ]);
    setProducts(prods);
    setOrders(ords);
    setMyAds(ads);
    setMyBanks(bks.filter((b) => b.is_active !== false));
    if (user.fullName) {
      setAdForm((p) => ({ ...p, advertiserName: p.advertiserName || user.fullName }));
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/input-products', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          category: form.category,
          description: form.description,
          price: Number(form.price),
          stockQuantity: Number(form.stockQuantity),
          unit: form.unit,
          imageUrl: form.imageUrl || undefined,
        }),
      });
      setForm({ name: '', category: 'SEEDS', description: '', price: '', stockQuantity: '', unit: 'quintal', imageUrl: '' });
      setFeedback({ type: 'ok', text: t.services.addInputBtn });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handlePatchProduct = async (id: string, patch: Record<string, unknown>) => {
    setFeedback(null);
    try {
      await apiRequest(`/input-products/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      setEditingId(null);
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleSubmitAd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/ads', {
        method: 'POST',
        body: JSON.stringify({
          ...adForm,
          advertiserName: adForm.advertiserName || user?.fullName || 'Verified Supplier',
          bannerImageUrl: adForm.bannerImageUrl || undefined,
          expiresAt: new Date(`${adForm.expiresAt}T23:59:59Z`).toISOString(),
        }),
      });
      setAdForm((p) => ({ ...p, title: '', description: '', bannerImageUrl: '' }));
      setFeedback({ type: 'ok', text: t.common.submit });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleOrderAction = async (id: string, patch: Record<string, unknown>) => {
    setFeedback(null);
    try {
      await apiRequest(`/input-orders/${id}/status`, { method: 'PATCH', body: JSON.stringify(patch) });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const handleOrderDelete = async (id: string) => {
    setFeedback(null);
    try {
      await apiRequest(`/input-orders/${id}`, { method: 'DELETE' });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
    }
  };

  const revenue = orders
    .filter((o) => o.payment_status === 'PAID')
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  return (
    <WorkspaceGuard allowedRoles={['INPUT_SUPPLIER', 'SUPER_ADMIN']}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
              <Package className="h-6 w-6 text-brand-700" />
              <span>{activeTab === 'products' ? t.nav.supplierPortal : t.nav.supplierRequests}</span>
            </h1>
            <p className="mt-1 text-sm text-slate-600">{t.portals.supplierSubtitle}</p>
          </div>
          <div className="flex flex-wrap w-full sm:w-auto rounded-xl border border-emerald-200 bg-white p-1 shadow-sm">
            <Link
              href="/supplier?tab=products"
              onClick={() => setActiveTab('products')}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                activeTab === 'products' ? 'bg-brand-700 text-white' : 'text-slate-700 hover:bg-emerald-50'
              }`}
            >
              {t.nav.supplierPortal} ({products.filter((p) => p.is_active).length})
            </Link>
            <Link
              href="/supplier?tab=requests"
              onClick={() => setActiveTab('requests')}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                activeTab === 'requests' ? 'bg-brand-700 text-white' : 'text-slate-700 hover:bg-emerald-50'
              }`}
            >
              {t.nav.supplierRequests} ({orders.length})
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">{t.services.tabInputs}</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{products.filter((p) => p.is_active).length}</p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">{t.portals.inputOrdersTitle}</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{orders.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">{t.common.etb}</p>
            <p className="mt-1 text-2xl font-extrabold text-brand-800">{revenue.toLocaleString()}</p>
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

        {activeTab === 'products' && (
        <>
        {/* Create Input Product */}
        <form onSubmit={handleCreate} className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3">
          <h2 className="flex items-center gap-1.5 text-base font-bold text-slate-900">
            <Plus className="h-4 w-4 text-brand-700" />
            <span>{t.services.addInputTitle}</span>
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder={t.services.inputName}
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="SEEDS">SEEDS</option>
              <option value="FERTILIZER">FERTILIZER</option>
              <option value="CROP_PROTECTION">CROP_PROTECTION</option>
              <option value="TOOLS">TOOLS</option>
              <option value="IRRIGATION">IRRIGATION</option>
            </select>
            <input
              type="number"
              min="1"
              step="0.01"
              required
              value={form.price}
              onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
              placeholder={`${t.marketplace.pricePerUnit} (${t.common.etb})`}
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={form.stockQuantity}
                onChange={(e) => setForm((p) => ({ ...p, stockQuantity: e.target.value }))}
                placeholder={t.services.inputStock}
                className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={form.unit}
                onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                className="shrink-0 rounded-lg border border-slate-300 px-2 py-2 text-sm"
              >
                <option value="kg">kg</option>
                <option value="quintal">quintal</option>
                <option value="liter">liter</option>
                <option value="piece">piece</option>
                <option value="bag">bag</option>
              </select>
            </div>
          </div>
          <input
            type="text"
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder={t.marketplace.description}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? t.common.uploading : t.common.uploadFileBtn}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploading(true);
                  try {
                    const up = await apiUpload(file, 'INPUT_IMAGE');
                    setForm((p) => ({ ...p, imageUrl: up.url }));
                    setFeedback({ type: 'ok', text: t.common.fileUploaded });
                  } catch (err) {
                    setFeedback({ type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError });
                  } finally {
                    setUploading(false);
                  }
                }}
              />
            </label>
            <button type="submit" className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700">
              {t.services.addInputBtn}
            </button>
          </div>
        </form>

        {/* Supplier Catalog */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">{t.services.tabInputs}</h2>
          {products.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">{t.common.noData}</div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => {
                const img = resolveAssetUrl(p.image_url);
                const effectiveStatus = p.status || (p.is_active ? 'PUBLISHED' : 'ARCHIVED');
                const isEditing = editingId === p.id;
                return (
                  <div key={p.id} className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm flex flex-col justify-between gap-3">
                    <div>
                      {img && <img src={img} alt={p.name} className="mb-3 h-32 w-full rounded-lg object-cover" />}
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-slate-900">{p.name}</h3>
                        <StatusBadge status={effectiveStatus} />
                      </div>
                      <p className="text-xs text-slate-500">{p.category}</p>
                      <p className="mt-2 text-sm font-extrabold text-brand-800">
                        {Number(p.price).toLocaleString()} {t.common.etb} / {p.unit}
                      </p>
                      <p className="text-xs text-slate-600">
                        {t.services.inputStock}: {p.stock_quantity} {p.unit}
                      </p>
                      {p.description && <p className="mt-1 text-xs text-slate-600 line-clamp-2">{p.description}</p>}
                    </div>

                    {isEditing && (
                      <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={editDraft.name ?? p.name}
                            onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))}
                            placeholder={t.marketplace.productName}
                            className="rounded border border-slate-300 bg-white px-2 py-1"
                          />
                          <input
                            type="text"
                            value={editDraft.unit ?? p.unit}
                            onChange={(e) => setEditDraft((d) => ({ ...d, unit: e.target.value }))}
                            placeholder={t.marketplace.unit}
                            className="rounded border border-slate-300 bg-white px-2 py-1"
                          />
                          <input
                            type="number"
                            min="1"
                            step="0.01"
                            value={editDraft.price}
                            onChange={(e) => setEditDraft((d) => ({ ...d, price: e.target.value }))}
                            placeholder={t.marketplace.pricePerUnit}
                            className="rounded border border-slate-300 bg-white px-2 py-1"
                          />
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={editDraft.stockQuantity}
                            onChange={(e) => setEditDraft((d) => ({ ...d, stockQuantity: e.target.value }))}
                            placeholder={t.services.inputStock}
                            className="rounded border border-slate-300 bg-white px-2 py-1"
                          />
                        </div>
                        <input
                          type="text"
                          value={editDraft.description}
                          onChange={(e) => setEditDraft((d) => ({ ...d, description: e.target.value }))}
                          placeholder={t.marketplace.description}
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                        />
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 font-semibold text-slate-700 hover:bg-slate-50">
                          <Upload className="h-3 w-3" />
                          <span>{editDraft.imageUrl ? t.common.fileUploaded : t.portals.uploadAssetPhotoBtn}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="sr-only"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              try {
                                const up = await apiUpload(file, 'INPUT_IMAGE');
                                setEditDraft((d) => ({ ...d, imageUrl: up.url }));
                                setFeedback({ type: 'ok', text: t.common.fileUploaded });
                              } catch {
                                setFeedback({ type: 'err', text: t.common.networkError });
                              } finally {
                                e.target.value = '';
                              }
                            }}
                          />
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handlePatchProduct(p.id, {
                                ...(editDraft.name.trim() ? { name: editDraft.name.trim() } : {}),
                                ...(editDraft.unit.trim() ? { unit: editDraft.unit.trim() } : {}),
                                price: Number(editDraft.price),
                                stockQuantity: Number(editDraft.stockQuantity),
                                description: editDraft.description,
                                ...(editDraft.imageUrl ? { imageUrl: editDraft.imageUrl } : {}),
                              })
                            }
                            className="rounded bg-brand-600 px-2.5 py-1 font-bold text-white"
                          >
                            {t.common.save}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded border border-slate-300 px-2.5 py-1 font-semibold text-slate-700"
                          >
                            {t.common.cancel}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(p.id);
                          setEditDraft({
                            name: p.name,
                            unit: p.unit,
                            price: String(p.price),
                            stockQuantity: String(p.stock_quantity),
                            description: p.description || '',
                            imageUrl: p.image_url || '',
                          });
                        }}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {t.portals.listingEditBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePatchProduct(p.id, { stockQuantity: Number(p.stock_quantity) + 10 })}
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        {t.portals.restockBtn}
                      </button>
                      {effectiveStatus === 'PUBLISHED' || effectiveStatus === 'ACTIVE' ? (
                        <button
                          type="button"
                          onClick={() => handlePatchProduct(p.id, { status: 'PAUSED' })}
                          className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800"
                        >
                          {t.portals.listingPauseBtn}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handlePatchProduct(p.id, { status: 'PUBLISHED', isActive: true })}
                          className="rounded-lg border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-800"
                        >
                          {t.portals.listingPublishBtn}
                        </button>
                      )}
                      {effectiveStatus !== 'SOLD' && (
                        <button
                          type="button"
                          onClick={() => handlePatchProduct(p.id, { status: 'SOLD' })}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {t.portals.listingSoldBtn}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handlePatchProduct(p.id, { status: 'ARCHIVED', isActive: false })}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        {t.common.archive}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Sponsored Advertisement Submission */}
        <section className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Megaphone className="h-4 w-4 text-brand-700" />
            <span>{t.portals.adsTab}</span>
          </h2>
          <form onSubmit={handleSubmitAd} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              required
              value={adForm.title}
              onChange={(e) => setAdForm((p) => ({ ...p, title: e.target.value }))}
              placeholder={t.services.inputName}
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <select
              value={adForm.category}
              onChange={(e) => setAdForm((p) => ({ ...p, category: e.target.value }))}
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              {['INPUTS', 'SEEDS_FERTILIZERS', 'MACHINERY', 'PRODUCTS', 'TRANSPORT', 'WAREHOUSE', 'FINANCIAL', 'TRAINING_EVENTS'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="date"
              required
              value={adForm.expiresAt}
              onChange={(e) => setAdForm((p) => ({ ...p, expiresAt: e.target.value }))}
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={adForm.destinationUrl}
              onChange={(e) => setAdForm((p) => ({ ...p, destinationUrl: e.target.value }))}
              placeholder="/services?tab=inputs"
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              value={adForm.description}
              onChange={(e) => setAdForm((p) => ({ ...p, description: e.target.value }))}
              placeholder={t.marketplace.description}
              className="sm:col-span-2 lg:col-span-3 rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingAd ? t.common.uploading : t.common.uploadFileBtn}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploadingAd(true);
                    try {
                      const up = await apiUpload(file, 'AD_BANNER');
                      setAdForm((p) => ({ ...p, bannerImageUrl: up.url }));
                      setFeedback({ type: 'ok', text: t.common.fileUploaded });
                    } catch {
                      setFeedback({ type: 'err', text: t.common.networkError });
                    } finally {
                      setUploadingAd(false);
                    }
                  }}
                />
              </label>
              <button type="submit" className="rounded-lg bg-brand-700 px-3 py-2 text-xs font-bold text-white">
                {t.common.submit}
              </button>
            </div>
          </form>
          {myAds.length > 0 && (
            <div className="grid gap-2 md:grid-cols-2">
              {myAds.map((a) => (
                <div key={a.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-slate-900">{a.title}</p>
                    <p className="text-slate-600">{a.category} · {a.view_count} views · {a.click_count} clicks</p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </div>
          )}
        </section>
        </>
        )}

        {activeTab === 'requests' && (
        /* Customer Input Orders */
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">{t.portals.inputOrdersTitle}</h2>
          {orders.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">{t.common.noData}</div>
          ) : (
            <div className="space-y-4">
              {orders.map((o) => {
                const dd = supDelivDraft[o.id] || {
                  type: o.delivery_arrangement_type || 'SUPPLIER_ARRANGED',
                  payer: o.transportation_payer || 'BUYER_PAYS',
                  cost: String(o.transport_cost_etb ?? '0'),
                  pickup: o.pickup_location || '',
                  vehicle: o.delivery_vehicle_info || '',
                };
                const receiptHref = resolveAssetUrl(o.receipt_url);
                return (
                  <div key={o.id} className="rounded-xl border border-emerald-200 bg-white p-5 shadow-sm space-y-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <p className="text-base font-bold text-slate-900">
                          {o.product_name} · {o.quantity} {o.unit}
                        </p>
                        <p className="text-slate-600">
                          {o.buyer_name} · {o.delivery_location} · {Number(o.total_amount).toLocaleString()} {t.common.etb}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={o.status} />
                        <StatusBadge status={o.payment_status} />
                        {o.delivery_status && <StatusBadge status={o.delivery_status} />}
                        {o.status !== 'DISPATCHED' && (
                          <button
                            type="button"
                            onClick={() => handleOrderDelete(o.id)}
                            className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            {t.common.delete}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      {/* Separated Payment Confirmation & Payout Account Panel */}
                      <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <p className="flex items-center gap-1.5 font-bold text-slate-900">
                            <Banknote className="h-4 w-4 text-brand-700" />
                            <span>{t.orders.paymentSectionTitle}</span>
                          </p>
                          <StatusBadge status={o.payment_status} />
                        </div>
                        <p className="text-slate-700">
                          {t.portals.totalAgreedAmount}: <strong className="text-brand-900">{Number(o.total_amount).toLocaleString()} {t.common.etb}</strong>
                        </p>
                        {o.payment_status !== 'PAID' && !['REJECTED', 'CANCELLED'].includes(o.status) && (
                          <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2.5">
                            <label className="block font-bold text-slate-800">{t.portals.selectPayoutAccount}</label>
                            {myBanks.length === 0 ? (
                              <p className="text-slate-600">
                                {t.portals.noRegisteredAccounts}{' '}
                                <Link href="/bank-accounts" className="font-bold text-brand-700 underline">
                                  {t.portals.manageBankAccountsLink}
                                </Link>
                              </p>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                <select
                                  value={supBankDraft[o.id] ?? o.selected_bank_account_id ?? myBanks[0]?.id ?? ''}
                                  onChange={(e) => setSupBankDraft((p) => ({ ...p, [o.id]: e.target.value }))}
                                  className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-2 py-1"
                                >
                                  {myBanks.map((bk) => (
                                    <option key={bk.id} value={bk.id}>
                                      {bk.bank_name} — {bk.account_holder_name} ({bk.masked_account_number})
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleOrderAction(o.id, {
                                      selectedBankAccountId: supBankDraft[o.id] ?? o.selected_bank_account_id ?? myBanks[0]?.id,
                                    })
                                  }
                                  className="rounded bg-brand-700 px-2.5 py-1 font-bold text-white"
                                >
                                  {t.portals.savePayoutAccountBtn}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                        {o.selected_bank_name && (
                          <p className="text-[11px] text-slate-700">
                            <strong>{o.selected_bank_name}</strong> · {o.selected_account_holder} · <span className="font-mono font-bold">{o.selected_account_number}</span>
                          </p>
                        )}
                        {o.payment_reference && <p className="font-mono text-slate-700">{o.payment_reference}</p>}
                        {receiptHref && (
                          <AuthorizedAsset url={o.receipt_url} label={t.portals.uploadReceiptBtn} compact />
                        )}
                        {o.payment_status !== 'PAID' && !['REJECTED', 'CANCELLED'].includes(o.status) && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleOrderAction(o.id, { paymentStatus: 'PAID' })}
                              className="rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white"
                            >
                              {t.portals.confirmPaymentReceivedBtn}
                            </button>
                            {o.payment_status === 'SUBMITTED' && (
                              <button
                                type="button"
                                onClick={() => handleOrderAction(o.id, { paymentStatus: 'REJECTED' })}
                                className="rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white"
                              >
                                {t.portals.rejectPaymentBtn}
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Separated Delivery Arrangement & Dispatch Panel (Supplier OR Buyer) */}
                      <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-3.5 space-y-2.5">
                        <p className="flex items-center gap-1.5 font-bold text-slate-900">
                          <Truck className="h-4 w-4 text-sky-700" />
                          <span>{t.portals.stepRouteSetup}</span>
                        </p>
                        <p className="text-[11px] text-slate-700">
                          <strong>{t.portals.routeSummaryLabel}:</strong> {o.pickup_location || 'Supplier Store'} → {o.delivery_location}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <select
                            value={dd.type}
                            onChange={(e) => setSupDelivDraft((p) => ({ ...p, [o.id]: { ...dd, type: e.target.value } }))}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1"
                          >
                            <option value="SUPPLIER_ARRANGED">{tr(t.orders.arrangementTypes as Record<string, string>, 'FARMER_ARRANGED')}</option>
                            <option value="BUYER_ARRANGED">{tr(t.orders.arrangementTypes as Record<string, string>, 'BUYER_ARRANGED')}</option>
                            <option value="PLATFORM_ASSISTED">{tr(t.orders.arrangementTypes as Record<string, string>, 'PLATFORM_ASSISTED')}</option>
                          </select>
                          <select
                            value={dd.payer}
                            onChange={(e) => setSupDelivDraft((p) => ({ ...p, [o.id]: { ...dd, payer: e.target.value } }))}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1"
                          >
                            <option value="BUYER_PAYS">{tr(t.orders.payers as Record<string, string>, 'BUYER_PAYS')}</option>
                            <option value="SUPPLIER_PAYS">{tr(t.orders.payers as Record<string, string>, 'FARMER_PAYS')}</option>
                            <option value="SHARED">{tr(t.orders.payers as Record<string, string>, 'SHARED')}</option>
                            <option value="INCLUDED">{tr(t.orders.payers as Record<string, string>, 'INCLUDED_IN_PRODUCT_PRICE')}</option>
                          </select>
                          <input
                            type="text"
                            value={dd.pickup}
                            onChange={(e) => setSupDelivDraft((p) => ({ ...p, [o.id]: { ...dd, pickup: e.target.value } }))}
                            placeholder={t.orders.pickupLocationLabel}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1"
                          />
                          <input
                            type="number"
                            min="0"
                            value={dd.cost}
                            onChange={(e) => setSupDelivDraft((p) => ({ ...p, [o.id]: { ...dd, cost: e.target.value } }))}
                            placeholder={t.orders.transportCostLabel}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1"
                          />
                          <input
                            type="text"
                            placeholder="Vehicle / Driver info"
                            value={dd.vehicle}
                            onChange={(e) => setSupDelivDraft((prev) => ({ ...prev, [o.id]: { ...dd, vehicle: e.target.value } }))}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1"
                          />
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleOrderAction(o.id, {
                                deliveryArrangementType: dd.type,
                                transportationPayer: dd.payer,
                                transportCostEtb: Number(dd.cost || 0),
                                pickupLocation: dd.pickup,
                                deliveryVehicleInfo: dd.vehicle,
                              })
                            }
                            className="rounded-lg bg-sky-700 px-2.5 py-1 font-bold text-white"
                          >
                            {t.portals.saveDeliveryBtn}
                          </button>
                          {o.status === 'REQUESTED' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOrderAction(o.id, { status: 'CONFIRMED' })}
                                className="rounded-lg bg-brand-600 px-2.5 py-1 font-bold text-white"
                              >
                                {t.portals.confirmDispatchBtn}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOrderAction(o.id, { status: 'REJECTED' })}
                                className="rounded-lg border border-rose-200 px-2.5 py-1 font-semibold text-rose-700"
                              >
                                {t.offers.reject}
                              </button>
                            </>
                          )}
                          {o.status === 'CONFIRMED' && (
                            <button
                              type="button"
                              onClick={() => handleOrderAction(o.id, { status: 'DISPATCHED', deliveryStatus: 'IN_TRANSIT' })}
                              className="rounded-lg bg-amber-600 px-2.5 py-1 font-bold text-white"
                            >
                              {t.portals.dispatchBtn}
                            </button>
                          )}
                          {o.status === 'DISPATCHED' && (
                            <button
                              type="button"
                              onClick={() => handleOrderAction(o.id, { status: 'DELIVERED', deliveryStatus: 'DELIVERED' })}
                              className="rounded-lg bg-emerald-700 px-2.5 py-1 font-bold text-white"
                            >
                              {tr(t.statuses, 'DELIVERED')}
                            </button>
                          )}
                          <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50">
                            <Upload className="h-3 w-3" />
                            <span>{t.portals.uploadDeliveryProofBtn}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,application/pdf"
                              className="sr-only"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                try {
                                  const up = await apiUpload(file, 'DELIVERY_EVIDENCE');
                                  await handleOrderAction(o.id, { deliveryEvidenceUrl: up.url });
                                  setFeedback({ type: 'ok', text: t.common.fileUploaded });
                                } catch {
                                  setFeedback({ type: 'err', text: t.common.networkError });
                                } finally {
                                  e.target.value = '';
                                }
                              }}
                            />
                          </label>
                          {o.delivery_evidence_url && (
                            <AuthorizedAsset url={o.delivery_evidence_url} label={t.common.viewDetails} compact />
                          )}
                        </div>

                        {/* Separate Transport / Delivery Payment Verification for Supplier/Deliverer */}
                        <div className="border-t border-sky-200/80 pt-2 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-slate-800">{t.portals.transportPaymentTitle}</span>
                            <StatusBadge status={o.transport_payment_status || 'UNPAID'} />
                          </div>
                          {o.transport_payment_ref && (
                            <div className="text-[11px] text-slate-700">
                              Ref: <span className="font-mono font-bold">{o.transport_payment_ref}</span>
                              {o.transport_receipt_url && (
                                <div className="mt-1">
                                  <AuthorizedAsset url={o.transport_receipt_url} label={t.portals.uploadReceiptBtn} compact />
                                </div>
                              )}
                            </div>
                          )}
                          {o.transport_payment_status === 'SUBMITTED' && (
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOrderAction(o.id, { transportPaymentStatus: 'VERIFIED' })}
                                className="rounded bg-emerald-700 px-2.5 py-1 font-bold text-white"
                              >
                                {t.portals.verifyTransportPaymentBtn}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOrderAction(o.id, { transportPaymentStatus: 'REJECTED' })}
                                className="rounded border border-rose-200 px-2.5 py-1 font-bold text-rose-700"
                              >
                                {t.portals.rejectTransportPaymentBtn}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        )}
      </div>
    </WorkspaceGuard>
  );
}

export default function SupplierPortalPage() {
  return (
    <Suspense fallback={null}>
      <SupplierPortalContent />
    </Suspense>
  );
}
