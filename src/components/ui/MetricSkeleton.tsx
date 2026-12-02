import React from "react";
import { cn } from "@/lib/utils";

export type MetricSkeletonVariant = "kpi" | "card" | "row" | "chart";

export interface MetricSkeletonProps {
  variant?: MetricSkeletonVariant;
  count?: number;
  className?: string;
}

const CHART_BAR_HEIGHTS = [
  "h-[38%]",
  "h-[62%]",
  "h-[46%]",
  "h-[84%]",
  "h-[58%]",
  "h-[74%]",
  "h-[42%]",
  "h-[68%]",
] as const;

function SingleSkeleton({
  variant,
  className,
}: {
  variant: MetricSkeletonVariant;
  className?: string;
}) {
  if (variant === "row") {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading"
        className={cn(
          "flex min-w-0 items-center gap-3.5 rounded-[18px] border border-ice-border/80 bg-white/80 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-md",
          className
        )}
      >
        <div
          aria-hidden="true"
          className="skeleton-icy h-10 w-10 shrink-0 rounded-full"
        />
        <div
          aria-hidden="true"
          className="flex min-w-0 flex-1 flex-col gap-2"
        >
          <div className="skeleton-icy h-3.5 w-3/5 max-w-[12rem] rounded-full" />
          <div className="skeleton-icy h-3 w-2/5 max-w-[8rem] rounded-full" />
        </div>
        <div
          aria-hidden="true"
          className="skeleton-icy h-6 w-16 shrink-0 rounded-full"
        />
      </div>
    );
  }

  if (variant === "chart") {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading"
        className={cn("bento-card min-w-0 p-5 md:p-6", className)}
      >
        <div
          aria-hidden="true"
          className="flex items-center justify-between gap-3"
        >
          <div className="flex min-w-0 flex-col gap-2">
            <div className="skeleton-icy h-4 w-44 max-w-full rounded-full" />
            <div className="skeleton-icy h-3 w-28 max-w-full rounded-full" />
          </div>
          <div className="skeleton-icy h-6 w-20 shrink-0 rounded-full" />
        </div>
        <div
          aria-hidden="true"
          className="mt-5 flex h-44 items-end gap-2.5 rounded-2xl border border-ice-border/75 bg-sky-50/40 p-4 md:h-52"
        >
          {CHART_BAR_HEIGHTS.map((heightClass, index) => (
            <div
              key={index}
              className={cn("skeleton-icy flex-1 rounded-t-xl", heightClass)}
            />
          ))}
        </div>
      </div>
    );
  }

  if (variant === "card") {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading"
        className={cn("bento-card min-w-0 p-5 md:p-6", className)}
      >
        <div
          aria-hidden="true"
          className="flex items-center justify-between gap-3"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="skeleton-icy h-10 w-10 shrink-0 rounded-full md:h-11 md:w-11" />
            <div className="flex min-w-0 flex-col gap-2">
              <div className="skeleton-icy h-4 w-36 max-w-full rounded-full" />
              <div className="skeleton-icy h-3 w-24 max-w-full rounded-full" />
            </div>
          </div>
          <div className="skeleton-icy h-6 w-20 shrink-0 rounded-full" />
        </div>
        <div aria-hidden="true" className="mt-5 flex flex-col gap-2.5">
          <div className="skeleton-icy h-3.5 w-full rounded-full" />
          <div className="skeleton-icy h-3.5 w-5/6 rounded-full" />
          <div className="skeleton-icy h-3.5 w-2/3 rounded-full" />
        </div>
        <div
          aria-hidden="true"
          className="mt-5 flex items-center justify-between gap-3"
        >
          <div className="skeleton-icy h-9 w-28 rounded-full" />
          <div className="skeleton-icy h-5 w-16 rounded-full" />
        </div>
      </div>
    );
  }

  // Default "kpi" variant matching 2.5D Frosted Bento KPI cards
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading"
      className={cn("bento-card min-w-0 p-5 md:p-6", className)}
    >
      <div
        aria-hidden="true"
        className="flex items-start justify-between gap-3"
      >
        <div className="flex min-w-0 flex-col gap-2">
          <div className="skeleton-icy h-3.5 w-28 max-w-full rounded-full" />
          <div className="skeleton-icy mt-2 h-8 w-24 rounded-xl" />
        </div>
        <div className="skeleton-icy h-10 w-10 shrink-0 rounded-full md:h-11 md:w-11" />
      </div>
      <div aria-hidden="true" className="mt-4 flex items-center gap-2">
        <div className="skeleton-icy h-5 w-20 rounded-full" />
        <div className="skeleton-icy h-3 w-24 rounded-full" />
      </div>
    </div>
  );
}

/**
 * Icy shimmer skeleton loader preserving 2.5D Frosted Bento card geometry during telemetry sync.
 */
export function MetricSkeleton({
  variant = "kpi",
  count = 1,
  className,
}: MetricSkeletonProps) {
  const safeCount = Math.max(1, count);

  if (safeCount === 1) {
    return <SingleSkeleton variant={variant} className={className} />;
  }

  const items = Array.from({ length: safeCount }, (_, index) => (
    <SingleSkeleton
      key={index}
      variant={variant}
      className={variant === "row" ? undefined : className}
    />
  ));

  if (variant === "row") {
    return (
      <div className={cn("flex min-w-0 flex-col gap-3", className)}>
        {items}
      </div>
    );
  }

  return <>{items}</>;
}
