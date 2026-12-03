"use client";

import React from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type ElectricButtonVariant = "primary" | "secondary" | "ghost";
export type ElectricButtonSize = "sm" | "md" | "lg";

export interface ElectricButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ElectricButtonVariant;
  size?: ElectricButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
  iconEnd?: React.ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ElectricButtonVariant, string> = {
  primary: "btn-electric border border-white/25 font-semibold text-white",
  secondary:
    "bg-white/90 text-slate-ink border border-ice-border font-semibold backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_8px_20px_-6px_rgba(0,102,255,0.12)] hover:bg-sky-50/90 hover:border-cobalt/30 hover:text-cobalt active:scale-[0.975] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
  ghost:
    "bg-transparent text-slate-700 border border-transparent font-medium hover:bg-sky-50/80 hover:text-cobalt hover:border-ice-border/80 active:scale-[0.975] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
};

const SIZE_CLASSES: Record<ElectricButtonSize, string> = {
  sm: "min-h-[44px] min-w-[44px] gap-1.5 rounded-full px-3.5 py-2 text-xs",
  md: "min-h-[44px] min-w-[44px] gap-2 rounded-full px-5 py-2.5 text-sm",
  lg: "min-h-[48px] min-w-[48px] gap-2.5 rounded-full px-6 py-3 text-base",
};

/**
 * Tactile 2.5D action button with >=44px touch targets, loading spinner, and RTL-safe icon slots.
 */
export function ElectricButton({
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  iconEnd,
  fullWidth = false,
  disabled,
  type = "button",
  className,
  children,
  ...props
}: ElectricButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex shrink-0 touch-manipulation cursor-pointer items-center justify-center whitespace-nowrap transition-all duration-150 select-none disabled:cursor-not-allowed disabled:opacity-55",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && "w-full",
        className
      )}
      {...props}
    >
      {loading ? (
        <LoaderCircle
          className="h-4 w-4 shrink-0 motion-safe:animate-spin"
          aria-hidden="true"
        />
      ) : (
        icon && (
          <span
            aria-hidden="true"
            className="inline-flex shrink-0 items-center justify-center"
          >
            {icon}
          </span>
        )
      )}

      {children !== undefined && children !== null && (
        <span className="truncate">{children}</span>
      )}

      {iconEnd && (
        <span
          aria-hidden="true"
          className="inline-flex shrink-0 items-center justify-center"
        >
          {iconEnd}
        </span>
      )}
    </button>
  );
}
