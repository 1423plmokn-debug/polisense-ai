"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BookOpen,
  Database,
  ExternalLink,
  Gauge,
  Globe,
  RefreshCw,
  Satellite,
  ShieldCheck,
  Sun,
  Thermometer,
  Zap,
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
import { fetchProvenanceLogs } from "@/lib/api";
import { localizeFactorSourceName } from "@/lib/i18n";
import type { ApiResult, Locale, ProvenanceLogEntry } from "@/types/polisense";

interface OfficialSourceSpec {
  id: string;
  matchKeys: string[];
  name: string;
  url: string;
  directBrowserLive?: boolean;
  orbVariant: "cobalt" | "cyan" | "emerald" | "slate";
  icon: React.ReactNode;
  scope: { en: string; ar: string };
}

const OFFICIAL_SOURCES: readonly OfficialSourceSpec[] = [
  {
    id: "nasa-viirs",
    matchKeys: ["viirs", "black marble"],
    name: "NASA VIIRS Black Marble",
    url: "https://blackmarble.gsfc.nasa.gov/",
    orbVariant: "cobalt",
    icon: <Satellite className="h-5 w-5" />,
    scope: {
      en: "Nighttime light radiometry & grid deficit proxy",
      ar: "إشعاع الإضاءة الليلية ومؤشر العجز الكهربائي",
    },
  },
  {
    id: "nasa-power",
    matchKeys: ["power", "solar"],
    name: "NASA POWER Solar",
    url: "https://power.larc.nasa.gov/",
    orbVariant: "emerald",
    icon: <Sun className="h-5 w-5" />,
    scope: {
      en: "Global Horizontal Irradiance (GHI) & PV feasibility",
      ar: "الإشعاع الشمسي الأفقي وجدوى الطاقة الشمسية",
    },
  },
  {
    id: "osm-grid",
    matchKeys: ["openstreetmap", "osm", "power grid"],
    name: "OpenStreetMap Power Grid",
    url: "https://www.openstreetmap.org/",
    orbVariant: "cyan",
    icon: <Zap className="h-5 w-5" />,
    scope: {
      en: "High-voltage substations, transmission lines & hospitals",
      ar: "المحطات التحويلية وخطوط النقل والمستشفيات الحرجة",
    },
  },
  {
    id: "open-meteo",
    matchKeys: ["open-meteo", "meteo", "thermal"],
    name: "Open-Meteo Live Thermal",
    url: "https://api.open-meteo.com/v1/forecast",
    directBrowserLive: true,
    orbVariant: "cobalt",
    icon: <Thermometer className="h-5 w-5" />,
    scope: {
      en: "Real-time hourly thermal load (Asia/Baghdad)",
      ar: "منحنيات الإجهاد الحراري الساعية بتوقيت بغداد",
    },
  },
  {
    id: "hdx-iraq",
    matchKeys: ["hdx", "boundaries", "humdata"],
    name: "HDX Iraq Boundaries",
    url: "https://data.humdata.org/",
    orbVariant: "slate",
    icon: <Globe className="h-5 w-5" />,
    scope: {
      en: "Official UN OCHA ADM1/ADM2 governorate & district polygons",
      ar: "الحدود الإدارية الرسمية للمحافظات والأقضية العراقية",
    },
  },
] as const;

function formatNumber(value: number, locale: Locale, maxDecimals = 0): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-IQ" : "en-US", {
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url.trim());
}

function matchProvenanceEntry(
  spec: OfficialSourceSpec,
  logs: ProvenanceLogEntry[] | null
): ProvenanceLogEntry | null {
  if (!logs || logs.length === 0) return null;
  return (
    logs.find((entry) => {
      const hay = `${entry.source_name} ${entry.source_url}`.toLowerCase();
      return spec.matchKeys.some((key) => hay.includes(key));
    }) ?? null
  );
}

export default function SourcesPage() {
  const { locale, t } = useLocale();

  const [loading, setLoading] = useState<boolean>(true);
  const [provenanceResult, setProvenanceResult] = useState<
    ApiResult<ProvenanceLogEntry[]> | null
  >(null);

  const loadProvenance = useCallback(async (forceRetry = false) => {
    setLoading(true);
    const res = await fetchProvenanceLogs({ forceRetry });
    setProvenanceResult(res);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      setLoading(true);
      const res = await fetchProvenanceLogs();
      if (!active) return;
      setProvenanceResult(res);
      setLoading(false);
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  const liveLogs =
    provenanceResult?.status === "success" ? provenanceResult.data : null;
  const errorMessage =
    provenanceResult && provenanceResult.status !== "success"
      ? provenanceResult.message
      : undefined;

  const syncMetrics = useMemo(() => {
    if (!liveLogs || liveLogs.length === 0) return null;
    const syncedCount = liveLogs.filter((l) => l.sync_status === "synced").length;
    const totalRecords = liveLogs.reduce((sum, l) => sum + l.records_updated, 0);
    const healthPct = (syncedCount / liveLogs.length) * 100;
    return {
      syncedCount,
      totalFeeds: liveLogs.length,
      totalRecords,
      healthPct,
    };
  }, [liveLogs]);

  const isInitialLoading = loading && provenanceResult === null;

  const mapSyncPillVariant = (
    status: ProvenanceLogEntry["sync_status"]
  ): "verified" | "live" | "offline" => {
    if (status === "synced") return "verified";
    if (status === "running") return "live";
    return "offline";
  };

  const mapSyncLabel = (status: ProvenanceLogEntry["sync_status"]): string => {
    if (status === "synced") return t.status.synced;
    if (status === "running") return t.status.running;
    return t.status.error;
  };

  const mcdaPillars =
    locale === "ar"
      ? [
          {
            code: "01",
            title: "العجز الليلي والحمل الحراري",
            desc: "دمج صور الإشعاع الليلي مع منحنيات الإجهاد الحراري الساعي لقياس فجوة الطلب.",
          },
          {
            code: "02",
            title: "الطوبولوجيا والمسافة للمحطات",
            desc: "احتساب القرب المكاني من المحطات التحويلية والمستشفيات لتحديد فجوة التغطية.",
          },
          {
            code: "03",
            title: "بلاغات المواطنين الموثقة",
            desc: "تجميع البؤر المكانية للبلاغات المتحققة بالذكاء الاصطناعي وربطها بمعامل النضج.",
          },
        ]
      : [
          {
            code: "01",
            title: "Nightlight Deficit & Thermal Stress",
            desc: "Combines satellite radiometry with hourly temperature profiles to quantify load gaps.",
          },
          {
            code: "02",
            title: "Substation & Critical Facility Topology",
            desc: "Measures spatial distance to nearest substations alongside critical hospital density.",
          },
          {
            code: "03",
            title: "AI-Verified Citizen Clustering",
            desc: "Aggregates spatially clustered citizen outage reports weighted by maturity factor.",
          },
        ];

  return (
    <div className="space-y-5 md:space-y-6">
      <BentoCard padding="md" glow="cobalt">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusPill variant={liveLogs ? "live" : "offline"} />
              <span className="inline-flex items-center rounded-full border border-ice-border bg-white/80 px-3 py-1 text-xs font-medium text-slate-muted">
                GET /api/v1/provenance
              </span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-ink md:text-2xl">
              {t.routes.sources.title}
            </h1>
            <p className="max-w-3xl text-sm text-slate-muted">
              {t.routes.sources.subtitle}
            </p>
          </div>

          <ElectricButton
            type="button"
            variant="secondary"
            size="md"
            loading={loading}
            icon={<RefreshCw className="h-4 w-4" />}
            onClick={() => void loadProvenance(true)}
          >
            {t.actions.refresh}
          </ElectricButton>
        </div>
      </BentoCard>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12 md:gap-5">
        <BentoCard
          padding="md"
          glow="cyan"
          className="min-w-0 md:col-span-2 xl:col-span-7"
          header={
            <div className="flex items-center gap-3">
              <IconOrb icon={<BookOpen className="h-5 w-5" />} variant="cobalt" />
              <h2 className="truncate text-base font-bold text-slate-ink md:text-lg">
                {t.routes.sources.mcdaMethodologyTitle}
              </h2>
            </div>
          }
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {mcdaPillars.map((pillar) => (
              <div
                key={pillar.code}
                className="flex min-w-0 flex-col justify-between gap-2.5 rounded-2xl border border-ice-border bg-white/85 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-cobalt/10 px-2 text-xs font-bold text-cobalt tabular-nums">
                    {pillar.code}
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm leading-snug font-bold text-slate-ink">
                    {pillar.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-muted">
                    {pillar.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </BentoCard>

        <BentoCard
          padding="md"
          className="min-w-0 md:col-span-2 xl:col-span-5"
          header={
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <IconOrb icon={<Gauge className="h-5 w-5" />} variant="emerald" />
                <h2 className="truncate text-base font-bold text-slate-ink md:text-lg">
                  {t.routes.sources.confidenceMeterTitle}
                </h2>
              </div>
              <StatusPill variant={syncMetrics ? "verified" : "offline"} />
            </div>
          }
        >
          {isInitialLoading ? (
            <MetricSkeleton variant="kpi" />
          ) : syncMetrics ? (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-3xl font-bold text-emerald-live tabular-nums">
                  {formatNumber(syncMetrics.healthPct, locale, 0)}%
                </span>
                <span className="text-xs font-medium text-slate-muted tabular-nums">
                  {formatNumber(syncMetrics.syncedCount, locale)} /{" "}
                  {formatNumber(syncMetrics.totalFeeds, locale)}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-ice-border/80">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.min(100, Math.max(0, syncMetrics.healthPct))}%`,
                    background:
                      "linear-gradient(90deg, #0066FF 0%, #10B981 100%)",
                  }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-ice-border bg-ice-canvas/70 px-3.5 py-2.5 text-xs">
                <span className="text-slate-muted">
                  {locale === "ar"
                    ? "إجمالي السجلات المحدثة"
                    : "Total Records Synced"}
                </span>
                <span className="font-bold text-slate-ink tabular-nums">
                  {formatNumber(syncMetrics.totalRecords, locale)}
                </span>
              </div>
            </div>
          ) : (
            <EmptySyncState
              compact
              endpoint="GET /api/v1/provenance"
              errorMessage={errorMessage}
              onRetry={() => void loadProvenance(true)}
              retrying={loading}
            />
          )}
        </BentoCard>
      </div>

      <BentoCard
        padding="md"
        header={
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <IconOrb icon={<Database className="h-5 w-5" />} variant="cyan" />
              <h2 className="truncate text-base font-bold text-slate-ink md:text-lg">
                {t.routes.sources.dataFeedsTitle}
              </h2>
            </div>
            <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-cobalt tabular-nums">
              {formatNumber(OFFICIAL_SOURCES.length, locale)}
            </span>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {OFFICIAL_SOURCES.map((spec) => {
            const matched = matchProvenanceEntry(spec, liveLogs);
            const isActiveDirect = Boolean(spec.directBrowserLive && !matched);

            return (
              <div
                key={spec.id}
                className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-ice-border bg-white/88 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <IconOrb
                      icon={spec.icon}
                      variant={spec.orbVariant}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-slate-ink">
                        {localizeFactorSourceName(spec.name, locale)}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-muted">
                        {spec.scope[locale]}
                      </p>
                    </div>
                  </div>

                  {matched ? (
                    <StatusPill
                      variant={mapSyncPillVariant(matched.sync_status)}
                      label={mapSyncLabel(matched.sync_status)}
                    />
                  ) : isActiveDirect ? (
                    <StatusPill
                      variant="live"
                      label={t.routes.sources.activeSourceBadge}
                    />
                  ) : (
                    <StatusPill
                      variant="offline"
                      label={t.routes.sources.awaitingBackendBadge}
                    />
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-ice-border/75 pt-2.5 text-xs">
                  {matched ? (
                    <>
                      <span
                        dir="ltr"
                        className="font-bold text-cobalt tabular-nums"
                      >
                        {formatNumber(matched.records_updated, locale)}
                      </span>
                      <span
                        dir="ltr"
                        className="truncate font-mono text-slate-muted tabular-nums"
                      >
                        {matched.synced_at}
                      </span>
                    </>
                  ) : isActiveDirect ? (
                    <>
                      <span className="font-semibold text-emerald-live">
                        {t.routes.sources.liveBrowserTelemetry}
                      </span>
                      <span className="font-mono text-slate-muted">
                        Asia/Baghdad
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-slate-muted">
                        {t.routes.sources.backendSyncRequired}
                      </span>
                      <a
                        href={spec.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-1 font-mono text-cobalt hover:underline"
                      >
                        <span>API</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </BentoCard>

      <BentoCard
        padding="md"
        header={
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <IconOrb icon={<Activity className="h-5 w-5" />} variant="cobalt" />
              <h2 className="truncate text-base font-bold text-slate-ink md:text-lg">
                {t.routes.sources.syncAuditLogTitle}
              </h2>
            </div>
            <ShieldCheck className="h-5 w-5 text-emerald-live" />
          </div>
        }
      >
        {isInitialLoading ? (
          <MetricSkeleton variant="row" count={5} />
        ) : liveLogs && liveLogs.length > 0 ? (
          <>
            <div className="space-y-3 md:hidden">
              {liveLogs.map((entry) => (
                <article
                  key={`${entry.id}-card`}
                  className="space-y-2.5 rounded-2xl border border-ice-border bg-white/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="min-w-0 flex-1 truncate text-sm font-bold text-slate-ink">
                      {localizeFactorSourceName(entry.source_name, locale)}
                    </h3>
                    <StatusPill
                      variant={mapSyncPillVariant(entry.sync_status)}
                      label={mapSyncLabel(entry.sync_status)}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-ice-border/75 pt-2.5 text-xs">
                    <div>
                      <p className="text-slate-muted">
                        {locale === "ar"
                          ? "السجلات المحدثة"
                          : "Records Updated"}
                      </p>
                      <p
                        dir="ltr"
                        className="mt-0.5 font-bold text-cobalt tabular-nums"
                      >
                        {formatNumber(entry.records_updated, locale)}
                      </p>
                    </div>

                    <div>
                      <p className="text-slate-muted">
                        {locale === "ar" ? "وقت المزامنة" : "Last Synced"}
                      </p>
                      <p
                        dir="ltr"
                        className="mt-0.5 truncate font-mono text-[11px] text-slate-muted tabular-nums"
                      >
                        {entry.synced_at}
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
                  <th className="px-3 py-3 text-start">
                    {locale === "ar" ? "المصدر" : "Source"}
                  </th>
                  <th className="px-3 py-3 text-start">
                    {locale === "ar" ? "الرابط المرجعي" : "Endpoint / Reference"}
                  </th>
                  <th className="px-3 py-3 text-start">
                    {locale === "ar" ? "السجلات المحدثة" : "Records Updated"}
                  </th>
                  <th className="px-3 py-3 text-start">
                    {locale === "ar" ? "وقت المزامنة" : "Synced At"}
                  </th>
                  <th className="px-3 py-3 text-start">
                    {locale === "ar" ? "الحالة" : "Status"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ice-border/60">
                {liveLogs.map((entry) => (
                  <tr key={`${entry.id}-row`}>
                    <td className="px-3 py-3 text-start font-semibold text-slate-ink">
                      {localizeFactorSourceName(entry.source_name, locale)}
                    </td>
                    <td className="max-w-[260px] px-3 py-3 text-start">
                      {isSafeHttpUrl(entry.source_url) ? (
                        <a
                          href={entry.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1.5 font-mono text-xs break-all text-cobalt hover:underline"
                        >
                          <span className="truncate">{entry.source_url}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        </a>
                      ) : (
                        <span className="font-mono text-xs break-all text-slate-muted">
                          {entry.source_url}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-start font-semibold text-slate-ink tabular-nums">
                      {formatNumber(entry.records_updated, locale)}
                    </td>
                    <td className="px-3 py-3 text-start font-mono text-xs text-slate-muted tabular-nums">
                      {entry.synced_at}
                    </td>
                    <td className="px-3 py-3 text-start">
                      <StatusPill
                        variant={mapSyncPillVariant(entry.sync_status)}
                        label={mapSyncLabel(entry.sync_status)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        ) : (
          <EmptySyncState
            endpoint="GET /api/v1/provenance"
            errorMessage={errorMessage}
            onRetry={() => void loadProvenance(true)}
            retrying={loading}
          />
        )}
      </BentoCard>
    </div>
  );
}
