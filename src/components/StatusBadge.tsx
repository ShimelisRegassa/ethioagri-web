'use client';

import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  FileEdit,
  PackageCheck,
  ShieldAlert,
  Truck,
  XCircle,
} from 'lucide-react';
import { useI18n } from '@/i18n';

const STYLE_MAP: Record<string, { bg: string; Icon: typeof Clock }> = {
  ACTIVE: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: CheckCircle2 },
  APPROVED: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: CheckCircle2 },
  ACCEPTED: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: CheckCircle2 },
  VERIFIED: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: CheckCircle2 },
  PAID: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: CheckCircle2 },
  COMPLETED: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: PackageCheck },
  DELIVERED: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: PackageCheck },
  RESOLVED: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: CheckCircle2 },
  READY_FOR_BULK_SALE: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: PackageCheck },
  UPHELD: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: CheckCircle2 },
  PASSED: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: CheckCircle2 },
  HARVESTED: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: CheckCircle2 },
  RESPONDED: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: CheckCircle2 },
  REVIEWING: { bg: 'bg-sky-50 text-sky-800 border-sky-200', Icon: Clock },
  ISSUED: { bg: 'bg-sky-50 text-sky-800 border-sky-200', Icon: Clock },
  SHIPPED: { bg: 'bg-sky-50 text-sky-800 border-sky-200', Icon: Truck },
  IN_TRANSIT: { bg: 'bg-sky-50 text-sky-800 border-sky-200', Icon: Truck },
  AWAITING_PICKUP: { bg: 'bg-sky-50 text-sky-800 border-sky-200', Icon: Clock },
  AWAITING_CONFIRMATION: { bg: 'bg-amber-50 text-amber-900 border-amber-200', Icon: Clock },
  PROVIDER_SELECTED: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: Truck },
  BOOKING_CONFIRMED: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: CheckCircle2 },
  OFFERS_RECEIVED: { bg: 'bg-amber-50 text-amber-900 border-amber-200', Icon: Clock },
  REQUESTED: { bg: 'bg-amber-50 text-amber-900 border-amber-200', Icon: Clock },
  SUBMITTED: { bg: 'bg-sky-50 text-sky-800 border-sky-200', Icon: Clock },
  NEW: { bg: 'bg-emerald-50 text-emerald-800 border-emerald-200', Icon: Clock },
  NOT_ARRANGED: { bg: 'bg-slate-100 text-slate-700 border-slate-200', Icon: Clock },
  PROCESSING: { bg: 'bg-sky-50 text-sky-800 border-sky-200', Icon: Clock },
  GROWING: { bg: 'bg-sky-50 text-sky-800 border-sky-200', Icon: Clock },
  PLANTED: { bg: 'bg-sky-50 text-sky-800 border-sky-200', Icon: Clock },
  PENDING: { bg: 'bg-amber-50 text-amber-900 border-amber-200', Icon: Clock },
  PENDING_REVIEW: { bg: 'bg-amber-50 text-amber-900 border-amber-200', Icon: Clock },
  COUNTERED: { bg: 'bg-amber-50 text-amber-900 border-amber-200', Icon: AlertTriangle },
  UNPAID: { bg: 'bg-amber-50 text-amber-900 border-amber-200', Icon: Clock },
  ADVISORY: { bg: 'bg-amber-50 text-amber-900 border-amber-200', Icon: AlertTriangle },
  OPEN: { bg: 'bg-amber-50 text-amber-900 border-amber-200', Icon: AlertTriangle },
  DRAFT: { bg: 'bg-slate-100 text-slate-700 border-slate-200', Icon: FileEdit },
  ARCHIVED: { bg: 'bg-slate-100 text-slate-700 border-slate-200', Icon: Archive },
  CLOSED: { bg: 'bg-slate-100 text-slate-700 border-slate-200', Icon: Archive },
  SOLD_OUT: { bg: 'bg-purple-50 text-purple-800 border-purple-200', Icon: PackageCheck },
  REJECTED: { bg: 'bg-rose-50 text-rose-800 border-rose-200', Icon: XCircle },
  CANCELLED: { bg: 'bg-rose-50 text-rose-800 border-rose-200', Icon: XCircle },
  WITHDRAWN: { bg: 'bg-rose-50 text-rose-800 border-rose-200', Icon: XCircle },
  SUSPENDED: { bg: 'bg-rose-50 text-rose-800 border-rose-200', Icon: ShieldAlert },
  DISPUTED: { bg: 'bg-rose-50 text-rose-800 border-rose-200', Icon: ShieldAlert },
  WARNING: { bg: 'bg-rose-50 text-rose-800 border-rose-200', Icon: ShieldAlert },
};

export function StatusBadge({ status }: { status: string }) {
  const { t, tr } = useI18n();
  const cfg = STYLE_MAP[status] || { bg: 'bg-slate-100 text-slate-700 border-slate-200', Icon: Clock };
  const Icon = cfg.Icon;
  const humanFallback = status
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
  const label = tr(t.statuses as Record<string, string>, status, humanFallback);

  return (
    <span className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.bg}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
