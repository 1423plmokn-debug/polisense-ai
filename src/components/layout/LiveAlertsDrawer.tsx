"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ArrowUpRight, Bell, Radio } from "lucide-react";
import {
  ElectricButton,
  EmptySyncState,
  IconOrb,
  MetricSkeleton,
  ResponsiveDrawer,
  StatusPill,
} from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import { fetchOverview, fetchProvenanceLogs } from "@/lib/api";
import type {
  ApiResult,
  OverviewResponse,
  ProvenanceLogEntry,
} from "@/types/polisense";

interface LiveAlertsDrawerProps {
  open: boolean;
  onClose: () => void;
  onLiveCountChange?: (count: number | null) => void;
}

export function LiveAlertsDrawer({
  open,
  onClose,
  onLiveCountChange,
}: LiveAlertsDrawerProps) {
  const { t, locale } = useLocale();
  const [loading, setLoading] = useState(false);
  const [overviewResult, setOverviewResult] =
    useState<ApiResult<OverviewResponse> | null>(null);
  const [provenanceResult, setProvenanceResult] = useState<ApiResult<
    ProvenanceLogEntry[]
  > | null>(null);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    const [overviewRes, provenanceRes] = await Promise.all([
      fetchOverview(),
      fetchProvenanceLogs(),
    ]);

    setOverviewResult(overviewRes);
    setProvenanceResult(provenanceRes);
    setLoading(false);

    if (onLiveCountChange) {
      if (
        overviewRes.status === "success" ||
        provenanceRes.status === "success"
      ) {
        const districtCount =
          overviewRes.status === "success"
            ? overviewRes.data.top_priority_districts.filter(
                (d) => d.verified_reports_count > 0 || d.priority_score >= 70
              ).length
            : 0;
        const syncCount =
          provenanceRes.status === "success" ? provenanceRes.data.length : 0;
        onLiveCountChange(districtCount + syncCount);
      } else {
        onLiveCountChange(null);
      }
    }
  }, [onLiveCountChange]);

  useEffect(() => {
    if (!open) {
      return;
    }

    if (!overviewResult && !provenanceResult && !loading) {
      const timer = setTimeout(() => {
        void loadAlerts();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [open, overviewResult, provenanceResult, loading, loadAlerts]);

  const hasAnySuccess =
    overviewResult?.status === "success" ||
    provenanceResult?.status === "success";

  const bothFailed =
    overviewResult !== null &&
    provenanceResult !== null &&
    overviewResult.status !== "success" &&
    provenanceResult.status !== "success";

  const priorityAlerts =
    overviewResult?.status === "success"
      ? overviewResult.data.top_priority_districts.filter(
          (district) =>
            district.verified_reports_count > 0 || district.priority_score >= 70
        )
      : [];

  const syncLogs =
    provenanceResult?.status === "success" ? provenanceResult.data : [];

  const combinedError =
    overviewResult && overviewResult.status !== "success"
      ? overviewResult.message
      : provenanceResult && provenanceResult.status !== "success"
        ? provenanceResult.message
        : undefined;

  return (
    <ResponsiveDrawer
      open={open}
      onClose={onClose}
      title={t.header.alertsTitle}
      subtitle={t.brand.platformLabel}
      headerIcon={
        <IconOrb
          icon={<Bell className="h-4 w-4" />}
          variant="cyan"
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
            onClick={() => void loadAlerts()}
          >
            {t.actions.refresh}
          </ElectricButton>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {loading && !overviewResult && !provenanceResult && (
          <MetricSkeleton variant="row" count={4} />
        )}

        {bothFailed && (
          <EmptySyncState
            compact
            endpoint="GET /api/v1/intelligence/overview · GET /api/v1/provenance"
            description={t.states.alertsRequiresLiveSync}
            errorMessage={combinedError}
            onRetry={() => void loadAlerts()}
            retrying={loading}
          />
        )}

        {hasAnySuccess &&
          priorityAlerts.length === 0 &&
          syncLogs.length === 0 && (
            <div className="bento-card flex flex-col items-center gap-3 p-6 text-center">
              <IconOrb
                icon={<Bell className="h-5 w-5" />}
                variant="emerald"
                size="md"
              />
              <p className="text-sm font-semibold text-slate-ink">
                {t.states.noAlerts}
              </p>
              <p className="text-xs text-slate-muted">
                {t.states.alertsRequiresLiveSync}
              </p>
            </div>
          )}

        {hasAnySuccess && priorityAlerts.length > 0 && (
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-bold tracking-wide text-slate-muted uppercase">
                {t.kpi.activeCrises}
              </h3>
              {overviewResult?.status === "success" && (
                <StatusPill
                  variant="live"
                  label={`${t.kpi.activeCrises}: ${overviewResult.data.kpis.active_verified_crises}`}
                />
              )}
            </div>

            <div className="flex flex-col gap-2">
              {priorityAlerts.map((district) => {
                const name =
                  locale === "ar" ? district.name.ar : district.name.en;
                const isCritical = district.priority_score >= 80;

                return (
                  <Link
                    key={district.id}
                    href={`/directorates?governorate=${encodeURIComponent(district.governorate_id)}`}
                    onNavigate={onClose}
                    className="bento-card bento-card-interactive flex min-h-[44px] items-center justify-between gap-3 rounded-2xl p-3 focus-visible:outline-2 focus-visible:outline-cobalt"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <IconOrb
                        icon={<Activity className="h-4 w-4" />}
                        variant={isCritical ? "cobalt" : "cyan"}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-ink">
                          {name}
                        </div>
                        <div className="tabular-nums text-xs text-slate-muted">
                          {t.kpi.priorityScore}:{" "}
                          {district.priority_score.toFixed(1)} ·{" "}
                          {district.verified_reports_count}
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

        {hasAnySuccess && syncLogs.length > 0 && (
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-bold tracking-wide text-slate-muted uppercase">
                {t.routes.sources.syncAuditLogTitle}
              </h3>
              <span className="tabular-nums text-xs font-semibold text-cobalt">
                {syncLogs.length}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {syncLogs.map((entry) => {
                const pillVariant =
                  entry.sync_status === "synced"
                    ? "live"
                    : entry.sync_status === "running"
                      ? "verified"
                      : "offline";
                const pillLabel =
                  entry.sync_status === "synced"
                    ? t.status.synced
                    : entry.sync_status === "running"
                      ? t.status.running
                      : t.status.error;

                return (
                  <Link
                    key={entry.id}
                    href="/sources"
                    onNavigate={onClose}
                    className="bento-card bento-card-interactive flex min-h-[44px] items-center justify-between gap-3 rounded-2xl p-3 focus-visible:outline-2 focus-visible:outline-cobalt"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <IconOrb
                        icon={<Radio className="h-4 w-4" />}
                        variant={
                          entry.sync_status === "synced" ? "emerald" : "slate"
                        }
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-ink">
                          {entry.source_name}
                        </div>
                        <div className="tabular-nums truncate text-xs text-slate-muted">
                          {entry.records_updated.toLocaleString(
                            locale === "ar" ? "ar-IQ" : "en-US"
                          )}{" "}
                          · {entry.synced_at}
                        </div>
                      </div>
                    </div>

                    <StatusPill variant={pillVariant} label={pillLabel} />
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </ResponsiveDrawer>
  );
}
