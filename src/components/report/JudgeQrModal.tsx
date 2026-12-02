"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, QrCode, X } from "lucide-react";
import { ElectricButton, IconOrb } from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";

export interface JudgeQrModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * 2.5D modal rendering a live scannable SVG QR code for the Citizen Field Portal (/report).
 */
export function JudgeQrModal({ open, onClose }: JudgeQrModalProps) {
  const { t } = useLocale();
  const [copied, setCopied] = useState(false);

  const reportUrl =
    typeof window !== "undefined" ? `${window.location.origin}/report` : "";

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  const handleCopy = async () => {
    if (!reportUrl || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(reportUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  if (!open || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.routes.report.qrModalTitle}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bento-card frosted-nav relative w-full max-w-md space-y-5 bg-white/95 p-5 md:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <IconOrb
              icon={<QrCode className="h-5 w-5" />}
              variant="cobalt"
              size="md"
            />
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-ink md:text-lg">
                {t.routes.report.qrModalTitle}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-muted">
                {t.routes.report.qrModalSubtitle}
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

        <div className="flex flex-col items-center justify-center gap-3 rounded-[22px] border border-ice-border bg-gradient-to-b from-sky-50/60 to-white p-6">
          <div className="rounded-2xl border border-ice-border bg-white p-4 shadow-[0_14px_32px_-12px_rgba(0,102,255,0.2)]">
            {reportUrl ? (
              <QRCodeSVG
                value={reportUrl}
                size={200}
                bgColor="#FFFFFF"
                fgColor="#0066FF"
                level="M"
              />
            ) : null}
          </div>

          <p className="text-center text-xs leading-relaxed text-slate-muted">
            {t.routes.report.qrScanHint}
          </p>

          <code
            dir="ltr"
            className="max-w-full rounded-full border border-ice-border bg-white px-3 py-1 font-mono text-xs break-all text-cobalt"
          >
            {reportUrl}
          </code>
        </div>

        <div className="flex items-center justify-between gap-2">
          <ElectricButton
            type="button"
            variant="ghost"
            size="md"
            onClick={onClose}
          >
            {t.states.close}
          </ElectricButton>

          <ElectricButton
            type="button"
            variant="primary"
            size="md"
            icon={
              copied ? (
                <Check className="h-4 w-4" />
              ) : (
                <Copy className="h-4 w-4" />
              )
            }
            onClick={() => void handleCopy()}
          >
            {copied ? t.routes.report.linkCopied : t.routes.report.copyReportLink}
          </ElectricButton>
        </div>
      </div>
    </div>,
    document.body
  );
}
