'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ShoppingBag } from 'lucide-react';
import { useI18n } from '@/i18n';

export default function OffersRedirectPage() {
  const { t } = useI18n();
  const router = useRouter();

  useEffect(() => {
    router.replace('/orders');
  }, [router]);

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-emerald-100 bg-white p-8 text-center shadow-sm space-y-4">
      <ShoppingBag className="mx-auto h-10 w-10 text-brand-700" />
      <h1 className="text-xl font-bold text-slate-900">{t.orders.title}</h1>
      <p className="text-sm text-slate-600">{t.marketplace.subtitle}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/marketplace" className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white">
          <span>{t.nav.marketplace}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        <Link href="/orders" className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2 text-xs font-bold text-brand-800">
          <span>{t.nav.orders}</span>
        </Link>
      </div>
    </div>
  );
}
