"use client";

import React, { useState } from "react";
import { ArrowUpRight, ChevronDown, Cpu, MapPin } from "lucide-react";
import {
  BentoCard,
  ElectricButton,
  EmptySyncState,
  IconOrb,
  MetricSkeleton,
} from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import { localizeDistrictName } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { DistrictMetrics, OverviewResponse } from "@/types/polisense";
import { formatIntervention, formatNumber } from "./geoHelpers";

export interface PriorityDistrictsCardProps {
  overviewData: OverviewResponse | null;
  selectedDistrictId: string | null;
  loading: boolean;
  errorMessage?: string;
  onViewDistrict: (district: DistrictMetrics) => void;
  onAnalyzeDistrict: (district: DistrictMetrics) => void;
  onRetry: () => void;
}

/**
 * Priority districts list card with >=44px View (fly-to) and Analyze (explainability drawer) pills.
 */
export function PriorityDistrictsCard({
  overviewData,
  selectedDistrictId,
  loading,
  errorMessage,
  onViewDistrict,
  onAnalyzeDistrict,
  onRetry,
}: PriorityDistrictsCardProps) {
  const { locale, t } = useLocale();
  const [showAllMobile, setShowAllMobile] = useState(false);
  const districts = overviewData?.top_priority_districts ?? [];

  return (
    <BentoCard
      padding="md"
      className="min-w-0"
      header={
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <IconOrb
              icon={<Cpu className="h-5 w-5" />}
              variant="cobalt"
              size="md"
            />
            <h2 className="truncate text-sm font-bold text-slate-ink md:text-base">
              {t.routes.overview.priorityDistrictsTitle}
            </h2>
          </div>

          {overviewData ? (
            <span className="shrink-0 rounded-full border border-ice-border bg-sky-50 px-2.5 py-1 text-xs font-bold text-cobalt tabular-nums">
              {formatNumber(districts.length, locale, 0)}
            </span>
          ) : null}
        </div>
      }
    >
      {loading && !overviewData ? (
        <MetricSkeleton variant="row" count={4} />
      ) : overviewData ? (
        districts.length > 0 ? (
          <div className="space-y-2.5">
            {districts.map((district, index) => {
              const isSelected = selectedDistrictId === district.id;
              const hiddenOnMobile = !showAllMobile && index >= 5;

              return (
                <div
                  key={district.id}
                  className={cn(
                    "flex-col gap-2.5 rounded-2xl border p-3 transition-all duration-150 sm:flex-row sm:items-center sm:justify-between",
                    hiddenOnMobile ? "hidden md:flex" : "flex",
                    isSelected
                      ? "border-cobalt/45 bg-sky-50/80 shadow-[0_10px_24px_-12px_rgba(0,102,255,0.22)]"
                      : "border-ice-border bg-white/85 hover:border-cobalt/25"
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        dir="ltr"
                        className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-cobalt/10 px-1.5 text-xs font-bold text-cobalt tabular-nums"
                      >
                        {index + 1}
                      </span>
                      <p className="truncate text-sm font-semibold text-slate-ink">
                        {localizeDistrictName(district.name, locale)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-muted">
                      <span dir="ltr" className="font-bold text-cobalt tabular-nums">
                        {formatNumber(district.priority_score, locale, 1)}
                      </span>
                      <span aria-hidden="true">•</span>
                      <span className="truncate">
                        {formatIntervention(
                          district.recommended_intervention,
                          locale
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <ElectricButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      aria-label={`${t.actions.view}: ${localizeDistrictName(district.name, locale)}`}
                      title={t.routes.overview.flyToDistrict}
                      icon={<MapPin className="h-3.5 w-3.5" />}
                      onClick={() => onViewDistrict(district)}
                    >
                      {t.actions.view}
                    </ElectricButton>

                    <ElectricButton
                      type="button"
                      variant={isSelected ? "primary" : "secondary"}
                      size="sm"
                      aria-label={`${t.actions.analyze}: ${localizeDistrictName(district.name, locale)}`}
                      iconEnd={
                        <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                      }
                      onClick={() => onAnalyzeDistrict(district)}
                    >
                      {t.actions.analyze}
                    </ElectricButton>
                  </div>
                </div>
              );
            })}

            {districts.length > 5 ? (
              <button
                type="button"
                aria-expanded={showAllMobile}
                onClick={() => setShowAllMobile((prev) => !prev)}
                className="flex min-h-[44px] w-full touch-manipulation cursor-pointer items-center justify-center gap-2 rounded-full border border-ice-border bg-white/95 px-4 text-xs font-semibold text-cobalt shadow-xs transition hover:border-cobalt/35 hover:bg-sky-50 md:hidden"
              >
                <span>
                  {showAllMobile
                    ? locale === "ar"
                      ? "عرض أقل"
                      : "Show Less"
                    : locale === "ar"
                      ? `عرض المزيد (${districts.length - 5})`
                      : `Show More (${districts.length - 5})`}
                </span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform",
                    showAllMobile && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </button>
            ) : null}
          </div>
        ) : (
          <EmptySyncState
            compact
            endpoint="GET /api/v1/intelligence/overview"
            onRetry={onRetry}
            retrying={loading}
          />
        )
      ) : (
        <EmptySyncState
          compact
          endpoint="GET /api/v1/intelligence/overview"
          errorMessage={errorMessage}
          onRetry={onRetry}
          retrying={loading}
        />
      )}
    </BentoCard>
  );
}
