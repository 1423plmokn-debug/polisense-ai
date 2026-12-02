"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { MapPin, ShieldCheck, X } from "lucide-react";
import { IconOrb, StatusPill } from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import type { CitizenIncident } from "@/types/polisense";

export interface PhotoPreviewModalProps {
  incident: CitizenIncident | null;
  onClose: () => void;
}

/**
 * Accessible 2.5D modal displaying full-size citizen fault photo evidence.
 */
export function PhotoPreviewModal({
  incident,
  onClose,
}: PhotoPreviewModalProps) {
  const { locale, t } = useLocale();

  useEffect(() => {
    if (!incident) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [incident, onClose]);

  if (!incident || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.routes.directorates.photoPreviewTitle}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bento-card frosted-nav relative w-full max-w-2xl overflow-hidden bg-white/95 p-4 md:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <IconOrb
              icon={<MapPin className="h-4 w-4" />}
              variant="cobalt"
              size="sm"
            />
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold text-slate-ink">
                {incident.ai_issue_type} — {incident.district_name[locale]}
              </h3>
              <p className="truncate text-xs text-slate-muted tabular-nums">
                {incident.lat.toFixed(4)}, {incident.lng.toFixed(4)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.states.close}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-ice-border bg-white text-slate-600 transition hover:border-cobalt/35 hover:text-cobalt focus-visible:outline-2 focus-visible:outline-cobalt"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-ice-border bg-sky-50/50">
          {incident.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={incident.image_url}
              alt={incident.ai_issue_type}
              className="max-h-[60dvh] w-full object-contain"
            />
          ) : (
            <div className="flex h-56 items-center justify-center text-sm text-slate-muted">
              {t.routes.directorates.photoPreviewTitle}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          {incident.ai_verified ? (
            <StatusPill
              variant="verified"
              label={`${t.status.verified} ${Math.round(incident.ai_confidence * 100)}%`}
            />
          ) : (
            <StatusPill variant="offline" />
          )}

          <span className="inline-flex items-center gap-1.5 text-slate-muted tabular-nums">
            <ShieldCheck
              className="h-4 w-4 text-emerald-live"
              aria-hidden="true"
            />
            {incident.created_at}
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}
