"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type * as GeoJSON from "geojson";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Compass, Minus, Plus, Radar, RefreshCw } from "lucide-react";
import { StatusPill } from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import type { IraqGovernorateMeta } from "@/lib/iraqGovernorates";
import { CARTO_POSITRON_STYLE, configureMapLibre } from "@/lib/mapConfig";
import { cn } from "@/lib/utils";
import type {
  CitizenIncident,
  CrisisCluster,
  Locale,
} from "@/types/polisense";

export interface DirectorateTriageMapProps {
  governorateMeta: IraqGovernorateMeta;
  clusters: CrisisCluster[];
  incidents: CitizenIncident[];
  selectedIncidentId: string | null;
  loading: boolean;
  isLive: boolean;
  onSelectIncident: (incidentId: string) => void;
  onRetry: () => void;
}

const CLUSTERS_SOURCE_ID = "directorate-clusters-source";
const INCIDENTS_SOURCE_ID = "directorate-incidents-source";

function formatCount(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-IQ" : "en-US", {
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Interactive MapLibre GL triage map for isolated governorate clusters and citizen incidents.
 */
export function DirectorateTriageMap({
  governorateMeta,
  clusters,
  incidents,
  selectedIncidentId,
  loading,
  isLive,
  onSelectIncident,
  onRetry,
}: DirectorateTriageMapProps) {
  const { locale, t } = useLocale();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const onSelectIncidentRef = useRef(onSelectIncident);

  useEffect(() => {
    onSelectIncidentRef.current = onSelectIncident;
  }, [onSelectIncident]);

  const clustersGeoJson = useMemo<GeoJSON.FeatureCollection>(() => {
    return {
      type: "FeatureCollection",
      features: clusters.map((cluster) => ({
        type: "Feature",
        id: cluster.id,
        geometry: {
          type: "Point",
          coordinates: [cluster.centroid_lng, cluster.centroid_lat],
        },
        properties: {
          id: cluster.id,
          report_count: cluster.report_count,
          avg_severity: cluster.avg_severity,
          is_verified_crisis: cluster.is_verified_crisis ? 1 : 0,
        },
      })),
    };
  }, [clusters]);

  const incidentsGeoJson = useMemo<GeoJSON.FeatureCollection>(() => {
    return {
      type: "FeatureCollection",
      features: incidents.map((incident) => ({
        type: "Feature",
        id: incident.id,
        geometry: {
          type: "Point",
          coordinates: [incident.lng, incident.lat],
        },
        properties: {
          id: incident.id,
          severity: incident.ai_severity,
          status: incident.status,
          is_selected: selectedIncidentId === incident.id ? 1 : 0,
        },
      })),
    };
  }, [incidents, selectedIncidentId]);

  const clustersRef = useRef(clustersGeoJson);
  const incidentsRef = useRef(incidentsGeoJson);

  useEffect(() => {
    clustersRef.current = clustersGeoJson;
  }, [clustersGeoJson]);

  useEffect(() => {
    incidentsRef.current = incidentsGeoJson;
  }, [incidentsGeoJson]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    configureMapLibre();

    let cancelled = false;
    let errorTimer: number | undefined;
    let mapInstance: maplibregl.Map;

    try {
      mapInstance = new maplibregl.Map({
        container,
        style: CARTO_POSITRON_STYLE,
        center: governorateMeta.centroid,
        zoom: governorateMeta.defaultZoom,
        minZoom: 5,
        maxZoom: 15,
        cooperativeGestures: true,
        attributionControl: false,
      });
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : "WebGL map rendering is unavailable.";
      errorTimer = window.setTimeout(() => {
        if (!cancelled) setMapError(msg);
      }, 0);
      return () => {
        cancelled = true;
        if (errorTimer !== undefined) window.clearTimeout(errorTimer);
      };
    }

    mapRef.current = mapInstance;

    mapInstance.on("load", () => {
      mapInstance.addSource(CLUSTERS_SOURCE_ID, {
        type: "geojson",
        data: clustersRef.current,
      });

      mapInstance.addSource(INCIDENTS_SOURCE_ID, {
        type: "geojson",
        data: incidentsRef.current,
      });

      // Concentric outer halo for verified crisis clusters
      mapInstance.addLayer({
        id: "triage-cluster-outer",
        type: "circle",
        source: CLUSTERS_SOURCE_ID,
        paint: {
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["coalesce", ["get", "report_count"], 1],
            1,
            24,
            5,
            34,
            15,
            46,
          ],
          "circle-color": "#00C2FF",
          "circle-opacity": 0.18,
          "circle-stroke-color": "#00C2FF",
          "circle-stroke-width": 1.5,
          "circle-stroke-opacity": 0.45,
        },
      });

      // Concentric inner core for crisis clusters
      mapInstance.addLayer({
        id: "triage-cluster-core",
        type: "circle",
        source: CLUSTERS_SOURCE_ID,
        paint: {
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["coalesce", ["get", "report_count"], 1],
            1,
            12,
            5,
            17,
            15,
            23,
          ],
          "circle-color": "#0066FF",
          "circle-opacity": 0.34,
          "circle-stroke-color": "#FFFFFF",
          "circle-stroke-width": 2,
        },
      });

      mapInstance.addLayer({
        id: "triage-cluster-count",
        type: "symbol",
        source: CLUSTERS_SOURCE_ID,
        layout: {
          "text-field": ["to-string", ["get", "report_count"]],
          "text-size": 12,
          "text-allow-overlap": true,
        },
        paint: {
          "text-color": "#FFFFFF",
          "text-halo-color": "#0066FF",
          "text-halo-width": 1.2,
        },
      });

      // Individual citizen incident markers
      mapInstance.addLayer({
        id: "triage-incidents-dot",
        type: "circle",
        source: INCIDENTS_SOURCE_ID,
        paint: {
          "circle-radius": [
            "case",
            ["==", ["get", "is_selected"], 1],
            10,
            7,
          ],
          "circle-color": [
            "match",
            ["get", "status"],
            "resolved",
            "#10B981",
            "dispatched",
            "#00C2FF",
            "#0066FF",
          ],
          "circle-stroke-color": "#FFFFFF",
          "circle-stroke-width": 2.25,
        },
      });

      mapInstance.on("mouseenter", "triage-incidents-dot", () => {
        mapInstance.getCanvas().style.cursor = "pointer";
      });
      mapInstance.on("mouseleave", "triage-incidents-dot", () => {
        mapInstance.getCanvas().style.cursor = "";
      });
      mapInstance.on("click", "triage-incidents-dot", (event) => {
        const feature = event.features?.[0];
        const id =
          feature?.properties && typeof feature.properties.id === "string"
            ? feature.properties.id
            : null;
        if (id) {
          onSelectIncidentRef.current(id);
        }
      });

      setMapReady(true);
    });

    return () => {
      mapRef.current = null;
      setMapReady(false);
      mapInstance.remove();
    };
    // Initialized once on mount; governorate changes fly smoothly below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const cSrc = map.getSource(CLUSTERS_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (cSrc) {
      void cSrc.setData(clustersGeoJson);
    }
    const iSrc = map.getSource(INCIDENTS_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (iSrc) {
      void iSrc.setData(incidentsGeoJson);
    }
  }, [clustersGeoJson, incidentsGeoJson, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: governorateMeta.centroid,
      zoom: governorateMeta.defaultZoom,
      essential: true,
      duration: 1000,
    });
  }, [governorateMeta]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedIncidentId) return;
    const match = incidents.find((item) => item.id === selectedIncidentId);
    if (!match) return;
    map.flyTo({
      center: [match.lng, match.lat],
      zoom: Math.max(governorateMeta.defaultZoom + 1.5, 11.5),
      essential: true,
      duration: 850,
    });
  }, [governorateMeta.defaultZoom, incidents, selectedIncidentId]);

  const verifiedClustersCount = clusters.filter(
    (c) => c.is_verified_crisis
  ).length;

  const callouts = [
    {
      key: "clusters",
      label: t.routes.directorates.activeClustersCallout,
      value: isLive
        ? formatCount(verifiedClustersCount, locale)
        : t.routes.overview.awaitingApiCompact,
      accent: "text-cobalt",
    },
    {
      key: "incidents",
      label: t.routes.directorates.verifiedIncidentsCallout,
      value: isLive
        ? formatCount(incidents.length, locale)
        : t.routes.overview.awaitingApiCompact,
      accent: "text-sky-700",
    },
    {
      key: "gov",
      label: t.routes.directorates.selectedGovCallout,
      value: `${governorateMeta.name[locale]} (${governorateMeta.pcode})`,
      accent: "text-emerald-live",
    },
  ];

  return (
    <section
      aria-label={t.routes.directorates.triageMapTitle}
      className="bento-card relative flex min-w-0 flex-col gap-3.5 overflow-hidden border-cyan-electric/25 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_20px_50px_-12px_rgba(0,194,255,0.16),0_4px_12px_-2px_rgba(15,23,42,0.04)] md:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-ice-border/80 pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="icon-orb icon-orb-cobalt shrink-0">
            <Radar className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-ink md:text-lg">
              {t.routes.directorates.triageMapTitle}
            </h2>
            <p className="truncate text-xs text-slate-muted">
              {governorateMeta.name[locale]} · {governorateMeta.capital[locale]}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <StatusPill variant={isLive ? "live" : "offline"} />
          {!isLive ? (
            <button
              type="button"
              onClick={onRetry}
              disabled={loading}
              aria-label={t.states.retryConnection}
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-ice-border bg-white/90 text-cobalt transition hover:border-cobalt/35 hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-cobalt disabled:opacity-60"
            >
              <RefreshCw
                className={cn(
                  "h-4 w-4",
                  loading && "motion-safe:animate-spin"
                )}
                aria-hidden="true"
              />
            </button>
          ) : null}
        </div>
      </div>

      <div className="relative h-[46dvh] min-h-[320px] w-full overflow-hidden rounded-[20px] border border-ice-border bg-sky-50/60 sm:h-[52dvh] lg:h-[560px]">
        <div
          ref={containerRef}
          className="h-full w-full"
          aria-label={t.routes.directorates.triageMapTitle}
        />

        {mapError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-sky-50/90 p-6 text-center backdrop-blur-md">
            <p className="text-sm font-semibold text-slate-ink">
              {t.routes.directorates.triageMapTitle}
            </p>
            <p className="max-w-md text-xs text-slate-muted">{mapError}</p>
          </div>
        ) : null}

        <div className="absolute top-3 end-3 z-10 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn({ duration: 300 })}
            aria-label={locale === "ar" ? "تكبير الخريطة" : "Zoom in"}
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-ice-border bg-white/90 text-slate-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_20px_-6px_rgba(0,102,255,0.16)] backdrop-blur-xl transition hover:border-cobalt/35 hover:text-cobalt focus-visible:outline-2 focus-visible:outline-cobalt"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut({ duration: 300 })}
            aria-label={locale === "ar" ? "تصغير الخريطة" : "Zoom out"}
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-ice-border bg-white/90 text-slate-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_20px_-6px_rgba(0,102,255,0.16)] backdrop-blur-xl transition hover:border-cobalt/35 hover:text-cobalt focus-visible:outline-2 focus-visible:outline-cobalt"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() =>
              mapRef.current?.flyTo({
                center: governorateMeta.centroid,
                zoom: governorateMeta.defaultZoom,
                essential: true,
                duration: 850,
              })
            }
            aria-label={governorateMeta.name[locale]}
            title={governorateMeta.name[locale]}
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-ice-border bg-white/90 text-slate-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_20px_-6px_rgba(0,102,255,0.16)] backdrop-blur-xl transition hover:border-cobalt/35 hover:text-cobalt focus-visible:outline-2 focus-visible:outline-cobalt"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="pointer-events-none absolute start-3 end-3 bottom-3 z-10 hidden grid-cols-3 gap-2.5 md:grid">
          {callouts.map((item) => (
            <div
              key={item.key}
              className="pointer-events-auto min-w-0 rounded-2xl border border-white/80 bg-white/88 px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_14px_30px_-10px_rgba(0,102,255,0.2)] backdrop-blur-xl"
            >
              <p className="truncate text-[11px] font-semibold text-slate-muted">
                {item.label}
              </p>
              <p
                className={cn(
                  "mt-0.5 truncate text-sm font-bold tabular-nums lg:text-base",
                  item.accent
                )}
              >
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 md:hidden">
        {callouts.map((item) => (
          <div
            key={item.key}
            className="min-w-0 rounded-2xl border border-ice-border bg-white/90 p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)]"
          >
            <p className="truncate text-[10px] font-semibold text-slate-muted">
              {item.label}
            </p>
            <p
              dir="ltr"
              className={cn(
                "mt-0.5 truncate text-xs font-bold tabular-nums",
                item.accent
              )}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-muted">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-cobalt" />
            <span>{t.routes.directorates.statusNew}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-electric" />
            <span>{t.routes.directorates.statusDispatched}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-live" />
            <span>{t.routes.directorates.statusResolved}</span>
          </span>
        </div>
        <span className="text-[11px] text-slate-400">
          © OpenStreetMap · © CARTO
        </span>
      </div>
    </section>
  );
}
