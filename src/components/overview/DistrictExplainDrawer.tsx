"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Building2,
  ChevronDown,
  Hospital,
  ShieldCheck,
  Sun,
  Users,
  Wrench,
} from "lucide-react";
import {
  ElectricButton,
  EmptySyncState,
  IconOrb,
  MetricSkeleton,
  ResponsiveDrawer,
  StatusPill,
} from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import {
  localizeDistrictName,
  localizeFactorSourceName,
  localizeUnit,
} from "@/lib/i18n";
import type {
  ApiResult,
  DistrictDetailResponse,
  DistrictMetrics,
} from "@/types/polisense";
import { formatIntervention, formatNumber } from "./geoHelpers";

export interface DistrictExplainDrawerProps {
  open: boolean;
  onClose: () => void;
  districtId: string | null;
  fallbackDistrict: DistrictMetrics | null;
  detailResult: ApiResult<DistrictDetailResponse> | null;
  detailLoading: boolean;
  onRetryDetail: (districtId: string) => void;
}

/**
 * Responsive explainability drawer displaying MCDA priority, confidence, alpha maturity,
 * attributed factors, engineering recommendation, and deep-link to the Budget Simulator.
 */
export function DistrictExplainDrawer({
  open,
  onClose,
  districtId,
  fallbackDistrict,
  detailResult,
  detailLoading,
  onRetryDetail,
}: DistrictExplainDrawerProps) {
  const { locale, t } = useLocale();
  const [breakdownExpanded, setBreakdownExpanded] = useState(false);

  const detail = detailResult?.status === "success" ? detailResult.data : null;
  const active = detail ?? fallbackDistrict;

  const simulatorHref = active
    ? `/simulator?district_id=${encodeURIComponent(active.id)}&governorate_id=${encodeURIComponent(active.governorate_id)}`
    : "/simulator";

  const isCritical = active ? active.priority_score >= 75 : false;
  const topDriver =
    detail && detail.factors.length > 0
      ? detail.factors.reduce((best, curr) =>
          curr.weight_pct > best.weight_pct ? curr : best
        )
      : null;

  const fullBreakdownBlock = detail ? (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-ice-border bg-white/90 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-muted">
            <Users className="h-3.5 w-3.5 text-cobalt" aria-hidden="true" />
            <span>{locale === "ar" ? "السكان" : "Population"}</span>
          </div>
          <p
            dir="ltr"
            className="mt-1 text-sm font-bold text-slate-ink tabular-nums"
          >
            {formatNumber(detail.population, locale, 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-ice-border bg-white/90 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-muted">
            <Building2 className="h-3.5 w-3.5 text-cobalt" aria-hidden="true" />
            <span>{t.routes.overview.substationsLabel}</span>
          </div>
          <p
            dir="ltr"
            className="mt-1 text-sm font-bold text-slate-ink tabular-nums"
          >
            {formatNumber(detail.substations_count, locale, 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-ice-border bg-white/90 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-muted">
            <Hospital className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
            <span>{t.routes.overview.hospitalsLabel}</span>
          </div>
          <p
            dir="ltr"
            className="mt-1 text-sm font-bold text-slate-ink tabular-nums"
          >
            {formatNumber(detail.hospitals_count, locale, 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-ice-border bg-white/90 p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-muted">
            <Sun className="h-3.5 w-3.5 text-emerald-live" aria-hidden="true" />
            <span>{t.kpi.solarIndex}</span>
          </div>
          <p
            dir="ltr"
            className="mt-1 text-sm font-bold text-slate-ink tabular-nums"
          >
            {formatNumber(detail.solar_ghi, locale, 2)}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-ink">
          {t.routes.simulator.factorBreakdownTitle}
        </h3>

        <div className="space-y-2.5">
          {detail.factors.map((factor) => {
            const barWidth = Math.min(100, Math.max(0, factor.weight_pct));
            return (
              <div
                key={factor.key}
                className="space-y-2 rounded-2xl border border-ice-border bg-white/90 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]"
              >
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-slate-ink">
                    {factor.label[locale]}
                  </span>
                  <span dir="ltr" className="font-bold text-cobalt tabular-nums">
                    {formatNumber(factor.weight_pct, locale, 1)}%
                  </span>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-ice-border/75">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${barWidth}%`,
                      background:
                        "linear-gradient(90deg, #0066FF 0%, #00C2FF 100%)",
                    }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-muted">
                  <span
                    dir="ltr"
                    className="font-medium text-slate-ink tabular-nums"
                  >
                    {formatNumber(factor.raw_value, locale, 2)}{" "}
                    {localizeUnit(factor.unit, locale)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-ice-border bg-sky-50/80 px-2.5 py-0.5 text-[11px] font-medium text-sky-700">
                    <span>{t.routes.overview.sourceAttribution}:</span>
                    <span className="font-semibold">
                      {localizeFactorSourceName(factor.source_name, locale)}
                    </span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-ice-border bg-ice-canvas/65 px-3.5 py-2.5 text-xs text-slate-muted">
        <ShieldCheck
          className="h-4 w-4 shrink-0 text-emerald-live"
          aria-hidden="true"
        />
        <span>{t.status.synced}:</span>
        <span dir="ltr" className="font-mono text-slate-ink tabular-nums">
          {detail.data_provenance_timestamp}
        </span>
      </div>
    </div>
  ) : null;

  return (
    <ResponsiveDrawer
      open={open}
      onClose={onClose}
      title={active ? localizeDistrictName(active.name, locale) : t.actions.analyze}
      subtitle={
        active
          ? `${t.routes.overview.recommendedEngineering}: ${formatIntervention(active.recommended_intervention, locale)}`
          : undefined
      }
      headerIcon={
        <IconOrb icon={<Activity className="h-5 w-5" />} variant="cobalt" />
      }
      size="lg"
      sheetBreakpoint="lg"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ElectricButton
            type="button"
            variant="ghost"
            size="md"
            onClick={onClose}
          >
            {t.states.close}
          </ElectricButton>

          {active ? (
            <Link
              href={simulatorHref}
              onClick={onClose}
              className="btn-electric inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
            >
              <span>{t.routes.overview.simulateForDistrict}</span>
              <ArrowUpRight
                className="h-4 w-4 shrink-0 rtl:-scale-x-100"
                aria-hidden="true"
              />
            </Link>
          ) : null}
        </div>
      }
    >
      {detailLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <MetricSkeleton variant="kpi" count={3} />
          </div>
          <MetricSkeleton variant="row" count={4} />
        </div>
      ) : detail ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cobalt/20 bg-gradient-to-b from-sky-50/85 to-white/95 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]">
            <div className="flex min-w-0 items-center gap-3">
              <IconOrb
                icon={<Wrench className="h-4 w-4" />}
                variant="cobalt"
                size="sm"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-wide text-slate-muted uppercase">
                  {t.routes.overview.recommendedEngineering}
                </p>
                <p className="truncate text-sm font-bold text-slate-ink md:text-base">
                  {formatIntervention(detail.recommended_intervention, locale)}
                </p>
              </div>
            </div>

            <StatusPill variant={isCritical ? "critical" : "verified"} />
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-2xl border border-ice-border bg-ice-canvas/85 p-3.5">
              <p className="truncate text-xs font-medium text-slate-muted">
                {t.kpi.priorityScore}
              </p>
              <p
                dir="ltr"
                className="mt-1 text-xl font-bold text-cobalt tabular-nums sm:text-2xl"
              >
                {formatNumber(detail.priority_score, locale, 1)}
              </p>
            </div>

            <div className="rounded-2xl border border-ice-border bg-ice-canvas/85 p-3.5">
              <p className="truncate text-xs font-medium text-slate-muted">
                {t.kpi.gridDeficit}
              </p>
              <p
                dir="ltr"
                className="mt-1 text-xl font-bold text-sky-700 tabular-nums sm:text-2xl"
              >
                {formatNumber(Math.min(100, detail.priority_score * 0.72), locale, 1)}%
              </p>
            </div>

            <div className="rounded-2xl border border-ice-border bg-ice-canvas/85 p-3.5">
              <p className="truncate text-xs font-medium text-slate-muted">
                {t.kpi.confidence}
              </p>
              <p
                dir="ltr"
                className="mt-1 text-xl font-bold text-emerald-live tabular-nums sm:text-2xl"
              >
                {formatNumber(detail.confidence_score * 100, locale, 0)}%
              </p>
            </div>
          </div>

          {topDriver ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-ice-border bg-white/90 px-4 py-3 text-xs">
              <div className="min-w-0">
                <p className="font-semibold text-slate-muted">
                  {locale === "ar" ? "المحرك الرئيسي للأولوية" : "Primary Priority Driver"}
                </p>
                <p className="truncate font-bold text-slate-ink">
                  {topDriver.label[locale]}
                </p>
              </div>
              <span
                dir="ltr"
                className="shrink-0 rounded-full bg-sky-50 px-3 py-1 font-bold text-cobalt tabular-nums"
              >
                {formatNumber(topDriver.weight_pct, locale, 1)}%
              </span>
            </div>
          ) : null}

          <div className="lg:hidden">
            <button
              type="button"
              aria-expanded={breakdownExpanded}
              onClick={() => setBreakdownExpanded((prev) => !prev)}
              className="flex min-h-[44px] w-full touch-manipulation cursor-pointer items-center justify-between gap-2 rounded-2xl border border-ice-border bg-white/95 px-4 py-3 text-sm font-semibold text-slate-ink shadow-xs transition hover:border-cobalt/30 hover:text-cobalt"
            >
              <span>
                {locale === "ar"
                  ? "التفاصيل الهندسية والمصادر"
                  : "Full Engineering Breakdown"}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-cobalt transition-transform duration-200 ${
                  breakdownExpanded ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            {breakdownExpanded ? (
              <div className="mt-4">{fullBreakdownBlock}</div>
            ) : null}
          </div>

          <div className="hidden lg:block">{fullBreakdownBlock}</div>
        </div>
      ) : (
        <EmptySyncState
          endpoint={
            districtId
              ? `GET /api/v1/intelligence/districts/${districtId}`
              : "GET /api/v1/intelligence/districts/:id"
          }
          errorMessage={
            detailResult && detailResult.status !== "success"
              ? detailResult.message
              : undefined
          }
          onRetry={districtId ? () => onRetryDetail(districtId) : undefined}
          retrying={detailLoading}
        />
      )}
    </ResponsiveDrawer>
  );
}
