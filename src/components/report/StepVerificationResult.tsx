"use client";

import React from "react";
import {
  Camera,
  CheckCircle2,
  MapPin,
  PlusCircle,
  Radar,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  BentoCard,
  ElectricButton,
  EmptySyncState,
  IconOrb,
  StatusPill,
} from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import { localizeDistrictName } from "@/lib/i18n";
import type {
  ApiResult,
  CitizenReportSubmissionResponse,
} from "@/types/polisense";

export interface StepVerificationResultProps {
  result: ApiResult<CitizenReportSubmissionResponse> | null;
  submitting: boolean;
  onRetrySubmit: () => void;
  onRetakePhoto: () => void;
  onResetAll: () => void;
}

/**
 * Step 3 of Citizen Field Portal: Displays AI Vision verification acceptance,
 * smart rejection security notice, or graceful offline sync state.
 */
export function StepVerificationResult({
  result,
  submitting,
  onRetrySubmit,
  onRetakePhoto,
  onResetAll,
}: StepVerificationResultProps) {
  const { locale, t } = useLocale();

  if (!result || result.status !== "success") {
    return (
      <div className="space-y-4">
        <EmptySyncState
          title={t.routes.report.offlineNoticeTitle}
          description={t.routes.report.offlineNoticeDesc}
          endpoint="POST /api/v1/reports"
          errorMessage={result ? result.message : undefined}
          onRetry={onRetrySubmit}
          retrying={submitting}
        />

        <ElectricButton
          type="button"
          variant="secondary"
          size="lg"
          fullWidth
          onClick={onRetakePhoto}
        >
          {t.routes.report.previousStep}
        </ElectricButton>
      </div>
    );
  }

  const data = result.data;

  if (!data.verified) {
    return (
      <BentoCard padding="lg" glow="cobalt" className="space-y-5 text-center">
        <div className="flex flex-col items-center gap-3">
          <IconOrb
            icon={<ShieldAlert className="h-6 w-6" />}
            variant="slate"
            size="lg"
          />
          <StatusPill
            variant="critical"
            label={t.routes.report.securityNoticeTitle}
            pulse={false}
          />
          <h2 className="text-xl font-bold text-slate-ink">
            {t.routes.report.rejectedHeadline}
          </h2>
          {data.rejection_reason ? (
            <p className="max-w-md rounded-2xl border border-ice-border bg-sky-50/70 px-4 py-3 text-sm leading-relaxed text-slate-700">
              {data.rejection_reason[locale]}
            </p>
          ) : null}
        </div>

        <ElectricButton
          type="button"
          variant="primary"
          size="lg"
          fullWidth
          icon={<Camera className="h-4 w-4" />}
          onClick={onRetakePhoto}
        >
          {t.routes.report.retakePhoto}
        </ElectricButton>
      </BentoCard>
    );
  }

  const confidencePct =
    typeof data.ai_confidence === "number"
      ? `${Math.round(data.ai_confidence * 100)}%`
      : "—";

  const timelineSteps = [
    t.routes.report.timelineReceived,
    t.routes.report.timelineVerified,
    t.routes.report.timelinePriority,
  ];

  return (
    <div className="space-y-4 md:space-y-5">
      <BentoCard padding="lg" glow="emerald" className="space-y-5 text-center">
        <div className="flex flex-col items-center gap-3">
          <IconOrb
            icon={<ShieldCheck className="h-6 w-6" />}
            variant="emerald"
            size="lg"
          />
          <StatusPill variant="verified" />
          <h2 className="text-xl font-bold text-slate-ink md:text-2xl">
            {t.routes.report.verifiedHeadline}
          </h2>
          {data.cluster_triggered ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cobalt/30 bg-sky-50 px-3.5 py-1 text-xs font-bold text-cobalt">
              <Radar className="h-3.5 w-3.5" aria-hidden="true" />
              {t.routes.report.clusterTriggeredBadge}
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 text-start sm:grid-cols-3">
          <div className="rounded-2xl border border-ice-border bg-white/90 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-muted">
              <MapPin className="h-3.5 w-3.5 text-cobalt" aria-hidden="true" />
              <span>{t.routes.report.detectedLocationLabel}</span>
            </p>
            <p className="mt-1 text-sm font-bold text-slate-ink">
              {data.detected_district
                ? localizeDistrictName(data.detected_district, locale)
                : "—"}
            </p>
            <p className="text-xs text-slate-muted">
              {data.detected_governorate?.[locale] ?? ""}
            </p>
          </div>

          <div className="rounded-2xl border border-ice-border bg-white/90 p-3.5">
            <p className="text-[11px] font-semibold text-slate-muted">
              {t.routes.report.aiIssueLabel}
            </p>
            <p className="mt-1 text-sm font-bold text-cobalt">
              {data.ai_issue_type ?? "—"}
            </p>
          </div>

          <div className="rounded-2xl border border-ice-border bg-white/90 p-3.5">
            <p className="text-[11px] font-semibold text-slate-muted">
              {t.routes.report.aiConfidenceLabel}
            </p>
            <p className="mt-1 text-lg font-bold text-emerald-live tabular-nums">
              {confidencePct}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-ice-border bg-ice-canvas/70 p-4 text-start">
          <ol className="space-y-3">
            {timelineSteps.map((stepLabel, idx) => (
              <li key={stepLabel} className="flex items-center gap-3">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cobalt text-white shadow-[0_6px_14px_-4px_rgba(0,102,255,0.45)]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-ink">
                    {stepLabel}
                  </p>
                </div>
                <span className="text-xs font-bold text-cobalt tabular-nums">
                  0{idx + 1}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <ElectricButton
          type="button"
          variant="primary"
          size="lg"
          fullWidth
          icon={<PlusCircle className="h-4 w-4" />}
          onClick={onResetAll}
        >
          {t.routes.report.submitAnother}
        </ElectricButton>
      </BentoCard>
    </div>
  );
}
