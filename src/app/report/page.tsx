"use client";

import React, { useCallback, useEffect, useState } from "react";
import { QrCode } from "lucide-react";
import { JudgeQrModal } from "@/components/report/JudgeQrModal";
import {
  StepFieldDetails,
} from "@/components/report/StepFieldDetails";
import { StepVerificationResult } from "@/components/report/StepVerificationResult";
import {
  StepVisualCapture,
  type ReportCategory,
} from "@/components/report/StepVisualCapture";
import { BentoCard, ElectricButton } from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import { submitCitizenReport } from "@/lib/api";
import type { CompressedImageResult } from "@/lib/imageCompressor";
import { cn } from "@/lib/utils";
import type {
  ApiResult,
  CitizenReportSubmissionResponse,
} from "@/types/polisense";

const DEFAULT_IRAQ_COORDS = { lat: 33.3152, lng: 44.3661 };

export default function ReportPage() {
  const { locale, t } = useLocale();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [qrOpen, setQrOpen] = useState(false);

  const [compressedPhoto, setCompressedPhoto] =
    useState<CompressedImageResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [lat, setLat] = useState<number>(DEFAULT_IRAQ_COORDS.lat);
  const [lng, setLng] = useState<number>(DEFAULT_IRAQ_COORDS.lng);
  const [category, setCategory] = useState<ReportCategory>("transformer");

  const [outageHours, setOutageHours] = useState<number>(8);
  const [ampPriceIqd, setAmpPriceIqd] = useState<string>("15000");
  const [description, setDescription] = useState<string>("");

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitResult, setSubmitResult] =
    useState<ApiResult<CitizenReportSubmissionResponse> | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleSubmit = useCallback(async () => {
    setSubmitting(true);
    const formData = new FormData();
    formData.append("lat", String(lat));
    formData.append("lng", String(lng));
    formData.append("category", category);
    formData.append("outage_hours", String(outageHours));
    formData.append("generator_amp_price_iqd", ampPriceIqd.trim() || "0");
    formData.append("description_text", description.trim());
    if (compressedPhoto?.file) {
      formData.append("image", compressedPhoto.file);
    }

    const res = await submitCitizenReport(formData);
    setSubmitResult(res);
    setSubmitting(false);
    setStep(3);
  }, [
    ampPriceIqd,
    category,
    compressedPhoto,
    description,
    lat,
    lng,
    outageHours,
  ]);

  const handleResetAll = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setCompressedPhoto(null);
    setPreviewUrl(null);
    setDescription("");
    setSubmitResult(null);
    setStep(1);
  };

  const stepItems: Array<{ num: 1 | 2 | 3; label: string }> = [
    { num: 1, label: t.routes.report.step1Title },
    { num: 2, label: t.routes.report.step2Title },
    { num: 3, label: t.routes.report.step3Title },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-4 md:space-y-5">
      <BentoCard padding="md" glow="cobalt">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <h1 className="text-xl font-bold tracking-tight text-slate-ink md:text-2xl">
              {t.routes.report.title}
            </h1>
            <p className="text-xs leading-relaxed text-slate-muted md:text-sm">
              {t.routes.report.subtitle}
            </p>
          </div>

          <ElectricButton
            type="button"
            variant="secondary"
            size="md"
            icon={<QrCode className="h-4 w-4 text-cobalt" />}
            onClick={() => setQrOpen(true)}
          >
            {t.routes.report.liveJudgeQr}
          </ElectricButton>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-ice-border/80 pt-3.5">
          {stepItems.map((item) => {
            const isCurrent = step === item.num;
            const isCompleted = step > item.num;
            return (
              <div
                key={item.num}
                className={cn(
                  "flex min-h-[44px] items-center gap-2 rounded-2xl border px-3 py-2 text-xs font-semibold transition",
                  isCurrent
                    ? "border-cobalt/40 bg-sky-50/90 text-cobalt"
                    : isCompleted
                      ? "border-emerald-200 bg-emerald-50/80 text-emerald-700"
                      : "border-ice-border bg-white/80 text-slate-muted"
                )}
              >
                <span
                  className={cn(
                    "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums",
                    isCurrent
                      ? "bg-cobalt text-white"
                      : isCompleted
                        ? "bg-emerald-live text-white"
                        : "bg-slate-100 text-slate-500"
                  )}
                >
                  {locale === "ar" ? item.num : item.num}
                </span>
                <span className="truncate">{item.label}</span>
              </div>
            );
          })}
        </div>
      </BentoCard>

      {step === 1 ? (
        <StepVisualCapture
          compressedPhoto={compressedPhoto}
          previewUrl={previewUrl}
          onPhotoChange={(nextPhoto, nextUrl) => {
            setCompressedPhoto(nextPhoto);
            setPreviewUrl(nextUrl);
          }}
          lat={lat}
          lng={lng}
          onChangeCoordinates={(nextLat, nextLng) => {
            setLat(nextLat);
            setLng(nextLng);
          }}
          category={category}
          onChangeCategory={setCategory}
          onNext={() => setStep(2)}
        />
      ) : null}

      {step === 2 ? (
        <StepFieldDetails
          outageHours={outageHours}
          onChangeOutageHours={setOutageHours}
          ampPriceIqd={ampPriceIqd}
          onChangeAmpPriceIqd={setAmpPriceIqd}
          description={description}
          onChangeDescription={setDescription}
          submitting={submitting}
          onBack={() => setStep(1)}
          onSubmit={() => void handleSubmit()}
        />
      ) : null}

      {step === 3 ? (
        <StepVerificationResult
          result={submitResult}
          submitting={submitting}
          onRetrySubmit={() => void handleSubmit()}
          onRetakePhoto={() => setStep(1)}
          onResetAll={handleResetAll}
        />
      ) : null}

      <JudgeQrModal open={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  );
}
