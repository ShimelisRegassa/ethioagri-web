'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowDownLeft, ArrowUpRight, Banknote, Search } from 'lucide-react';
import { useI18n } from '@/i18n';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { AuthorizedAsset } from '@/components/AuthorizedAsset';
import { StatusBadge } from '@/components/StatusBadge';
import { WorkspaceGuard } from '@/components/WorkspaceGuard';

interface UnifiedPaymentRow {
  id: string;
  purpose: string;
  reference_id: string;
  amount_etb: string;
  payment_method: string;
  payment_ref: string | null;
  receipt_url: string | null;
  status: string;
  direction: 'OUTGOING' | 'INCOMING';
  counterparty_name: string;
  created_at: string;
}

export default function SharedPaymentHistoryPage() {
  const { t, tr } = useI18n();
  const { user } = useAuth();
  const [rows, setRows] = useState<UnifiedPaymentRow[]>([]);
  const [purposeFilter, setPurposeFilter] = useState<string>('ALL');
  const [dirFilter, setDirFilter] = useState<string>('ALL');
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    const data = await apiRequest<UnifiedPaymentRow[]>('/payments/history/me').catch(() => []);
    setRows(data);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (purposeFilter !== 'ALL' && r.purpose !== purposeFilter) return false;
      if (dirFilter !== 'ALL' && r.direction !== dirFilter) return false;
      if (q.trim()) {
        const s = q.toLowerCase();
        return (
          r.counterparty_name.toLowerCase().includes(s) ||
          (r.payment_ref || '').toLowerCase().includes(s) ||
          r.reference_id.toLowerCase().includes(s) ||
          r.purpose.toLowerCase().includes(s)
        );
      }
      return true;
    });
  }, [rows, purposeFilter, dirFilter, q]);

  const totals = useMemo(() => {
    let incoming = 0;
    let outgoing = 0;
    for (const r of rows) {
      const amt = Number(r.amount_etb || 0);
      if (r.direction === 'INCOMING') incoming += amt;
      else outgoing += amt;
    }
    return { incoming, outgoing };
  }, [rows]);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 text-center">
        <p className="text-sm text-slate-700">{t.errors.UNAUTHORIZED}</p>
        <Link href="/login" className="mt-3 inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-bold text-white">
          {t.nav.login}
        </Link>
      </div>
    );
  }

  return (
    <WorkspaceGuard>
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="rounded-xl border border-emerald-100 bg-white p-4 shadow-sm">
        <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900">
          <Banknote className="h-5 w-5 text-brand-700" />
          <span>Payment History</span>
        </h1>
        <p className="mt-0.5 text-xs text-slate-600">
          View payments you have made and received, check their status, and review transaction receipts.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex flex-col justify-between rounded-xl border border-emerald-200 bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Incoming Payments</p>
          <p className="mt-1 text-xl font-extrabold text-emerald-700">{totals.incoming.toLocaleString()} {t.common.etb}</p>
        </div>
        <div className="flex flex-col justify-between rounded-xl border border-sky-200 bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Outgoing Payments</p>
          <p className="mt-1 text-xl font-extrabold text-sky-800">{totals.outgoing.toLocaleString()} {t.common.etb}</p>
        </div>
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <p className="text-[11px] font-semibold uppercase text-slate-500">Total Transactions</p>
          <p className="mt-1 text-xl font-extrabold text-slate-900">{rows.length}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search reference, counterparty, or module..."
            className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <select
          value={purposeFilter}
          onChange={(e) => setPurposeFilter(e.target.value)}
          className="w-full sm:w-auto rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="ALL">All Purposes</option>
          <option value="CROP_ORDER">Crop Orders</option>
          <option value="INPUT_ORDER">Input Purchases</option>
          <option value="TRANSPORT_ORDER">Order Transport</option>
          <option value="TRANSPORT_BOOKING">Direct Transport</option>
          <option value="MACHINERY_BOOKING">Machinery</option>
          <option value="WAREHOUSE_BOOKING">Warehouse Storage</option>
          <option value="CONSULTATION">Consultations</option>
        </select>
        <select
          value={dirFilter}
          onChange={(e) => setDirFilter(e.target.value)}
          className="w-full sm:w-auto rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="ALL">Incoming & Outgoing</option>
          <option value="INCOMING">Incoming</option>
          <option value="OUTGOING">Outgoing</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          {t.common.noData}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((r) => (
            <div key={`${r.purpose}-${r.id}`} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm text-xs">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${r.direction === 'INCOMING' ? 'bg-emerald-50 text-emerald-700' : 'bg-sky-50 text-sky-700'}`}>
                  {r.direction === 'INCOMING' ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm text-slate-900">{r.purpose.replace(/_/g, ' ')}</strong>
                    <span className="font-mono text-[11px] text-slate-500">#{r.reference_id.slice(0, 8).toUpperCase()}</span>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="text-slate-600">
                    {r.direction === 'INCOMING' ? 'From' : 'To'}: <strong>{r.counterparty_name}</strong> ·{' '}
                    {tr(t.orders.paymentMethods as Record<string, string>, r.payment_method) || r.payment_method}
                    {r.payment_ref ? ` · Ref: ${r.payment_ref}` : ''} · {new Date(r.created_at).toLocaleDateString()}
                  </p>
                  {r.receipt_url && (
                    <div className="pt-1">
                      <AuthorizedAsset url={r.receipt_url} label={t.portals.uploadReceiptBtn} compact />
                    </div>
                  )}
                </div>
              </div>
              <div className="pl-12 sm:pl-0 text-left sm:text-right shrink-0">
                <p className={`text-base font-extrabold ${r.direction === 'INCOMING' ? 'text-emerald-700' : 'text-slate-900'}`}>
                  {r.direction === 'INCOMING' ? '+' : '-'}{Number(r.amount_etb || 0).toLocaleString()} {t.common.etb}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
    </WorkspaceGuard>
  );
}
