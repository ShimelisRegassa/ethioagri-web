'use client';

import React from 'react';
import Link from 'next/link';
import { Lock, LogIn, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { getActiveRole, isStaffPortalRole, type CanonicalRole } from '@/lib/workspaces';

export function WorkspaceGuard({
  allowedRoles,
  children,
}: {
  allowedRoles?: CanonicalRole[];
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const { user, loading } = useAuth();
  const activeRole = getActiveRole(user);

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600 shadow-sm">
        {t.common.loading}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-medium text-slate-700">{t.errors.UNAUTHORIZED}</p>
        <Link
          href="/login"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-brand-700"
        >
          <LogIn className="h-4 w-4" />
          <span>{t.nav.login}</span>
        </Link>
      </div>
    );
  }

  if (allowedRoles && allowedRoles.length > 0 && (!activeRole || !allowedRoles.includes(activeRole))) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-8 text-center shadow-sm">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-rose-100 text-rose-700">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-rose-950">{t.portals.restrictedTitle}</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-rose-800">{t.portals.restrictedBody}</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Link
            href="/dashboard"
            className="rounded-xl bg-brand-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-800"
          >
            {t.portals.returnDashboard}
          </Link>
          <Link
            href="/profile"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {t.portals.switchWorkspace}
          </Link>
        </div>
      </div>
    );
  }

  if (allowedRoles && allowedRoles.length > 0 && !isStaffPortalRole(activeRole) && (user.verificationLevel ?? 1) < 4) {
    const curLevel = user.verificationLevel ?? 1;
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-white p-7 shadow-sm space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Final Verification Required (Level {curLevel} / 4)</h2>
            <p className="text-xs text-slate-600">
              For platform security, you must reach Level 4 verification before using this portal.
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1.5">
          <p className="font-bold text-slate-900">What you need to submit for Admin approval:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>National ID / Kebele ID (front & back or PDF)</li>
            <li>Business, Cooperative, Farm, or Transport License / Plate document (if applicable)</li>
            <li>Verified phone number & region details</li>
          </ul>
          <p className="pt-1 text-slate-500">Once you submit your documents, the Admin reviews and upgrades your account to Level 4.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/profile?tab=verification"
            className="rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-brand-700"
          >
            Submit Verification Documents →
          </Link>
          <Link
            href="/dashboard"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {t.portals.returnDashboard}
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
