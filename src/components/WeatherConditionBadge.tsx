'use client';

import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Sun,
  Wind,
} from 'lucide-react';

interface WeatherConditionBadgeProps {
  conditionCode?: string | null;
  label: string;
  size?: 'sm' | 'md';
}

export function WeatherConditionBadge({ conditionCode, label, size = 'md' }: WeatherConditionBadgeProps) {
  const code = (conditionCode || '').toUpperCase();
  const iconCls = size === 'sm' ? 'h-4 w-4 shrink-0' : 'h-5 w-5 shrink-0';

  let Icon = CloudSun;
  let badgeCls = 'border-amber-200 bg-amber-50 text-amber-900';
  let iconColor = 'text-amber-500';

  if (code.includes('STORM') || code.includes('THUNDER')) {
    Icon = CloudLightning;
    badgeCls = 'border-indigo-200 bg-indigo-50 text-indigo-900';
    iconColor = 'text-indigo-600';
  } else if (code.includes('HEAVY_RAIN') || code === 'RAIN' || code.includes('SHOWER')) {
    Icon = CloudRain;
    badgeCls = 'border-blue-200 bg-blue-50 text-blue-900';
    iconColor = 'text-blue-600';
  } else if (code.includes('LIGHT_RAIN') || code.includes('DRIZZLE')) {
    Icon = CloudDrizzle;
    badgeCls = 'border-sky-200 bg-sky-50 text-sky-900';
    iconColor = 'text-sky-600';
  } else if (code.includes('PARTLY_CLOUDY')) {
    Icon = CloudSun;
    badgeCls = 'border-amber-200 bg-amber-50 text-amber-900';
    iconColor = 'text-amber-500';
  } else if (code.includes('CLOUD') || code.includes('OVERCAST')) {
    Icon = Cloud;
    badgeCls = 'border-slate-200 bg-slate-100 text-slate-800';
    iconColor = 'text-slate-500';
  } else if (code.includes('FOG') || code.includes('MIST')) {
    Icon = CloudFog;
    badgeCls = 'border-slate-200 bg-slate-50 text-slate-700';
    iconColor = 'text-slate-500';
  } else if (code.includes('WIND')) {
    Icon = Wind;
    badgeCls = 'border-teal-200 bg-teal-50 text-teal-900';
    iconColor = 'text-teal-600';
  } else if (code.includes('SUN') || code.includes('CLEAR') || code.includes('DRY')) {
    Icon = Sun;
    badgeCls = 'border-amber-200 bg-amber-50 text-amber-900';
    iconColor = 'text-amber-500';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-bold ${
        size === 'sm' ? 'text-xs' : 'text-sm'
      } ${badgeCls}`}
    >
      <Icon className={`${iconCls} ${iconColor}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
