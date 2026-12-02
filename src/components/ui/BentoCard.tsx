import React from "react";
import { cn } from "@/lib/utils";

export type BentoCardPadding = "none" | "sm" | "md" | "lg";
export type BentoCardGlow = "none" | "cobalt" | "cyan" | "emerald";
export type BentoCardElement = "section" | "article" | "div";

export interface BentoCardProps {
  children: React.ReactNode;
  className?: string;
  padding?: BentoCardPadding;
  interactive?: boolean;
  glow?: BentoCardGlow;
  header?: React.ReactNode;
  onClick?: () => void;
  as?: BentoCardElement;
}

const PADDING_CLASSES: Record<BentoCardPadding, string> = {
  none: "",
  sm: "p-4",
  md: "p-5 md:p-6",
  lg: "p-6 md:p-7",
};

const GLOW_SURFACE_CLASSES: Record<BentoCardGlow, string> = {
  none: "",
  cobalt:
    "border-cobalt/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_20px_50px_-12px_rgba(0,102,255,0.16),0_4px_12px_-2px_rgba(15,23,42,0.04)]",
  cyan:
    "border-cyan-electric/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_20px_50px_-12px_rgba(0,194,255,0.16),0_4px_12px_-2px_rgba(15,23,42,0.04)]",
  emerald:
    "border-emerald-live/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.98),0_20px_50px_-12px_rgba(16,185,129,0.14),0_4px_12px_-2px_rgba(15,23,42,0.04)]",
};

const GLOW_ORB_CLASSES: Record<Exclude<BentoCardGlow, "none">, string> = {
  cobalt: "bg-radial-cobalt",
  cyan: "bg-radial-cyan",
  emerald: "bg-radial-emerald",
};

/**
 * 2.5D White Frosted Bento card container with optional ambient corner glow and header slot.
 */
export function BentoCard({
  children,
  className,
  padding = "md",
  interactive,
  glow = "none",
  header,
  onClick,
  as = "div",
}: BentoCardProps) {
  const Component = as;
  const isInteractive = interactive ?? Boolean(onClick);
  const isClickable = Boolean(onClick);

  const handleKeyDown = isClickable
    ? (event: React.KeyboardEvent<HTMLElement>) => {
        if (
          event.target === event.currentTarget &&
          (event.key === "Enter" || event.key === " ")
        ) {
          event.preventDefault();
          onClick?.();
        }
      }
    : undefined;

  return (
    <Component
      onClick={onClick}
      onKeyDown={handleKeyDown}
      role={isClickable ? "button" : undefined}
      tabIndex={isClickable ? 0 : undefined}
      className={cn(
        "bento-card relative min-w-0 overflow-hidden",
        isInteractive && "bento-card-interactive",
        isClickable &&
          "min-h-[44px] cursor-pointer text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
        GLOW_SURFACE_CLASSES[glow],
        className
      )}
    >
      {glow !== "none" && (
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute -top-16 -end-16 h-44 w-44 rounded-full opacity-75 blur-2xl",
            GLOW_ORB_CLASSES[glow]
          )}
        />
      )}

      {padding === "none" ? (
        <div className="relative z-10 min-w-0">
          {header && (
            <div className="border-b border-ice-border/80 px-5 pt-5 pb-3.5 md:px-6 md:pt-5">
              {header}
            </div>
          )}
          {children}
        </div>
      ) : (
        <div className={cn("relative z-10 min-w-0", PADDING_CLASSES[padding])}>
          {header && <div className="mb-4">{header}</div>}
          {children}
        </div>
      )}
    </Component>
  );
}
