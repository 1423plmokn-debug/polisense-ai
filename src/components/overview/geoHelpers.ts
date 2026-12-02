import type * as GeoJSON from "geojson";
import { localizeDistrictName } from "@/lib/i18n";
import type { InterventionType, Locale } from "@/types/polisense";

export type MapLayerId = "priority" | "solar" | "infrastructure" | "crises";

export interface FlyTarget {
  center: [number, number];
  zoom: number;
  key: number;
}

/**
 * Resolves a stable string feature identifier from a GeoJSON feature or its properties.
 */
export function extractFeatureId(
  feature: GeoJSON.Feature,
  index: number
): string {
  const props = feature.properties;
  if (props && typeof props === "object") {
    const record = props as Record<string, unknown>;
    if (typeof record.district_id === "string" && record.district_id.trim()) {
      return record.district_id;
    }
    if (
      (typeof record.id === "string" && record.id.trim()) ||
      typeof record.id === "number"
    ) {
      return String(record.id);
    }
    if (typeof record.pcode === "string" && record.pcode.trim()) {
      return record.pcode;
    }
  }
  if (typeof feature.id === "string" || typeof feature.id === "number") {
    return String(feature.id);
  }
  return `feature-${index}`;
}

/**
 * Extracts a localized label for a GeoJSON feature from standard property conventions.
 */
export function extractFeatureLabel(
  feature: GeoJSON.Feature,
  locale: Locale,
  fallback: string
): string {
  const props = feature.properties;
  if (!props || typeof props !== "object") {
    return fallback;
  }
  const record = props as Record<string, unknown>;

  const nameEn =
    typeof record.name_en === "string" && record.name_en.trim()
      ? record.name_en
      : typeof record.name === "string" && record.name.trim()
        ? record.name
        : "";
  const nameAr =
    typeof record.name_ar === "string" && record.name_ar.trim()
      ? record.name_ar
      : "";

  if (record.name && typeof record.name === "object") {
    const nested = record.name as Record<string, unknown>;
    const nEn = typeof nested.en === "string" ? nested.en : nameEn;
    const nAr = typeof nested.ar === "string" ? nested.ar : nameAr;
    if (nEn || nAr) {
      return localizeDistrictName({ en: nEn || nAr, ar: nAr || nEn }, locale);
    }
  }

  if (nameEn || nameAr) {
    return localizeDistrictName(
      { en: nameEn || nameAr, ar: nameAr || nameEn },
      locale
    );
  }
  return fallback;
}

function isValidCoordPair(coord: unknown): coord is [number, number] {
  return (
    Array.isArray(coord) &&
    coord.length >= 2 &&
    typeof coord[0] === "number" &&
    typeof coord[1] === "number" &&
    Number.isFinite(coord[0]) &&
    Number.isFinite(coord[1])
  );
}

function computeRingCentroid(
  ring: GeoJSON.Position[]
): [number, number] | null {
  if (!Array.isArray(ring) || ring.length === 0) {
    return null;
  }

  let limit = ring.length;
  if (limit > 1) {
    const first = ring[0];
    const last = ring[limit - 1];
    if (
      isValidCoordPair(first) &&
      isValidCoordPair(last) &&
      first[0] === last[0] &&
      first[1] === last[1]
    ) {
      limit -= 1;
    }
  }

  let sumLng = 0;
  let sumLat = 0;
  let count = 0;

  for (let i = 0; i < limit; i += 1) {
    const pt = ring[i];
    if (isValidCoordPair(pt)) {
      sumLng += pt[0];
      sumLat += pt[1];
      count += 1;
    }
  }

  if (count === 0) {
    return null;
  }

  return [sumLng / count, sumLat / count];
}

function ringBoundsSpanArea(ring: GeoJSON.Position[]): number {
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let valid = 0;

  for (const pt of ring) {
    if (!isValidCoordPair(pt)) continue;
    if (pt[0] < minLng) minLng = pt[0];
    if (pt[0] > maxLng) maxLng = pt[0];
    if (pt[1] < minLat) minLat = pt[1];
    if (pt[1] > maxLat) maxLat = pt[1];
    valid += 1;
  }

  if (valid === 0) return -1;
  return (maxLng - minLng) * (maxLat - minLat);
}

/**
 * Computes a representative `[lng, lat]` centroid for Point, Polygon, MultiPolygon,
 * and other standard GeoJSON geometries.
 */
export function extractFeatureGeometryCentroid(
  geometry: GeoJSON.Geometry | null
): [number, number] | null {
  if (!geometry) {
    return null;
  }

  switch (geometry.type) {
    case "Point":
      return isValidCoordPair(geometry.coordinates)
        ? [geometry.coordinates[0], geometry.coordinates[1]]
        : null;

    case "MultiPoint":
    case "LineString":
      return computeRingCentroid(geometry.coordinates);

    case "MultiLineString": {
      const flattened = geometry.coordinates.flat();
      return computeRingCentroid(flattened);
    }

    case "Polygon": {
      const outerRing = geometry.coordinates[0];
      return outerRing ? computeRingCentroid(outerRing) : null;
    }

    case "MultiPolygon": {
      if (geometry.coordinates.length === 0) {
        return null;
      }
      let bestRing = geometry.coordinates[0][0];
      let bestArea = bestRing ? ringBoundsSpanArea(bestRing) : -1;

      for (let i = 1; i < geometry.coordinates.length; i += 1) {
        const candidate = geometry.coordinates[i][0];
        if (!candidate) continue;
        const area = ringBoundsSpanArea(candidate);
        if (area > bestArea) {
          bestArea = area;
          bestRing = candidate;
        }
      }

      return bestRing ? computeRingCentroid(bestRing) : null;
    }

    case "GeometryCollection": {
      for (const child of geometry.geometries) {
        const centroid = extractFeatureGeometryCentroid(child);
        if (centroid) return centroid;
      }
      return null;
    }
  }
}

/**
 * Finds a district feature inside a FeatureCollection and returns its centroid `[lng, lat]`.
 */
export function findFeatureCentroidById(
  collection: GeoJSON.FeatureCollection | null | undefined,
  targetId: string
): [number, number] | null {
  if (!collection || !targetId) {
    return null;
  }
  const features = collection.features;
  for (let i = 0; i < features.length; i += 1) {
    const feature = features[i];
    if (extractFeatureId(feature, i) === targetId) {
      return extractFeatureGeometryCentroid(feature.geometry);
    }
  }
  return null;
}

/**
 * Formats numbers with locale-aware digits and precision.
 */
export function formatNumber(
  value: number,
  locale: Locale,
  maxDecimals = 1
): string {
  if (!Number.isFinite(value)) {
    return "—";
  }
  return new Intl.NumberFormat(locale === "ar" ? "ar-IQ" : "en-US", {
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

/**
 * Formats an engineering intervention enum into localized English or Arabic labels.
 */
export function formatIntervention(
  type: InterventionType,
  locale: Locale
): string {
  const labels: Record<InterventionType, { en: string; ar: string }> = {
    solar_microgrid: { en: "Solar Microgrid", ar: "شبكة شمسية صغيرة" },
    grid_rehab: { en: "Grid Rehabilitation", ar: "تأهيل الشبكة" },
    hybrid_bess: { en: "Hybrid + BESS", ar: "هجين مع بطاريات تخزين" },
    new_substation: { en: "New Substation", ar: "محطة تحويلية جديدة" },
  };
  return labels[type]?.[locale] ?? type;
}
