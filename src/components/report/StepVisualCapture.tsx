"use client";

import React, { useId, useRef, useState } from "react";
import {
  ArrowRight,
  Cable,
  Camera,
  CheckCircle2,
  ChevronDown,
  Gauge,
  LocateFixed,
  MapPin,
  PowerOff,
  RefreshCw,
  Zap,
} from "lucide-react";
import { BentoCard, ElectricButton, IconOrb, StatusPill } from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import {
  compressImageToJpeg,
  formatFileSize,
  type CompressedImageResult,
} from "@/lib/imageCompressor";
import { cn } from "@/lib/utils";
import { PinDropMap } from "./PinDropMap";

export type ReportCategory = "transformer" | "outage" | "cables" | "low_voltage";

export interface StepVisualCaptureProps {
  compressedPhoto: CompressedImageResult | null;
  previewUrl: string | null;
  onPhotoChange: (
    compressed: CompressedImageResult | null,
    previewUrl: string | null
  ) => void;
  lat: number;
  lng: number;
  onChangeCoordinates: (lat: number, lng: number) => void;
  category: ReportCategory;
  onChangeCategory: (category: ReportCategory) => void;
  onNext: () => void;
}

/**
 * Step 1 of Citizen Field Portal: Camera capture + Canvas <400KB compression,
 * Auto-GPS + draggable MapLibre pin-drop, and 2.5D issue category chips.
 */
export function StepVisualCapture({
  compressedPhoto,
  previewUrl,
  onPhotoChange,
  lat,
  lng,
  onChangeCoordinates,
  category,
  onChangeCategory,
  onNext,
}: StepVisualCaptureProps) {
  const { locale, t } = useLocale();
  const fileInputId = useId();
  const latInputId = useId();
  const lngInputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [compressing, setCompressing] = useState(false);
  const [compressionError, setCompressionError] = useState<string | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsVerified, setGpsVerified] = useState(false);
  const [manualCoordsOpen, setManualCoordsOpen] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const handleFileSelect = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setCompressing(true);
    setCompressionError(null);
    try {
      const result = await compressImageToJpeg(file);
      const nextUrl = URL.createObjectURL(result.file);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      onPhotoChange(result, nextUrl);
    } catch (error: unknown) {
      setCompressionError(
        error instanceof Error
          ? error.message
          : "Unable to process selected image."
      );
    } finally {
      setCompressing(false);
    }
  };

  const handleRetake = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    onPhotoChange(null, null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDetectGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError(t.routes.report.gpsError);
      return;
    }

    setDetectingGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChangeCoordinates(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6))
        );
        setGpsVerified(true);
        setDetectingGps(false);
      },
      () => {
        setGpsError(t.routes.report.gpsError);
        setDetectingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 }
    );
  };

  const categories: Array<{
    id: ReportCategory;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "transformer",
      label: t.routes.report.transformer,
      icon: <Zap className="h-4 w-4 shrink-0" />,
    },
    {
      id: "outage",
      label: t.routes.report.outage,
      icon: <PowerOff className="h-4 w-4 shrink-0" />,
    },
    {
      id: "cables",
      label: t.routes.report.cables,
      icon: <Cable className="h-4 w-4 shrink-0" />,
    },
    {
      id: "low_voltage",
      label: t.routes.report.lowVoltage,
      icon: <Gauge className="h-4 w-4 shrink-0" />,
    },
  ];

  return (
    <div className="space-y-4 md:space-y-5">
      <BentoCard
        padding="md"
        glow="cyan"
        header={
          <div className="flex items-center gap-3">
            <IconOrb icon={<Camera className="h-5 w-5" />} variant="cobalt" />
            <h2 className="text-base font-bold text-slate-ink md:text-lg">
              {t.routes.report.cameraCapture}
            </h2>
          </div>
        }
      >
        <input
          ref={fileInputRef}
          id={fileInputId}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => void handleFileSelect(e)}
          className="sr-only"
        />

        {previewUrl && compressedPhoto ? (
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-2xl border border-ice-border bg-sky-50/60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt={t.routes.report.cameraCapture}
                className="max-h-72 w-full object-cover"
              />
              <div className="absolute end-3 bottom-3">
                <ElectricButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<RefreshCw className="h-3.5 w-3.5" />}
                  onClick={handleRetake}
                >
                  {t.routes.report.retakePhoto}
                </ElectricButton>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-ice-border bg-white/90 px-3 py-2">
                <span className="text-slate-muted">
                  {t.routes.report.originalSize}:{" "}
                </span>
                <span className="font-semibold text-slate-ink tabular-nums">
                  {formatFileSize(compressedPhoto.originalSizeBytes)}
                </span>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/85 px-3 py-2">
                <span className="text-emerald-700">
                  {t.routes.report.compressedSize}:{" "}
                </span>
                <span className="font-bold text-emerald-700 tabular-nums">
                  {formatFileSize(compressedPhoto.compressedSizeBytes)}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <label
            htmlFor={fileInputId}
            className="flex min-h-[168px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-cobalt/30 bg-sky-50/45 p-6 text-center transition hover:border-cobalt/60 hover:bg-sky-50/80"
          >
            <IconOrb
              icon={<Camera className="h-6 w-6" />}
              variant="cobalt"
              size="lg"
            />
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-ink">
                {compressing
                  ? t.routes.report.compressingImage
                  : t.routes.report.cameraCapture}
              </p>
              <p className="text-xs text-slate-muted">
                {t.routes.report.uploadHint}
              </p>
            </div>
          </label>
        )}

        {compressionError ? (
          <p className="mt-2 text-xs font-medium text-cobalt">
            {compressionError}
          </p>
        ) : null}
      </BentoCard>

      <BentoCard
        padding="md"
        header={
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-3">
              <IconOrb
                icon={<LocateFixed className="h-5 w-5" />}
                variant="cyan"
              />
              <div className="min-w-0">
                <h2 className="truncate text-base font-bold text-slate-ink md:text-lg">
                  {t.routes.report.gpsLocation}
                </h2>
                <p className="truncate text-xs text-slate-muted">
                  {gpsVerified
                    ? locale === "ar"
                      ? "تم التقاط الموقع الميداني بدقة"
                      : "Field coordinates captured"
                    : locale === "ar"
                      ? "بانتظار تحديد موقع العطل عبر GPS"
                      : "Tap below to verify outage location"}
                </p>
              </div>
            </div>

            {gpsVerified ? (
              <StatusPill
                variant="verified"
                label={
                  locale === "ar"
                    ? "تم تحديد الموقع بنجاح"
                    : "Location Verified"
                }
              />
            ) : null}
          </div>
        }
      >
        <div className="space-y-3">
          <ElectricButton
            type="button"
            variant={gpsVerified ? "secondary" : "primary"}
            size="lg"
            fullWidth
            loading={detectingGps}
            icon={
              gpsVerified ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-live" />
              ) : (
                <LocateFixed className="h-4 w-4" />
              )
            }
            onClick={handleDetectGps}
          >
            {detectingGps
              ? t.routes.report.detectingGps
              : gpsVerified
                ? locale === "ar"
                  ? "تحديث موقع GPS تلقائياً"
                  : "Refresh GPS Location"
                : t.routes.report.detectGps}
          </ElectricButton>

          {gpsError ? (
            <div className="rounded-xl border border-cobalt/25 bg-sky-50/80 px-3.5 py-2.5 text-xs font-medium text-cobalt">
              {gpsError}
            </div>
          ) : null}

          <button
            type="button"
            aria-expanded={manualCoordsOpen}
            onClick={() => setManualCoordsOpen((prev) => !prev)}
            className="flex min-h-[44px] w-full touch-manipulation cursor-pointer items-center justify-between gap-2 rounded-2xl border border-ice-border bg-white/90 px-4 py-2 text-xs font-semibold text-slate-ink transition hover:border-cobalt/30 hover:text-cobalt"
          >
            <span className="inline-flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-cobalt" aria-hidden="true" />
              <span>
                {locale === "ar"
                  ? "تعديل الإحداثيات يدوياً"
                  : "Edit Coordinates"}
              </span>
            </span>
            <ChevronDown
              className={cn(
                "h-4 w-4 shrink-0 text-slate-muted transition-transform duration-200",
                manualCoordsOpen && "rotate-180"
              )}
              aria-hidden="true"
            />
          </button>

          {manualCoordsOpen ? (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor={latInputId}
                    className="block text-[11px] font-semibold text-slate-muted"
                  >
                    {locale === "ar" ? "خط العرض" : "Latitude"}
                  </label>
                  <input
                    id={latInputId}
                    dir="ltr"
                    type="number"
                    step="0.0001"
                    value={lat}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        onChangeCoordinates(val, lng);
                        setGpsVerified(true);
                      }
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-ice-border bg-white px-3 text-xs font-semibold text-slate-ink tabular-nums outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor={lngInputId}
                    className="block text-[11px] font-semibold text-slate-muted"
                  >
                    {locale === "ar" ? "خط الطول" : "Longitude"}
                  </label>
                  <input
                    id={lngInputId}
                    dir="ltr"
                    type="number"
                    step="0.0001"
                    value={lng}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        onChangeCoordinates(lat, val);
                        setGpsVerified(true);
                      }
                    }}
                    className="min-h-[44px] w-full rounded-xl border border-ice-border bg-white px-3 text-xs font-semibold text-slate-ink tabular-nums outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20"
                  />
                </div>
              </div>

              <PinDropMap
                lat={lat}
                lng={lng}
                onChangeCoordinates={(nextLat, nextLng) => {
                  onChangeCoordinates(nextLat, nextLng);
                  setGpsVerified(true);
                }}
              />
            </div>
          ) : null}
        </div>
      </BentoCard>

      <BentoCard
        padding="md"
        header={
          <h2 className="text-base font-bold text-slate-ink md:text-lg">
            {t.routes.report.categoryTitle}
          </h2>
        }
      >
        <div className="grid grid-cols-2 gap-2.5">
          {categories.map((item) => {
            const active = category === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeCategory(item.id)}
                className={cn(
                  "flex min-h-[48px] touch-manipulation cursor-pointer items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-semibold transition sm:text-sm",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
                  active
                    ? "btn-electric border-transparent text-white"
                    : "border-ice-border bg-white/90 text-slate-ink hover:border-cobalt/35 hover:text-cobalt"
                )}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </BentoCard>

      <ElectricButton
        type="button"
        variant="primary"
        size="lg"
        fullWidth
        iconEnd={<ArrowRight className="h-4 w-4 rtl:-scale-x-100" />}
        onClick={onNext}
      >
        {t.routes.report.nextStep}
      </ElectricButton>
    </div>
  );
}
