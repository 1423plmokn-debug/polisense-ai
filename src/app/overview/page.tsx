"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  Gauge,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Zap,
} from "lucide-react";
import { DistrictExplainDrawer } from "@/components/overview/DistrictExplainDrawer";
import {
  findFeatureCentroidById,
  formatNumber,
  type FlyTarget,
} from "@/components/overview/geoHelpers";
import { GridReadinessCard } from "@/components/overview/GridReadinessCard";
import { IraqMapCanvas } from "@/components/overview/IraqMapCanvas";
import { PriorityDistrictsCard } from "@/components/overview/PriorityDistrictsCard";
import { ThermalSolarCard } from "@/components/overview/ThermalSolarCard";
import {
  BentoCard,
  ElectricButton,
  IconOrb,
  MetricSkeleton,
  StatusPill,
} from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import {
  fetchDistrictDetail,
  fetchOverview,
  getCachedDistrictDetail,
  getCachedOverview,
} from "@/lib/api";
import { localizeDistrictName } from "@/lib/i18n";
import {
  findGovernorateMeta,
  IRAQ_GOVERNORATES,
  IRAQ_NATIONAL_VIEW,
} from "@/lib/iraqGovernorates";
import {
  fetchOpenMeteoThermal,
  type OpenMeteoResult,
} from "@/lib/openMeteo";
import type {
  ApiResult,
  BilingualText,
  DistrictDetailResponse,
  DistrictMetrics,
  OverviewResponse,
} from "@/types/polisense";

function OverviewCommandCenter() {
  const { locale, t } = useLocale();
  const searchParams = useSearchParams();
  const govSelectId = useId();

  const govParam = searchParams.get("governorate");
  const districtParam = searchParams.get("district");
  const initialGovPcode = useMemo(
    () => findGovernorateMeta(govParam)?.pcode ?? "",
    [govParam]
  );
  const initialApiGovId = useMemo(
    () =>
      initialGovPcode
        ? (findGovernorateMeta(initialGovPcode)?.id ?? initialGovPcode)
        : undefined,
    [initialGovPcode]
  );

  const [selectedGovernoratePcode, setSelectedGovernoratePcode] =
    useState<string>(initialGovPcode);
  const [overviewResult, setOverviewResult] =
    useState<ApiResult<OverviewResponse> | null>(() => {
      const cached = getCachedOverview(initialApiGovId);
      return cached ? { status: "success", data: cached } : null;
    });
  const [overviewLoading, setOverviewLoading] = useState<boolean>(
    () => !getCachedOverview(initialApiGovId)
  );

  const initialDefaultDistrictId = useMemo(() => {
    if (districtParam) return districtParam;
    return getCachedOverview(initialApiGovId)?.top_priority_districts[0]?.id ?? null;
  }, [districtParam, initialApiGovId]);

  const [selectedDistrictId, setSelectedDistrictId] = useState<string | null>(
    initialDefaultDistrictId
  );
  const [detailResult, setDetailResult] =
    useState<ApiResult<DistrictDetailResponse> | null>(() => {
      const cached = getCachedDistrictDetail(initialDefaultDistrictId);
      return cached ? { status: "success", data: cached } : null;
    });
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  const [weatherTarget, setWeatherTarget] = useState<{
    lat: number;
    lng: number;
    govPcode: string;
    districtName: BilingualText | null;
  }>(() => {
    const meta = initialGovPcode ? findGovernorateMeta(initialGovPcode) : null;
    if (meta) {
      return {
        lat: meta.centroid[1],
        lng: meta.centroid[0],
        govPcode: meta.pcode,
        districtName: null,
      };
    }
    return {
      lat: IRAQ_NATIONAL_VIEW.center[1],
      lng: IRAQ_NATIONAL_VIEW.center[0],
      govPcode: "",
      districtName: null,
    };
  });
  const [weatherResult, setWeatherResult] = useState<OpenMeteoResult | null>(
    null
  );
  const [weatherLoading, setWeatherLoading] = useState<boolean>(true);
  const [weatherRefreshNonce, setWeatherRefreshNonce] = useState<number>(0);

  const [flyTarget, setFlyTarget] = useState<FlyTarget | null>(() => {
    const meta = initialGovPcode ? findGovernorateMeta(initialGovPcode) : null;
    if (!meta) return null;
    return {
      center: meta.centroid,
      zoom: meta.defaultZoom,
      key: 1,
    };
  });

  const flyKeyRef = useRef<number>(2);
  const overviewSeqRef = useRef<number>(0);
  const detailSeqRef = useRef<number>(0);
  const initialMountParamsRef = useRef({
    govPcode: initialGovPcode,
    districtId: districtParam,
  });
  const lastSearchParamsRef = useRef<string>(
    `${govParam ?? ""}|${districtParam ?? ""}`
  );
  const overviewDataRef = useRef<OverviewResponse | null>(null);

  const liveOverview =
    overviewResult?.status === "success" ? overviewResult.data : null;

  useEffect(() => {
    overviewDataRef.current = liveOverview;
  }, [liveOverview]);

  const triggerFly = useCallback((center: [number, number], zoom: number) => {
    flyKeyRef.current += 1;
    setFlyTarget({ center, zoom, key: flyKeyRef.current });
  }, []);

  const resolveApiGovernorateId = useCallback(
    (pcode: string): string | undefined => {
      if (!pcode) return undefined;
      const meta = findGovernorateMeta(pcode);
      const apiGovs = overviewDataRef.current?.governorates ?? [];
      const matched = apiGovs.find(
        (g) =>
          g.pcode.toUpperCase() === pcode.toUpperCase() ||
          (meta &&
            (g.id.toLowerCase() === meta.id ||
              g.name.en.toLowerCase() === meta.name.en.toLowerCase()))
      );
      return matched?.id ?? meta?.id ?? pcode;
    },
    []
  );

  const loadDistrictDetail = useCallback(async (districtId: string) => {
    const seq = ++detailSeqRef.current;
    setSelectedDistrictId(districtId);
    setDetailLoading(true);
    const res = await fetchDistrictDetail(districtId);
    if (seq !== detailSeqRef.current) return;
    setDetailResult(res);
    setDetailLoading(false);
  }, []);

  const loadOverview = useCallback(
    async (
      pcode: string,
      preserveDistrictId?: string | null,
      forceRetry = false
    ) => {
      const seq = ++overviewSeqRef.current;
      const apiGovParam = resolveApiGovernorateId(pcode);
      const cached = !forceRetry ? getCachedOverview(apiGovParam) : null;
      if (cached) {
        setOverviewResult({ status: "success", data: cached });
        setOverviewLoading(false);
      } else {
        setOverviewLoading(true);
      }
      const res = await fetchOverview(apiGovParam, { forceRetry });
      if (seq !== overviewSeqRef.current) return;

      setOverviewResult(res);
      setOverviewLoading(false);

      if (res.status === "success") {
        const preferredId =
          preserveDistrictId &&
          res.data.top_priority_districts.some(
            (d) => d.id === preserveDistrictId
          )
            ? preserveDistrictId
            : res.data.top_priority_districts[0]?.id ?? null;

        if (preferredId) {
          void loadDistrictDetail(preferredId);
        } else {
          setSelectedDistrictId(null);
          setDetailResult(null);
        }
      }
    },
    [loadDistrictDetail, resolveApiGovernorateId]
  );

  // Initial overview sync on mount (StrictMode-safe; renders instant cache if warm)
  useEffect(() => {
    let active = true;
    const seq = ++overviewSeqRef.current;
    const { govPcode, districtId } = initialMountParamsRef.current;

    const init = async () => {
      const apiGovParam = resolveApiGovernorateId(govPcode);
      const res = await fetchOverview(apiGovParam);
      if (!active || seq !== overviewSeqRef.current) return;

      setOverviewResult(res);
      setOverviewLoading(false);

      const targetDistrictId =
        districtId ??
        (res.status === "success"
          ? (res.data.top_priority_districts[0]?.id ?? null)
          : null);

      if (targetDistrictId) {
        if (districtId && res.status === "success") {
          const centroid = findFeatureCentroidById(
            res.data.districts_geojson,
            districtId
          );
          const matchedDistrict = res.data.top_priority_districts.find(
            (d) => d.id === districtId
          );
          if (centroid) {
            triggerFly(centroid, 10.4);
            setWeatherTarget({
              lat: centroid[1],
              lng: centroid[0],
              govPcode,
              districtName: matchedDistrict?.name ?? null,
            });
          }
        }
        const dSeq = ++detailSeqRef.current;
        setSelectedDistrictId(targetDistrictId);
        const cachedDetail = getCachedDistrictDetail(targetDistrictId);
        if (cachedDetail) {
          setDetailResult({ status: "success", data: cachedDetail });
          setDetailLoading(false);
        } else {
          setDetailLoading(true);
        }
        const detail = await fetchDistrictDetail(targetDistrictId);
        if (!active || dSeq !== detailSeqRef.current) return;
        setDetailResult(detail);
        setDetailLoading(false);
      }
    };

    void init();

    return () => {
      active = false;
    };
  }, [resolveApiGovernorateId, triggerFly]);

  // Respond to external URL search param updates (e.g. QuickSearchDrawer navigation)
  useEffect(() => {
    const signature = `${govParam ?? ""}|${districtParam ?? ""}`;
    if (signature === lastSearchParamsRef.current) {
      return;
    }
    lastSearchParamsRef.current = signature;

    const timer = window.setTimeout(() => {
      const nextGovPcode = findGovernorateMeta(govParam)?.pcode ?? "";
      const meta = nextGovPcode ? findGovernorateMeta(nextGovPcode) : null;

      setSelectedGovernoratePcode(nextGovPcode);
      if (meta) {
        triggerFly(meta.centroid, meta.defaultZoom);
        setWeatherLoading(true);
        setWeatherTarget({
          lat: meta.centroid[1],
          lng: meta.centroid[0],
          govPcode: meta.pcode,
          districtName: null,
        });
      } else if (!districtParam) {
        triggerFly(IRAQ_NATIONAL_VIEW.center, IRAQ_NATIONAL_VIEW.zoom);
        setWeatherLoading(true);
        setWeatherTarget({
          lat: IRAQ_NATIONAL_VIEW.center[1],
          lng: IRAQ_NATIONAL_VIEW.center[0],
          govPcode: "",
          districtName: null,
        });
      }

      void loadOverview(nextGovPcode, districtParam);
      if (districtParam) {
        void loadDistrictDetail(districtParam);
        setDrawerOpen(true);
      }
    }, 0);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    districtParam,
    govParam,
    loadDistrictDetail,
    loadOverview,
    triggerFly,
  ]);

  // Fetch live Open-Meteo hourly thermal data whenever target coordinates or retry trigger change
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const runWeather = async () => {
      const res = await fetchOpenMeteoThermal(
        weatherTarget.lat,
        weatherTarget.lng,
        controller.signal
      );
      if (!active || controller.signal.aborted) return;
      setWeatherResult(res);
      setWeatherLoading(false);
    };

    void runWeather();

    return () => {
      active = false;
      controller.abort();
    };
  }, [weatherTarget.lat, weatherTarget.lng, weatherRefreshNonce]);

  const activeDistrict: DistrictMetrics | null = useMemo(() => {
    if (detailResult?.status === "success") {
      if (
        !selectedDistrictId ||
        detailResult.data.id === selectedDistrictId
      ) {
        return detailResult.data;
      }
    }
    if (!liveOverview) return null;
    if (selectedDistrictId) {
      const match = liveOverview.top_priority_districts.find(
        (d) => d.id === selectedDistrictId
      );
      if (match) return match;
    }
    return liveOverview.top_priority_districts[0] ?? null;
  }, [detailResult, liveOverview, selectedDistrictId]);

  const resolvedWeatherLocationLabel = useMemo(() => {
    if (weatherTarget.districtName) {
      return localizeDistrictName(weatherTarget.districtName, locale);
    }
    const targetPcode = weatherTarget.govPcode || selectedGovernoratePcode;
    const meta = targetPcode ? findGovernorateMeta(targetPcode) : null;
    if (meta) return meta.name[locale];
    return t.routes.overview.allIraqOption;
  }, [
    locale,
    selectedGovernoratePcode,
    t,
    weatherTarget.districtName,
    weatherTarget.govPcode,
  ]);

  const handleSelectGovernorate = useCallback(
    (pcode: string) => {
      const meta = pcode ? findGovernorateMeta(pcode) : null;
      const resolvedPcode = meta?.pcode ?? "";
      setSelectedGovernoratePcode(resolvedPcode);
      setSelectedDistrictId(null);
      setDetailResult(null);

      if (meta) {
        triggerFly(meta.centroid, meta.defaultZoom);
        setWeatherLoading(true);
        setWeatherTarget({
          lat: meta.centroid[1],
          lng: meta.centroid[0],
          govPcode: meta.pcode,
          districtName: null,
        });
      } else {
        triggerFly(IRAQ_NATIONAL_VIEW.center, IRAQ_NATIONAL_VIEW.zoom);
        setWeatherLoading(true);
        setWeatherTarget({
          lat: IRAQ_NATIONAL_VIEW.center[1],
          lng: IRAQ_NATIONAL_VIEW.center[0],
          govPcode: "",
          districtName: null,
        });
      }

      void loadOverview(resolvedPcode, null);
    },
    [loadOverview, triggerFly]
  );

  const flyAndBindDistrictWeather = useCallback(
    (districtId: string, districtHint?: DistrictMetrics) => {
      const geomCentroid = findFeatureCentroidById(
        liveOverview?.districts_geojson,
        districtId
      );
      const matched =
        districtHint ??
        liveOverview?.top_priority_districts.find((d) => d.id === districtId);
      const govMeta = matched
        ? findGovernorateMeta(matched.governorate_id)
        : null;

      const targetCenter = geomCentroid ?? govMeta?.centroid ?? null;
      if (targetCenter) {
        triggerFly(targetCenter, geomCentroid ? 10.4 : 9.4);
        setWeatherLoading(true);
        setWeatherTarget({
          lat: targetCenter[1],
          lng: targetCenter[0],
          govPcode: govMeta?.pcode ?? selectedGovernoratePcode,
          districtName: matched?.name ?? null,
        });
      }
    },
    [liveOverview, selectedGovernoratePcode, triggerFly]
  );

  const handleViewDistrict = useCallback(
    (district: DistrictMetrics) => {
      setSelectedDistrictId(district.id);
      flyAndBindDistrictWeather(district.id, district);
      void loadDistrictDetail(district.id);
    },
    [flyAndBindDistrictWeather, loadDistrictDetail]
  );

  const handleAnalyzeDistrict = useCallback(
    (district: DistrictMetrics) => {
      setSelectedDistrictId(district.id);
      setDrawerOpen(true);
      void loadDistrictDetail(district.id);
    },
    [loadDistrictDetail]
  );

  const handleMapSelectDistrict = useCallback(
    (districtId: string) => {
      setSelectedDistrictId(districtId);
      flyAndBindDistrictWeather(districtId);
      setDrawerOpen(true);
      void loadDistrictDetail(districtId);
    },
    [flyAndBindDistrictWeather, loadDistrictDetail]
  );

  const handleRefreshAll = useCallback(() => {
    void loadOverview(selectedGovernoratePcode, selectedDistrictId, true);
    setWeatherLoading(true);
    setWeatherRefreshNonce((prev) => prev + 1);
  }, [loadOverview, selectedDistrictId, selectedGovernoratePcode]);

  const errorMessage =
    overviewResult && overviewResult.status !== "success"
      ? overviewResult.message
      : undefined;

  const isInitialOverviewLoading =
    overviewLoading && overviewResult === null;

  const kpiCards = [
    {
      key: "avgPriority",
      label: t.kpi.avgPriority,
      value: liveOverview
        ? formatNumber(liveOverview.kpis.avg_priority, locale, 1)
        : t.routes.overview.awaitingApiCompact,
      suffix: liveOverview ? "/ 100" : null,
      orbVariant: "cobalt" as const,
      icon: <Gauge className="h-5 w-5" />,
    },
    {
      key: "gridDeficit",
      label: t.kpi.gridDeficit,
      value: liveOverview
        ? `${formatNumber(liveOverview.kpis.grid_deficit_pct, locale, 1)}%`
        : t.routes.overview.awaitingApiCompact,
      suffix: null,
      orbVariant: "cyan" as const,
      icon: <Zap className="h-5 w-5" />,
    },
    {
      key: "solarIndex",
      label: t.kpi.solarIndex,
      value: liveOverview
        ? formatNumber(liveOverview.kpis.solar_index, locale, 2)
        : t.routes.overview.awaitingApiCompact,
      suffix: liveOverview ? "kWh/m²" : null,
      orbVariant: "emerald" as const,
      icon: <Sun className="h-5 w-5" />,
    },
    {
      key: "activeCrises",
      label: t.kpi.activeCrises,
      value: liveOverview
        ? formatNumber(liveOverview.kpis.active_verified_crises, locale, 0)
        : t.routes.overview.awaitingApiCompact,
      suffix: null,
      orbVariant: "cobalt" as const,
      icon: <ShieldAlert className="h-5 w-5" />,
    },
  ];

  return (
    <div className="space-y-4 md:space-y-5">
      <BentoCard padding="md" glow="cobalt" className="min-w-0">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill variant={liveOverview ? "live" : "offline"} />
              {liveOverview?.last_synced_at ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-ice-border bg-white/85 px-3 py-1 text-xs text-slate-muted">
                  <ShieldCheck
                    className="h-3.5 w-3.5 text-emerald-live"
                    aria-hidden="true"
                  />
                  <span>{t.status.synced}:</span>
                  <span className="font-mono text-slate-ink tabular-nums">
                    {liveOverview.last_synced_at}
                  </span>
                </span>
              ) : null}
            </div>

            <h1 className="text-xl font-bold tracking-tight text-slate-ink md:text-2xl">
              {t.routes.overview.title}
            </h1>
            <p className="max-w-3xl text-xs leading-relaxed text-slate-muted md:text-sm">
              {t.routes.overview.subtitle}
            </p>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <div className="min-w-[220px] flex-1 sm:flex-none">
              <label htmlFor={govSelectId} className="sr-only">
                {t.governorates.directoryTitle}
              </label>
              <select
                id={govSelectId}
                value={selectedGovernoratePcode}
                onChange={(event) =>
                  handleSelectGovernorate(event.target.value)
                }
                className="min-h-[44px] w-full touch-manipulation cursor-pointer rounded-full border border-ice-border bg-white/92 px-4 text-sm font-semibold text-slate-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_6px_16px_-6px_rgba(0,102,255,0.12)] transition outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20"
              >
                <option value="">{t.routes.overview.allIraqOption}</option>
                {IRAQ_GOVERNORATES.map((gov) => (
                  <option key={gov.pcode} value={gov.pcode}>
                    {gov.name[locale]} ({gov.pcode})
                  </option>
                ))}
              </select>
            </div>

            <ElectricButton
              type="button"
              variant="secondary"
              size="md"
              loading={overviewLoading || weatherLoading}
              icon={<RefreshCw className="h-4 w-4" />}
              onClick={handleRefreshAll}
            >
              {t.actions.refresh}
            </ElectricButton>
          </div>
        </div>
      </BentoCard>

      <section aria-label={t.routes.overview.title} className="min-w-0">
        {isInitialOverviewLoading ? (
          <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:pb-0 lg:grid-cols-4">
            <div className="min-w-[72%] shrink-0 snap-start sm:min-w-[220px] md:min-w-0 md:shrink">
              <MetricSkeleton variant="kpi" />
            </div>
            <div className="min-w-[72%] shrink-0 snap-start sm:min-w-[220px] md:min-w-0 md:shrink">
              <MetricSkeleton variant="kpi" />
            </div>
            <div className="min-w-[72%] shrink-0 snap-start sm:min-w-[220px] md:min-w-0 md:shrink">
              <MetricSkeleton variant="kpi" />
            </div>
            <div className="min-w-[72%] shrink-0 snap-start sm:min-w-[220px] md:min-w-0 md:shrink">
              <MetricSkeleton variant="kpi" />
            </div>
          </div>
        ) : (
          <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:pb-0 lg:grid-cols-4">
            {kpiCards.map((card) => (
              <BentoCard
                key={card.key}
                padding="sm"
                className="min-w-[72%] shrink-0 snap-start sm:min-w-[220px] md:min-w-0 md:shrink md:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <p className="truncate text-[11px] font-semibold tracking-wide text-slate-muted uppercase">
                      {card.label}
                    </p>
                    <div className="flex items-baseline gap-1.5">
                      <span
                        dir={liveOverview ? "ltr" : undefined}
                        className={
                          liveOverview
                            ? "text-xl font-bold tracking-tight text-slate-ink tabular-nums md:text-2xl"
                            : "text-sm font-semibold text-slate-muted"
                        }
                      >
                        {card.value}
                      </span>
                      {card.suffix ? (
                        <span className="text-xs font-medium text-slate-muted tabular-nums">
                          {card.suffix}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <IconOrb
                    icon={card.icon}
                    variant={card.orbVariant}
                    size="sm"
                  />
                </div>
              </BentoCard>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 items-start gap-4 md:gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <IraqMapCanvas
            overviewData={liveOverview}
            activeDistrict={activeDistrict}
            selectedGovernoratePcode={selectedGovernoratePcode}
            selectedDistrictId={selectedDistrictId}
            flyTarget={flyTarget}
            loading={overviewLoading}
            errorMessage={errorMessage}
            onSelectGovernorate={handleSelectGovernorate}
            onSelectDistrict={handleMapSelectDistrict}
            onResetNationalView={() => handleSelectGovernorate("")}
            onRetryOverview={() =>
              void loadOverview(selectedGovernoratePcode, selectedDistrictId)
            }
          />
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 md:gap-5 lg:col-span-5 lg:grid-cols-1">
          <ThermalSolarCard
            weatherResult={weatherResult}
            weatherLoading={weatherLoading}
            onRetryWeather={() => {
              setWeatherLoading(true);
              setWeatherRefreshNonce((prev) => prev + 1);
            }}
            activeDistrict={activeDistrict}
            locationLabel={resolvedWeatherLocationLabel}
          />

          <GridReadinessCard
            overviewData={liveOverview}
            activeDistrict={activeDistrict}
            loading={overviewLoading}
          />

          <div className="min-w-0 md:col-span-2 lg:col-span-1">
            <PriorityDistrictsCard
              overviewData={liveOverview}
              selectedDistrictId={selectedDistrictId}
              loading={overviewLoading}
              errorMessage={errorMessage}
              onViewDistrict={handleViewDistrict}
              onAnalyzeDistrict={handleAnalyzeDistrict}
              onRetry={() =>
                void loadOverview(selectedGovernoratePcode, selectedDistrictId)
              }
            />
          </div>
        </div>
      </div>

      <DistrictExplainDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        districtId={selectedDistrictId}
        fallbackDistrict={activeDistrict}
        detailResult={detailResult}
        detailLoading={detailLoading}
        onRetryDetail={(id) => void loadDistrictDetail(id)}
      />
    </div>
  );
}

function OverviewPageFallback() {
  return (
    <div className="space-y-4 md:space-y-5">
      <MetricSkeleton variant="card" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 md:gap-5">
        <MetricSkeleton variant="kpi" count={3} />
      </div>
      <div className="grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <MetricSkeleton variant="chart" className="h-[460px]" />
        </div>
        <div className="flex flex-col gap-4 md:gap-5 lg:col-span-5">
          <MetricSkeleton variant="chart" />
          <MetricSkeleton variant="card" />
          <MetricSkeleton variant="row" count={3} />
        </div>
      </div>
    </div>
  );
}

export default function OverviewPage() {
  return (
    <Suspense fallback={<OverviewPageFallback />}>
      <OverviewCommandCenter />
    </Suspense>
  );
}
