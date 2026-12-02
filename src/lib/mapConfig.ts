import * as maplibregl from "maplibre-gl";

export const CARTO_POSITRON_STYLE =
  "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";

export const MAPLIBRE_WORKER_URL = "/maplibre-gl-csp-worker.js";

export const RTL_PLUGIN_URL =
  "https://unpkg.com/@mapbox/mapbox-gl-rtl-text@0.3.0/dist/mapbox-gl-rtl-text.js";

let workerConfigured = false;
let rtlPluginAttempted = false;

/**
 * Idempotently configures MapLibre GL's static CSP web worker URL and Arabic RTL text plugin
 * before any Map instance is created.
 */
export function configureMapLibre(): void {
  if (typeof window === "undefined") {
    return;
  }

  if (!workerConfigured) {
    try {
      maplibregl.setWorkerUrl(MAPLIBRE_WORKER_URL);
      workerConfigured = true;
    } catch {
      // Ignore if worker URL was already locked by an active instance
    }
  }

  if (!rtlPluginAttempted) {
    rtlPluginAttempted = true;
    try {
      if (maplibregl.getRTLTextPluginStatus() === "unavailable") {
        void maplibregl.setRTLTextPlugin(RTL_PLUGIN_URL, false).catch(() => {});
      }
    } catch {
      // Ignore idempotent RTL text plugin registration errors across route transitions
    }
  }
}
