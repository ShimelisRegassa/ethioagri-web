'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, Check, ExternalLink, Loader2, Trash2 } from 'lucide-react';
import { InlineFeedback, type InlineFeedbackState } from '@/components/InlineFeedback';
import { useI18n } from '@/i18n';
import { ApiClientError, apiRequest, notifyNotificationsChanged } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface NotificationRow {
  id: string;
  type: string;
  title_key: string;
  body_key: string;
  params_json: Record<string, string>;
  link_path: string;
  is_read: boolean;
  created_at: string;
}

interface PagedNotifications {
  items: NotificationRow[];
  total: number;
  unreadCount: number;
  hasMore: boolean;
}

export default function NotificationsPage() {
  const { t, trNotif, trError } = useI18n();
  const { user } = useAuth();

  const [items, setItems] = useState<NotificationRow[]>([]);
  const [total, setTotal] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [filterMode, setFilterMode] = useState<'ALL' | 'UNREAD'>('ALL');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [busyAll, setBusyAll] = useState(false);
  const [busyClearRead, setBusyClearRead] = useState(false);
  const [headerFeedback, setHeaderFeedback] = useState<InlineFeedbackState | null>(null);

  const [rowBusyId, setRowBusyId] = useState<string | null>(null);
  const [rowFeedback, setRowFeedback] = useState<Record<string, InlineFeedbackState | null>>({});

  const load = useCallback(
    async (mode: 'ALL' | 'UNREAD' = filterMode, offset = 0, append = false) => {
      if (!user) return;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setLoadError(null);
      try {
        const res = await apiRequest<PagedNotifications>(
          `/notifications/paged?limit=20&offset=${offset}&unreadOnly=${mode === 'UNREAD'}`,
        );
        setItems((prev) => (append ? [...prev, ...(res.items || [])] : res.items || []));
        setTotal(res.total || 0);
        setUnreadCount(res.unreadCount || 0);
        setHasMore(Boolean(res.hasMore));
      } catch (err) {
        setLoadError(err instanceof ApiClientError ? trError(err.code) : t.common.networkError);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [user, filterMode, trError, t.common.networkError],
  );

  useEffect(() => {
    load(filterMode, 0, false);
  }, [load, filterMode]);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm text-slate-700">{t.errors.UNAUTHORIZED}</p>
        <Link href="/login" className="mt-4 inline-block rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white">
          {t.nav.login}
        </Link>
      </div>
    );
  }

  const markRead = async (id: string) => {
    setRowBusyId(id);
    setRowFeedback((prev) => ({ ...prev, [id]: null }));
    try {
      const res = await apiRequest<{ unreadCount: number }>(`/notifications/${id}/read`, { method: 'PATCH' });
      setUnreadCount(res.unreadCount);
      setItems((prev) =>
        filterMode === 'UNREAD'
          ? prev.filter((it) => it.id !== id)
          : prev.map((it) => (it.id === id ? { ...it, is_read: true } : it)),
      );
      setRowFeedback((prev) => ({ ...prev, [id]: { type: 'ok', text: t.notifications.readBadge } }));
      notifyNotificationsChanged();
    } catch (err) {
      setRowFeedback((prev) => ({
        ...prev,
        [id]: { type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError },
      }));
    } finally {
      setRowBusyId(null);
    }
  };

  const dismissNotification = async (id: string) => {
    setRowBusyId(id);
    setRowFeedback((prev) => ({ ...prev, [id]: null }));
    try {
      const res = await apiRequest<{ unreadCount: number }>(`/notifications/${id}`, { method: 'DELETE' });
      setUnreadCount(res.unreadCount);
      setItems((prev) => prev.filter((it) => it.id !== id));
      setTotal((prev) => Math.max(0, prev - 1));
      notifyNotificationsChanged();
    } catch (err) {
      setRowFeedback((prev) => ({
        ...prev,
        [id]: { type: 'err', text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError },
      }));
    } finally {
      setRowBusyId(null);
    }
  };

  const markAllRead = async () => {
    setBusyAll(true);
    setHeaderFeedback(null);
    try {
      const res = await apiRequest<{ updatedCount: number }>('/notifications/read-all', { method: 'PATCH' });
      setUnreadCount(0);
      setItems((prev) => (filterMode === 'UNREAD' ? [] : prev.map((it) => ({ ...it, is_read: true }))));
      setHeaderFeedback({
        type: 'ok',
        text: `${t.portals.markAllRead} (${res.updatedCount})`,
      });
      notifyNotificationsChanged();
    } catch (err) {
      setHeaderFeedback({
        type: 'err',
        text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError,
      });
    } finally {
      setBusyAll(false);
    }
  };

  const clearRead = async () => {
    setBusyClearRead(true);
    setHeaderFeedback(null);
    try {
      const res = await apiRequest<{ deletedCount: number; unreadCount: number }>('/notifications/read', { method: 'DELETE' });
      setUnreadCount(res.unreadCount);
      setItems((prev) => prev.filter((it) => !it.is_read));
      setTotal((prev) => Math.max(0, prev - res.deletedCount));
      setHeaderFeedback({
        type: 'ok',
        text: `${t.notifications.clearRead} (${res.deletedCount})`,
      });
      notifyNotificationsChanged();
    } catch (err) {
      setHeaderFeedback({
        type: 'err',
        text: err instanceof ApiClientError ? trError(err.code) : t.common.networkError,
      });
    } finally {
      setBusyClearRead(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{t.notifications.title}</h1>
            <p className="mt-1 text-sm text-slate-600">{t.notifications.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setFilterMode('ALL')}
                className={`rounded-lg px-3 py-1.5 ${filterMode === 'ALL' ? 'bg-white text-brand-800 shadow-sm' : 'text-slate-600'}`}
              >
                {t.common.all} ({filterMode === 'ALL' ? total : items.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('UNREAD')}
                className={`rounded-lg px-3 py-1.5 ${filterMode === 'UNREAD' ? 'bg-white text-brand-800 shadow-sm' : 'text-slate-600'}`}
              >
                {t.notifications.unreadBadge} ({unreadCount})
              </button>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={busyAll}
                onClick={markAllRead}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-brand-800 hover:bg-emerald-100 disabled:opacity-60"
              >
                {busyAll ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                <span>{t.portals.markAllRead}</span>
              </button>
            )}
            {items.some((n) => n.is_read) && (
              <button
                type="button"
                disabled={busyClearRead}
                onClick={clearRead}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {busyClearRead ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                <span>{t.notifications.clearRead}</span>
              </button>
            )}
          </div>
        </div>
        <InlineFeedback feedback={headerFeedback} />
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-brand-700" />
          <span>{t.common.loading}</span>
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-800 space-y-3">
          <p>{loadError}</p>
          <button
            type="button"
            onClick={() => load(filterMode, 0, false)}
            className="rounded-xl bg-rose-700 px-4 py-2 text-xs font-bold text-white hover:bg-rose-800"
          >
            {t.common.refresh}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {t.notifications.empty}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => {
            const busy = rowBusyId === n.id;
            return (
              <div
                key={n.id}
                className={`rounded-2xl border p-5 shadow-sm transition ${
                  n.is_read ? 'border-slate-200 bg-white' : 'border-brand-300 bg-brand-50/40'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <Bell className={`mt-0.5 h-5 w-5 shrink-0 ${n.is_read ? 'text-slate-400' : 'text-brand-700'}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="break-words font-bold text-slate-900">{trNotif(n.title_key, n.params_json)}</h2>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            n.is_read ? 'bg-slate-100 text-slate-600' : 'bg-brand-600 text-white'
                          }`}
                        >
                          {n.is_read ? t.notifications.readBadge : t.notifications.unreadBadge}
                        </span>
                      </div>
                      <p className="mt-1 break-words text-sm text-slate-600">{trNotif(n.body_key, n.params_json)}</p>
                      <p className="mt-1.5 text-xs text-slate-400">{n.created_at?.slice(0, 16).replace('T', ' ')}</p>
                    </div>
                  </div>

                  <div className="flex flex-col items-start sm:items-end gap-1.5 pl-8 sm:pl-0 sm:shrink-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={n.link_path || '/dashboard'}
                        onClick={() => {
                          if (!n.is_read) markRead(n.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-brand-200 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-emerald-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{t.notifications.openRecord}</span>
                      </Link>
                      {!n.is_read && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => markRead(n.id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
                        >
                          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                          <span>{t.notifications.markRead}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => dismissNotification(n.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{t.notifications.dismissBtn}</span>
                      </button>
                    </div>
                    <InlineFeedback feedback={rowFeedback[n.id]} />
                  </div>
                </div>
              </div>
            );
          })}

          {hasMore && (
            <div className="pt-2 text-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => load(filterMode, items.length, true)}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-5 py-2.5 text-xs font-bold text-brand-800 hover:bg-emerald-50 disabled:opacity-60"
              >
                {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{t.notifications.loadMore}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
