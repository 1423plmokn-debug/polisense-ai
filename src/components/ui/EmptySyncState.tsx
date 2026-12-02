"use client";

import React from "react";
import { Radio, RefreshCw } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { cn } from "@/lib/utils";
import { ElectricButton } from "./ElectricButton";
import { IconOrb } from "./IconOrb";
import { StatusPill } from "./StatusPill";

export interface EmptySyncStateProps {
  title?: string;
  description?: string;
  endpoint?: string;
  errorMessage?: string;
  onRetry?: () => void;
  retrying?: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * Zero-mock-data empty/offline telemetry state awaiting live FastAPI synchronization.
 */
export function EmptySyncState({
  title,
  description,
  endpoint,
  errorMessage,
  onRetry,
  retrying = false,
  compact = false,
  className,
}: EmptySyncStateProps) {
  const { t } = useLocale();

  const resolvedTitle = title ?? t.states.awaitingSyncTitle;
  const resolvedDescription = description ?? t.states.awaitingSyncDescription;

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col items-center justify-center rounded-[20px] border border-ice-border/90 bg-gradient-to-b from-white/90 to-sky-50/45 text-center backdrop-blur-xl",
        compact ? "gap-3 px-4 py-5" : "gap-4 px-6 py-8 md:px-8 md:py-10",
        className
      )}
    >
      <div className="relative flex items-center justify-center">
        <span
          aria-hidden="true"
          className="bg-radial-cobalt pointer-events-none absolute -inset-3 rounded-full opacity-80 blur-md motion-safe:animate-pulse"
        />
        <IconOrb
          variant="cobalt"
          size={compact ? "md" : "lg"}
          icon={
            <Radio
              className={compact ? "h-5 w-5" : "h-6 w-6"}
              aria-hidden="true"
            />
          }
          className="relative ring-2 ring-cobalt/10"
        />
      </div>

      <StatusPill variant="offline" />

      <div className="flex max-w-md min-w-0 flex-col items-center gap-1.5">
        <h3
          className={cn(
            "font-semibold tracking-tight text-slate-ink",
            compact ? "text-sm" : "text-base md:text-lg"
          )}
        >
          {resolvedTitle}
        </h3>
        <p
          className={cn(
            "leading-relaxed text-slate-muted",
            compact ? "text-xs" : "text-xs md:text-sm"
          )}
        >
          {resolvedDescription}
        </p>
      </div>

      {endpoint && (
        <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full border border-ice-border bg-white/90 px-3.5 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.92)]">
          <span className="text-[11px] font-medium text-slate-muted">
            {t.states.endpointLabel}:
          </span>
          <code
            dir="ltr"
            className="font-mono text-xs font-medium break-all text-cobalt"
          >
            {endpoint}
          </code>
        </div>
      )}

      {errorMessage && (
        <p className="max-w-md rounded-2xl border border-ice-border bg-sky-50/70 px-3.5 py-2 text-xs leading-relaxed break-words text-slate-600">
          {errorMessage}
        </p>
      )}

      {onRetry && (
        <div className="pt-1">
          <ElectricButton
            variant="primary"
            size={compact ? "sm" : "md"}
            loading={retrying}
            onClick={onRetry}
            icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
          >
            {t.states.retryConnection}
          </ElectricButton>
        </div>
      )}
    </div>
  );
}
