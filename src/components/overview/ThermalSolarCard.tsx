"use client";

import React, { useId, useMemo } from "react";
import { RefreshCw, Sun, Thermometer } from "lucide-react";
import {
  BentoCard,
  ElectricButton,
  IconOrb,
  MetricSkeleton,
  StatusPill,
} from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import type { OpenMeteoHourlyPoint, OpenMeteoResult } from "@/lib/openMeteo";
import { cn } from "@/lib/utils";
import type { DistrictMetrics } from "@/types/polisense";
import { formatNumber } from "./geoHelpers";

export interface ThermalSolarCardProps {
  weatherResult: OpenMeteoResult | null;
  weatherLoading: boolean;
  onRetryWeather: () => void;
  activeDistrict: DistrictMetrics | null;
  locationLabel: string;
}

function buildSmoothCurvePath(
  points: Array<{ x: number; y: number }>
): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    return `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  }

  let path = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = (curr.x + next.x) / 2;
    path += ` C${midX.toFixed(1)},${curr.y.toFixed(1)} ${midX.toFixed(1)},${next.y.toFixed(1)} ${next.x.toFixed(1)},${next.y.toFixed(1)}`;
  }
  return path;
}

function HourlyThermalSparkline({
  hourly,
  peakTempC,
  ariaLabel,
}: {
  hourly: OpenMeteoHourlyPoint[];
  peakTempC: number;
  ariaLabel: string;
}) {
  const gradientId = useId();
  const width = 320;
  const height = 96;
  const padX = 8;
  const padY = 12;

  const { linePath, areaPath, peakCoord, axisTicks } = useMemo(() => {
    if (hourly.length === 0) {
      return {
        linePath: "",
        areaPath: "",
        peakCoord: null as { x: number; y: number } | null,
        axisTicks: [] as OpenMeteoHourlyPoint[],
      };
    }

    const temps = hourly.map((p) => p.tempC);
    const minT = Math.min(...temps);
    const maxT = Math.max(...temps);
    const span = maxT === minT ? 1 : maxT - minT;

    const coords = hourly.map((pt, idx) => {
      const x =
        hourly.length === 1
          ? width / 2
          : padX + (idx / (hourly.length - 1)) * (width - padX * 2);
      const y =
        padY + (1 - (pt.tempC - minT) / span) * (height - padY * 2);
      return { x, y, pt };
    });

    const line = buildSmoothCurvePath(coords);
    const first = coords[0];
    const last = coords[coords.length - 1];
    const area = `${line} L${last.x.toFixed(1)},${height} L${first.x.toFixed(1)},${height} Z`;

    let peak = coords[0];
    for (const c of coords) {
      if (c.pt.tempC >= peakTempC && c.pt.tempC >= peak.pt.tempC) {
        peak = c;
      }
    }

    const tickIndices =
      hourly.length >= 5
        ? [
            0,
            Math.floor((hourly.length - 1) * 0.25),
            Math.floor((hourly.length - 1) * 0.5),
            Math.floor((hourly.length - 1) * 0.75),
            hourly.length - 1,
          ]
        : hourly.map((_, i) => i);

    const ticks = Array.from(new Set(tickIndices)).map((idx) => hourly[idx]);

    return {
      linePath: line,
      areaPath: area,
      peakCoord: { x: peak.x, y: peak.y },
      axisTicks: ticks,
    };
  }, [hourly, peakTempC]);

  if (!linePath) return null;

  return (
    <div className="space-y-1.5" dir="ltr">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-24 w-full overflow-visible"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00C2FF" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#0066FF" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#0066FF" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        <line
          x1={padX}
          y1={padY}
          x2={width - padX}
          y2={padY}
          stroke="#E0F2FE"
          strokeDasharray="3 4"
          strokeWidth="1"
        />
        <line
          x1={padX}
          y1={height / 2}
          x2={width - padX}
          y2={height / 2}
          stroke="#E0F2FE"
          strokeDasharray="3 4"
          strokeWidth="1"
        />
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="#E0F2FE"
          strokeDasharray="3 4"
          strokeWidth="1"
        />

        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path
          d={linePath}
          fill="none"
          stroke="#0066FF"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {peakCoord ? (
          <g>
            <circle
              cx={peakCoord.x}
              cy={peakCoord.y}
              r="7"
              fill="#00C2FF"
              fillOpacity="0.22"
            />
            <circle
              cx={peakCoord.x}
              cy={peakCoord.y}
              r="3.75"
              fill="#0066FF"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
          </g>
        ) : null}
      </svg>

      <div className="flex items-center justify-between px-1 text-[10px] font-medium text-slate-muted tabular-nums">
        {axisTicks.map((tick) => (
          <span key={tick.timestamp}>{tick.hourLabel}</span>
        ))}
      </div>
    </div>
  );
}

/**
 * Displays live Open-Meteo 24-hour thermal stress diagnostics and district solar feasibility.
 */
export function ThermalSolarCard({
  weatherResult,
  weatherLoading,
  onRetryWeather,
  activeDistrict,
  locationLabel,
}: ThermalSolarCardProps) {
  const { locale, t } = useLocale();
  const weatherData =
    weatherResult?.status === "success" ? weatherResult.data : null;

  const stressLevel = useMemo(() => {
    if (!weatherData) return null;
    if (weatherData.peakTempC >= 42) {
      return {
        label: t.routes.overview.thermalStressExtreme,
        className:
          "border-cobalt/35 bg-blue-50/90 text-cobalt ring-1 ring-cobalt/15",
        dotClass: "bg-cobalt",
      };
    }
    if (weatherData.peakTempC >= 32) {
      return {
        label: t.routes.overview.thermalStressElevated,
        className: "border-cyan-electric/40 bg-sky-50/95 text-sky-700",
        dotClass: "bg-cyan-electric",
      };
    }
    return {
      label: t.routes.overview.thermalStressNormal,
      className: "border-emerald-200/90 bg-emerald-50/90 text-emerald-700",
      dotClass: "bg-emerald-live",
    };
  }, [t, weatherData]);

  const solarPct = activeDistrict
    ? Math.min(100, Math.max(0, (activeDistrict.solar_ghi / 7.0) * 100))
    : 0;

  return (
    <BentoCard
      padding="md"
      glow="cobalt"
      className="min-w-0"
      header={
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <IconOrb
              icon={<Thermometer className="h-5 w-5" />}
              variant="cobalt"
              size="md"
            />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-slate-ink md:text-base">
                {t.routes.overview.thermalLoadTitle}
              </h2>
              <p className="truncate text-xs text-slate-muted">
                {locationLabel}
              </p>
            </div>
          </div>

          <StatusPill
            variant={weatherData ? "live" : "offline"}
            label={
              weatherData
                ? t.routes.overview.liveWeatherBadge
                : t.status.offline
            }
          />
        </div>
      }
    >
      <div className="space-y-4">
        {weatherLoading && !weatherData ? (
          <MetricSkeleton variant="chart" />
        ) : weatherData ? (
          <div className="space-y-3.5">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl border border-ice-border bg-white/85 p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
                <p className="truncate text-[11px] font-medium text-slate-muted">
                  {t.routes.overview.currentTemp}
                </p>
                <p
                  dir="ltr"
                  className="mt-1 text-lg font-bold text-slate-ink tabular-nums md:text-xl"
                >
                  {formatNumber(weatherData.currentTempC, locale, 1)}°C
                </p>
              </div>

              <div className="rounded-2xl border border-cobalt/20 bg-sky-50/75 p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
                <p className="truncate text-[11px] font-medium text-cobalt">
                  {t.routes.overview.peakTemp}
                </p>
                <p
                  dir="ltr"
                  className="mt-1 text-lg font-bold text-cobalt tabular-nums md:text-xl"
                >
                  {formatNumber(weatherData.peakTempC, locale, 1)}°C
                </p>
              </div>

              <div className="rounded-2xl border border-ice-border bg-white/85 p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
                <p className="truncate text-[11px] font-medium text-slate-muted">
                  {t.routes.overview.minTemp}
                </p>
                <p
                  dir="ltr"
                  className="mt-1 text-lg font-bold text-slate-ink tabular-nums md:text-xl"
                >
                  {formatNumber(weatherData.minTempC, locale, 1)}°C
                </p>
              </div>
            </div>

            {stressLevel ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
                    stressLevel.className
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-2 w-2 rounded-full",
                      stressLevel.dotClass
                    )}
                  />
                  {stressLevel.label}
                </span>
                <span className="text-[11px] text-slate-muted">
                  {t.routes.overview.hourlyTempCurve}
                </span>
              </div>
            ) : null}

            <div className="rounded-2xl border border-ice-border/90 bg-gradient-to-b from-sky-50/45 to-white/90 p-3">
              <HourlyThermalSparkline
                hourly={weatherData.hourly}
                peakTempC={weatherData.peakTempC}
                ariaLabel={t.routes.overview.hourlyTempCurve}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-2xl border border-ice-border bg-sky-50/50 p-4">
            <p className="text-xs font-semibold text-slate-ink">
              {t.routes.overview.weatherUnavailable}
            </p>
            {weatherResult?.status === "error" ? (
              <p className="text-xs text-slate-muted">
                {weatherResult.message}
              </p>
            ) : null}
            <ElectricButton
              type="button"
              variant="secondary"
              size="sm"
              loading={weatherLoading}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={onRetryWeather}
            >
              {t.states.retryConnection}
            </ElectricButton>
          </div>
        )}

        <div className="space-y-2 border-t border-ice-border/80 pt-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <Sun
                className="h-4 w-4 shrink-0 text-sky-600"
                aria-hidden="true"
              />
              <span className="truncate text-xs font-semibold text-slate-ink">
                {t.routes.overview.solarFeasibilityTitle}
              </span>
            </div>

            {activeDistrict ? (
              <span
                dir="ltr"
                className="shrink-0 text-xs font-bold text-cobalt tabular-nums"
              >
                {formatNumber(activeDistrict.solar_ghi, locale, 2)} kWh/m²
              </span>
            ) : (
              <span className="shrink-0 rounded-full border border-ice-border bg-sky-50/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-muted">
                {t.routes.overview.awaitingApiCompact}
              </span>
            )}
          </div>

          <div
            role="progressbar"
            aria-label={t.routes.overview.solarFeasibilityTitle}
            aria-valuemin={0}
            aria-valuemax={7}
            aria-valuenow={activeDistrict ? activeDistrict.solar_ghi : 0}
            className="h-2.5 w-full overflow-hidden rounded-full border border-ice-border/80 bg-sky-50/80"
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${solarPct}%`,
                background:
                  "linear-gradient(90deg, #0066FF 0%, #00C2FF 100%)",
              }}
            />
          </div>
        </div>
      </div>
    </BentoCard>
  );
}
