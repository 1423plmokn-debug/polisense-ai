"use client";

import Link from "next/link";
import { Zap } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  onNavigate?: () => void;
  compact?: boolean;
  className?: string;
}

export function BrandMark({
  onNavigate,
  compact = false,
  className,
}: BrandMarkProps) {
  const { t } = useLocale();

  return (
    <Link
      href="/overview"
      onNavigate={onNavigate}
      aria-label={`${t.brand.name} — ${t.nav.overview}`}
      className={cn(
        "group inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center gap-2 rounded-full ps-1 pe-1.5 transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt md:gap-2.5 md:pe-2",
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center rounded-full",
          "bg-gradient-to-br from-[#0066FF] via-[#008BFF] to-[#00C2FF] text-white",
          "shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.55),0_8px_20px_-4px_rgba(0,102,255,0.45)]",
          "transition-transform duration-200 group-hover:scale-[1.04] group-active:scale-95",
          compact ? "h-8 w-8 md:h-9 md:w-9" : "h-9 w-9 xl:h-10 xl:w-10"
        )}
      >
        <span className="pointer-events-none absolute inset-x-1.5 top-0.5 h-2 rounded-full bg-white/30 blur-[1px]" />
        <Zap
          className={cn(
            "relative z-10 fill-current",
            compact ? "h-4 w-4" : "h-4 w-4 xl:h-[18px] xl:w-[18px]"
          )}
          strokeWidth={2.2}
        />
      </span>

      <span className="font-en flex items-center leading-none whitespace-nowrap">
        <span
          className={cn(
            "font-extrabold tracking-tight text-slate-ink",
            compact ? "text-[13px] md:text-sm" : "text-sm xl:text-[15px]"
          )}
        >
          Polisense
          <span className="bg-gradient-to-br from-[#0066FF] to-[#00C2FF] bg-clip-text text-transparent">
            .AI
          </span>
        </span>
      </span>
    </Link>
  );
}
