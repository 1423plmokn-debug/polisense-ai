"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type * as GeoJSON from "geojson";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  Activity,
  Building2,
  ChevronDown,
  Compass,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sun,
} from "lucide-react";
import { StatusPill } from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import { localizeDistrictName } from "@/lib/i18n";
import {
  IRAQ_GOVERNORATES,
  IRAQ_NATIONAL_VIEW,
} from "@/lib/iraqGovernorates";
import { CARTO_POSITRON_STYLE, configureMapLibre } from "@/lib/mapConfig";
import { cn } from "@/lib/utils";
import type {
  DistrictMetrics,
  Locale,
  OverviewResponse,
} from "@/types/polisense";
import {
  extractFeatureGeometryCentroid,
  extractFeatureId,
  extractFeatureLabel,
  formatNumber,
  type FlyTarget,
  type MapLayerId,
} from "./geoHelpers";

export interface IraqMapCanvasProps {
  overviewData: OverviewResponse | null;
  activeDistrict: DistrictMetrics | null;
  selectedGovernoratePcode: string;
  selectedDistrictId: string | null;
  flyTarget: FlyTarget | null;
  loading: boolean;
  errorMessage?: string;
  onSelectGovernorate: (pcode: string) => void;
  onSelectDistrict: (districtId: string) => void;
  onResetNationalView: () => void;
  onRetryOverview: () => void;
}

const GOVERNORATES_SOURCE_ID = "iraq-governorates-source";
const DISTRICTS_SOURCE_ID = "iraq-districts-source";
const INFRA_NODES_SOURCE_ID = "iraq-infra-nodes-source";

const EMPTY_FEATURE_COLLECTION: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: [],
};

interface HoverInfo {
  label: string;
  metricLabel: string;
  metricValue: string;
}

function getDistrictFillColorExpression(
  layer: MapLayerId
): maplibregl.ExpressionSpecification {
  switch (layer) {
    case "solar":
      return [
        "interpolate",
        ["linear"],
        ["coalesce", ["get", "solar_ghi"], 0],
        0,
        "#94A3B8",
        4.4,
        "#0066FF",
        5.4,
        "#00C2FF",
        6.4,
        "#10B981",
      ];
    case "infrastructure":
      return [
        "interpolate",
        ["linear"],
        ["coalesce", ["get", "avg_dist_to_substation_km"], 0],
        0,
        "#10B981",
        8,
        "#00C2FF",
        20,
        "#0066FF",
      ];
    case "crises":
      return [
        "interpolate",
        ["linear"],
        ["coalesce", ["get", "verified_reports_count"], 0],
        0,
        "#BAE6FD",
        2,
        "#00C2FF",
        6,
        "#0066FF",
      ];
    case "priority":
    default:
      return [
        "interpolate",
        ["linear"],
        ["coalesce", ["get", "priority_score"], 0],
        0,
        "#10B981",
        45,
        "#00C2FF",
        72,
        "#0066FF",
        100,
        "#0047CC",
      ];
  }
}

function getDistrictFillOpacityExpression(
  selectedDistrictId: string | null
): maplibregl.ExpressionSpecification {
  return [
    "case",
    ["==", ["get", "district_id"], selectedDistrictId ?? ""],
    0.78,
    ["boolean", ["feature-state", "hover"], false],
    0.66,
    0.46,
  ];
}

function getDistrictLineColorExpression(
  selectedDistrictId: string | null
): maplibregl.ExpressionSpecification {
  return [
    "case",
    ["==", ["get", "district_id"], selectedDistrictId ?? ""],
    "#0066FF",
    "#FFFFFF",
  ];
}

function getDistrictLineWidthExpression(
  selectedDistrictId: string | null
): maplibregl.ExpressionSpecification {
  return [
    "case",
    ["==", ["get", "district_id"], selectedDistrictId ?? ""],
    2.75,
    1.25,
  ];
}

function readNumericProp(
  props: GeoJSON.GeoJsonProperties,
  key: string
): number | null {
  if (!props || typeof props !== "object") return null;
  const val = (props as Record<string, unknown>)[key];
  return typeof val === "number" && Number.isFinite(val) ? val : null;
}

function buildHoverMetric(
  props: GeoJSON.GeoJsonProperties,
  layer: MapLayerId,
  locale: Locale,
  labels: {
    priority: string;
    solar: string;
    gap: string;
    crises: string;
    awaiting: string;
  }
): { metricLabel: string; metricValue: string } {
  if (layer === "solar") {
    const val = readNumericProp(props, "solar_ghi");
    return {
      metricLabel: labels.solar,
      metricValue:
        val !== null ? `${formatNumber(val, locale, 2)} kWh/m²` : labels.awaiting,
    };
  }
  if (layer === "infrastructure") {
    const val = readNumericProp(props, "avg_dist_to_substation_km");
    return {
      metricLabel: labels.gap,
      metricValue:
        val !== null ? `${formatNumber(val, locale, 1)} km` : labels.awaiting,
    };
  }
  if (layer === "crises") {
    const val = readNumericProp(props, "verified_reports_count");
    return {
      metricLabel: labels.crises,
      metricValue:
        val !== null ? formatNumber(val, locale, 0) : labels.awaiting,
    };
  }
  const priority = readNumericProp(props, "priority_score");
  return {
    metricLabel: labels.priority,
    metricValue:
      priority !== null ? formatNumber(priority, locale, 1) : labels.awaiting,
  };
}

/**
 * Interactive MapLibre GL geospatial command canvas for Iraq's 18 governorates and district choropleths.
 */
export function IraqMapCanvas({
  overviewData,
  activeDistrict,
  selectedGovernoratePcode,
  selectedDistrictId,
  flyTarget,
  loading,
  errorMessage,
  onSelectGovernorate,
  onSelectDistrict,
  onResetNationalView,
  onRetryOverview,
}: IraqMapCanvasProps) {
  const { locale, t } = useLocale();

  const [activeLayer, setActiveLayer] = useState<MapLayerId>("priority");
  const [mobileControlsOpen, setMobileControlsOpen] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [mapReady, setMapReady] = useState<boolean>(false);
  const [mapInitError, setMapInitError] = useState<string | null>(null);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const hoveredDistrictIdRef = useRef<string | null>(null);

  const localeRef = useRef<Locale>(locale);
  const activeLayerRef = useRef<MapLayerId>(activeLayer);
  const selectedDistrictIdRef = useRef<string | null>(selectedDistrictId);
  const onSelectGovernorateRef = useRef(onSelectGovernorate);
  const onSelectDistrictRef = useRef(onSelectDistrict);
  const layerHoverStringsRef = useRef({
    priority: t.routes.overview.layerPriority,
    solar: t.routes.overview.layerSolar,
    gap: t.routes.overview.substationGapTitle,
    crises: t.routes.overview.layerCrises,
    awaiting: t.routes.overview.awaitingApiCompact,
  });

  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  useEffect(() => {
    activeLayerRef.current = activeLayer;
  }, [activeLayer]);

  useEffect(() => {
    selectedDistrictIdRef.current = selectedDistrictId;
  }, [selectedDistrictId]);

  useEffect(() => {
    onSelectGovernorateRef.current = onSelectGovernorate;
  }, [onSelectGovernorate]);

  useEffect(() => {
    onSelectDistrictRef.current = onSelectDistrict;
  }, [onSelectDistrict]);

  useEffect(() => {
    layerHoverStringsRef.current = {
      priority: t.routes.overview.layerPriority,
      solar: t.routes.overview.layerSolar,
      gap: t.routes.overview.substationGapTitle,
      crises: t.routes.overview.layerCrises,
      awaiting: t.routes.overview.awaitingApiCompact,
    };
  }, [t]);

  const governoratesGeoJson = useMemo<GeoJSON.FeatureCollection>(() => {
    const apiGovs = overviewData?.governorates ?? [];
    return {
      type: "FeatureCollection",
      features: IRAQ_GOVERNORATES.map((meta) => {
        const matched = apiGovs.find(
          (g) =>
            g.pcode.toUpperCase() === meta.pcode ||
            g.id.toLowerCase() === meta.id ||
            g.name.en.toLowerCase() === meta.name.en.toLowerCase()
        );
        return {
          type: "Feature",
          id: meta.pcode,
          geometry: {
            type: "Point",
            coordinates: meta.centroid,
          },
          properties: {
            pcode: meta.pcode,
            gov_id: matched?.id ?? meta.id,
            label: locale === "ar" ? meta.name.ar : meta.name.en,
            name_en: meta.name.en,
            name_ar: meta.name.ar,
            default_zoom: meta.defaultZoom,
            avg_priority: matched ? matched.avg_priority : null,
            has_live_priority: matched ? 1 : 0,
            verified_reports_count: matched
              ? matched.verified_reports_count
              : 0,
            is_selected: selectedGovernoratePcode === meta.pcode ? 1 : 0,
          },
        };
      }),
    };
  }, [locale, overviewData, selectedGovernoratePcode]);

  const { normalizedDistrictsGeoJson, infraNodesGeoJson } = useMemo(() => {
    const rawCollection = overviewData?.districts_geojson;
    if (!rawCollection || rawCollection.features.length === 0) {
      return {
        normalizedDistrictsGeoJson: EMPTY_FEATURE_COLLECTION,
        infraNodesGeoJson: EMPTY_FEATURE_COLLECTION,
      };
    }

    const districtLookup = new Map<string, DistrictMetrics>();
    overviewData?.top_priority_districts.forEach((d) => {
      districtLookup.set(d.id, d);
    });
    if (activeDistrict) {
      districtLookup.set(activeDistrict.id, activeDistrict);
    }

    const districtFeatures: GeoJSON.Feature[] = [];
    const infraNodeFeatures: GeoJSON.Feature[] = [];

    rawCollection.features.forEach((feature, index) => {
      if (!feature.geometry) return;
      const featureId = extractFeatureId(feature, index);
      const matched = districtLookup.get(featureId);
      const rawProps =
        feature.properties && typeof feature.properties === "object"
          ? (feature.properties as Record<string, unknown>)
          : {};

      const labelEn =
        matched?.name.en ?? extractFeatureLabel(feature, "en", featureId);
      const labelAr =
        matched?.name.ar ?? extractFeatureLabel(feature, "ar", labelEn);
      const localizedLabel = locale === "ar" ? labelAr : labelEn;

      const priorityScore =
        typeof rawProps.priority_score === "number"
          ? rawProps.priority_score
          : (matched?.priority_score ?? 0);
      const solarGhi =
        typeof rawProps.solar_ghi === "number"
          ? rawProps.solar_ghi
          : (matched?.solar_ghi ?? 0);
      const substationsCount =
        typeof rawProps.substations_count === "number"
          ? rawProps.substations_count
          : (matched?.substations_count ?? 0);
      const hospitalsCount =
        typeof rawProps.hospitals_count === "number"
          ? rawProps.hospitals_count
          : (matched?.hospitals_count ?? 0);
      const avgDistGapKm =
        typeof rawProps.avg_dist_to_substation_km === "number"
          ? rawProps.avg_dist_to_substation_km
          : (matched?.avg_dist_to_substation_km ?? 0);
      const verifiedReports =
        typeof rawProps.verified_reports_count === "number"
          ? rawProps.verified_reports_count
          : (matched?.verified_reports_count ?? 0);

      const mergedProperties = {
        ...rawProps,
        district_id: featureId,
        name_en: labelEn,
        name_ar: labelAr,
        label: localizedLabel,
        priority_score: priorityScore,
        solar_ghi: solarGhi,
        substations_count: substationsCount,
        hospitals_count: hospitalsCount,
        avg_dist_to_substation_km: avgDistGapKm,
        verified_reports_count: verifiedReports,
      };

      districtFeatures.push({
        type: "Feature",
        id: featureId,
        geometry: feature.geometry,
        properties: mergedProperties,
      });

      const centroid = extractFeatureGeometryCentroid(feature.geometry);
      if (centroid) {
        infraNodeFeatures.push({
          type: "Feature",
          id: `${featureId}-infra`,
          geometry: {
            type: "Point",
            coordinates: centroid,
          },
          properties: {
            district_id: featureId,
            label: localizedLabel,
            substations_count: substationsCount,
            hospitals_count: hospitalsCount,
            asset_total: substationsCount + hospitalsCount,
            avg_dist_to_substation_km: avgDistGapKm,
          },
        });
      }
    });

    return {
      normalizedDistrictsGeoJson: {
        type: "FeatureCollection",
        features: districtFeatures,
      } satisfies GeoJSON.FeatureCollection,
      infraNodesGeoJson: {
        type: "FeatureCollection",
        features: infraNodeFeatures,
      } satisfies GeoJSON.FeatureCollection,
    };
  }, [activeDistrict, locale, overviewData]);

  // Keep refs of latest GeoJSON so initial map load immediately populates data if already synced
  const governoratesGeoJsonRef = useRef(governoratesGeoJson);
  const districtsGeoJsonRef = useRef(normalizedDistrictsGeoJson);
  const infraNodesGeoJsonRef = useRef(infraNodesGeoJson);

  useEffect(() => {
    governoratesGeoJsonRef.current = governoratesGeoJson;
  }, [governoratesGeoJson]);

  useEffect(() => {
    districtsGeoJsonRef.current = normalizedDistrictsGeoJson;
  }, [normalizedDistrictsGeoJson]);

  useEffect(() => {
    infraNodesGeoJsonRef.current = infraNodesGeoJson;
  }, [infraNodesGeoJson]);

  // Initialize MapLibre GL instance once on mount
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    configureMapLibre();

    let cancelled = false;
    let errorTimer: number | undefined;
    let mapInstance: maplibregl.Map;
    try {
      mapInstance = new maplibregl.Map({
        container,
        style: CARTO_POSITRON_STYLE,
        center: IRAQ_NATIONAL_VIEW.center,
        zoom: IRAQ_NATIONAL_VIEW.zoom,
        minZoom: 4.2,
        maxZoom: 14,
        cooperativeGestures: true,
        attributionControl: false,
        locale:
          localeRef.current === "ar"
            ? {
                "CooperativeGesturesHandler.WindowsHelpText":
                  "استخدم Ctrl + التمرير لتكبير الخريطة",
                "CooperativeGesturesHandler.MacHelpText":
                  "استخدم ⌘ + التمرير لتكبير الخريطة",
                "CooperativeGesturesHandler.MobileHelpText":
                  "استخدم إصبعين لتحريك وتكبير الخريطة",
              }
            : undefined,
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "WebGL map rendering is unavailable in this browser.";
      errorTimer = window.setTimeout(() => {
        if (!cancelled) {
          setMapInitError(message);
        }
      }, 0);
      return () => {
        cancelled = true;
        if (errorTimer !== undefined) {
          window.clearTimeout(errorTimer);
        }
      };
    }

    mapRef.current = mapInstance;

    const clearHoverState = () => {
      if (hoveredDistrictIdRef.current !== null && mapInstance.getSource(DISTRICTS_SOURCE_ID)) {
        try {
          mapInstance.setFeatureState(
            { source: DISTRICTS_SOURCE_ID, id: hoveredDistrictIdRef.current },
            { hover: false }
          );
        } catch {
          // Ignore stale feature state errors during source updates
        }
      }
      hoveredDistrictIdRef.current = null;
      mapInstance.getCanvas().style.cursor = "";
      setHoverInfo(null);
    };

    mapInstance.on("load", () => {
      if (!mapInstance.getSource(DISTRICTS_SOURCE_ID)) {
        mapInstance.addSource(DISTRICTS_SOURCE_ID, {
          type: "geojson",
          data: districtsGeoJsonRef.current,
          promoteId: "district_id",
        });
      }

      if (!mapInstance.getSource(INFRA_NODES_SOURCE_ID)) {
        mapInstance.addSource(INFRA_NODES_SOURCE_ID, {
          type: "geojson",
          data: infraNodesGeoJsonRef.current,
        });
      }

      if (!mapInstance.getSource(GOVERNORATES_SOURCE_ID)) {
        mapInstance.addSource(GOVERNORATES_SOURCE_ID, {
          type: "geojson",
          data: governoratesGeoJsonRef.current,
        });
      }

      mapInstance.addLayer({
        id: "districts-fill",
        type: "fill",
        source: DISTRICTS_SOURCE_ID,
        filter: [
          "in",
          ["geometry-type"],
          ["literal", ["Polygon", "MultiPolygon"]],
        ],
        paint: {
          "fill-color": getDistrictFillColorExpression(activeLayerRef.current),
          "fill-opacity": getDistrictFillOpacityExpression(
            selectedDistrictIdRef.current
          ),
          "fill-color-transition": { duration: 350 },
          "fill-opacity-transition": { duration: 250 },
        },
      });

      mapInstance.addLayer({
        id: "districts-outline",
        type: "line",
        source: DISTRICTS_SOURCE_ID,
        filter: [
          "in",
          ["geometry-type"],
          ["literal", ["Polygon", "MultiPolygon"]],
        ],
        paint: {
          "line-color": getDistrictLineColorExpression(
            selectedDistrictIdRef.current
          ),
          "line-width": getDistrictLineWidthExpression(
            selectedDistrictIdRef.current
          ),
        },
      });

      mapInstance.addLayer({
        id: "districts-point",
        type: "circle",
        source: DISTRICTS_SOURCE_ID,
        filter: ["==", ["geometry-type"], "Point"],
        paint: {
          "circle-radius": [
            "case",
            ["==", ["get", "district_id"], selectedDistrictIdRef.current ?? ""],
            10,
            7,
          ],
          "circle-color": getDistrictFillColorExpression(
            activeLayerRef.current
          ),
          "circle-stroke-color": "#FFFFFF",
          "circle-stroke-width": 2,
          "circle-opacity": 0.88,
        },
      });

      mapInstance.addLayer({
        id: "infrastructure-nodes",
        type: "circle",
        source: INFRA_NODES_SOURCE_ID,
        layout: {
          visibility:
            activeLayerRef.current === "infrastructure" ? "visible" : "none",
        },
        paint: {
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["coalesce", ["get", "asset_total"], 0],
            0,
            5,
            5,
            9,
            15,
            14,
          ],
          "circle-color": "#00C2FF",
          "circle-opacity": 0.85,
          "circle-stroke-color": "#0066FF",
          "circle-stroke-width": 1.75,
        },
      });

      mapInstance.addLayer({
        id: "governorates-halo",
        type: "circle",
        source: GOVERNORATES_SOURCE_ID,
        paint: {
          "circle-radius": [
            "case",
            ["==", ["get", "is_selected"], 1],
            16,
            11,
          ],
          "circle-color": [
            "case",
            ["==", ["get", "is_selected"], 1],
            "#0066FF",
            "#00C2FF",
          ],
          "circle-opacity": [
            "case",
            ["==", ["get", "is_selected"], 1],
            0.22,
            0.12,
          ],
        },
      });

      mapInstance.addLayer({
        id: "governorates-dot",
        type: "circle",
        source: GOVERNORATES_SOURCE_ID,
        paint: {
          "circle-radius": [
            "case",
            ["==", ["get", "is_selected"], 1],
            7.5,
            5.5,
          ],
          "circle-color": [
            "case",
            ["==", ["get", "is_selected"], 1],
            "#0066FF",
            ["==", ["get", "has_live_priority"], 1],
            [
              "interpolate",
              ["linear"],
              ["coalesce", ["get", "avg_priority"], 0],
              0,
              "#10B981",
              50,
              "#00C2FF",
              75,
              "#0066FF",
            ],
            "#0066FF",
          ],
          "circle-stroke-color": "#FFFFFF",
          "circle-stroke-width": 2,
        },
      });

      mapInstance.addLayer({
        id: "governorates-label",
        type: "symbol",
        source: GOVERNORATES_SOURCE_ID,
        layout: {
          "text-field": ["get", "label"],
          "text-size": 11.5,
          "text-offset": [0, 1.35],
          "text-anchor": "top",
          "text-allow-overlap": false,
        },
        paint: {
          "text-color": "#0F172A",
          "text-halo-color": "#FFFFFF",
          "text-halo-width": 1.6,
        },
      });

      const handleDistrictHover = (event: maplibregl.MapLayerMouseEvent) => {
        const feature = event.features?.[0];
        if (!feature) return;
        const props = feature.properties;
        const districtId =
          props && typeof props.district_id === "string"
            ? props.district_id
            : null;
        if (!districtId) return;

        if (
          hoveredDistrictIdRef.current !== null &&
          hoveredDistrictIdRef.current !== districtId
        ) {
          try {
            mapInstance.setFeatureState(
              { source: DISTRICTS_SOURCE_ID, id: hoveredDistrictIdRef.current },
              { hover: false }
            );
          } catch {
            // Ignore
          }
        }

        hoveredDistrictIdRef.current = districtId;
        try {
          mapInstance.setFeatureState(
            { source: DISTRICTS_SOURCE_ID, id: districtId },
            { hover: true }
          );
        } catch {
          // Ignore
        }

        mapInstance.getCanvas().style.cursor = "pointer";
        const label =
          (props && typeof props.label === "string" && props.label) ||
          districtId;
        const { metricLabel, metricValue } = buildHoverMetric(
          props,
          activeLayerRef.current,
          localeRef.current,
          layerHoverStringsRef.current
        );
        setHoverInfo({ label, metricLabel, metricValue });
      };

      mapInstance.on("mousemove", "districts-fill", handleDistrictHover);
      mapInstance.on("mousemove", "districts-point", handleDistrictHover);
      mapInstance.on("mouseleave", "districts-fill", clearHoverState);
      mapInstance.on("mouseleave", "districts-point", clearHoverState);

      const handleGovernorateHover = (event: maplibregl.MapLayerMouseEvent) => {
        const feature = event.features?.[0];
        if (!feature) return;
        const props = feature.properties;
        mapInstance.getCanvas().style.cursor = "pointer";
        const label =
          (props && typeof props.label === "string" && props.label) || "";
        const avgPriority = readNumericProp(props, "avg_priority");
        setHoverInfo({
          label,
          metricLabel: layerHoverStringsRef.current.priority,
          metricValue:
            avgPriority !== null
              ? formatNumber(avgPriority, localeRef.current, 1)
              : layerHoverStringsRef.current.awaiting,
        });
      };

      mapInstance.on("mousemove", "governorates-dot", handleGovernorateHover);
      mapInstance.on("mouseleave", "governorates-dot", clearHoverState);

      mapInstance.on(
        "click",
        "governorates-dot",
        (event: maplibregl.MapLayerMouseEvent) => {
        const feature = event.features?.[0];
        const props = feature?.properties;
        const pcode =
          props && typeof props.pcode === "string" ? props.pcode : null;
        if (!pcode) return;

        const meta = IRAQ_GOVERNORATES.find((g) => g.pcode === pcode);
        if (meta) {
          mapInstance.flyTo({
            center: meta.centroid,
            zoom: meta.defaultZoom,
            essential: true,
            duration: 1100,
          });
        }
        onSelectGovernorateRef.current(pcode);
      });

      const handleDistrictClick = (event: maplibregl.MapLayerMouseEvent) => {
        // Prioritize governorate marker dot if directly clicked on top
        const govHits = mapInstance.queryRenderedFeatures(event.point, {
          layers: ["governorates-dot"],
        });
        if (govHits.length > 0) return;

        const feature = event.features?.[0];
        const props = feature?.properties;
        const districtId =
          props && typeof props.district_id === "string"
            ? props.district_id
            : null;
        if (districtId) {
          onSelectDistrictRef.current(districtId);
        }
      };

      mapInstance.on("click", "districts-fill", handleDistrictClick);
      mapInstance.on("click", "districts-point", handleDistrictClick);

      setMapReady(true);
    });

    return () => {
      mapRef.current = null;
      setMapReady(false);
      mapInstance.remove();
    };
  }, []);

  // Update GeoJSON sources smoothly when data or locale changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const govSource = map.getSource(GOVERNORATES_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (govSource) {
      void govSource.setData(governoratesGeoJson);
    }

    const distSource = map.getSource(DISTRICTS_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (distSource) {
      void distSource.setData(normalizedDistrictsGeoJson);
    }

    const infraSource = map.getSource(INFRA_NODES_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;
    if (infraSource) {
      void infraSource.setData(infraNodesGeoJson);
    }
  }, [
    governoratesGeoJson,
    infraNodesGeoJson,
    mapReady,
    normalizedDistrictsGeoJson,
  ]);

  // Smoothly update layer paint & visibility when layer switcher or selection changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const fillColor = getDistrictFillColorExpression(activeLayer);
    if (map.getLayer("districts-fill")) {
      map.setPaintProperty("districts-fill", "fill-color", fillColor);
      map.setPaintProperty(
        "districts-fill",
        "fill-opacity",
        getDistrictFillOpacityExpression(selectedDistrictId)
      );
    }
    if (map.getLayer("districts-outline")) {
      map.setPaintProperty(
        "districts-outline",
        "line-color",
        getDistrictLineColorExpression(selectedDistrictId)
      );
      map.setPaintProperty(
        "districts-outline",
        "line-width",
        getDistrictLineWidthExpression(selectedDistrictId)
      );
    }
    if (map.getLayer("districts-point")) {
      map.setPaintProperty("districts-point", "circle-color", fillColor);
      map.setPaintProperty("districts-point", "circle-radius", [
        "case",
        ["==", ["get", "district_id"], selectedDistrictId ?? ""],
        10,
        7,
      ]);
    }
    if (map.getLayer("infrastructure-nodes")) {
      map.setLayoutProperty(
        "infrastructure-nodes",
        "visibility",
        activeLayer === "infrastructure" ? "visible" : "none"
      );
    }
  }, [activeLayer, mapReady, selectedDistrictId]);

  // Fly smoothly whenever flyTarget updates
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTarget) return;
    map.flyTo({
      center: flyTarget.center,
      zoom: flyTarget.zoom,
      essential: true,
      duration: 1100,
    });
  }, [flyTarget]);

  // Handle Escape key, body scroll lock, and map.resize() for fullscreen modal
  useEffect(() => {
    const map = mapRef.current;
    if (map) {
      const rafId = window.requestAnimationFrame(() => {
        map.resize();
      });
      const timerId = window.setTimeout(() => {
        map.resize();
      }, 220);

      if (!isExpanded) {
        return () => {
          window.cancelAnimationFrame(rafId);
          window.clearTimeout(timerId);
        };
      }

      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          setIsExpanded(false);
        }
      };
      window.addEventListener("keydown", handleKeyDown);

      return () => {
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(timerId);
        document.body.style.overflow = previousOverflow;
        window.removeEventListener("keydown", handleKeyDown);
      };
    }

    if (!isExpanded) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsExpanded(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isExpanded]);

  const layerOptions: Array<{
    id: MapLayerId;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "priority",
      label: t.routes.overview.layerPriority,
      icon: <Activity className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      id: "solar",
      label: t.routes.overview.layerSolar,
      icon: <Sun className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      id: "infrastructure",
      label: t.routes.overview.layerInfrastructure,
      icon: <Building2 className="h-3.5 w-3.5" aria-hidden="true" />,
    },
    {
      id: "crises",
      label: t.routes.overview.layerCrises,
      icon: <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />,
    },
  ];

  const callouts = [
    {
      key: "priority",
      label: t.routes.overview.calloutPriority,
      value: activeDistrict
        ? formatNumber(activeDistrict.priority_score, locale, 1)
        : overviewData
          ? formatNumber(overviewData.kpis.avg_priority, locale, 1)
          : t.routes.overview.awaitingApiCompact,
      suffix: activeDistrict || overviewData ? "/ 100" : null,
      accentClass: "text-cobalt",
    },
    {
      key: "nightlight",
      label: t.routes.overview.calloutNightlight,
      value: activeDistrict
        ? formatNumber(activeDistrict.viirs_nightlight, locale, 2)
        : overviewData
          ? `${formatNumber(overviewData.kpis.grid_deficit_pct, locale, 1)}%`
          : t.routes.overview.awaitingApiCompact,
      suffix: activeDistrict ? "nW/cm²" : null,
      accentClass: "text-sky-700",
    },
    {
      key: "confidence",
      label: t.routes.overview.calloutConfidence,
      value: activeDistrict
        ? `${formatNumber(activeDistrict.confidence_score * 100, locale, 0)}%`
        : t.routes.overview.awaitingApiCompact,
      suffix: null,
      accentClass: "text-emerald-live",
    },
  ];

  const legendItems = useMemo(() => {
    if (activeLayer === "solar") {
      return [
        {
          colorClass: "bg-emerald-live",
          label: locale === "ar" ? "جدوى شمسية عالية (≥ 6.4)" : "High Solar (≥ 6.4 GHI)",
        },
        {
          colorClass: "bg-cyan-electric",
          label: locale === "ar" ? "معتدل (5.4)" : "Moderate (5.4)",
        },
        {
          colorClass: "bg-cobalt",
          label: locale === "ar" ? "أدنى (4.4)" : "Baseline (4.4)",
        },
      ];
    }
    if (activeLayer === "infrastructure") {
      return [
        {
          colorClass: "bg-cobalt",
          label: locale === "ar" ? "فجوة محطات مرتفعة" : "Wide Substation Gap",
        },
        {
          colorClass: "bg-cyan-electric",
          label: locale === "ar" ? "عقد البنية التحتية" : "Infrastructure Nodes",
        },
        {
          colorClass: "bg-emerald-live",
          label: locale === "ar" ? "تغطية قريبة" : "Close Grid Coverage",
        },
      ];
    }
    if (activeLayer === "crises") {
      return [
        {
          colorClass: "bg-cobalt",
          label: locale === "ar" ? "بلاغات موثقة مرتفعة" : "High Verified Reports",
        },
        {
          colorClass: "bg-cyan-electric",
          label: locale === "ar" ? "تنبيهات نشطة" : "Active Clusters",
        },
        {
          colorClass: "bg-sky-200",
          label: locale === "ar" ? "مستقر" : "Stable",
        },
      ];
    }
    return [
      {
        colorClass: "bg-cobalt",
        label: t.status.critical,
      },
      {
        colorClass: "bg-cyan-electric",
        label: t.kpi.avgPriority,
      },
      {
        colorClass: "bg-emerald-live",
        label: t.status.verified,
      },
    ];
  }, [activeLayer, locale, t]);

  return (
    <>
      {isExpanded ? (
        <div
          aria-hidden="true"
          onClick={() => setIsExpanded(false)}
          className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-sm"
        />
      ) : null}

      <section
        aria-label={t.routes.overview.nationalGridTitle}
        className={cn(
          isExpanded
            ? "fixed inset-3 z-[60] flex flex-col gap-3 rounded-[26px] border border-ice-border bg-white/95 p-4 shadow-[0_24px_64px_-12px_rgba(0,102,255,0.22)] backdrop-blur-2xl md:inset-6 md:p-5"
            : "bento-card relative flex min-w-0 flex-col gap-3.5 overflow-hidden border-cyan-electric/25 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_20px_50px_-12px_rgba(0,194,255,0.16),0_4px_12px_-2px_rgba(15,23,42,0.04)] md:p-5"
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-ice-border/80 pb-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="icon-orb icon-orb-cobalt shrink-0">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-ink md:text-lg">
                {t.routes.overview.nationalGridTitle}
              </h2>
              <p className="truncate text-xs text-slate-muted">
                {activeDistrict
                  ? localizeDistrictName(activeDistrict.name, locale)
                  : t.routes.overview.allIraqOption}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={mobileControlsOpen}
              onClick={() => setMobileControlsOpen((prev) => !prev)}
              className="inline-flex min-h-[44px] touch-manipulation cursor-pointer items-center gap-1.5 rounded-full border border-ice-border bg-white/90 px-3 text-xs font-semibold text-slate-ink shadow-xs transition hover:border-cobalt/30 hover:text-cobalt md:hidden"
            >
              <Layers className="h-3.5 w-3.5 text-cobalt" aria-hidden="true" />
              <span>
                {layerOptions.find((l) => l.id === activeLayer)?.label}
              </span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 text-slate-muted transition-transform",
                  mobileControlsOpen && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>
            <StatusPill variant={overviewData ? "live" : "offline"} />
            {!overviewData && (
              <button
                type="button"
                onClick={onRetryOverview}
                disabled={loading}
                aria-label={t.states.retryConnection}
                title={errorMessage ?? t.states.retryConnection}
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full border border-ice-border bg-white/90 px-3 text-xs font-semibold text-cobalt shadow-xs transition hover:border-cobalt/35 hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-cobalt disabled:opacity-60"
              >
                <RefreshCw
                  className={cn(
                    "h-3.5 w-3.5",
                    loading && "motion-safe:animate-spin"
                  )}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">{t.actions.refresh}</span>
              </button>
            )}
          </div>
        </div>

        {mobileControlsOpen ? (
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 md:hidden">
            {layerOptions.map((layer) => {
              const isActive = activeLayer === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveLayer(layer.id)}
                  className={cn(
                    "inline-flex min-h-[44px] touch-manipulation shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-all",
                    isActive
                      ? "btn-electric border-transparent text-white"
                      : "border-ice-border bg-white/90 text-slate-ink hover:border-cobalt/30 hover:text-cobalt"
                  )}
                >
                  {layer.icon}
                  <span>{layer.label}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div
          className={cn(
            "relative w-full overflow-hidden rounded-[20px] border border-ice-border bg-sky-50/60",
            isExpanded
              ? "min-h-[340px] flex-1"
              : "h-[50dvh] min-h-[340px] sm:h-[56dvh] lg:h-[660px]"
          )}
        >
          <div
            ref={mapContainerRef}
            className="h-full w-full"
            aria-label={t.routes.overview.nationalGridTitle}
          />

          {mapInitError ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-sky-50/90 p-6 text-center backdrop-blur-md">
              <p className="text-sm font-semibold text-slate-ink">
                {t.routes.overview.nationalGridTitle}
              </p>
              <p className="max-w-md text-xs text-slate-muted">
                {mapInitError}
              </p>
            </div>
          ) : null}

          <div className="pointer-events-none absolute top-3 start-3 end-16 z-10 hidden flex-wrap items-center gap-1.5 md:flex">
            {layerOptions.map((layer) => {
              const isActive = activeLayer === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveLayer(layer.id)}
                  className={cn(
                    "pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap backdrop-blur-xl transition-all",
                    isActive
                      ? "btn-electric border-white/25 text-white"
                      : "border-ice-border bg-white/88 text-slate-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_20px_-6px_rgba(0,102,255,0.14)] hover:border-cobalt/35 hover:bg-white hover:text-cobalt"
                  )}
                >
                  {layer.icon}
                  <span>{layer.label}</span>
                </button>
              );
            })}
          </div>

          <div className="absolute top-3 end-3 z-10 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn({ duration: 300 })}
              aria-label={locale === "ar" ? "تكبير الخريطة" : "Zoom in"}
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-ice-border bg-white/90 text-slate-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_20px_-6px_rgba(0,102,255,0.16)] backdrop-blur-xl transition hover:border-cobalt/35 hover:text-cobalt focus-visible:outline-2 focus-visible:outline-cobalt active:scale-95"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut({ duration: 300 })}
              aria-label={locale === "ar" ? "تصغير الخريطة" : "Zoom out"}
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-ice-border bg-white/90 text-slate-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_20px_-6px_rgba(0,102,255,0.16)] backdrop-blur-xl transition hover:border-cobalt/35 hover:text-cobalt focus-visible:outline-2 focus-visible:outline-cobalt active:scale-95"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onResetNationalView}
              aria-label={t.routes.overview.allIraqOption}
              title={t.routes.overview.allIraqOption}
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-ice-border bg-white/90 text-slate-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_20px_-6px_rgba(0,102,255,0.16)] backdrop-blur-xl transition hover:border-cobalt/35 hover:text-cobalt focus-visible:outline-2 focus-visible:outline-cobalt active:scale-95"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-label={
                isExpanded
                  ? t.routes.overview.collapseMap
                  : t.routes.overview.expandMap
              }
              title={
                isExpanded
                  ? t.routes.overview.collapseMap
                  : t.routes.overview.expandMap
              }
              className={cn(
                "inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border backdrop-blur-xl transition focus-visible:outline-2 focus-visible:outline-cobalt active:scale-95",
                isExpanded
                  ? "btn-electric border-white/25 text-white"
                  : "border-ice-border bg-white/90 text-slate-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_20px_-6px_rgba(0,102,255,0.16)] hover:border-cobalt/35 hover:text-cobalt"
              )}
            >
              {isExpanded ? (
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {hoverInfo ? (
            <div className="pointer-events-none absolute top-3 start-3 z-10 rounded-full border border-cobalt/25 bg-white/92 px-3.5 py-2 shadow-[0_10px_24px_-6px_rgba(0,102,255,0.2)] backdrop-blur-xl md:top-16">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-bold text-slate-ink">
                  {hoverInfo.label}
                </span>
                <span className="text-slate-muted" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-muted">{hoverInfo.metricLabel}:</span>
                <span className="font-bold text-cobalt tabular-nums">
                  {hoverInfo.metricValue}
                </span>
              </div>
            </div>
          ) : null}

          <div className="pointer-events-none absolute start-3 end-3 bottom-3 z-10 hidden grid-cols-3 gap-2.5 md:grid">
            {callouts.map((item) => (
              <div
                key={item.key}
                className="pointer-events-auto min-w-0 rounded-2xl border border-white/80 bg-white/86 px-3.5 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_14px_30px_-10px_rgba(0,102,255,0.2)] backdrop-blur-xl"
              >
                <p className="truncate text-[11px] font-semibold text-slate-muted">
                  {item.label}
                </p>
                <div className="mt-0.5 flex items-baseline gap-1">
                  <span
                    className={cn(
                      "truncate text-base font-bold tabular-nums lg:text-lg",
                      item.accentClass
                    )}
                  >
                    {item.value}
                  </span>
                  {item.suffix ? (
                    <span className="shrink-0 text-[11px] font-medium text-slate-muted tabular-nums">
                      {item.suffix}
                    </span>
                  ) : null}
                </div>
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
                  item.accentClass
                )}
              >
                {item.value}
              </p>
            </div>
          ))}
        </div>

        <div
          className={cn(
            "flex-wrap items-center justify-between gap-2 text-xs text-slate-muted",
            mobileControlsOpen ? "flex" : "hidden md:flex"
          )}
        >
          <div className="flex flex-wrap items-center gap-3.5">
            {legendItems.map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-1.5"
              >
                <span
                  aria-hidden="true"
                  className={cn("h-2.5 w-2.5 rounded-full", item.colorClass)}
                />
                <span>{item.label}</span>
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <span>{t.routes.overview.mapGestureHint}</span>
            <span className="text-slate-400">
              © OpenStreetMap · © CARTO
            </span>
          </div>
        </div>
      </section>
    </>
  );
}
