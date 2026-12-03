"use client";

import React from "react";
import {
  CheckCircle2,
  Clock,
  Coins,
  Eye,
  ImageIcon,
  Truck,
} from "lucide-react";
import { ElectricButton, StatusPill } from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import { localizeDistrictName } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { CitizenIncident, Locale } from "@/types/polisense";

export interface IncidentCardProps {
  incident: CitizenIncident;
  selected: boolean;
  updatingStatus: "dispatched" | "resolved" | null;
  onSelect: (incidentId: string) => void;
  onPreviewPhoto: (incident: CitizenIncident) => void;
  onUpdateStatus: (
    incidentId: string,
    status: "dispatched" | "resolved"
  ) => void;
}

function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-IQ" : "en-US", {
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * 2.5D Incident triage card with photo thumbnail modal trigger, AI verification badge, and dispatch controls.
 */
export function IncidentCard({
  incident,
  selected,
  updatingStatus,
  onSelect,
  onPreviewPhoto,
  onUpdateStatus,
}: IncidentCardProps) {
  const { locale, t } = useLocale();

  const severityBadge =
    incident.ai_severity === "critical"
      ? {
          label: t.routes.directorates.severityCritical,
          pillVariant: "critical" as const,
        }
      : incident.ai_severity === "medium"
        ? {
            label: t.routes.directorates.severityMedium,
            pillVariant: "live" as const,
          }
        : {
            label: t.routes.directorates.severityLow,
            pillVariant: "offline" as const,
          };

  const statusLabel =
    incident.status === "resolved"
      ? t.routes.directorates.statusResolved
      : incident.status === "dispatched"
        ? t.routes.directorates.statusDispatched
        : incident.status === "verified"
          ? t.routes.directorates.statusVerified
          : t.routes.directorates.statusNew;

  return (
    <article
      onClick={() => onSelect(incident.id)}
      className={cn(
        "bento-card cursor-pointer space-y-3 p-4 transition-all",
        selected
          ? "border-cobalt/45 bg-sky-50/75 shadow-[0_14px_32px_-12px_rgba(0,102,255,0.22)]"
          : "hover:border-cobalt/30"
      )}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPreviewPhoto(incident);
          }}
          aria-label={t.routes.directorates.previewPhoto}
          className="group relative h-20 w-20 min-h-[44px] min-w-[44px] shrink-0 cursor-pointer overflow-hidden rounded-2xl border border-ice-border bg-sky-50/70 focus-visible:outline-2 focus-visible:outline-cobalt"
        >
          {incident.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={incident.image_url}
              alt={incident.ai_issue_type}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-slate-400">
              <ImageIcon className="h-6 w-6" aria-hidden="true" />
            </div>
          )}
          <span className="absolute end-1 bottom-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-cobalt shadow-xs">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </button>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {incident.ai_verified ? (
              <StatusPill
                variant="verified"
                label={`${t.status.verified} ${Math.round(incident.ai_confidence * 100)}%`}
              />
            ) : null}
            <StatusPill
              variant={severityBadge.pillVariant}
              label={severityBadge.label}
              pulse={incident.ai_severity === "critical"}
            />
            <span className="rounded-full border border-ice-border bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              {statusLabel}
            </span>
          </div>

          <h3 className="truncate text-sm font-bold text-slate-ink">
            {incident.ai_issue_type}
          </h3>
          <p className="truncate text-xs font-medium text-cobalt">
            {localizeDistrictName(incident.district_name, locale)}
          </p>
        </div>
      </div>

      {incident.description_text ? (
        <p className="line-clamp-2 text-xs leading-relaxed text-slate-muted">
          {incident.description_text}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="flex items-center gap-1.5 rounded-xl border border-ice-border bg-white/85 px-2.5 py-2">
          <Clock className="h-3.5 w-3.5 shrink-0 text-cobalt" aria-hidden="true" />
          <span className="truncate text-slate-muted">
            {t.routes.directorates.outageLabel}:
          </span>
          <span dir="ltr" className="font-bold text-slate-ink tabular-nums">
            {formatNumber(incident.outage_hours, locale)}{" "}
            {t.routes.directorates.hoursUnit}
          </span>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-ice-border bg-white/85 px-2.5 py-2">
          <Coins className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
          <span className="truncate text-slate-muted">
            {t.routes.directorates.amperePriceLabel}:
          </span>
          <span dir="ltr" className="font-bold text-slate-ink tabular-nums">
            {formatNumber(incident.generator_amp_price_iqd, locale)}{" "}
            {t.routes.directorates.iqdUnit}
          </span>
        </div>
      </div>

      {/* Action Buttons (>= 44px) */}
      <div
        className="flex flex-wrap items-center gap-2 pt-1"
        onClick={(e) => e.stopPropagation()}
      >
        <ElectricButton
          type="button"
          variant="primary"
          size="sm"
          loading={updatingStatus === "dispatched"}
          disabled={
            updatingStatus !== null ||
            incident.status === "dispatched" ||
            incident.status === "resolved"
          }
          icon={<Truck className="h-3.5 w-3.5" />}
          onClick={() => onUpdateStatus(incident.id, "dispatched")}
          className="flex-1"
        >
          {t.actions.dispatchCrew}
        </ElectricButton>

        <ElectricButton
          type="button"
          variant="secondary"
          size="sm"
          loading={updatingStatus === "resolved"}
          disabled={updatingStatus !== null || incident.status === "resolved"}
          icon={<CheckCircle2 className="h-3.5 w-3.5" />}
          onClick={() => onUpdateStatus(incident.id, "resolved")}
          className="flex-1"
        >
          {t.actions.markResolved}
        </ElectricButton>
      </div>
    </article>
  );
}
