"use client";

import React from "react";
import { ShieldCheck, Zap } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import {
  localizeDistrictName,
  localizeFactorSourceName,
  localizeUnit,
} from "@/lib/i18n";
import type {
  BudgetCurrency,
  OptimizeResponse,
  OptimizationStrategy,
  SimulationMode,
} from "@/types/polisense";
import {
  formatCurrencyAmount,
  formatInterventionLabel,
  formatNumber,
  formatSimulationModeLabel,
  formatStrategyLabel,
  IQD_PER_USD,
} from "./simulatorConfig";

export interface MinisterialPrintReportProps {
  liveData: OptimizeResponse | null;
  currency: BudgetCurrency;
  mode: SimulationMode;
  strategy: OptimizationStrategy;
  budgetUsd: number;
  fairnessCap: boolean;
  scopeLabel: string;
  generatedAt: string | null;
}

export function MinisterialPrintReport({
  liveData,
  currency,
  mode,
  strategy,
  budgetUsd,
  fairnessCap,
  scopeLabel,
  generatedAt,
}: MinisterialPrintReportProps) {
  const { locale, dir, t } = useLocale();

  const secondaryCurrency: BudgetCurrency = currency === "USD" ? "IQD" : "USD";

  const formattedTimestamp = generatedAt
    ? new Intl.DateTimeFormat(locale === "ar" ? "ar-IQ" : "en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(generatedAt))
    : "—";

  const totalCostUsd = liveData
    ? liveData.allocations.reduce(
        (sum, item) => sum + item.estimated_cost_usd,
        0
      )
    : 0;

  const totalCitizens = liveData
    ? liveData.allocations.reduce((sum, item) => sum + item.citizens_covered, 0)
    : 0;

  const capitalUsd = liveData
    ? mode === "resolve_deficit"
      ? (liveData.recommended_budget_usd ?? liveData.total_budget_used_usd)
      : liveData.total_budget_used_usd
    : 0;

  const capitalLabel =
    mode === "resolve_deficit"
      ? t.routes.simulator.requiredCapitalEstimate
      : locale === "ar"
        ? "الميزانية المستثمرة"
        : "Budget Utilized";

  return (
    <article
      dir={dir}
      aria-label={t.routes.simulator.printReportTitle}
      className="hidden print-only-report space-y-5 bg-white text-slate-900"
    >
      <header className="flex items-start justify-between gap-4 border-b-2 border-cobalt pb-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-cobalt uppercase">
            <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.brand.name}</span>
            <span>•</span>
            <span>{t.brand.tagline}</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            {t.routes.simulator.printReportTitle}
          </h1>
          <p className="text-xs text-slate-600">
            {t.routes.simulator.printReportSubtitle}
          </p>
        </div>

        <div className="shrink-0 rounded-xl border border-slate-300 bg-sky-50/70 px-3 py-2 text-end">
          <p className="text-[11px] font-bold text-cobalt">
            {t.routes.simulator.printPreparedFor}
          </p>
          <p className="mt-0.5 flex items-center justify-end gap-1 text-[11px] font-medium text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.status.verified}</span>
          </p>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-3 rounded-xl border border-slate-300 bg-slate-50/70 p-3.5 text-xs sm:grid-cols-3">
        <div>
          <p className="font-semibold text-slate-500">
            {t.routes.simulator.printGeneratedAt}
          </p>
          <p className="mt-0.5 font-bold text-slate-900 tabular-nums">
            {formattedTimestamp}
          </p>
        </div>

        <div>
          <p className="font-semibold text-slate-500">
            {t.routes.simulator.printScopeLabel}
          </p>
          <p className="mt-0.5 font-bold text-slate-900">{scopeLabel}</p>
        </div>

        <div>
          <p className="font-semibold text-slate-500">
            {t.routes.simulator.printModeLabel}
          </p>
          <p className="mt-0.5 font-bold text-slate-900">
            {formatSimulationModeLabel(mode, t)}
            {mode === "fixed_budget"
              ? ` (${formatCurrencyAmount(budgetUsd, currency, locale, {
                  compact: true,
                })})`
              : ""}
          </p>
        </div>

        <div>
          <p className="font-semibold text-slate-500">
            {t.routes.simulator.printStrategyLabel}
          </p>
          <p className="mt-0.5 font-bold text-slate-900">
            {formatStrategyLabel(strategy, t)}
          </p>
        </div>

        <div>
          <p className="font-semibold text-slate-500">
            {t.routes.simulator.fairnessCap}
          </p>
          <p className="mt-0.5 font-bold text-slate-900">
            {fairnessCap
              ? locale === "ar"
                ? "مفعل (35% حد أقصى)"
                : "Enabled (35% max/gov)"
              : locale === "ar"
                ? "غير مفعل"
                : "Disabled"}
          </p>
        </div>

        <div>
          <p className="font-semibold text-slate-500">
            {t.routes.simulator.currencyLabel}
          </p>
          <p className="mt-0.5 font-bold text-slate-900 tabular-nums">
            {currency === "USD"
              ? t.routes.simulator.usd
              : t.routes.simulator.iqd}{" "}
            (1 USD = {formatNumber(IQD_PER_USD, locale, 0)} IQD)
          </p>
        </div>
      </section>

      {liveData ? (
        <>
          <section className="space-y-2">
            <h2 className="text-sm font-bold text-slate-900">
              {t.routes.simulator.scenarioImpactTitle}
            </h2>
            <div className="grid grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-300 p-3">
                <p className="text-[11px] font-medium text-slate-500">
                  {capitalLabel}
                </p>
                <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                  {formatCurrencyAmount(capitalUsd, currency, locale)}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-500 tabular-nums">
                  ≈{" "}
                  {formatCurrencyAmount(capitalUsd, secondaryCurrency, locale, {
                    compact: true,
                  })}
                </p>
              </div>

              <div className="rounded-xl border border-slate-300 p-3">
                <p className="text-[11px] font-medium text-slate-500">
                  {t.kpi.citizensCovered}
                </p>
                <p className="mt-1 text-base font-bold text-cobalt tabular-nums">
                  {formatNumber(liveData.total_citizens_covered, locale, 0)}
                </p>
              </div>

              <div className="rounded-xl border border-slate-300 p-3">
                <p className="text-[11px] font-medium text-slate-500">
                  {locale === "ar"
                    ? "خفض عجز الشبكة"
                    : "Grid Deficit Reduction"}
                </p>
                <p className="mt-1 text-base font-bold text-emerald-700 tabular-nums">
                  -{formatNumber(liveData.deficit_reduction_pct, locale, 1)}%
                </p>
              </div>

              <div className="rounded-xl border border-slate-300 p-3">
                <p className="text-[11px] font-medium text-slate-500">
                  {t.kpi.projectsSelected}
                </p>
                <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
                  {formatNumber(liveData.projects_selected_count, locale, 0)}
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-xl border-s-4 border-cobalt bg-sky-50/50 p-3.5 text-xs leading-relaxed text-slate-700">
            <p className="font-bold text-slate-900">
              {t.routes.sources.mcdaMethodologyTitle}
            </p>
            <p className="mt-1">{t.routes.simulator.printMethodologySummary}</p>
          </section>

          {liveData.factor_breakdown.length > 0 ? (
            <section className="space-y-2">
              <h2 className="text-sm font-bold text-slate-900">
                {t.routes.simulator.factorBreakdownTitle}
              </h2>
              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-100 text-slate-700">
                    <th className="px-2.5 py-2 text-start">
                      {locale === "ar" ? "المعيار التحليلي" : "MCDA Criterion"}
                    </th>
                    <th className="px-2.5 py-2 text-start">
                      {locale === "ar" ? "الوزن (%)" : "Weight (%)"}
                    </th>
                    <th className="px-2.5 py-2 text-start">
                      {locale === "ar" ? "القيمة المرجعية" : "Observed Value"}
                    </th>
                    <th className="px-2.5 py-2 text-start">
                      {locale === "ar" ? "مصدر البيانات" : "Data Source"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {liveData.factor_breakdown.map((factor) => (
                    <tr key={factor.key}>
                      <td className="px-2.5 py-2 text-start font-semibold text-slate-900">
                        {factor.label[locale]}
                      </td>
                      <td className="px-2.5 py-2 text-start font-bold text-cobalt tabular-nums">
                        {formatNumber(factor.weight_pct, locale, 1)}%
                      </td>
                      <td className="px-2.5 py-2 text-start text-slate-700 tabular-nums">
                        {formatNumber(factor.raw_value, locale, 2)}{" "}
                        {localizeUnit(factor.unit, locale)}
                      </td>
                      <td className="px-2.5 py-2 text-start text-slate-600">
                        {localizeFactorSourceName(factor.source_name, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ) : null}

          <section className="space-y-2">
            <h2 className="text-sm font-bold text-slate-900">
              {t.routes.simulator.allocationsTitle} (
              <span className="tabular-nums">
                {formatNumber(liveData.allocations.length, locale, 0)}
              </span>
              )
            </h2>
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-100 text-slate-700">
                  <th className="px-2 py-2 text-start">#</th>
                  <th className="px-2 py-2 text-start">
                    {locale === "ar" ? "القضاء" : "District"}
                  </th>
                  <th className="px-2 py-2 text-start">
                    {locale === "ar" ? "المحافظة" : "Governorate"}
                  </th>
                  <th className="px-2 py-2 text-start">
                    {locale === "ar" ? "التدخل الهندسي" : "Intervention"}
                  </th>
                  <th className="px-2 py-2 text-start">
                    {locale === "ar"
                      ? `التكلفة (${currency})`
                      : `Cost (${currency})`}
                  </th>
                  <th className="px-2 py-2 text-start">
                    {t.kpi.citizensCovered}
                  </th>
                  <th className="px-2 py-2 text-start">
                    {t.kpi.priorityScore}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {liveData.allocations.map((item, idx) => (
                  <tr key={`${item.district_id}-${item.intervention_type}`}>
                    <td className="px-2 py-2 text-start font-medium text-slate-500 tabular-nums">
                      {formatNumber(idx + 1, locale, 0)}
                    </td>
                    <td className="px-2 py-2 text-start font-semibold text-slate-900">
                      {localizeDistrictName(item.district_name, locale)}
                    </td>
                    <td className="px-2 py-2 text-start text-slate-700">
                      {item.governorate_name[locale]}
                    </td>
                    <td className="px-2 py-2 text-start text-cobalt">
                      {formatInterventionLabel(item.intervention_type, t)}
                    </td>
                    <td className="px-2 py-2 text-start font-semibold text-slate-900 tabular-nums">
                      {formatCurrencyAmount(
                        item.estimated_cost_usd,
                        currency,
                        locale
                      )}
                    </td>
                    <td className="px-2 py-2 text-start text-slate-900 tabular-nums">
                      {formatNumber(item.citizens_covered, locale, 0)}
                    </td>
                    <td className="px-2 py-2 text-start font-bold text-cobalt tabular-nums">
                      {formatNumber(item.priority_score, locale, 1)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-400 bg-slate-50 font-bold text-slate-900">
                  <td colSpan={4} className="px-2 py-2 text-start">
                    {locale === "ar" ? "الإجمالي" : "Total Allocated"}
                  </td>
                  <td className="px-2 py-2 text-start tabular-nums">
                    {formatCurrencyAmount(totalCostUsd, currency, locale)}
                  </td>
                  <td className="px-2 py-2 text-start tabular-nums">
                    {formatNumber(totalCitizens, locale, 0)}
                  </td>
                  <td className="px-2 py-2 text-start">—</td>
                </tr>
              </tfoot>
            </table>
          </section>
        </>
      ) : (
        <section className="rounded-xl border border-slate-300 p-6 text-center text-xs text-slate-600">
          <p className="font-bold text-slate-900">
            {t.states.awaitingSyncTitle}
          </p>
          <p className="mt-1">{t.states.awaitingSyncDescription}</p>
        </section>
      )}
    </article>
  );
}
