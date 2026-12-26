'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { am } from './am';
import { en, type TranslationDict } from './en';
import { om } from './om';

export type SupportedLang = 'en' | 'om' | 'am';

export const DICTIONARIES: Record<SupportedLang, TranslationDict> = {
  en,
  om,
  am,
};

interface I18nContextValue {
  lang: SupportedLang;
  setLang: (lang: SupportedLang) => void;
  t: TranslationDict;
  tr: (group: Record<string, string>, key: string | null | undefined, fallback?: string) => string;
  trError: (code?: string | null) => string;
  trNotif: (key: string, params?: Record<string, unknown>) => string;
  formatTemplate: (template: string, params?: Record<string, unknown>) => string;
}

const STORAGE_KEY = 'ethioagri_lang';

const I18nContext = createContext<I18nContextValue | null>(null);

export function formatTemplate(template: string, params?: Record<string, unknown>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, k: string) =>
    params[k] !== undefined && params[k] !== null ? String(params[k]) : `{${k}}`,
  );
}

const NOTIF_KEY_MAP: Record<string, keyof TranslationDict['notifications']> = {
  'notif.offer_received.title': 'offerReceivedTitle',
  'notif.offer_received.body': 'offerReceivedBody',
  'notif.offer_accepted.title': 'offerAcceptedTitle',
  'notif.offer_accepted.body': 'offerAcceptedBody',
  'notif.offer_rejected.title': 'offerRejectedTitle',
  'notif.offer_rejected.body': 'offerRejectedBody',
  'notif.offer_countered.title': 'offerCounteredTitle',
  'notif.offer_countered.body': 'offerCounteredBody',
  'notif.order_created.title': 'orderCreatedTitle',
  'notif.order_created.body': 'orderCreatedBody',
  'notif.order_status.title': 'orderStatusTitle',
  'notif.order_status.body': 'orderStatusBody',
  'notif.listing_moderated.title': 'listingModeratedTitle',
  'notif.listing_moderated.body': 'listingModeratedBody',
  'notif.consultation_requested.title': 'consultationRequestedTitle',
  'notif.consultation_requested.body': 'consultationRequestedBody',
  'notif.consultation_responded.title': 'consultationRespondedTitle',
  'notif.consultation_responded.body': 'consultationRespondedBody',
  'notif.delivery_proposed.title': 'deliveryProposedTitle',
  'notif.delivery_proposed.body': 'deliveryProposedBody',
  'notif.delivery_accepted.title': 'deliveryAcceptedTitle',
  'notif.delivery_accepted.body': 'deliveryAcceptedBody',
  'notif.transport_offer.title': 'transportOfferTitle',
  'notif.transport_offer.body': 'transportOfferBody',
  'notif.provider_selected.title': 'providerSelectedTitle',
  'notif.provider_selected.body': 'providerSelectedBody',
  'notif.pickup_confirmed.title': 'pickupConfirmedTitle',
  'notif.pickup_confirmed.body': 'pickupConfirmedBody',
  'notif.delivery_confirmed.title': 'deliveryConfirmedTitle',
  'notif.delivery_confirmed.body': 'deliveryConfirmedBody',
  'notif.delivery_disputed.title': 'deliveryDisputedTitle',
  'notif.delivery_disputed.body': 'deliveryDisputedBody',
  'notif.payment_submitted.title': 'paymentSubmittedTitle',
  'notif.payment_submitted.body': 'paymentSubmittedBody',
  'notif.payment_verified.title': 'paymentVerifiedTitle',
  'notif.payment_verified.body': 'paymentVerifiedBody',
  'notif.payment_failed.title': 'paymentFailedTitle',
  'notif.payment_failed.body': 'paymentFailedBody',
  'notif.account_registered.title': 'accountRegisteredTitle',
  'notif.account_registered.body': 'accountRegisteredBody',
  'notif.verification_submitted.title': 'verificationSubmittedTitle',
  'notif.verification_submitted.body': 'verificationSubmittedBody',
  'notif.verification_updated.title': 'verificationUpdatedTitle',
  'notif.verification_updated.body': 'verificationUpdatedBody',
  'notif.offer_withdrawn.title': 'offerWithdrawnTitle',
  'notif.offer_withdrawn.body': 'offerWithdrawnBody',
  'notif.input_order.title': 'inputOrderTitle',
  'notif.input_order.body': 'inputOrderBody',
  'notif.input_order_status.title': 'inputOrderStatusTitle',
  'notif.input_order_status.body': 'inputOrderStatusBody',
  'notif.transport_payment.title': 'transportPaymentTitle',
  'notif.transport_payment.body': 'transportPaymentBody',
  'notif.dispute_resolved.title': 'disputeResolvedTitle',
  'notif.dispute_resolved.body': 'disputeResolvedBody',
  'notif.machinery_booking.title': 'machineryBookingTitle',
  'notif.machinery_booking.body': 'machineryBookingBody',
  'notif.machinery_status.title': 'machineryStatusTitle',
  'notif.machinery_status.body': 'machineryStatusBody',
  'notif.transport_booking.title': 'transportBookingTitle',
  'notif.transport_booking.body': 'transportBookingBody',
  'notif.transport_status.title': 'transportStatusTitle',
  'notif.transport_status.body': 'transportStatusBody',
  'notif.warehouse_booking.title': 'warehouseBookingTitle',
  'notif.warehouse_booking.body': 'warehouseBookingBody',
  'notif.warehouse_status.title': 'warehouseStatusTitle',
  'notif.warehouse_status.body': 'warehouseStatusBody',
  'notif.qa_answered.title': 'qaAnsweredTitle',
  'notif.qa_answered.body': 'qaAnsweredBody',
  'notif.qa_accepted.title': 'qaAcceptedTitle',
  'notif.qa_accepted.body': 'qaAcceptedBody',
  'notif.application_status.title': 'applicationStatusTitle',
  'notif.application_status.body': 'applicationStatusBody',
  'notif.complaint_submitted.title': 'complaintSubmittedTitle',
  'notif.complaint_submitted.body': 'complaintSubmittedBody',
  'notif.complaint_updated.title': 'complaintUpdatedTitle',
  'notif.complaint_updated.body': 'complaintUpdatedBody',
  'notif.refund_requested.title': 'refundRequestedTitle',
  'notif.refund_requested.body': 'refundRequestedBody',
  'notif.refund_updated.title': 'refundUpdatedTitle',
  'notif.refund_updated.body': 'refundUpdatedBody',
  'notif.feedback_reviewed.title': 'feedbackReviewedTitle',
  'notif.feedback_reviewed.body': 'feedbackReviewedBody',
  'notif.ad_reviewed.title': 'adReviewedTitle',
  'notif.ad_reviewed.body': 'adReviewedBody',
  'announcement.pilot_welcome.title': 'announcementPilotWelcomeTitle',
  'announcement.pilot_welcome.body': 'announcementPilotWelcomeBody',
};

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<SupportedLang>('en');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as SupportedLang | null;
      if (saved && (saved === 'en' || saved === 'om' || saved === 'am')) {
        setLangState(saved);
        document.documentElement.lang = saved;
      } else {
        document.documentElement.lang = 'en';
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, []);

  const setLang = useCallback((next: SupportedLang) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // Ignore
    }
  }, []);

  const t = DICTIONARIES[lang];

  const tr = useCallback(
    (group: Record<string, string>, key: string | null | undefined, fallback?: string) => {
      if (!key) return fallback ?? '';
      return group[key] ?? fallback ?? key;
    },
    [],
  );

  const trError = useCallback(
    (code?: string | null) => {
      const errors = t.errors as Record<string, string>;
      if (!code) return errors.INTERNAL_ERROR;
      return errors[code] ?? errors.INTERNAL_ERROR;
    },
    [t],
  );

  const trNotif = useCallback(
    (key: string, params?: Record<string, unknown>) => {
      const mapped = NOTIF_KEY_MAP[key];
      const raw = mapped ? t.notifications[mapped] : key;
      const localizedParams = params ? { ...params } : undefined;
      if (localizedParams && typeof localizedParams.status === 'string') {
        const statuses = t.statuses as Record<string, string>;
        localizedParams.status = statuses[localizedParams.status] ?? localizedParams.status;
      }
      return formatTemplate(raw, localizedParams);
    },
    [t],
  );

  const value = useMemo<I18nContextValue>(
    () => ({ lang, setLang, t, tr, trError, trNotif, formatTemplate }),
    [lang, setLang, t, tr, trError, trNotif],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
