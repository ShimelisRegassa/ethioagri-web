'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getProductFallbackImage } from '@/lib/product-images';
import { WeatherConditionBadge } from '@/components/WeatherConditionBadge';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Compass,
  Droplets,
  Headphones,
  Mail,
  MapPin,
  Megaphone,
  MessageCircle,
  Pause,
  Play,
  Search,
  ShieldCheck,
  Sprout,
  Store,
  Stethoscope,
  Tractor,
  TrendingUp,
  Truck,
  UserCheck,
  Wallet,
  Warehouse,
} from 'lucide-react';
import { useI18n } from '@/i18n';
import { apiRequest, resolveAssetUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { StatusBadge } from '@/components/StatusBadge';

interface ListingPreview {
  id: string;
  product_name: string;
  category_code: string;
  crop_code: string | null;
  available_quantity: string;
  unit: string;
  price_per_unit: string;
  location: string;
  seller_name: string;
  seller_verified: boolean;
  primary_image_url?: string | null;
  status: string;
}

interface MarketPriceRow {
  id: string;
  crop_code: string;
  commodity_name: string;
  market_name: string;
  region: string;
  unit: string;
  wholesale_price: string;
  retail_price: string;
  source: string;
  recorded_at: string;
}

interface WeatherRow {
  id: string;
  region: string;
  forecast_date: string;
  condition_code: string;
  temp_min: string;
  temp_max: string;
  rainfall_mm: string;
  humidity_pct: number;
  advisory_code: string;
}

interface WeatherAlertRow {
  id: string;
  region: string;
  severity: string;
  title_code: string;
  message_code: string;
}

interface SlideRow {
  id: string;
  title_en: string;
  title_om: string;
  title_am: string;
  subtitle_en: string;
  subtitle_om: string;
  subtitle_am: string;
  cta_text_en: string;
  cta_text_om: string;
  cta_text_am: string;
  cta_link: string;
  desktop_image_url: string;
  mobile_image_url?: string | null;
}

interface ContentRow {
  id: string;
  category?: string;
  title_key?: string | null;
  body_key?: string | null;
  custom_title?: string | null;
  custom_body?: string | null;
  location?: string | null;
  event_date?: string | null;
  cta_link?: string | null;
}

interface AdRow {
  id: string;
  title: string;
  description: string;
  category: string;
  advertiser_name: string;
  destination_url: string;
  banner_image_url?: string | null;
}

interface ConsultantRow {
  id: string;
  full_name: string;
  avatar_url?: string | null;
  specialization: string;
  qualifications: string;
  experience_years: number;
  service_regions: string;
}

interface CoopRow {
  id: string;
  cooperative_name: string;
  location: string;
  representative_name: string;
  description: string;
  verification_status: string;
}

interface KnowledgeRow {
  id: string;
  title_en: string;
  title_om?: string;
  title_am?: string;
  summary_en: string;
  summary_om?: string;
  summary_am?: string;
  category: string;
}

interface HomeStats {
  activeListingsCount: number;
  trackedMarketsCount: number;
  verifiedConsultantsCount: number;
  cooperativesCount: number;
}

export default function HomePage() {
  const { t, lang, tr, trNotif } = useI18n();
  const { user } = useAuth();

  const [listings, setListings] = useState<ListingPreview[]>([]);
  const [prices, setPrices] = useState<MarketPriceRow[]>([]);
  const [weather, setWeather] = useState<WeatherRow[]>([]);
  const [weatherAlerts, setWeatherAlerts] = useState<WeatherAlertRow[]>([]);
  const [slides, setSlides] = useState<SlideRow[]>([]);
  const [announcements, setAnnouncements] = useState<ContentRow[]>([]);
  const [news, setNews] = useState<ContentRow[]>([]);
  const [events, setEvents] = useState<ContentRow[]>([]);
  const [ads, setAds] = useState<AdRow[]>([]);
  const [consultants, setConsultants] = useState<ConsultantRow[]>([]);
  const [cooperatives, setCooperatives] = useState<CoopRow[]>([]);
  const [knowledge, setKnowledge] = useState<KnowledgeRow[]>([]);
  const [stats, setStats] = useState<HomeStats | null>(null);
  const [loading, setLoading] = useState(true);

  const [activeSlide, setActiveSlide] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [activeAdIdx, setActiveAdIdx] = useState(0);
  const [adsPaused, setAdsPaused] = useState(false);
  const [activePriceIdx, setActivePriceIdx] = useState(0);
  const [activeWeatherIdx, setActiveWeatherIdx] = useState(0);

  useEffect(() => {
    Promise.all([
      apiRequest<{ items: ListingPreview[] }>('/listings?limit=4').catch(() => ({ items: [] })),
      apiRequest<MarketPriceRow[]>('/market-prices').catch(() => []),
      apiRequest<{ forecasts: WeatherRow[]; alerts?: WeatherAlertRow[] }>('/weather/forecast').catch(() => ({ forecasts: [], alerts: [] })),
      apiRequest<{
        slides: SlideRow[];
        announcements: ContentRow[];
        news: ContentRow[];
        events: ContentRow[];
        advertisements: AdRow[];
        featuredConsultants: ConsultantRow[];
        featuredCooperatives: CoopRow[];
        stats?: HomeStats;
      }>('/homepage/bundle').catch(() => null),
      apiRequest<KnowledgeRow[]>('/knowledge').catch(() => []),
    ])
      .then(([listRes, priceRes, weatherRes, bundle, knowRes]) => {
        setListings(listRes.items || []);
        setPrices(priceRes || []);
        setWeather(weatherRes.forecasts || []);
        setWeatherAlerts(weatherRes.alerts || []);
        setKnowledge((knowRes || []).slice(0, 3));
        if (bundle) {
          setSlides(bundle.slides || []);
          setAnnouncements(bundle.announcements || []);
          setNews(bundle.news || []);
          setEvents(bundle.events || []);
          setAds(bundle.advertisements || []);
          setConsultants(bundle.featuredConsultants || []);
          setCooperatives(bundle.featuredCooperatives || []);
          if (bundle.stats) setStats(bundle.stats);
          (bundle.advertisements || []).slice(0, 4).forEach((ad) => {
            apiRequest(`/ads/${ad.id}/view`, { method: 'POST' }).catch(() => {});
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const fallbackSlides: SlideRow[] = [
    {
      id: 'f1',
      desktop_image_url: '/images/hero-teff-highlands.jpg',
      mobile_image_url: null,
      title_en: t.home.slide1Title,
      title_om: t.home.slide1Title,
      title_am: t.home.slide1Title,
      subtitle_en: t.home.slide1Subtitle,
      subtitle_om: t.home.slide1Subtitle,
      subtitle_am: t.home.slide1Subtitle,
      cta_text_en: t.home.ctaMarketplace,
      cta_text_om: t.home.ctaMarketplace,
      cta_text_am: t.home.ctaMarketplace,
      cta_link: '/marketplace',
    },
    {
      id: 'f2',
      desktop_image_url: '/images/hero-irrigation-farmers.jpg',
      mobile_image_url: null,
      title_en: t.home.slide2Title,
      title_om: t.home.slide2Title,
      title_am: t.home.slide2Title,
      subtitle_en: t.home.slide2Subtitle,
      subtitle_om: t.home.slide2Subtitle,
      subtitle_am: t.home.slide2Subtitle,
      cta_text_en: t.nav.services,
      cta_text_om: t.nav.services,
      cta_text_am: t.nav.services,
      cta_link: '/services',
    },
    {
      id: 'f3',
      desktop_image_url: '/images/hero-coffee-harvest.jpg',
      mobile_image_url: null,
      title_en: t.home.slide3Title,
      title_om: t.home.slide3Title,
      title_am: t.home.slide3Title,
      subtitle_en: t.home.slide3Subtitle,
      subtitle_om: t.home.slide3Subtitle,
      subtitle_am: t.home.slide3Subtitle,
      cta_text_en: t.home.portalPricesTitle,
      cta_text_om: t.home.portalPricesTitle,
      cta_text_am: t.home.portalPricesTitle,
      cta_link: '/services?tab=prices',
    },
    {
      id: 'f4',
      desktop_image_url: '/images/hero-market-grain.jpg',
      mobile_image_url: null,
      title_en: t.home.slide4Title,
      title_om: t.home.slide4Title,
      title_am: t.home.slide4Title,
      subtitle_en: t.home.slide4Subtitle,
      subtitle_om: t.home.slide4Subtitle,
      subtitle_am: t.home.slide4Subtitle,
      cta_text_en: t.home.ctaRegister,
      cta_text_om: t.home.ctaRegister,
      cta_text_am: t.home.ctaRegister,
      cta_link: '/register',
    },
  ];

  const effectiveSlides = slides.length > 0 ? slides : fallbackSlides;

  useEffect(() => {
    if (carouselPaused || effectiveSlides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % effectiveSlides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [carouselPaused, effectiveSlides.length]);

  useEffect(() => {
    if (prices.length <= 1) return;
    const timer = setInterval(() => {
      setActivePriceIdx((prev) => (prev + 1) % prices.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [prices.length]);

  useEffect(() => {
    if (weather.length <= 1) return;
    const timer = setInterval(() => {
      setActiveWeatherIdx((prev) => (prev + 1) % weather.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [weather.length]);

  useEffect(() => {
    if (adsPaused || ads.length <= 1) return;
    const timer = setInterval(() => {
      setActiveAdIdx((prev) => (prev + 1) % ads.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [adsPaused, ads.length]);

  const currentIdx = activeSlide % effectiveSlides.length;
  const currentSlide = effectiveSlides[currentIdx] || effectiveSlides[0];
  const slideTitle = (s: SlideRow) => (lang === 'om' ? s.title_om || s.title_en : lang === 'am' ? s.title_am || s.title_en : s.title_en);
  const slideSubtitle = (s: SlideRow) => (lang === 'om' ? s.subtitle_om || s.subtitle_en : lang === 'am' ? s.subtitle_am || s.subtitle_en : s.subtitle_en);
  const slideCta = (s: SlideRow) => (lang === 'om' ? s.cta_text_om || s.cta_text_en : lang === 'am' ? s.cta_text_am || s.cta_text_en : s.cta_text_en);

  const portals = [
    { href: '/marketplace', Icon: Store, title: t.home.portalMarketplaceTitle, desc: t.home.portalMarketplaceDesc },
    { href: '/services?tab=prices', Icon: TrendingUp, title: t.home.portalPricesTitle, desc: t.home.portalPricesDesc },
    { href: '/services?tab=weather', Icon: CloudSun, title: t.home.portalWeatherTitle, desc: t.home.portalWeatherDesc },
    { href: '/services?tab=inputs', Icon: Sprout, title: t.services.tabInputs, desc: t.home.pillar3Desc },
    { href: '/ai', Icon: Stethoscope, title: t.home.portalExpertsTitle, desc: t.home.portalExpertsDesc },
  ];

  const steps = [
    { step: 'STEP 1', Icon: UserCheck, title: t.home.step1Title, desc: t.home.step1Desc },
    { step: 'STEP 2', Icon: Store, title: t.home.step2Title, desc: t.home.step2Desc },
    { step: 'STEP 3', Icon: Wallet, title: t.home.step3Title, desc: t.home.step3Desc },
    { step: 'STEP 4', Icon: Truck, title: t.home.step4Title, desc: t.home.step4Desc },
  ];

  const spotlightPrice = prices[activePriceIdx] || null;
  const spotlightWeather = weather[activeWeatherIdx] || null;
  const topChartPrices = prices.slice(0, 5);
  const maxChartPrice = Math.max(1, ...topChartPrices.map((p) => Number(p.retail_price || 0)));
  const bulletins = [...announcements, ...news, ...events];

  return (
    <div className="space-y-12">
      {/* 1. Executive Hero Carousel + Service Dock */}
      <section className="relative">
        <div className="relative min-h-[430px] sm:min-h-[500px] overflow-hidden rounded-3xl bg-brand-900 shadow-2xl ring-1 ring-black/10">
          {effectiveSlides.map((s, idx) => {
            const desktopSrc = resolveAssetUrl(s.desktop_image_url) || '/images/hero-teff-highlands.jpg';
            const mobileSrc = s.mobile_image_url ? resolveAssetUrl(s.mobile_image_url) || undefined : undefined;
            const visible = idx === currentIdx;
            return (
              <div
                key={s.id}
                className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                  visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              >
                <picture className="block h-full w-full">
                  {mobileSrc && <source media="(max-width: 639px)" srcSet={mobileSrc} />}
                  <img
                    src={desktopSrc}
                    alt={slideTitle(s)}
                    className={`block h-full w-full object-cover transition-transform duration-[5500ms] ease-out ${
                      visible ? 'scale-105' : 'scale-100'
                    }`}
                  />
                </picture>
                <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-brand-950/55 to-transparent" />
              </div>
            );
          })}

          <div className="relative z-10 flex min-h-[430px] sm:min-h-[500px] flex-col justify-between p-6 sm:p-10 lg:p-14">
            <div className="max-w-2xl space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-amber-400/20 px-3.5 py-1 text-xs font-bold tracking-wide text-amber-200 backdrop-blur-sm">
                  <Compass className="h-3.5 w-3.5" />
                  <span>{t.home.heroBadge}</span>
                </span>
                <span className="rounded-full bg-black/35 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 backdrop-blur-sm">
                  {currentIdx + 1} / {effectiveSlides.length}
                </span>
              </div>

              <h1 className="text-2xl font-extrabold leading-tight text-white drop-shadow-sm sm:text-4xl lg:text-[44px]">
                {slideTitle(currentSlide)}
              </h1>
              <p className="text-sm leading-relaxed text-emerald-50/95 sm:text-base max-w-xl">
                {slideSubtitle(currentSlide)}
              </p>

              <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:gap-3 pt-2">
                <Link
                  href={currentSlide.cta_link || '/marketplace'}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-amber-300"
                >
                  <span>{slideCta(currentSlide)}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                {user ? (
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/40 bg-white/15 px-5 py-3 text-sm font-bold text-white backdrop-blur-md hover:bg-white/25"
                  >
                    <span>{t.home.ctaDashboard}</span>
                  </Link>
                ) : (
                  <Link
                    href="/register"
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/40 bg-white/15 px-5 py-3 text-sm font-bold text-white backdrop-blur-md hover:bg-white/25"
                  >
                    <span>{t.home.ctaRegister}</span>
                  </Link>
                )}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between pt-4 pb-6 sm:pb-12">
              <div className="flex items-center gap-2">
                {effectiveSlides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`${t.home.slideIndicator} ${idx + 1}`}
                    className={`h-2.5 min-h-0 rounded-full transition-all ${
                      idx === currentIdx ? 'w-9 bg-amber-400' : 'w-2.5 bg-white/55 hover:bg-white/85'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCarouselPaused((p) => !p)}
                  aria-label={carouselPaused ? t.home.carouselPlayLabel : t.home.carouselPauseLabel}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-black/35 text-white backdrop-blur hover:bg-black/55"
                >
                  {carouselPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSlide((prev) => (prev - 1 + effectiveSlides.length) % effectiveSlides.length)}
                  aria-label={t.home.prevSlide}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-black/35 text-white backdrop-blur hover:bg-black/55"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSlide((prev) => (prev + 1) % effectiveSlides.length)}
                  aria-label={t.home.nextSlide}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-black/35 text-white backdrop-blur hover:bg-black/55"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Service Dock */}
        <div className="relative z-20 mx-auto mt-4 sm:-mt-8 grid max-w-6xl gap-3.5 px-2 sm:grid-cols-2 lg:grid-cols-5">
          {portals.map(({ href, Icon, title, desc }) => (
            <Link
              key={title}
              href={href}
              className="group flex items-start gap-3 rounded-2xl border border-slate-200/80 border-t-4 border-t-brand-600 dark:border-t-emerald-500 bg-white/95 backdrop-blur p-4 shadow-lg ring-1 ring-emerald-950/5 transition hover:border-t-amber-500 hover:shadow-xl"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 group-hover:bg-brand-600 group-hover:text-white transition-all shadow-sm">
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="min-h-[2.5rem] text-sm font-extrabold leading-5 text-slate-900 group-hover:text-brand-700">{title}</h2>
                <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 2. Live Platform Snapshot Strip & Quick Search */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-brand-700">
              <Store className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-lg font-extrabold leading-tight text-slate-900">
                {stats ? stats.activeListingsCount : listings.length}
              </p>
              <p className="truncate text-[11px] font-semibold text-slate-500">{t.home.featuredListingsTitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <BarChart3 className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-lg font-extrabold leading-tight text-slate-900">
                {stats ? stats.trackedMarketsCount : prices.length}
              </p>
              <p className="truncate text-[11px] font-semibold text-slate-500">{t.home.metricMarkets}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-brand-700">
              <Award className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-lg font-extrabold leading-tight text-slate-900">
                {stats ? stats.verifiedConsultantsCount : consultants.length}
              </p>
              <p className="truncate text-[11px] font-semibold text-slate-500">{t.home.consultantsTitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-brand-700">
              <Building2 className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-lg font-extrabold leading-tight text-slate-900">
                {stats ? stats.cooperativesCount : cooperatives.length}
              </p>
              <p className="truncate text-[11px] font-semibold text-slate-500">{t.home.cooperativesTitle}</p>
            </div>
          </div>
        </div>

        <form action="/marketplace" method="GET" className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              name="q"
              placeholder={t.marketplace.searchPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-brand-600 focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand-700"
          >
            <Search className="h-4 w-4" />
            <span>{t.nav.marketplace}</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {(['TEFF', 'MAIZE', 'COFFEE', 'WHEAT', 'ONION', 'HARICOT_BEAN'] as const).map((cropCode) => (
            <Link
              key={cropCode}
              href={`/marketplace?q=${encodeURIComponent(tr(t.crops as Record<string, string>, cropCode))}`}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-semibold text-slate-700 transition hover:border-brand-500 hover:text-brand-700"
            >
              <Sprout className="h-3 w-3 text-brand-600" />
              <span>{tr(t.crops as Record<string, string>, cropCode)}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. How EthioAgri Works (WeGo-style 4-Step Minimalist Cards) */}
      <section className="space-y-8">
        <div className="mx-auto max-w-2xl text-center space-y-2">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {t.home.howTitle}
          </h2>
          <p className="text-sm text-slate-600">{t.home.howSubtitle}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ step, Icon, title, desc }) => (
            <div
              key={step}
              className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4 transition hover:border-brand-500"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{step}</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">{title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Featured Agricultural Produce */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{t.home.featuredListingsTitle}</h2>
            <p className="mt-1 text-sm text-slate-600">{t.home.portalMarketplaceDesc}</p>
          </div>
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-50"
          >
            <span>{t.home.viewAllListings}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-8 text-center text-sm text-slate-500">{t.common.loading}</div>
        ) : listings.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-8 text-center text-sm text-slate-500">{t.marketplace.noListings}</div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {listings.map((item) => (
              <Link
                key={item.id}
                href={`/marketplace/${item.id}`}
                className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition hover:border-brand-500"
              >
                <div>
                  <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                    <img
                      src={(item.primary_image_url ? resolveAssetUrl(item.primary_image_url) : undefined) || getProductFallbackImage(item.category_code, item.crop_code, item.product_name)}
                      alt={item.product_name}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                      <span className="truncate rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-slate-900 shadow-xs">
                        {tr(t.categories as Record<string, string>, item.category_code)}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                  </div>
                  <div className="p-4">
                    <h3 className="font-bold text-slate-900 group-hover:text-brand-700 line-clamp-1">{item.product_name}</h3>
                    <p className="min-h-[1rem] text-xs font-semibold text-brand-600">
                      {item.crop_code ? tr(t.crops as Record<string, string>, item.crop_code) : '\u00A0'}
                    </p>
                    <p className="mt-2 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.location}</span>
                    </p>
                  </div>
                </div>
                <div className="border-t border-slate-100 px-4 py-3 bg-slate-50/50">
                  <p className="text-base font-extrabold text-slate-900">
                    {Number(item.price_per_unit).toLocaleString()} {t.common.etb}{' '}
                    <span className="text-xs font-normal text-slate-500">/ {tr(t.units as Record<string, string>, item.unit)}</span>
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {t.marketplace.availableStock}: {item.available_quantity} {tr(t.units as Record<string, string>, item.unit)}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1">
                      <span className="truncate max-w-[90px]">{item.seller_name}</span>
                      {item.seller_verified && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" aria-label={t.common.verified} />}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 5. Market Price Intelligence & Regional Weather Snapshot */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-slate-900">
              <BarChart3 className="h-5 w-5 text-brand-600" />
              <span>{t.home.insightsTitle}</span>
            </h2>
            <p className="mt-1 text-sm text-slate-600">{t.home.insightsSubtitle}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{t.home.autoRotatingLabel}</span>
          </span>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          <div className="rounded-2xl bg-gradient-to-br from-brand-900 to-brand-700 p-5 text-white flex flex-col justify-between">
            <div>
              <div className="flex min-h-[1.5rem] items-center justify-between gap-2 text-xs text-emerald-200">
                <span className="font-bold uppercase tracking-wider">{t.home.livePriceSpotlight}</span>
                <span className="shrink-0 rounded bg-white/15 px-2 py-0.5 text-[11px]">{t.common.sampleDataBadge}</span>
              </div>
              {spotlightPrice ? (
                <div className="mt-4 space-y-2">
                  <p className="text-lg font-extrabold">{tr(t.crops as Record<string, string>, spotlightPrice.crop_code)}</p>
                  <p className="text-xs text-emerald-100">
                    {spotlightPrice.market_name} · {tr(t.regions as Record<string, string>, spotlightPrice.region)}
                  </p>
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div className="rounded-xl bg-white/10 p-3">
                      <p className="text-[11px] text-emerald-200">{t.services.wholesale}</p>
                      <p className="mt-0.5 text-lg font-extrabold">
                        {Number(spotlightPrice.wholesale_price).toLocaleString()} {t.common.etb}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/15 p-3 border border-amber-300/30">
                      <p className="text-[11px] text-amber-200">{t.services.retail}</p>
                      <p className="mt-0.5 text-lg font-extrabold text-amber-300">
                        {Number(spotlightPrice.retail_price).toLocaleString()} {t.common.etb}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-6 text-sm text-emerald-100">{t.common.loading}</p>
              )}
            </div>

            {prices.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5 pt-3 border-t border-white/15">
                {prices.slice(0, 6).map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setActivePriceIdx(idx)}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                      idx === activePriceIdx ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-emerald-100 hover:bg-white/20'
                    }`}
                  >
                    {tr(t.crops as Record<string, string>, p.crop_code)}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 space-y-3">
            <h3 className="flex min-h-[1.5rem] items-center text-sm font-bold text-slate-900">{t.services.retail}</h3>
            {topChartPrices.length === 0 ? (
              <p className="text-xs text-slate-500">{t.common.loading}</p>
            ) : (
              <div className="space-y-3 pt-1">
                {topChartPrices.map((p) => {
                  const pct = Math.round((Number(p.retail_price || 0) / maxChartPrice) * 100);
                  const isSpotlit = spotlightPrice?.id === p.id;
                  return (
                    <div key={p.id} className="space-y-1">
                      <div className="flex justify-between gap-2 text-xs font-semibold text-slate-700">
                        <span className="truncate">{tr(t.crops as Record<string, string>, p.crop_code)} · {p.market_name}</span>
                        <span className={`shrink-0 font-mono ${isSpotlit ? 'text-amber-600 font-bold' : 'text-brand-700'}`}>
                          {Number(p.retail_price).toLocaleString()}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div className={`h-full rounded-full transition-all ${isSpotlit ? 'bg-amber-500' : 'bg-brand-600'}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex min-h-[1.5rem] items-center justify-between text-xs font-bold text-brand-700">
                <span className="flex items-center gap-1.5">
                  <CloudSun className="h-4 w-4 text-amber-500" />
                  <span>{t.home.weatherSnapshotTitle}</span>
                </span>
                <span className="shrink-0 text-[11px] font-medium text-slate-500">{weather.length} {t.home.metricMarkets}</span>
              </div>
              {spotlightWeather ? (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-extrabold text-slate-900">
                      {tr(t.regions as Record<string, string>, spotlightWeather.region)}
                    </span>
                    <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                      {spotlightWeather.temp_min}°–{spotlightWeather.temp_max}°C
                    </span>
                  </div>
                  <div className="pt-0.5">
                    <WeatherConditionBadge
                      conditionCode={spotlightWeather.condition_code}
                      label={tr(t.weatherCodes as Record<string, string>, spotlightWeather.condition_code)}
                      size="sm"
                    />
                  </div>
                  <p className="flex items-center gap-1.5 text-xs text-slate-600">
                    <Droplets className="h-3.5 w-3.5 text-brand-600" />
                    <span>{spotlightWeather.rainfall_mm} mm · {t.services.humidity}: {spotlightWeather.humidity_pct}%</span>
                  </p>
                  <p className="rounded-xl bg-emerald-50 border border-emerald-100 px-3 py-2 text-xs text-emerald-900">
                    {tr(t.weatherCodes as Record<string, string>, spotlightWeather.advisory_code)}
                  </p>
                </div>
              ) : (
                <p className="mt-6 text-xs text-slate-500">{t.common.loading}</p>
              )}
            </div>
            {weatherAlerts.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
                <strong>{tr(t.regions as Record<string, string>, weatherAlerts[0].region)}:</strong> {t.weatherCodes.ALERT_RAIN_TITLE}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 6. Sponsored Advertisements */}
      {ads.length > 0 && (() => {
        const adIdx = activeAdIdx % ads.length;
        const currentAd = ads[adIdx];
        const adBg = resolveAssetUrl(currentAd.banner_image_url) || '/images/hero-teff-highlands.jpg';
        return (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{t.home.sponsoredAdsTitle}</h2>
              {ads.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveAdIdx((prev) => (prev - 1 + ads.length) % ads.length)}
                    className="rounded-full border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50"
                    aria-label={t.portals.prevPage}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdsPaused((p) => !p)}
                    className="rounded-full border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50"
                    aria-label={adsPaused ? 'Play ads' : 'Pause ads'}
                  >
                    {adsPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveAdIdx((prev) => (prev + 1) % ads.length)}
                    className="rounded-full border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50"
                    aria-label={t.portals.nextPage}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 min-h-[230px] sm:min-h-[260px] flex items-end">
              <img
                src={adBg}
                alt={currentAd.title}
                className="absolute inset-0 h-full w-full object-cover transition-all duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-900/70 to-slate-950/35" />

              <div className="relative z-10 flex w-full flex-col justify-between gap-4 p-6 sm:p-8 sm:flex-row sm:items-end">
                <div className="max-w-2xl space-y-2 text-white">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-amber-400 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-950">
                      {t.home.sponsoredBadge}
                    </span>
                    <span className="text-xs font-semibold text-emerald-200">{currentAd.advertiser_name}</span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-extrabold leading-tight">{currentAd.title}</h3>
                  <p className="text-sm text-slate-200 line-clamp-2">{currentAd.description}</p>
                </div>

                <Link
                  href={currentAd.destination_url || '/services'}
                  onClick={() => {
                    apiRequest(`/ads/${currentAd.id}/click`, { method: 'POST' }).catch(() => {});
                  }}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
                >
                  <span>{t.common.viewDetails}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </section>
        );
      })()}

      {/* 7. Knowledge Library & Bulletins */}
      <section className={`grid gap-6 ${bulletins.length > 0 ? 'lg:grid-cols-2' : ''}`}>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <BookOpen className="h-5 w-5 text-brand-600" />
              <span>{t.home.knowledgeShowcaseTitle}</span>
            </h2>
            <Link href="/services?tab=knowledge" className="text-xs font-bold text-brand-600 hover:underline">
              {t.home.viewAllListings} →
            </Link>
          </div>
          {knowledge.length === 0 ? (
            <p className="text-xs text-slate-500">{t.common.noData}</p>
          ) : (
            <div className="grid gap-3">
              {knowledge.map((k) => {
                const kTitle = lang === 'om' ? k.title_om || k.title_en : lang === 'am' ? k.title_am || k.title_en : k.title_en;
                const kSummary = lang === 'om' ? k.summary_om || k.summary_en : lang === 'am' ? k.summary_am || k.summary_en : k.summary_en;
                return (
                  <Link key={k.id} href="/services?tab=knowledge" className="block rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 hover:border-brand-500 transition">
                    <p className="font-bold text-sm text-slate-900">{kTitle}</p>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">{kSummary}</p>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {bulletins.length > 0 && (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
                <Megaphone className="h-5 w-5 text-amber-500" />
                <span>{t.home.newsTitle}</span>
              </h2>
              <Link href="/services" className="text-xs font-bold text-brand-600 hover:underline">
                {t.nav.services} →
              </Link>
            </div>
            <div className="space-y-2.5">
              {bulletins.slice(0, 4).map((b) => (
                <div key={b.id} className="rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-slate-900">
                      {b.custom_title || (b.title_key ? trNotif(b.title_key) : t.common.brandName)}
                    </p>
                    {b.event_date && (
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                        <Calendar className="h-3 w-3" /> {b.event_date.slice(0, 10)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-slate-600 line-clamp-2">
                    {b.custom_body || (b.body_key ? trNotif(b.body_key) : '')}
                  </p>
                  {b.cta_link && (
                    <Link href={b.cta_link} className="mt-1.5 inline-block font-bold text-brand-600 hover:underline">
                      {t.home.viewAllListings} →
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 8. Featured Consultants & Cooperatives */}
      {(consultants.length > 0 || cooperatives.length > 0) && (
        <section className="grid gap-6 lg:grid-cols-2">
          {consultants.length > 0 && (
            <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
                  <Award className="h-5 w-5 shrink-0 text-brand-600" />
                  <span>{t.home.consultantsTitle}</span>
                </h2>
                <Link href="/services?tab=experts" className="shrink-0 whitespace-nowrap text-xs font-bold text-brand-600 hover:underline">
                  {t.services.tabExperts} →
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {consultants.map((c) => (
                  <div key={c.id} className="min-w-0 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 text-xs space-y-1">
                    <div className="flex items-center gap-2.5">
                      {c.avatar_url && <img src={resolveAssetUrl(c.avatar_url) || undefined} alt={c.full_name} className="h-8 w-8 rounded-full object-cover" />}
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900">{c.full_name}</p>
                        <p className="truncate text-[11px] font-semibold text-brand-600">{c.specialization}</p>
                      </div>
                    </div>
                    <p className="text-slate-600 line-clamp-2">{c.qualifications}</p>
                    <p className="text-[11px] text-slate-500">{c.service_regions || 'National'}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {cooperatives.length > 0 && (
            <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
                  <Building2 className="h-5 w-5 shrink-0 text-brand-600" />
                  <span>{t.home.cooperativesTitle}</span>
                </h2>
                <Link href="/services?tab=cooperatives" className="shrink-0 whitespace-nowrap text-xs font-bold text-brand-600 hover:underline">
                  {t.services.tabCooperatives} →
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {cooperatives.map((cp) => (
                  <div key={cp.id} className="min-w-0 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 truncate font-bold text-slate-900">{cp.cooperative_name}</p>
                      <StatusBadge status={cp.verification_status} />
                    </div>
                    <p className="text-slate-600">{cp.location}</p>
                    {cp.description && <p className="text-slate-500 line-clamp-2">{cp.description}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 9. Ecosystem Roles & Logistics */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">{t.home.aboutPlatformTitle}</h2>
            <p className="mt-1 text-xs text-slate-600">{t.common.tagline}</p>
          </div>
          <Link href="/register" className="shrink-0 whitespace-nowrap text-xs font-bold text-brand-600 hover:underline">
            {t.home.ctaRegister} →
          </Link>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            ['FARMER', 'BUYER', 'INPUT_SUPPLIER', 'CONSULTANT', 'TRANSPORT_PROVIDER', 'WAREHOUSE_PROVIDER', 'MACHINERY_PROVIDER', 'COOPERATIVE_MANAGER'] as const
          ).map((role) => (
            <span
              key={role}
              className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700"
            >
              {tr(t.roles as Record<string, string>, role)}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap gap-5 border-t border-slate-100 pt-4 text-xs font-bold text-brand-600">
          <Link href="/services?tab=machinery" className="inline-flex items-center gap-1.5 hover:underline"><Tractor className="h-4 w-4 text-amber-500" /> {t.services.tabMachinery}</Link>
          <Link href="/services?tab=transport" className="inline-flex items-center gap-1.5 hover:underline"><Truck className="h-4 w-4 text-sky-600" /> {t.services.tabTransport}</Link>
          <Link href="/services?tab=warehouses" className="inline-flex items-center gap-1.5 hover:underline"><Warehouse className="h-4 w-4 text-emerald-600" /> {t.services.tabWarehouses}</Link>
        </div>
      </section>

      {/* 10. Trust, Safety & Direct Support (WeGo-style clean 3-card row + Contact CTA) */}
      <section className="space-y-8">
        <div className="mx-auto max-w-2xl text-center space-y-2">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {t.supportPage.title}
          </h2>
          <p className="text-sm text-slate-600">{t.supportPage.subtitle}</p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center space-y-3">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <h3 className="text-base font-bold text-slate-900">{t.home.pilotSafeguardTitle}</h3>
            <p className="text-xs leading-relaxed text-slate-600">{t.home.pilotSafeguardBody}</p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center space-y-3">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Headphones className="h-5 w-5" />
            </span>
            <h3 className="text-base font-bold text-slate-900">{t.supportPage.faq1Q}</h3>
            <p className="text-xs leading-relaxed text-slate-600">{t.supportPage.faq1A}</p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center space-y-3">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Compass className="h-5 w-5" />
            </span>
            <h3 className="text-base font-bold text-slate-900">{t.supportPage.faq3Q}</h3>
            <p className="text-xs leading-relaxed text-slate-600">{t.supportPage.faq3A}</p>
          </div>
        </div>

        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200/80 bg-white p-6 text-center space-y-4">
          <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:justify-center text-xs">
            <a
              href={`mailto:${t.home.footerEmail}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-semibold text-slate-800 hover:bg-slate-100"
            >
              <Mail className="h-3.5 w-3.5 text-brand-600" />
              <span className="truncate">{t.home.footerEmail}</span>
            </a>
            <a
              href="https://t.me/Redeemed2334"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 font-semibold text-slate-800 hover:bg-slate-100"
            >
              <MessageCircle className="h-3.5 w-3.5 text-sky-600" />
              <span>@Redeemed2334</span>
            </a>
            <Link
              href="/support"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-5 py-2.5 font-bold text-white hover:bg-brand-700"
            >
              <span>{t.supportPage.homeCta}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
