'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, MapPin, Search } from 'lucide-react';
import { useI18n } from '@/i18n';
import { apiRequest, resolveAssetUrl } from '@/lib/api';
import { getProductFallbackImage } from '@/lib/product-images';
import { StatusBadge } from '@/components/StatusBadge';

interface CategoryRow {
  id: string;
  code: string;
  name: string;
}

interface ListingItem {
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
  primary_image_url?: string | null;
  status: string;
  seller_name: string;
  seller_verified: boolean;
}

export default function MarketplacePage() {
  const { t, tr } = useI18n();
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [items, setItems] = useState<ListingItem[]>([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [unit, setUnit] = useState('');
  const [location, setLocation] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadListings = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category) params.set('category', category);
    if (unit) params.set('unit', unit);
    if (location.trim()) params.set('location', location.trim());
    if (sortBy) params.set('sortBy', sortBy);
    if (verifiedOnly) params.set('verifiedOnly', 'true');
    params.set('page', String(page));
    params.set('limit', '12');
    try {
      const res = await apiRequest<{ items: ListingItem[]; pagination?: { total: number } }>(`/listings?${params.toString()}`);
      setItems(res.items || []);
      setTotal(res.pagination?.total ?? (res.items || []).length);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [q, category, unit, location, sortBy, verifiedOnly, page]);

  useEffect(() => {
    apiRequest<CategoryRow[]>('/categories').then(setCategories).catch(() => {});
    if (typeof window !== 'undefined') {
      const urlQ = new URLSearchParams(window.location.search).get('q') || '';
      if (urlQ) setQ(urlQ);
    }
  }, []);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t.marketplace.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.marketplace.subtitle}</p>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-xl border border-emerald-100 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.marketplace.searchPlaceholder}
            className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">{t.marketplace.allCategories}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.code}>
              {tr(t.categories as Record<string, string>, c.code, c.name)}
            </option>
          ))}
        </select>

        <select
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">{t.marketplace.allUnits}</option>
          {(['kg', 'quintal', 'ton', 'piece', 'liter'] as const).map((u) => (
            <option key={u} value={u}>
              {tr(t.units as Record<string, string>, u)}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <input
            type="text"
            value={location}
            onChange={(e) => {
              setLocation(e.target.value);
              setPage(1);
            }}
            placeholder={t.marketplace.locationPlaceholder}
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {(q || category || unit || location || verifiedOnly || sortBy !== 'newest') && (
            <button
              type="button"
              onClick={() => {
                setQ('');
                setCategory('');
                setUnit('');
                setLocation('');
                setVerifiedOnly(false);
                setSortBy('newest');
                setPage(1);
              }}
              className="shrink-0 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              {t.common.clear}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <label className="flex items-center gap-2 font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => {
              setVerifiedOnly(e.target.checked);
              setPage(1);
            }}
          />
          <span>{t.portals.verifiedSellersOnly}</span>
        </label>
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-600">{t.portals.sortLabel}:</span>
          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="newest">{t.portals.sortNewest}</option>
            <option value="price_asc">{t.portals.sortPriceAsc}</option>
            <option value="price_desc">{t.portals.sortPriceDesc}</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {t.common.loading}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {t.marketplace.noListings}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div key={item.id} className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm transition hover:border-brand-500 hover:shadow-md">
              <div>
                <div className="relative h-40 w-full overflow-hidden bg-brand-900">
                  <img
                    src={resolveAssetUrl(item.primary_image_url) || getProductFallbackImage(item.category_code, item.crop_code, item.product_name)}
                    alt={item.product_name}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                  <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                    <span className="truncate rounded-md bg-white/95 px-2.5 py-0.5 text-xs font-bold text-brand-900 shadow">
                      {tr(t.categories as Record<string, string>, item.category_code)}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                </div>

                <div className="p-5 pb-2">
                  <h2 className="text-lg font-bold text-slate-900">{item.product_name}</h2>
                  {item.crop_code && (
                    <p className="text-xs font-semibold text-brand-700">
                      {tr(t.crops as Record<string, string>, item.crop_code)}
                    </p>
                  )}
                  <p className="mt-2 line-clamp-2 text-sm text-slate-600">{item.description}</p>
                </div>
              </div>

              <div className="mt-2 space-y-2 border-t border-slate-100 p-5 pt-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-lg font-bold text-brand-800">
                    {Number(item.price_per_unit).toLocaleString()} {t.common.etb}
                  </span>
                  <span className="text-xs text-slate-500">
                    {t.common.perUnit} {tr(t.units as Record<string, string>, item.unit)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span>
                    {t.marketplace.availableStock}: <strong>{item.available_quantity}</strong>{' '}
                    {tr(t.units as Record<string, string>, item.unit)}
                  </span>
                  <span className="inline-flex min-w-0 items-center gap-1">
                    <span className="truncate max-w-[140px]">{item.seller_name}</span>
                    {item.seller_verified && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                  </span>
                </div>

                <p className="flex items-center gap-1 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.location}</span>
                </p>

                <Link
                  href={`/marketplace/${item.id}`}
                  className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-brand-600 px-4 py-2 text-sm font-bold text-white hover:bg-brand-700"
                >
                  {t.common.viewDetails}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {total > 12 && (
        <div className="flex items-center justify-center gap-3 pt-2 text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
          >
            {t.portals.prevPage}
          </button>
          <span className="font-semibold text-slate-700">
            {page} / {Math.ceil(total / 12)}
          </span>
          <button
            type="button"
            disabled={page >= Math.ceil(total / 12)}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
          >
            {t.portals.nextPage}
          </button>
        </div>
      )}
    </div>
  );
}
