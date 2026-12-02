"use client";

import React from "react";
import { Lock, ShieldCheck } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { cn } from "@/lib/utils";

export type StatusPillVariant =
  | "live"
  | "verified"
  | "rls"
  | "offline"
  | "critical";

export interface StatusPillProps {
  variant: StatusPillVariant;
  label?: string;
  pulse?: boolean;
  className?: string;
}

const PILL_STYLES: Record<StatusPillVariant, string> = {
  live: "border-emerald-200/90 bg-emerald-50/90 text-emerald-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_4px_12px_-4px_rgba(16,185,129,0.2)]",
  verified:
    "border-emerald-200/85 bg-emerald-50/85 text-emerald-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_4px_12px_-4px_rgba(16,185,129,0.16)]",
  rls: "border-emerald-200/85 bg-emerald-50/85 text-emerald-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_4px_12px_-4px_rgba(16,185,129,0.16)]",
  offline:
    "border-slate-200/90 bg-slate-100/90 text-slate-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]",
  critical:
    "border-cobalt/35 bg-blue-50/90 text-cobalt ring-1 ring-cobalt/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.94),0_6px_16px_-4px_rgba(0,102,255,0.24)]",
};

/**
 * Bilingual operational status badge using strictly Emerald, Electric Cobalt, and cool Slate tones.
 */
export function StatusPill({
  variant,
  label,
  pulse,
  className,
}: StatusPillProps) {
  const { t } = useLocale();
  const resolvedLabel = label ?? t.status[variant];
  const shouldPulse = pulse ?? variant === "live";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs leading-none font-semibold whitespace-nowrap backdrop-blur-md select-none",
        PILL_STYLES[variant],
        className
      )}
    >
      {variant === "verified" ? (
        <ShieldCheck
          className="h-3.5 w-3.5 shrink-0 text-emerald-600"
          aria-hidden="true"
        />
      ) : variant === "rls" ? (
        <Lock
          className="h-3.5 w-3.5 shrink-0 text-emerald-600"
          aria-hidden="true"
        />
      ) : (
        <span
          aria-hidden="true"
          className="relative inline-flex h-2 w-2 shrink-0 items-center justify-center"
        >
          {(shouldPulse || (variant === "critical" && pulse !== false)) && (
            <span
              className={cn(
                "absolute inline-flex h-full w-full rounded-full opacity-60",
                variant === "critical"
                  ? "bg-cobalt/55 motion-safe:animate-ping"
                  : "bg-emerald-live/60 motion-safe:animate-ping"
              )}
            />
          )}
          <span
            className={cn(
              "relative inline-flex h-2 w-2 rounded-full",
              variant === "offline"
                ? "bg-slate-400"
                : variant === "critical"
                  ? "bg-cobalt"
                  : "bg-emerald-live"
            )}
          />
        </span>
      )}

      <span>{resolvedLabel}</span>
    </span>
  );
}
