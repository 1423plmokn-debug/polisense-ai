import React from "react";
import { cn } from "@/lib/utils";

export type IconOrbVariant = "cobalt" | "cyan" | "emerald" | "slate";
export type IconOrbSize = "sm" | "md" | "lg";

export interface IconOrbProps {
  icon: React.ReactNode;
  variant?: IconOrbVariant;
  size?: IconOrbSize;
  className?: string;
}

const VARIANT_CLASSES: Record<IconOrbVariant, string> = {
  cobalt: "icon-orb-cobalt",
  cyan: "icon-orb-cyan",
  emerald: "icon-orb-emerald",
  slate: "icon-orb-slate",
};

const SIZE_CLASSES: Record<IconOrbSize, string> = {
  sm: "h-9 w-9 text-sm",
  md: "h-10 w-10 md:h-11 md:w-11 text-base",
  lg: "h-12 w-12 md:h-14 md:w-14 text-lg",
};

/**
 * Glossy circular 2.5D icon container with specular top highlight and tinted outer glow.
 */
export function IconOrb({
  icon,
  variant = "cobalt",
  size = "md",
  className,
}: IconOrbProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "icon-orb select-none [&>svg]:shrink-0",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
    >
      {icon}
    </span>
  );
}
