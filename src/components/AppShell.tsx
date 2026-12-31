'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Banknote,
  Bell,
  Bot,
  Briefcase,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Compass,
  FileSpreadsheet,
  Globe,
  Headphones,
  Home,
  Landmark,
  LayoutDashboard,
  LayoutGrid,
  Layers,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageSquareText,
  Moon,
  Package,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Store,
  Sun,
  Tractor,
  Trash2,
  Truck,
  User,
  Users,
  Warehouse,
  WifiOff,
  X,
} from 'lucide-react';
import { useI18n, type SupportedLang } from '@/i18n';
import { apiRequest, notifyNotificationsChanged, resolveAssetUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';
import { getActiveRole, getWorkspaceNavLinks, normalizeRole, type WorkspaceNavKey } from '@/lib/workspaces';

const LANG_META: { code: SupportedLang; short: string }[] = [
  { code: 'en', short: 'EN' },
  { code: 'om', short: 'OM' },
  { code: 'am', short: 'AM' },
];

function getNavIcon(key: WorkspaceNavKey) {
  switch (key) {
    case 'dashboard':
      return <LayoutDashboard className="h-4 w-4 shrink-0" />;
    case 'farms':
      return <Sprout className="h-4 w-4 shrink-0" />;
    case 'myListings':
      return <Package className="h-4 w-4 shrink-0" />;
    case 'marketplace':
      return <Store className="h-4 w-4 shrink-0" />;
    case 'offers':
      return <FileSpreadsheet className="h-4 w-4 shrink-0" />;
    case 'orders':
      return <Layers className="h-4 w-4 shrink-0" />;
    case 'consultations':
      return <MessageSquareText className="h-4 w-4 shrink-0" />;
    case 'supplierPortal':
      return <Package className="h-4 w-4 shrink-0" />;
    case 'supplierRequests':
      return <Layers className="h-4 w-4 shrink-0" />;
    case 'orderInputs':
      return <Package className="h-4 w-4 shrink-0" />;
    case 'bookMachinery':
      return <Tractor className="h-4 w-4 shrink-0" />;
    case 'bookWarehouse':
      return <Warehouse className="h-4 w-4 shrink-0" />;
    case 'transportPortal':
      return <Truck className="h-4 w-4 shrink-0" />;
    case 'warehousePortal':
      return <Warehouse className="h-4 w-4 shrink-0" />;
    case 'warehouseRequests':
      return <Layers className="h-4 w-4 shrink-0" />;
    case 'warehouseStored':
      return <Package className="h-4 w-4 shrink-0" />;
    case 'cooperativePortal':
      return <Briefcase className="h-4 w-4 shrink-0" />;
    case 'machineryPortal':
      return <Tractor className="h-4 w-4 shrink-0" />;
    case 'machineryRequests':
      return <Layers className="h-4 w-4 shrink-0" />;
    case 'services':
      return <Compass className="h-4 w-4 shrink-0" />;
    case 'aiAssistant':
      return <Bot className="h-4 w-4 shrink-0" />;
    case 'admin':
      return <Shield className="h-4 w-4 shrink-0" />;
    case 'complaints':
      return <ShieldAlert className="h-4 w-4 shrink-0" />;
    case 'notifications':
      return <Bell className="h-4 w-4 shrink-0" />;
    case 'profile':
      return <User className="h-4 w-4 shrink-0" />;
    case 'bankAccounts':
      return <Landmark className="h-4 w-4 shrink-0" />;
    case 'payments':
      return <Banknote className="h-4 w-4 shrink-0" />;
    case 'settings':
      return <Settings className="h-4 w-4 shrink-0" />;
    case 'mgmtOverview':
      return <LayoutDashboard className="h-4 w-4 shrink-0" />;
    case 'mgmtUsers':
      return <Users className="h-4 w-4 shrink-0" />;
    case 'mgmtOperations':
      return <ClipboardCheck className="h-4 w-4 shrink-0" />;
    case 'mgmtJobs':
      return <Briefcase className="h-4 w-4 shrink-0" />;
    case 'mgmtWebsite':
      return <Globe className="h-4 w-4 shrink-0" />;
    case 'mgmtSecurity':
      return <ShieldCheck className="h-4 w-4 shrink-0" />;
    default:
      return <Compass className="h-4 w-4 shrink-0" />;
  }
}

function WorkspaceSidebarLinks({
  links,
  pathname,
  unreadCount,
  navLabels,
  mobile = false,
}: {
  links: ReturnType<typeof getWorkspaceNavLinks>;
  pathname: string;
  unreadCount: number;
  navLabels: Record<string, string>;
  mobile?: boolean;
}) {
  const searchParams = useSearchParams();
  const currentSection = searchParams.get('section') || 'overview';
  const currentTab = searchParams.get('tab') || (pathname === '/supplier' ? 'products' : pathname === '/services' ? 'prices' : 'resources');

  const linkClass = (href: string) => {
    const [baseHref, query] = href.split('?');
    let active = false;
    if (query) {
      const qParams = new URLSearchParams(query);
      if (qParams.has('section')) {
        active = pathname === baseHref && qParams.get('section') === currentSection;
      } else if (qParams.has('tab')) {
        active = pathname === baseHref && qParams.get('tab') === currentTab;
      }
    } else {
      active = pathname === baseHref || (baseHref !== '/dashboard' && pathname.startsWith(baseHref));
    }
    return `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
      active
        ? 'bg-brand-700 text-white shadow-sm'
        : 'text-slate-700 hover:bg-emerald-50 hover:text-brand-800'
    }`;
  };

  if (mobile) {
    return (
      <div className="grid grid-cols-2 gap-1.5">
        {links.map((item) => (
          <Link key={item.href} href={item.href} className={linkClass(item.href)}>
            {getNavIcon(item.key)}
            <span className="truncate">{navLabels[item.key]}</span>
          </Link>
        ))}
      </div>
    );
  }

  return (
    <nav className="space-y-1">
      {links.map((item) => (
        <Link key={item.href} href={item.href} className={linkClass(item.href)}>
          {getNavIcon(item.key)}
          <span className="truncate flex-1">{navLabels[item.key]}</span>
          {item.key === 'notifications' && unreadCount > 0 && (
            <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

function ThemeToggleButton() {
  const { theme, toggleTheme } = useTheme();
  const { t } = useI18n();
  const isDark = theme === 'dark';
  const label = isDark ? t.common.lightMode : t.common.darkMode;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={label}
      aria-label={label}
      data-testid="theme-toggle-btn"
      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-brand-800/90 px-2 sm:px-2.5 py-1 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700"
    >
      {isDark ? (
        <Sun className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
      ) : (
        <Moon className="h-3.5 w-3.5 text-emerald-200" aria-hidden="true" />
      )}
      <span className="hidden md:inline">{label}</span>
    </button>
  );
}

export function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const handleSelect = async (next: SupportedLang) => {
    setLang(next);
    setOpen(false);
    if (user) {
      try {
        await apiRequest('/auth/me/language', {
          method: 'PATCH',
          body: JSON.stringify({ preferredLanguage: next }),
        });
      } catch {
        // Local switch already persisted
      }
    }
  };

  const currentShort = LANG_META.find((l) => l.code === lang)?.short || 'EN';

  return (
    <div ref={containerRef} className="relative z-40">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t.common.selectLanguage}
        data-testid="lang-dropdown-trigger"
        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-brand-800/90 px-2 sm:px-3 py-1 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-700"
      >
        <Globe className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
        <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider">
          {currentShort}
        </span>
        <span className="hidden sm:inline">{t.languages[lang]}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-emerald-200 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t.common.languageLabel}
          className="absolute right-0 mt-1.5 w-48 max-w-[calc(100vw-2rem)] max-h-56 overflow-y-auto rounded-xl border border-emerald-100 bg-white py-1.5 shadow-xl ring-1 ring-black/5 z-40"
        >
          <div className="border-b border-slate-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {t.common.selectLanguage}
          </div>
          {LANG_META.map(({ code, short }) => {
            const active = lang === code;
            return (
              <button
                key={code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => handleSelect(code)}
                data-testid={`lang-btn-${code}`}
                className={`flex min-h-[38px] w-full items-center justify-between px-3 py-2 text-left text-xs font-semibold transition ${
                  active ? 'bg-brand-50 text-brand-800' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {short}
                  </span>
                  <span>{t.languages[code]}</span>
                </span>
                {active && <Check className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function WorkspaceSwitcher() {
  const { t, tr } = useI18n();
  const { user, switchWorkspace } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  if (!user) return null;
  const activeRole = getActiveRole(user);
  const uniqueRoles = Array.from(new Set(user.roles));
  const multiRole = uniqueRoles.length > 1;

  const handleSwitch = async (role: string) => {
    setSwitching(true);
    try {
      await switchWorkspace(role);
      setOpen(false);
      router.push('/dashboard');
    } catch {
      setOpen(false);
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div ref={ref} className="relative z-40">
      <button
        type="button"
        onClick={() => multiRole && setOpen((p) => !p)}
        data-testid="workspace-switcher"
        aria-haspopup={multiRole ? 'listbox' : undefined}
        aria-expanded={multiRole ? open : undefined}
        className={`inline-flex min-h-[32px] max-w-[130px] sm:max-w-none items-center gap-1.5 rounded-lg border border-amber-300/40 bg-amber-500/20 px-2 sm:px-2.5 py-1 text-xs font-bold text-amber-100 ${
          multiRole ? 'cursor-pointer hover:bg-amber-500/30' : 'cursor-default'
        }`}
      >
        <Layers className="h-3.5 w-3.5 shrink-0 text-amber-300" />
        <span className="truncate">{tr(t.roles, activeRole || 'FARMER')}</span>
        {multiRole && <ChevronDown className="h-3.5 w-3.5 shrink-0 text-amber-200" />}
      </button>

      {open && multiRole && (
        <div className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-emerald-100 bg-white py-1.5 text-slate-800 shadow-xl ring-1 ring-black/5 z-40">
          <div className="border-b border-slate-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {t.portals.switchWorkspace}
          </div>
          {uniqueRoles.map((r) => {
            const isCurrent = normalizeRole(r) === activeRole;
            return (
              <button
                key={r}
                type="button"
                disabled={switching || isCurrent}
                onClick={() => handleSwitch(r)}
                data-testid={`switch-role-${r}`}
                className={`flex min-h-[36px] w-full items-center justify-between px-3 py-2 text-left text-xs font-semibold ${
                  isCurrent ? 'bg-brand-50 text-brand-800' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{tr(t.roles, r)}</span>
                {isCurrent && <Check className="h-3.5 w-3.5 text-brand-700" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function EthioAgriMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="url(#ea-bg)" stroke="#a3e635" strokeOpacity="0.35" strokeWidth="1.5" />
      <path d="M12 31c5-5 12-6 20-3" stroke="#a3e635" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M10 36c7-5 17-6 26-2" stroke="#65a30d" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M23 26c-1-7-7-12-13-12 0 7 4 12 13 12Z" fill="#a3e635" />
      <path d="M25 25c1-8 7-14 14-14 0 8-5 14-14 14Z" fill="#facc15" />
      <defs>
        <linearGradient id="ea-bg" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop stopColor="#14532d" />
          <stop offset="1" stopColor="#052e16" />
        </linearGradient>
      </defs>
    </svg>
  );
}

interface HeaderNotificationRow {
  id: string;
  type: string;
  title_key: string;
  body_key: string;
  params_json: Record<string, string>;
  link_path: string;
  is_read: boolean;
  created_at: string;
}

function NotificationBellMenu({
  unreadCount,
  onCountChange,
}: {
  unreadCount: number;
  onCountChange: (nextCount: number) => void;
}) {
  const { t, trNotif, trError } = useI18n();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<HeaderNotificationRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyAll, setBusyAll] = useState(false);
  const [menuFeedback, setMenuFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const loadPreview = async () => {
    setLoading(true);
    setMenuFeedback(null);
    try {
      const data = await apiRequest<{ items: HeaderNotificationRow[]; unreadCount: number }>('/notifications/paged?limit=8&offset=0');
      setItems(data.items || []);
      onCountChange(data.unreadCount);
    } catch (err) {
      setMenuFeedback({
        type: 'err',
        text: trError(err instanceof Error && 'code' in err ? (err as { code?: string }).code : undefined),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      loadPreview();
    }
  };

  const handleMarkRead = async (id: string) => {
    setBusyId(id);
    setMenuFeedback(null);
    try {
      const res = await apiRequest<{ unreadCount: number }>(`/notifications/${id}/read`, { method: 'PATCH' });
      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, is_read: true } : it)));
      onCountChange(res.unreadCount);
      notifyNotificationsChanged();
    } catch (err) {
      setMenuFeedback({
        type: 'err',
        text: trError(err instanceof Error && 'code' in err ? (err as { code?: string }).code : undefined),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDismiss = async (id: string) => {
    setBusyId(id);
    setMenuFeedback(null);
    try {
      const res = await apiRequest<{ unreadCount: number }>(`/notifications/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((it) => it.id !== id));
      onCountChange(res.unreadCount);
      notifyNotificationsChanged();
    } catch (err) {
      setMenuFeedback({
        type: 'err',
        text: trError(err instanceof Error && 'code' in err ? (err as { code?: string }).code : undefined),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAll = async () => {
    setBusyAll(true);
    setMenuFeedback(null);
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' });
      setItems((prev) => prev.map((it) => ({ ...it, is_read: true })));
      onCountChange(0);
      notifyNotificationsChanged();
      setMenuFeedback({ type: 'ok', text: t.portals.markAllRead });
    } catch (err) {
      setMenuFeedback({
        type: 'err',
        text: trError(err instanceof Error && 'code' in err ? (err as { code?: string }).code : undefined),
      });
    } finally {
      setBusyAll(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={t.notifications.title}
        aria-expanded={open}
        aria-haspopup="true"
        className="relative inline-flex min-h-[38px] items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50/70 px-2.5 py-2 text-brand-800 transition hover:bg-emerald-100"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="ml-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] max-w-80 sm:w-96 sm:max-w-none origin-top-right overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-2xl z-40">
          <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/60 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-brand-700" />
              <span className="text-xs font-extrabold text-slate-900">{t.notifications.recentTitle}</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-brand-700 px-2 py-0.5 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={busyAll}
                onClick={handleMarkAll}
                className="inline-flex min-h-0 items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-bold text-brand-700 border border-emerald-200 hover:bg-emerald-50 disabled:opacity-60"
              >
                {busyAll ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                <span>{t.portals.markAllRead}</span>
              </button>
            )}
          </div>

          {menuFeedback && (
            <div
              className={`border-b px-4 py-2 text-[11px] font-semibold ${
                menuFeedback.type === 'ok'
                  ? 'border-emerald-100 bg-emerald-50 text-emerald-900'
                  : 'border-rose-100 bg-rose-50 text-rose-800'
              }`}
            >
              {menuFeedback.text}
            </div>
          )}

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-brand-700" />
                <span>{t.common.loading}</span>
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-500">
                {t.notifications.empty}
              </div>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  className={`px-4 py-3 text-xs transition ${n.is_read ? 'bg-white' : 'bg-emerald-50/50'}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={n.link_path || '/notifications'}
                      onClick={() => {
                        if (!n.is_read) handleMarkRead(n.id);
                        setOpen(false);
                      }}
                      className="flex-1 min-w-0 group"
                    >
                      <div className="flex items-center gap-1.5">
                        {!n.is_read && <span className="h-2 w-2 shrink-0 rounded-full bg-brand-600" />}
                        <p className="font-bold text-slate-900 group-hover:text-brand-700 truncate">
                          {trNotif(n.title_key, n.params_json)}
                        </p>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                        {trNotif(n.body_key, n.params_json)}
                      </p>
                      <p className="mt-1 text-[10px] text-slate-400">
                        {n.created_at?.slice(0, 16).replace('T', ' ')}
                      </p>
                    </Link>
                    <div className="flex items-center gap-1 shrink-0">
                      {!n.is_read && (
                        <button
                          type="button"
                          disabled={busyId === n.id}
                          onClick={() => handleMarkRead(n.id)}
                          title={t.notifications.markRead}
                          className="min-h-0 rounded-lg border border-emerald-200 bg-white p-1.5 text-brand-700 hover:bg-emerald-50 disabled:opacity-50"
                        >
                          {busyId === n.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === n.id}
                        onClick={() => handleDismiss(n.id)}
                        title={t.notifications.dismissBtn}
                        className="min-h-0 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="flex items-center justify-center gap-1.5 border-t border-emerald-100 bg-slate-50 py-2.5 text-xs font-bold text-brand-700 hover:bg-emerald-50"
          >
            <span>{t.notifications.viewAll}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { t, lang, setLang, tr } = useI18n();
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [offline, setOffline] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    let mounted = true;
    const syncCount = async () => {
      try {
        const res = await apiRequest<{ unreadCount: number }>('/notifications/unread-count');
        if (mounted) setUnreadCount(res.unreadCount || 0);
      } catch {
        // Keep last known count on transient network failure
      }
    };
    syncCount();
    const timer = window.setInterval(syncCount, 20000);
    const onChanged = () => syncCount();
    window.addEventListener('eap:notifications-changed', onChanged);
    return () => {
      mounted = false;
      window.clearInterval(timer);
      window.removeEventListener('eap:notifications-changed', onChanged);
    };
  }, [user, pathname]);

  useEffect(() => {
    const sync = () => setOffline(typeof navigator !== 'undefined' ? !navigator.onLine : false);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  const activeRole = getActiveRole(user);
  const workspaceLinks = user ? getWorkspaceNavLinks(activeRole) : [];
  const showSidebar = Boolean(user) && pathname !== '/' && pathname !== '/login' && pathname !== '/register';

  const topNavClass = (href: string) => {
    const active = pathname === href || (href !== '/' && pathname.startsWith(href.split('?')[0]));
    return `inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 lg:px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
      active
        ? 'text-brand-700 dark:text-emerald-400'
        : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
    }`;
  };

  const navLinkInner = (href: string, label: string) => {
    const active = pathname === href || (href !== '/' && pathname.startsWith(href.split('?')[0]));
    return (
      <>
        {active && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600 dark:bg-emerald-400" aria-hidden="true" />}
        <span>{label}</span>
      </>
    );
  };

  const sidebarLinkClass = (href: string) => {
    const baseHref = href.split('?')[0];
    const active = pathname === baseHref || (baseHref !== '/dashboard' && pathname.startsWith(baseHref));
    return `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
      active
        ? 'bg-brand-700 text-white shadow-sm'
        : 'text-slate-700 hover:bg-emerald-50 hover:text-brand-800'
    }`;
  };

  return (
    <div className="min-h-screen flex flex-col bg-transparent pb-20 md:pb-0">
      {/* Top Institutional Utility Bar */}
      <div className="bg-brand-950 dark:bg-[#06090c] text-emerald-50 border-b border-white/5">
        <div className="mx-auto flex max-w-7xl items-center justify-end md:justify-between gap-2 px-3 sm:px-4 py-1.5 text-xs">
          <div className="hidden md:flex items-center gap-2 min-w-0">
            <span className="inline-flex h-2 w-2 shrink-0 rounded-full bg-emerald-400" aria-hidden="true" />
            <span className="truncate font-medium tracking-wide text-emerald-100">
              {t.common.ministryTagline}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <WorkspaceSwitcher />
            <ThemeToggleButton />
            <LanguageSwitcher />
            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/profile"
                  className="hidden sm:inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/20"
                >
                  {user.avatarUrl ? (
                    <img
                      src={resolveAssetUrl(user.avatarUrl) || undefined}
                      alt={user.fullName}
                      className="h-5 w-5 rounded-full object-cover border border-white/40"
                    />
                  ) : (
                    <User className="h-3.5 w-3.5" />
                  )}
                  <span className="max-w-[140px] truncate">{user.fullName}</span>
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    router.push('/');
                  }}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/20 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/15"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t.nav.logout}</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  href="/login"
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/25 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/15"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>{t.nav.login}</span>
                </Link>
                <Link
                  href="/register"
                  className="hidden sm:inline-flex min-h-[32px] items-center rounded-lg bg-amber-500 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  {t.nav.register}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-[#0d1217]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((p) => !p)}
              aria-label={t.nav.workspaceMenu}
              aria-expanded={mobileMenuOpen}
              className="inline-flex md:hidden min-h-[36px] items-center justify-center rounded-lg border border-emerald-200 p-2 text-brand-800 hover:bg-emerald-50"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <Link href="/" className="flex items-center gap-3 shrink-0 group">
              <EthioAgriMark className="h-10 w-10 shrink-0 drop-shadow-sm transition-transform group-hover:scale-105" />
              <div className="leading-tight">
                <span className="block text-lg font-extrabold tracking-tight text-brand-900">
                  Ethio<span className="text-brand-600 dark:text-emerald-400">Agri</span>
                </span>
                <span className="hidden xl:block text-[11px] font-medium text-slate-500 whitespace-nowrap">
                  {t.common.brandFull}
                </span>
              </div>
            </Link>
          </div>

          {/* Public Discovery Navigation + Active Dashboard Link */}
          <nav className="hidden md:flex items-center gap-1 overflow-x-auto">
            <Link href="/" className={topNavClass('/')}>{navLinkInner('/', t.nav.home)}</Link>
            {(!user || ['FARMER', 'BUYER', 'COOPERATIVE_MANAGER', 'MARKETPLACE_ADMIN'].includes(activeRole || '')) && (
              <Link href="/marketplace" className={topNavClass('/marketplace')}>{navLinkInner('/marketplace', t.nav.marketplace)}</Link>
            )}
            {(!user || ['FARMER', 'BUYER', 'COOPERATIVE_MANAGER', 'CONSULTANT', 'CONTENT_ADMIN'].includes(activeRole || '')) && (
              <Link href="/services" className={topNavClass('/services')}>{navLinkInner('/services', t.nav.services)}</Link>
            )}
            <Link href="/ai" className={topNavClass('/ai')}>{navLinkInner('/ai', t.nav.aiAssistant)}</Link>
            <Link href="/careers" className={topNavClass('/careers')}>{navLinkInner('/careers', t.nav.careers)}</Link>
            <Link href="/support" className={topNavClass('/support')}>{navLinkInner('/support', t.nav.support)}</Link>
            {user && (
              <Link href="/dashboard" className={topNavClass('/dashboard')}>
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span>{t.nav.dashboard}</span>
              </Link>
            )}
          </nav>

          {user && (
            <div className="flex items-center gap-2 shrink-0">
              <NotificationBellMenu unreadCount={unreadCount} onCountChange={setUnreadCount} />
            </div>
          )}
        </div>

        {/* Mobile Drawer (Public + Authenticated Workspaces) */}
        {mobileMenuOpen && (
          <div className="border-t border-emerald-100 bg-white px-4 py-3 md:hidden space-y-3">
            {user ? (
              <>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2 text-xs">
                  <div className="flex items-center gap-2">
                    {user.avatarUrl ? (
                      <img src={resolveAssetUrl(user.avatarUrl) || undefined} alt={user.fullName} className="h-6 w-6 rounded-full object-cover" />
                    ) : (
                      <User className="h-4 w-4 text-brand-700" />
                    )}
                    <span className="font-bold text-brand-900">{tr(t.roles, activeRole || 'FARMER')}</span>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                    L{user.verificationLevel ?? 1}
                  </span>
                </div>
                <Suspense fallback={null}>
                  <WorkspaceSidebarLinks
                    links={workspaceLinks}
                    pathname={pathname}
                    unreadCount={unreadCount}
                    navLabels={t.nav as Record<string, string>}
                    mobile
                  />
                </Suspense>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                <Link href="/" className={sidebarLinkClass('/')}>{t.nav.home}</Link>
                <Link href="/marketplace" className={sidebarLinkClass('/marketplace')}>{t.nav.marketplace}</Link>
                <Link href="/services" className={sidebarLinkClass('/services')}>{t.nav.services}</Link>
                <Link href="/ai" className={sidebarLinkClass('/ai')}>{t.nav.aiAssistant}</Link>
                <Link href="/careers" className={sidebarLinkClass('/careers')}>{t.nav.careers}</Link>
                <Link href="/support" className={sidebarLinkClass('/support')}>{t.nav.support}</Link>
                <Link href="/register" className={sidebarLinkClass('/register')}>{t.nav.register}</Link>
              </div>
            )}
          </div>
        )}

        {offline && (
          <div className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-2 text-xs font-medium text-amber-950">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>{t.common.offlineBanner}</span>
          </div>
        )}
      </header>

      {/* Main Content Area (Personalized Sidebar + Workspace Body) */}
      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-6">
        {showSidebar && (
          <aside aria-label={t.nav.workspaceMenu} className="hidden md:block w-60 shrink-0">
            <div className="sticky top-20 rounded-2xl border border-emerald-100 bg-white p-3 shadow-sm space-y-3">
              <div className="rounded-xl bg-gradient-to-br from-brand-900 to-brand-700 p-3 text-white">
                <div className="flex items-center gap-2.5">
                  {user?.avatarUrl ? (
                    <img
                      src={resolveAssetUrl(user.avatarUrl) || undefined}
                      alt={user.fullName}
                      className="h-9 w-9 rounded-full object-cover border border-emerald-200/60 shrink-0"
                    />
                  ) : (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white">
                      <User className="h-4 w-4" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                      {t.portals.workspaceLabel}
                    </p>
                    <p className="truncate text-sm font-extrabold">{tr(t.roles, activeRole || 'FARMER')}</p>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-[11px] text-emerald-100">
                  <span className="rounded bg-white/15 px-1.5 py-0.5 font-semibold">
                    L{user?.verificationLevel ?? 1}
                  </span>
                  {user?.departmentName && (
                    <span className="truncate text-emerald-200">{user.departmentName}</span>
                  )}
                </div>
              </div>

              <Suspense fallback={null}>
                <WorkspaceSidebarLinks
                  links={workspaceLinks}
                  pathname={pathname}
                  unreadCount={unreadCount}
                  navLabels={t.nav as Record<string, string>}
                />
              </Suspense>
            </div>
          </aside>
        )}

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      <footer className="relative overflow-hidden border-t border-slate-200/80 bg-white dark:border-white/10 dark:bg-[#0b0f14] text-xs text-slate-600">
        {['/', '/marketplace', '/services', '/ai', '/careers', '/support'].includes(pathname) && (
        <div className="relative z-10 mx-auto grid max-w-7xl gap-5 px-4 pt-8 pb-6 sm:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Brand, Contact Pills & Channels */}
          <div className="lg:col-span-3 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <EthioAgriMark className="h-10 w-10 shrink-0 drop-shadow-sm" />
              <div>
                <p className="text-lg font-black tracking-tight text-slate-900">
                  Ethio<span className="text-brand-700">Agri</span>
                </p>
                <p className="text-[11px] italic font-medium text-brand-700">
                  {t.home.footerMotto}
                </p>
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-600">
              {t.common.brandFull}. {t.common.tagline}
            </p>
            <div className="flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow-sm">
                <MapPin className="h-3 w-3 text-brand-700 shrink-0" />
                <span>{t.home.footerLocationCity}</span>
              </span>
              <a
                href={`mailto:${t.home.footerEmail}`}
                className="inline-flex max-w-full items-center gap-1 rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow-sm hover:bg-emerald-50"
              >
                <Mail className="h-3 w-3 text-brand-700 shrink-0" />
                <span className="break-all">{t.home.footerEmail}</span>
              </a>
            </div>
            <div className="flex items-center gap-1.5 pt-0.5">
              {[
                { label: 'Facebook', glyph: 'f', href: 'https://www.facebook.com/share/r/1C3mP39FNi/' },
                { label: 'Telegram', glyph: '✈', href: 'https://t.me/Redeemed2334' },
                { label: 'LinkedIn', glyph: 'in', href: 'https://www.linkedin.com/in/shimelis-regassa-8391563b1/' },
              ].map((soc) => (
                <a
                  key={soc.label}
                  href={soc.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={soc.label}
                  title={soc.label}
                  className="flex h-8 w-8 min-h-0 items-center justify-center rounded-full border border-emerald-200 bg-white text-[11px] font-extrabold text-brand-800 shadow-sm transition hover:bg-brand-700 hover:text-white"
                >
                  {soc.glyph}
                </a>
              ))}
            </div>
          </div>

          {/* Column 2: Platform */}
          <div className="lg:col-span-2 space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-slate-900">
              <LayoutGrid className="h-3.5 w-3.5 text-brand-700" />
              <span>{t.home.footerPlatformHeading}</span>
            </p>
            <ul className="space-y-1 text-slate-600">
              {[
                { href: '/', label: t.nav.home },
                { href: '/marketplace', label: t.nav.marketplace },
                { href: '/services?tab=prices', label: t.services.tabPrices },
                { href: '/services?tab=weather', label: t.services.tabWeather },
                { href: '/services?tab=knowledge', label: t.services.tabKnowledge },
                { href: '/ai', label: t.nav.aiAssistant },
              ].map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="inline-flex min-h-0 items-center gap-1.5 py-0.5 hover:text-brand-700">
                    <ChevronRight className="h-3 w-3 text-emerald-600 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Our Services */}
          <div className="lg:col-span-2 space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-slate-900">
              <Sprout className="h-3.5 w-3.5 text-brand-700" />
              <span>{t.home.footerPortalsHeading}</span>
            </p>
            <ul className="space-y-1 text-slate-600">
              {[
                { href: '/services?tab=inputs', label: t.services.tabInputs },
                { href: '/services?tab=transport', label: t.services.tabTransport },
                { href: '/services?tab=warehouses', label: t.services.tabWarehouses },
                { href: '/services?tab=machinery', label: t.services.tabMachinery },
                { href: '/services?tab=cooperatives', label: t.services.tabCooperatives },
                { href: '/services?tab=experts', label: t.home.footerConsultancy },
              ].map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="inline-flex min-h-0 items-center gap-1.5 py-0.5 hover:text-brand-700">
                    <ChevronRight className="h-3 w-3 text-emerald-600 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Help & Information */}
          <div className="lg:col-span-2 space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-slate-900">
              <Headphones className="h-3.5 w-3.5 text-brand-700" />
              <span>{t.home.footerGovernanceHeading}</span>
            </p>
            <ul className="space-y-1 text-slate-600">
              {[
                { href: '/register', label: t.nav.register },
                { href: '/login', label: t.nav.login },
                { href: '/support', label: t.home.footerSupportTitle },
                { href: user ? '/complaints' : '/support', label: t.nav.complaints },
                { href: user ? '/settings' : '/login', label: t.nav.settings },
                { href: '/careers', label: t.nav.careers },
              ].map((item, idx) => (
                <li key={`${item.href}-${idx}`}>
                  <Link href={item.href} className="inline-flex min-h-0 items-center gap-1.5 py-0.5 hover:text-brand-700">
                    <ChevronRight className="h-3 w-3 text-emerald-600 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 5: Light Emerald CTA Card */}
          <div className="lg:col-span-3">
            <div className="relative flex h-full min-h-[145px] flex-col justify-between overflow-hidden rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-emerald-100/70 dark:border-slate-700/80 dark:from-[#162d21] dark:via-[#122019] dark:to-[#193527] p-4 shadow-sm">
              <img
                src="/images/footer-sprout.jpg"
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover opacity-20"
              />
              <div className="relative z-10 space-y-1">
                <p className="text-sm font-extrabold leading-snug text-slate-900">
                  {t.home.footerCtaTitle}
                </p>
              </div>
              <div className="relative z-10 pt-3">
                <Link
                  href={user ? '/dashboard' : '/register'}
                  className="inline-flex items-center gap-1.5 rounded-full bg-brand-700 px-4 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-brand-800"
                >
                  <span>{user ? t.home.ctaDashboard : t.home.footerCtaBtn}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
        )}

        {/* Bottom Copyright & Language Bar */}
        <div className="relative z-10 border-t border-emerald-100 bg-white/80">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-3 px-4 py-3 text-[11px] text-slate-600 md:grid-cols-3">
            <div className="flex items-center justify-center md:justify-start">
              <span className="inline-flex items-center gap-1.5 italic font-semibold text-brand-700">
                <Sprout className="h-3.5 w-3.5 text-emerald-600" />
                <span>{t.home.footerBottomTagline}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-center">
              <span className="font-semibold text-slate-900">{t.home.footerCopyright}</span>
              <span className="hidden sm:inline text-slate-300">|</span>
              <span className="text-slate-500">{t.home.footerLegalLinks}</span>
            </div>

            <div className="flex items-center justify-center md:justify-end">
              <div className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/70 p-1">
                <Globe className="ml-1.5 h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                {LANG_META.map(({ code }) => (
                  <button
                    key={code}
                    type="button"
                    onClick={async () => {
                      setLang(code);
                      if (user) {
                        await apiRequest('/auth/me/language', {
                          method: 'PATCH',
                          body: JSON.stringify({ preferredLanguage: code }),
                        }).catch(() => {});
                      }
                    }}
                    className={`min-h-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      lang === code ? 'bg-brand-700 text-white shadow-sm' : 'text-slate-700 hover:text-brand-800'
                    }`}
                  >
                    {t.languages[code]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Quick-Access AI Assistant Launcher across Stakeholder Portals */}
      {user && pathname !== '/ai' && pathname !== '/login' && pathname !== '/register' && (
        <Link
          href="/ai"
          aria-label={t.nav.aiAssistant}
          className="fixed bottom-20 right-3 md:bottom-6 md:right-6 z-30 inline-flex h-11 w-11 md:h-auto md:w-auto items-center justify-center gap-2 rounded-full bg-brand-700 p-0 md:px-4 md:py-2.5 text-xs font-bold text-white shadow-lg ring-2 ring-white/80 transition hover:bg-brand-800 hover:scale-105"
        >
          <Bot className="h-5 w-5 md:h-4 md:w-4 shrink-0 text-amber-300" />
          <span className="hidden md:inline">{t.nav.aiAssistant}</span>
        </Link>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-emerald-100 bg-white md:hidden">
        <Link href="/" className={`flex min-w-0 flex-col items-center justify-center py-2 text-[11px] font-medium ${pathname === '/' ? 'text-brand-700' : 'text-slate-600'}`}>
          <Home className="h-5 w-5" />
          <span className="truncate max-w-full px-1">{t.nav.home}</span>
        </Link>
        <Link href="/marketplace" className={`flex min-w-0 flex-col items-center justify-center py-2 text-[11px] font-medium ${pathname.startsWith('/marketplace') ? 'text-brand-700' : 'text-slate-600'}`}>
          <Store className="h-5 w-5" />
          <span className="truncate max-w-full px-1">{t.nav.marketplace}</span>
        </Link>
        <Link href="/services" className={`flex min-w-0 flex-col items-center justify-center py-2 text-[11px] font-medium ${pathname.startsWith('/services') ? 'text-brand-700' : 'text-slate-600'}`}>
          <Compass className="h-5 w-5" />
          <span className="truncate max-w-full px-1">{t.nav.services}</span>
        </Link>
        <Link href={user ? '/notifications' : '/login'} className={`flex min-w-0 flex-col items-center justify-center py-2 text-[11px] font-medium ${pathname.startsWith('/notifications') ? 'text-brand-700' : 'text-slate-600'}`}>
          <Bell className="h-5 w-5" />
          <span className="truncate max-w-full px-1">{t.nav.notifications}</span>
        </Link>
        <Link href={user ? '/dashboard' : '/login'} className={`flex min-w-0 flex-col items-center justify-center py-2 text-[11px] font-medium ${pathname.startsWith('/dashboard') ? 'text-brand-700' : 'text-slate-600'}`}>
          {user ? <LayoutDashboard className="h-5 w-5" /> : <User className="h-5 w-5" />}
          <span className="truncate max-w-full px-1">{user ? t.nav.dashboard : t.nav.profile}</span>
        </Link>
      </nav>
    </div>
  );
}
