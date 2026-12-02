"use client";

import React, { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Minus, Plus } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { CARTO_POSITRON_STYLE, configureMapLibre } from "@/lib/mapConfig";

export interface PinDropMapProps {
  lat: number;
  lng: number;
  onChangeCoordinates: (lat: number, lng: number) => void;
}

/**
 * Embedded MapLibre mini-map with click-to-place and draggable electric-blue pin anywhere in Iraq.
 */
export function PinDropMap({
  lat,
  lng,
  onChangeCoordinates,
}: PinDropMapProps) {
  const { locale, t } = useLocale();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const onChangeRef = useRef(onChangeCoordinates);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    onChangeRef.current = onChangeCoordinates;
  }, [onChangeCoordinates]);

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
        center: [lng, lat],
        zoom: 9.5,
        minZoom: 4.5,
        maxZoom: 17,
        cooperativeGestures: true,
        attributionControl: false,
      });
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : "Map rendering unavailable in this browser.";
      errorTimer = window.setTimeout(() => {
        if (!cancelled) setMapError(msg);
      }, 0);
      return () => {
        cancelled = true;
        if (errorTimer !== undefined) window.clearTimeout(errorTimer);
      };
    }

    mapRef.current = mapInstance;

    const pinElement = document.createElement("div");
    pinElement.className =
      "h-6 w-6 rounded-full border-[3px] border-white bg-[#0066FF] shadow-[0_6px_18px_rgba(0,102,255,0.55)] ring-4 ring-[#00C2FF]/35 cursor-grab active:cursor-grabbing";

    const marker = new maplibregl.Marker({
      element: pinElement,
      draggable: true,
    })
      .setLngLat([lng, lat])
      .addTo(mapInstance);

    marker.on("dragend", () => {
      const pos = marker.getLngLat();
      onChangeRef.current(
        Number(pos.lat.toFixed(6)),
        Number(pos.lng.toFixed(6))
      );
    });

    mapInstance.on("click", (event) => {
      const clickedLat = Number(event.lngLat.lat.toFixed(6));
      const clickedLng = Number(event.lngLat.lng.toFixed(6));
      marker.setLngLat([clickedLng, clickedLat]);
      onChangeRef.current(clickedLat, clickedLng);
    });

    markerRef.current = marker;

    return () => {
      marker.remove();
      markerRef.current = null;
      mapRef.current = null;
      mapInstance.remove();
    };
    // Initialized once; external GPS/pin updates move the marker smoothly below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const marker = markerRef.current;
    const map = mapRef.current;
    if (!marker || !map) return;

    const current = marker.getLngLat();
    if (
      Math.abs(current.lat - lat) > 0.00001 ||
      Math.abs(current.lng - lng) > 0.00001
    ) {
      marker.setLngLat([lng, lat]);
      map.flyTo({
        center: [lng, lat],
        zoom: Math.max(map.getZoom(), 11),
        essential: true,
        duration: 800,
      });
    }
  }, [lat, lng]);

  return (
    <div className="space-y-2">
      <div className="relative h-[230px] w-full overflow-hidden rounded-2xl border border-ice-border bg-sky-50/60 md:h-[260px]">
        <div
          ref={containerRef}
          className="h-full w-full"
          aria-label={t.routes.report.gpsLocation}
        />

        {mapError ? (
          <div className="absolute inset-0 flex items-center justify-center bg-sky-50/90 p-4 text-center text-xs text-slate-muted">
            {mapError}
          </div>
        ) : null}

        <div className="absolute top-2.5 end-2.5 z-10 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn({ duration: 250 })}
            aria-label={locale === "ar" ? "تكبير" : "Zoom in"}
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-ice-border bg-white/90 text-slate-ink shadow-sm backdrop-blur-md transition hover:border-cobalt/35 hover:text-cobalt"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut({ duration: 250 })}
            aria-label={locale === "ar" ? "تصغير" : "Zoom out"}
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-ice-border bg-white/90 text-slate-ink shadow-sm backdrop-blur-md transition hover:border-cobalt/35 hover:text-cobalt"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-slate-muted">
        {t.routes.report.pinDropHint}
      </p>
    </div>
  );
}
