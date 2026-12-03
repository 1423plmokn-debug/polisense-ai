"use client";

import React from "react";
import { Building2, Hospital, Zap } from "lucide-react";
import { BentoCard, IconOrb, MetricSkeleton } from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import { localizeDistrictName } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { DistrictMetrics, OverviewResponse } from "@/types/polisense";
import { formatNumber } from "./geoHelpers";

export interface GridReadinessCardProps {
  overviewData: OverviewResponse | null;
  activeDistrict: DistrictMetrics | null;
  loading: boolean;
}

const DOT_MATRIX_COUNT = 32;

/**
 * 2.5D Grid Readiness card combining a 32-dot coverage matrix and a vertical substation spectrum gauge.
 */
export function GridReadinessCard({
  overviewData,
  activeDistrict,
  loading,
}: GridReadinessCardProps) {
  const { locale, t } = useLocale();

  const gridCoveragePct = overviewData
    ? Math.max(0, Math.min(100, 100 - overviewData.kpis.grid_deficit_pct))
    : null;

  const litDotCount =
    gridCoveragePct !== null
      ? Math.round((gridCoveragePct / 100) * DOT_MATRIX_COUNT)
      : 0;

  const substationGapKm = activeDistrict
    ? activeDistrict.avg_dist_to_substation_km
    : null;
  const gaugeFillPct =
    substationGapKm !== null
      ? Math.min(100, Math.max(10, (substationGapKm / 30) * 100))
      : 0;

  return (
    <BentoCard
      padding="md"
      glow="cyan"
      className="min-w-0"
      header={
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <IconOrb
              icon={<Zap className="h-5 w-5" />}
              variant="cyan"
              size="md"
            />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-slate-ink md:text-base">
                {t.routes.overview.gridReadinessTitle}
              </h2>
              <p className="truncate text-xs text-slate-muted">
                {activeDistrict
                  ? localizeDistrictName(activeDistrict.name, locale)
                  : t.routes.overview.awaitingApiCompact}
              </p>
            </div>
          </div>

          <span
            dir={gridCoveragePct !== null ? "ltr" : undefined}
            className="shrink-0 rounded-full border border-ice-border bg-white/85 px-2.5 py-1 text-xs font-semibold text-cobalt tabular-nums"
          >
            {gridCoveragePct !== null
              ? `${formatNumber(gridCoveragePct, locale, 1)}%`
              : t.routes.overview.awaitingApiCompact}
          </span>
        </div>
      }
    >
      {loading && !overviewData ? (
        <MetricSkeleton variant="card" />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-ice-border/90 bg-white/85 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] sm:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-slate-ink">
                {t.routes.overview.gridCoverageTitle}
              </span>
              <span className="shrink-0 text-xs font-bold text-cobalt tabular-nums">
                {gridCoveragePct !== null
                  ? `${formatNumber(gridCoveragePct, locale, 1)}%`
                  : t.routes.overview.awaitingApiCompact}
              </span>
            </div>

            <div
              role="img"
              aria-label={`${t.routes.overview.gridCoverageTitle}: ${
                gridCoveragePct !== null
                  ? `${formatNumber(gridCoveragePct, locale, 1)}%`
                  : t.routes.overview.awaitingApiCompact
              }`}
              className="grid grid-cols-8 gap-1.5 py-1"
            >
              {Array.from({ length: DOT_MATRIX_COUNT }, (_, idx) => {
                const isLit = gridCoveragePct !== null && idx < litDotCount;
                const isEmeraldTier = isLit && idx >= 22;
                return (
                  <span
                    key={idx}
                    className={cn(
                      "h-3 w-full rounded-full transition-all duration-300",
                      isLit
                        ? isEmeraldTier
                          ? "border border-emerald-400/50 bg-emerald-live shadow-[inset_0_1px_1px_rgba(255,255,255,0.7),0_2px_6px_-1px_rgba(16,185,129,0.45)]"
                          : "border border-cobalt/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),0_2px_6px_-1px_rgba(0,102,255,0.4)]"
                        : "border border-ice-border bg-sky-100/60 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)]"
                    )}
                    style={
                      isLit && !isEmeraldTier
                        ? {
                            background:
                              "linear-gradient(145deg, #00C2FF 0%, #0066FF 100%)",
                          }
                        : undefined
                    }
                  />
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-muted tabular-nums">
              <span>{t.kpi.gridDeficit}</span>
              <span className="font-semibold text-slate-ink">
                {overviewData
                  ? `${formatNumber(overviewData.kpis.grid_deficit_pct, locale, 1)}%`
                  : t.routes.overview.awaitingApiCompact}
              </span>
            </div>
          </div>

          <div className="flex min-w-0 items-stretch gap-3 rounded-2xl border border-ice-border/90 bg-white/85 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] sm:col-span-5">
            <div className="flex shrink-0 flex-col items-center justify-between gap-1.5">
              <div
                aria-hidden="true"
                className="relative flex h-28 w-4 items-end overflow-hidden rounded-full border border-ice-border bg-sky-50/90 p-0.5 shadow-[inset_0_2px_4px_rgba(15,23,42,0.06)]"
              >
                <div
                  className="w-full rounded-full transition-all duration-500"
                  style={{
                    height: `${gaugeFillPct}%`,
                    background:
                      "linear-gradient(180deg, #0066FF 0%, #00C2FF 55%, #10B981 100%)",
                  }}
                />
              </div>
              <span className="text-[10px] font-semibold text-slate-muted tabular-nums">
                km
              </span>
            </div>

            <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-medium text-slate-muted">
                  {t.routes.overview.substationGapTitle}
                </p>
                <p
                  dir={substationGapKm !== null ? "ltr" : undefined}
                  className="mt-0.5 text-lg font-bold text-slate-ink tabular-nums"
                >
                  {substationGapKm !== null
                    ? `${formatNumber(substationGapKm, locale, 1)} km`
                    : t.routes.overview.awaitingApiCompact}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-1.5 text-xs">
                <div className="flex items-center justify-between gap-1.5 rounded-xl border border-ice-border/80 bg-sky-50/50 px-2.5 py-1.5">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-slate-muted">
                    <Building2
                      className="h-3.5 w-3.5 shrink-0 text-cobalt"
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {t.routes.overview.substationsLabel}
                    </span>
                  </span>
                  <span
                    dir="ltr"
                    className="shrink-0 font-bold text-slate-ink tabular-nums"
                  >
                    {activeDistrict
                      ? formatNumber(activeDistrict.substations_count, locale, 0)
                      : "—"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-1.5 rounded-xl border border-ice-border/80 bg-sky-50/50 px-2.5 py-1.5">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-slate-muted">
                    <Hospital
                      className="h-3.5 w-3.5 shrink-0 text-sky-600"
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {t.routes.overview.hospitalsLabel}
                    </span>
                  </span>
                  <span
                    dir="ltr"
                    className="shrink-0 font-bold text-slate-ink tabular-nums"
                  >
                    {activeDistrict
                      ? formatNumber(activeDistrict.hospitals_count, locale, 0)
                      : "—"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </BentoCard>
  );
}
