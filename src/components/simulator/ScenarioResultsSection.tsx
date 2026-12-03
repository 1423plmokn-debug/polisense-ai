"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart3,
  BatteryCharging,
  Building2,
  ChevronDown,
  Coins,
  Filter,
  Layers,
  Printer,
  Sun,
  Wrench,
} from "lucide-react";
import {
  BentoCard,
  ElectricButton,
  EmptySyncState,
  IconOrb,
  MetricSkeleton,
  StatusPill,
} from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import {
  localizeDistrictName,
  localizeFactorSourceName,
  localizeUnit,
} from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type {
  ApiResult,
  BudgetCurrency,
  InterventionType,
  OptimizeResponse,
  SimulationMode,
} from "@/types/polisense";
import {
  formatCurrencyAmount,
  formatInterventionLabel,
  formatInterventionRange,
  formatNumber,
  INTERVENTION_SCALES,
} from "./simulatorConfig";

export interface ScenarioResultsSectionProps {
  currency: BudgetCurrency;
  mode: SimulationMode;
  running: boolean;
  optResult: ApiResult<OptimizeResponse> | null;
  onRetryOptimization: () => void;
}

const SCALE_ICONS: Record<InterventionType, React.ReactNode> = {
  grid_rehab: <Wrench className="h-4 w-4" aria-hidden="true" />,
  solar_microgrid: <Sun className="h-4 w-4" aria-hidden="true" />,
  hybrid_bess: <BatteryCharging className="h-4 w-4" aria-hidden="true" />,
  new_substation: <Building2 className="h-4 w-4" aria-hidden="true" />,
};

const FACTOR_BAR_GRADIENTS = [
  "linear-gradient(90deg, #0066FF 0%, #00C2FF 100%)",
  "linear-gradient(90deg, #00C2FF 0%, #10B981 100%)",
  "linear-gradient(90deg, #0066FF 0%, #10B981 100%)",
] as const;

export function ScenarioResultsSection({
  currency,
  mode,
  running,
  optResult,
  onRetryOptimization,
}: ScenarioResultsSectionProps) {
  const { locale, t } = useLocale();
  const [activeScaleFilter, setActiveScaleFilter] = useState<
    InterventionType | "all"
  >("all");
  const [tierFiltersOpen, setTierFiltersOpen] = useState<boolean>(false);

  const liveData = optResult?.status === "success" ? optResult.data : null;
  const errorMessage =
    optResult && optResult.status !== "success" ? optResult.message : undefined;

  const secondaryCurrency: BudgetCurrency = currency === "USD" ? "IQD" : "USD";

  const scaleAggregates = useMemo(() => {
    const initial: Record<
      InterventionType,
      { count: number; totalUsd: number }
    > = {
      grid_rehab: { count: 0, totalUsd: 0 },
      solar_microgrid: { count: 0, totalUsd: 0 },
      hybrid_bess: { count: 0, totalUsd: 0 },
      new_substation: { count: 0, totalUsd: 0 },
    };

    if (!liveData) {
      return initial;
    }

    for (const item of liveData.allocations) {
      const bucket = initial[item.intervention_type];
      if (bucket) {
        bucket.count += 1;
        bucket.totalUsd += item.estimated_cost_usd;
      }
    }
    return initial;
  }, [liveData]);

  const filteredAllocations = useMemo(() => {
    if (!liveData) return [];
    if (activeScaleFilter === "all") {
      return liveData.allocations;
    }
    return liveData.allocations.filter(
      (item) => item.intervention_type === activeScaleFilter
    );
  }, [activeScaleFilter, liveData]);

  const heroCapitalUsd = liveData
    ? mode === "resolve_deficit"
      ? (liveData.recommended_budget_usd ?? liveData.total_budget_used_usd)
      : liveData.total_budget_used_usd
    : 0;

  const cleanEnergySharePct = useMemo(() => {
    if (!liveData) return 0;
    if (
      typeof liveData.clean_energy_share_pct === "number" &&
      Number.isFinite(liveData.clean_energy_share_pct)
    ) {
      return liveData.clean_energy_share_pct;
    }
    const cleanCost =
      scaleAggregates.solar_microgrid.totalUsd +
      scaleAggregates.hybrid_bess.totalUsd;
    if (liveData.total_budget_used_usd > 0) {
      return Math.round((cleanCost / liveData.total_budget_used_usd) * 1000) / 10;
    }
    return 0;
  }, [liveData, scaleAggregates]);

  const heroCapitalLabel =
    mode === "resolve_deficit"
      ? t.routes.simulator.requiredCapitalEstimate
      : locale === "ar"
        ? "الميزانية المستثمرة"
        : "Budget Utilized";

  const handlePrintReport = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  const handleToggleScale = (scaleType: InterventionType) => {
    setActiveScaleFilter((prev) => (prev === scaleType ? "all" : scaleType));
  };

  return (
    <div className="min-w-0 space-y-4 md:space-y-5">
      <BentoCard
        padding="md"
        glow="emerald"
        header={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <IconOrb
                icon={<BarChart3 className="h-5 w-5" />}
                variant="emerald"
              />
              <div className="min-w-0">
                <h2 className="truncate text-base font-bold text-slate-ink md:text-lg">
                  {t.routes.simulator.scenarioImpactTitle}
                </h2>
                <p className="truncate text-xs text-slate-muted">
                  {mode === "resolve_deficit"
                    ? t.routes.simulator.resolveDeficitMode
                    : t.routes.simulator.fixedBudgetMode}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <StatusPill variant={liveData ? "live" : "offline"} />
              <div className="no-print">
                <ElectricButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!liveData || running}
                  icon={<Printer className="h-4 w-4" />}
                  onClick={handlePrintReport}
                >
                  {t.routes.simulator.exportMinisterialReport}
                </ElectricButton>
              </div>
            </div>
          </div>
        }
      >
        {running ? (
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <MetricSkeleton variant="kpi" count={4} />
          </div>
        ) : liveData ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <div className="rounded-2xl border border-ice-border bg-white/85 p-3.5">
                <p className="text-xs font-medium text-slate-muted">
                  {t.kpi.projectsSelected}
                </p>
                <p
                  dir="ltr"
                  className="mt-1 text-xl font-bold text-slate-ink tabular-nums"
                >
                  {formatNumber(liveData.projects_selected_count, locale, 0)}
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/55 p-3.5">
                <p className="text-xs font-medium text-slate-muted">
                  {locale === "ar"
                    ? "حصة الطاقة النظيفة"
                    : "Clean Energy Share"}
                </p>
                <p
                  dir="ltr"
                  className="mt-1 text-xl font-bold text-emerald-700 tabular-nums"
                >
                  {formatNumber(cleanEnergySharePct, locale, 1)}%
                </p>
              </div>

              <div className="rounded-2xl border border-ice-border bg-white/85 p-3.5">
                <p className="text-xs font-medium text-slate-muted">
                  {locale === "ar"
                    ? "خفض عجز الشبكة"
                    : "Grid Deficit Reduction"}
                </p>
                <p
                  dir="ltr"
                  className="mt-1 text-xl font-bold text-emerald-live tabular-nums"
                >
                  -{formatNumber(liveData.deficit_reduction_pct, locale, 1)}%
                </p>
              </div>

              <div className="rounded-2xl border border-ice-border bg-white/85 p-3.5">
                <p className="text-xs font-medium text-slate-muted">
                  {t.kpi.citizensCovered}
                </p>
                <p
                  dir="ltr"
                  className="mt-1 text-xl font-bold text-cobalt tabular-nums"
                >
                  {formatNumber(liveData.total_citizens_covered, locale, 0)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cobalt/20 bg-sky-50/60 px-4 py-2.5 text-xs">
              <span className="font-semibold text-slate-muted">
                {heroCapitalLabel}
              </span>
              <div className="flex flex-wrap items-baseline gap-2">
                <span
                  dir="ltr"
                  className="font-bold text-slate-ink tabular-nums"
                >
                  {formatCurrencyAmount(heroCapitalUsd, currency, locale)}
                </span>
                <span
                  dir="ltr"
                  className="text-[11px] font-medium text-slate-muted tabular-nums"
                >
                  ≈{" "}
                  {formatCurrencyAmount(
                    heroCapitalUsd,
                    secondaryCurrency,
                    locale,
                    { compact: true }
                  )}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <EmptySyncState
            compact
            endpoint="POST /api/v1/intelligence/optimize"
            errorMessage={errorMessage}
            onRetry={onRetryOptimization}
            retrying={running}
          />
        )}
      </BentoCard>

      <BentoCard
        padding="md"
        header={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <IconOrb icon={<Filter className="h-5 w-5" />} variant="cobalt" />
              <div className="min-w-0">
                <h2 className="truncate text-base font-bold text-slate-ink md:text-lg">
                  {t.routes.simulator.interventionScaleTitle}
                </h2>
                <p className="truncate text-xs text-slate-muted">
                  {locale === "ar"
                    ? "اختر أي مستوى هندسي لتصفية جدول التخصيصات أدناه"
                    : "Select any intervention tier to filter district allocations below"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-expanded={tierFiltersOpen}
                onClick={() => setTierFiltersOpen((prev) => !prev)}
                className="inline-flex min-h-[44px] touch-manipulation cursor-pointer items-center gap-1.5 rounded-full border border-ice-border bg-white/90 px-3.5 text-xs font-semibold text-cobalt md:hidden"
              >
                <span>
                  {activeScaleFilter === "all"
                    ? t.routes.simulator.allInterventionsFilter
                    : formatInterventionLabel(activeScaleFilter, t)}
                </span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform",
                    tierFiltersOpen && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                aria-pressed={activeScaleFilter === "all"}
                onClick={() => setActiveScaleFilter("all")}
                className={cn(
                  "hidden min-h-[44px] touch-manipulation cursor-pointer items-center justify-center rounded-full border px-4 text-xs font-semibold transition md:inline-flex",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
                  activeScaleFilter === "all"
                    ? "btn-electric border-transparent text-white"
                    : "border-ice-border bg-white/90 text-slate-ink hover:border-cobalt/30 hover:text-cobalt"
                )}
              >
                {t.routes.simulator.allInterventionsFilter}
              </button>
            </div>
          </div>
        }
      >
        <div
          className={cn(
            "grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4",
            tierFiltersOpen ? "grid" : "hidden md:grid"
          )}
        >
          {INTERVENTION_SCALES.map((scale) => {
            const isSelected = activeScaleFilter === scale.type;
            const aggregate = scaleAggregates[scale.type];
            return (
              <button
                key={scale.type}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleToggleScale(scale.type)}
                className={cn(
                  "bento-card-interactive flex min-h-[44px] min-w-0 cursor-pointer flex-col justify-between gap-3 rounded-2xl border p-3.5 text-start transition-all",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
                  isSelected
                    ? "border-cobalt/50 bg-sky-50/85 ring-2 ring-cobalt/20 shadow-[0_12px_28px_-10px_rgba(0,102,255,0.25)]"
                    : "border-ice-border bg-white/85 hover:border-cobalt/30 hover:bg-white"
                )}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <IconOrb
                      icon={SCALE_ICONS[scale.type]}
                      variant={scale.orbVariant}
                      size="sm"
                    />
                    <span className="rounded-full border border-ice-border bg-ice-canvas px-2.5 py-1 text-[11px] font-bold text-cobalt tabular-nums">
                      {formatInterventionRange(scale, currency, locale, t)}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-sm font-bold leading-snug text-slate-ink">
                      {t.routes.simulator[scale.labelKey]}
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-muted">
                      {t.routes.simulator[scale.descKey]}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-ice-border/80 pt-2.5 text-xs">
                  <span className="font-semibold text-slate-muted tabular-nums">
                    {liveData
                      ? `${formatNumber(aggregate.count, locale, 0)} ${
                          locale === "ar" ? "مشروع" : "projects"
                        }`
                      : "—"}
                  </span>
                  <span className="font-bold text-cobalt tabular-nums">
                    {liveData
                      ? formatCurrencyAmount(
                          aggregate.totalUsd,
                          currency,
                          locale,
                          { compact: true }
                        )
                      : "—"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </BentoCard>

      <BentoCard
        padding="md"
        header={
          <div className="flex items-center gap-3">
            <IconOrb icon={<Layers className="h-5 w-5" />} variant="cyan" />
            <h2 className="truncate text-base font-bold text-slate-ink md:text-lg">
              {t.routes.simulator.factorBreakdownTitle}
            </h2>
          </div>
        }
      >
        {running ? (
          <MetricSkeleton variant="card" />
        ) : liveData && liveData.factor_breakdown.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {liveData.factor_breakdown.map((factor, index) => (
              <div
                key={factor.key}
                className="space-y-2 rounded-2xl border border-ice-border bg-white/85 p-3.5"
              >
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-semibold text-slate-ink">
                    {factor.label[locale]}
                  </span>
                  <span className="font-bold text-cobalt tabular-nums">
                    {formatNumber(factor.weight_pct, locale, 1)}%
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-ice-border/80">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.max(0, factor.weight_pct))}%`,
                      background:
                        FACTOR_BAR_GRADIENTS[
                          index % FACTOR_BAR_GRADIENTS.length
                        ],
                    }}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-muted">
                  <span className="tabular-nums">
                    {formatNumber(factor.raw_value, locale, 2)}{" "}
                    {localizeUnit(factor.unit, locale)}
                  </span>
                  <span className="truncate">
                    {localizeFactorSourceName(factor.source_name, locale)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptySyncState
            compact
            endpoint="POST /api/v1/intelligence/optimize"
            errorMessage={errorMessage}
            onRetry={onRetryOptimization}
            retrying={running}
          />
        )}
      </BentoCard>

      <BentoCard
        padding="md"
        header={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <IconOrb icon={<Coins className="h-5 w-5" />} variant="cobalt" />
              <div className="min-w-0">
                <h2 className="truncate text-base font-bold text-slate-ink md:text-lg">
                  {t.routes.simulator.allocationsTitle}
                </h2>
                {activeScaleFilter !== "all" ? (
                  <p className="truncate text-xs font-medium text-cobalt">
                    {formatInterventionLabel(activeScaleFilter, t)}
                  </p>
                ) : null}
              </div>
            </div>

            {liveData ? (
              <div className="flex items-center gap-2">
                {activeScaleFilter !== "all" ? (
                  <button
                    type="button"
                    onClick={() => setActiveScaleFilter("all")}
                    className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-ice-border bg-white px-3.5 text-xs font-semibold text-cobalt hover:border-cobalt/30 hover:bg-sky-50"
                  >
                    {t.routes.simulator.allInterventionsFilter}
                  </button>
                ) : null}
                <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-cobalt tabular-nums">
                  {formatNumber(filteredAllocations.length, locale, 0)} /{" "}
                  {formatNumber(liveData.allocations.length, locale, 0)}
                </span>
              </div>
            ) : null}
          </div>
        }
      >
        {running ? (
          <MetricSkeleton variant="row" count={4} />
        ) : liveData && liveData.allocations.length > 0 ? (
          filteredAllocations.length > 0 ? (
            <>
              <div className="space-y-3 md:hidden">
                {filteredAllocations.map((item) => (
                  <article
                    key={`${item.district_id}-${item.intervention_type}`}
                    className="space-y-2.5 rounded-2xl border border-ice-border bg-white/90 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-slate-ink">
                          {localizeDistrictName(item.district_name, locale)}
                        </h3>
                        <p className="truncate text-xs text-slate-muted">
                          {item.governorate_name[locale]}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-sky-50 px-2.5 py-1 text-xs font-bold text-cobalt tabular-nums">
                        {formatNumber(item.priority_score, locale, 1)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex rounded-full border border-ice-border bg-ice-canvas px-2.5 py-1 text-xs font-medium text-cobalt">
                        {formatInterventionLabel(item.intervention_type, t)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 border-t border-ice-border/70 pt-2.5 text-xs">
                      <div>
                        <p className="text-slate-muted">
                          {locale === "ar" ? "التكلفة التقديرية" : "Est. Cost"}
                        </p>
                        <p className="mt-0.5 font-bold text-slate-ink tabular-nums">
                          {formatCurrencyAmount(
                            item.estimated_cost_usd,
                            currency,
                            locale
                          )}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-muted">
                          {t.kpi.citizensCovered}
                        </p>
                        <p className="mt-0.5 font-bold text-emerald-600 tabular-nums">
                          {formatNumber(item.citizens_covered, locale, 0)}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[640px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-ice-border text-xs font-semibold text-slate-muted uppercase">
                      <th className="sticky start-0 z-10 bg-white/95 px-3 py-3 text-start backdrop-blur-xs">
                        {locale === "ar"
                          ? "القضاء / المحافظة"
                          : "District / Governorate"}
                      </th>
                      <th className="px-3 py-3 text-start">
                        {locale === "ar" ? "التدخل الهندسي" : "Intervention"}
                      </th>
                      <th className="px-3 py-3 text-start">
                        {locale === "ar"
                          ? `التكلفة التقديرية (${currency})`
                          : `Est. Cost (${currency})`}
                      </th>
                      <th className="px-3 py-3 text-start">
                        {t.kpi.citizensCovered}
                      </th>
                      <th className="px-3 py-3 text-start">
                        {t.kpi.priorityScore}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ice-border/60">
                    {filteredAllocations.map((item) => (
                      <tr
                        key={`${item.district_id}-${item.intervention_type}`}
                        className="transition-colors hover:bg-sky-50/40"
                      >
                        <td className="sticky start-0 z-10 bg-white/95 px-3 py-3 text-start backdrop-blur-xs">
                          <p className="font-semibold text-slate-ink">
                            {localizeDistrictName(item.district_name, locale)}
                          </p>
                          <p className="text-xs text-slate-muted">
                            {item.governorate_name[locale]}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-start">
                          <span className="inline-flex rounded-full border border-ice-border bg-sky-50/70 px-2.5 py-1 text-xs font-medium text-cobalt">
                            {formatInterventionLabel(item.intervention_type, t)}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-start font-semibold text-slate-ink tabular-nums">
                          {formatCurrencyAmount(
                            item.estimated_cost_usd,
                            currency,
                            locale
                          )}
                        </td>
                        <td className="px-3 py-3 text-start font-medium text-slate-ink tabular-nums">
                          {formatNumber(item.citizens_covered, locale, 0)}
                        </td>
                        <td className="px-3 py-3 text-start font-bold text-cobalt tabular-nums">
                          {formatNumber(item.priority_score, locale, 1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-ice-border bg-ice-canvas/60 px-4 py-8 text-center">
              <p className="text-sm font-semibold text-slate-ink">
                {locale === "ar"
                  ? "لا توجد مشاريع مخصصة ضمن مستوى التدخل المحدد في هذا السيناريو."
                  : "No projects were allocated under the selected intervention scale in this run."}
              </p>
              <ElectricButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setActiveScaleFilter("all")}
              >
                {t.routes.simulator.allInterventionsFilter}
              </ElectricButton>
            </div>
          )
        ) : (
          <EmptySyncState
            endpoint="POST /api/v1/intelligence/optimize"
            errorMessage={errorMessage}
            onRetry={onRetryOptimization}
            retrying={running}
          />
        )}
      </BentoCard>
    </div>
  );
}
