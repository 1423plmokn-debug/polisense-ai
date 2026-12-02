"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Compass, MapPin, Search, X } from "lucide-react";
import {
  ElectricButton,
  EmptySyncState,
  IconOrb,
  MetricSkeleton,
  ResponsiveDrawer,
  StatusPill,
} from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import { fetchOverview } from "@/lib/api";
import { localizeDistrictName } from "@/lib/i18n";
import { IRAQ_GOVERNORATES } from "@/lib/iraqGovernorates";
import { cn } from "@/lib/utils";
import type { ApiResult, OverviewResponse } from "@/types/polisense";

interface QuickSearchDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function QuickSearchDrawer({ open, onClose }: QuickSearchDrawerProps) {
  const { t, locale } = useLocale();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ApiResult<OverviewResponse> | null>(
    null
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    const response = await fetchOverview();
    setResult(response);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }

    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 120);

    if (!result && !loading) {
      const fetchTimer = setTimeout(() => {
        void loadOverview();
      }, 0);
      return () => {
        clearTimeout(focusTimer);
        clearTimeout(fetchTimer);
      };
    }

    return () => {
      clearTimeout(focusTimer);
    };
  }, [open, result, loading, loadOverview]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredData = useMemo(() => {
    const districts =
      result?.status === "success"
        ? result.data.top_priority_districts.filter((district) => {
            if (!normalizedQuery) {
              return true;
            }
            return (
              district.name.en.toLowerCase().includes(normalizedQuery) ||
              district.name.ar.toLowerCase().includes(normalizedQuery) ||
              localizeDistrictName(district.name, "ar")
                .toLowerCase()
                .includes(normalizedQuery) ||
              district.recommended_intervention
                .toLowerCase()
                .includes(normalizedQuery)
            );
          })
        : [];

    const apiGovernorates =
      result?.status === "success" ? result.data.governorates : [];

    const mergedGovernorates = IRAQ_GOVERNORATES.map((meta) => {
      const matchedApi = apiGovernorates.find(
        (gov) =>
          gov.pcode.toUpperCase() === meta.pcode ||
          gov.id.toLowerCase() === meta.id
      );
      return {
        id: matchedApi?.id ?? meta.pcode,
        pcode: meta.pcode,
        name: matchedApi?.name ?? meta.name,
        capital: meta.capital,
        avgPriority: matchedApi?.avg_priority ?? null,
      };
    }).filter((gov) => {
      if (!normalizedQuery) {
        return true;
      }
      return (
        gov.name.en.toLowerCase().includes(normalizedQuery) ||
        gov.name.ar.toLowerCase().includes(normalizedQuery) ||
        gov.capital.en.toLowerCase().includes(normalizedQuery) ||
        gov.capital.ar.toLowerCase().includes(normalizedQuery) ||
        gov.pcode.toLowerCase().includes(normalizedQuery)
      );
    });

    return { governorates: mergedGovernorates, districts };
  }, [result, normalizedQuery]);

  const hasMatches =
    filteredData.governorates.length > 0 || filteredData.districts.length > 0;

  return (
    <ResponsiveDrawer
      open={open}
      onClose={onClose}
      title={t.header.searchButton}
      subtitle={t.brand.platformLabel}
      headerIcon={
        <IconOrb
          icon={<Search className="h-4 w-4" />}
          variant="cobalt"
          size="sm"
        />
      }
      size="md"
      footer={
        <div className="flex items-center justify-between gap-2">
          <ElectricButton
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
          >
            {t.states.close}
          </ElectricButton>
          <ElectricButton
            type="button"
            variant="secondary"
            size="sm"
            loading={loading}
            onClick={() => void loadOverview()}
          >
            {t.actions.refresh}
          </ElectricButton>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="relative">
          <label htmlFor={inputId} className="sr-only">
            {t.header.searchPlaceholder}
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-muted"
          />
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.header.searchPlaceholder}
            className={cn(
              "min-h-[44px] w-full rounded-2xl border border-ice-border bg-white/90 py-2.5 ps-10 pe-12 text-sm text-slate-ink",
              "placeholder:text-slate-muted/80 shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)]",
              "focus:border-cobalt/45 focus:outline-2 focus:outline-offset-0 focus:outline-cobalt/20"
            )}
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label={t.states.close}
              className="absolute end-1 top-1/2 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-xl text-slate-muted transition-colors hover:text-slate-ink focus-visible:outline-2 focus-visible:outline-cobalt"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {loading && !result && <MetricSkeleton variant="row" count={4} />}

        {result && result.status !== "success" && (
          <EmptySyncState
            compact
            endpoint="GET /api/v1/intelligence/overview"
            description={t.states.searchRequiresLiveSync}
            errorMessage={result.message}
            onRetry={() => void loadOverview()}
            retrying={loading}
          />
        )}

        {!hasMatches && (
          <div className="bento-card flex flex-col items-center gap-3 p-6 text-center">
            <IconOrb
              icon={<Compass className="h-5 w-5" />}
              variant="slate"
              size="md"
            />
            <p className="text-sm font-semibold text-slate-ink">
              {t.states.noSearchResults}
            </p>
            <p className="text-xs text-slate-muted">
              {t.states.searchRequiresLiveSync}
            </p>
          </div>
        )}

        {hasMatches && (
          <div className="flex flex-col gap-4">
            {filteredData.districts.length > 0 && (
              <section className="flex flex-col gap-2">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-bold tracking-wide text-slate-muted uppercase">
                    {t.routes.overview.priorityDistrictsTitle}
                  </h3>
                  <span className="tabular-nums text-xs font-semibold text-cobalt">
                    {filteredData.districts.length}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {filteredData.districts.map((district) => {
                    const districtName = localizeDistrictName(
                      district.name,
                      locale
                    );
                    const isCritical = district.priority_score >= 80;

                    return (
                      <Link
                        key={district.id}
                        href={`/overview?district=${encodeURIComponent(district.id)}`}
                        onNavigate={onClose}
                        className="bento-card bento-card-interactive flex min-h-[44px] items-center justify-between gap-3 rounded-2xl p-3 focus-visible:outline-2 focus-visible:outline-cobalt"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <IconOrb
                            icon={<MapPin className="h-4 w-4" />}
                            variant={isCritical ? "cobalt" : "cyan"}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-slate-ink">
                              {districtName}
                            </div>
                            <div className="tabular-nums truncate text-xs text-slate-muted">
                              {t.kpi.priorityScore}:{" "}
                              {district.priority_score.toFixed(1)}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <StatusPill
                            variant={isCritical ? "critical" : "verified"}
                          />
                          <ArrowUpRight
                            aria-hidden="true"
                            className="h-4 w-4 text-slate-muted rtl:-scale-x-100"
                          />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {filteredData.governorates.length > 0 && (
              <section className="flex flex-col gap-2">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-bold tracking-wide text-slate-muted uppercase">
                    {t.governorates.directoryTitle}
                  </h3>
                  <span className="tabular-nums text-xs font-semibold text-cobalt">
                    {filteredData.governorates.length}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {filteredData.governorates.map((gov) => {
                    const govName = locale === "ar" ? gov.name.ar : gov.name.en;
                    const capitalName =
                      locale === "ar" ? gov.capital.ar : gov.capital.en;

                    return (
                      <Link
                        key={gov.pcode}
                        href={`/overview?governorate=${encodeURIComponent(gov.id)}`}
                        onNavigate={onClose}
                        className="bento-card bento-card-interactive flex min-h-[44px] items-center justify-between gap-3 rounded-2xl p-3 focus-visible:outline-2 focus-visible:outline-cobalt"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-slate-ink">
                            {govName}
                          </div>
                          <div className="tabular-nums text-xs text-slate-muted">
                            {gov.pcode} · {capitalName}
                            {gov.avgPriority !== null
                              ? ` · ${t.kpi.avgPriority}: ${gov.avgPriority.toFixed(1)}`
                              : ""}
                          </div>
                        </div>

                        <ArrowUpRight
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 text-slate-muted rtl:-scale-x-100"
                        />
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </ResponsiveDrawer>
  );
}
