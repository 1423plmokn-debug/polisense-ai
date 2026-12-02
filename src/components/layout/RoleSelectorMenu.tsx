"use client";

import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { Check, ChevronDown } from "lucide-react";
import { IconOrb } from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import { cn } from "@/lib/utils";
import { ROLE_OPTIONS, useUserRole } from "./navConfig";

interface RoleSelectorMenuProps {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  className?: string;
}

export function RoleSelectorMenu({
  open,
  onOpenChange,
  className,
}: RoleSelectorMenuProps) {
  const { t } = useLocale();
  const { role, setRole } = useUserRole();
  const menuId = useId();
  const triggerId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const onOpenChangeRef = useRef(onOpenChange);

  useEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  }, [onOpenChange]);

  const activeOption =
    ROLE_OPTIONS.find((item) => item.id === role) ?? ROLE_OPTIONS[0];
  const ActiveIcon = activeOption.icon;
  const activeLabel = activeOption.getLabel(t);

  // Reset transient menu if Next.js Activity hides this subtree.
  useLayoutEffect(() => {
    return () => {
      onOpenChangeRef.current(false);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        containerRef.current &&
        target instanceof Node &&
        !containerRef.current.contains(target)
      ) {
        onOpenChange(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onOpenChange(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={containerRef} className={cn("relative shrink-0", className)}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`${t.header.roleLabel}: ${activeLabel}`}
        title={`${t.header.roleLabel}: ${activeLabel}`}
        onClick={() => onOpenChange(!open)}
        className={cn(
          "inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full",
          "border border-ice-border bg-white/85 px-2.5 text-xs font-semibold text-slate-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-4px_rgba(0,102,255,0.12)]",
          "transition-all duration-150 hover:border-cobalt/30 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
          "xl:px-3"
        )}
      >
        <span
          className={cn(
            "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
            role === "ministry"
              ? "bg-sky-50 text-cobalt"
              : role === "directorate"
                ? "bg-cyan-50 text-sky-600"
                : "bg-slate-100 text-slate-600"
          )}
        >
          <ActiveIcon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>

        <span className="hidden max-w-[148px] truncate xl:inline">
          {activeLabel}
        </span>

        <ChevronDown
          aria-hidden="true"
          className={cn(
            "hidden h-3.5 w-3.5 shrink-0 text-slate-muted transition-transform duration-150 xl:inline",
            open && "rotate-180 text-cobalt"
          )}
        />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-labelledby={triggerId}
          className={cn(
            "bento-card absolute end-0 top-full z-50 mt-2.5 w-64 origin-top-end rounded-[22px] p-2",
            "bg-white/95 shadow-[0_24px_48px_-12px_rgba(0,102,255,0.18),0_8px_18px_-4px_rgba(15,23,42,0.08)]"
          )}
        >
          <div className="px-3 pb-1.5 pt-1 text-[11px] font-semibold tracking-wide text-slate-muted uppercase">
            {t.header.roleLabel}
          </div>

          <div className="flex flex-col gap-1">
            {ROLE_OPTIONS.map((option) => {
              const OptionIcon = option.icon;
              const isSelected = option.id === role;
              const optionLabel = option.getLabel(t);

              return (
                <button
                  key={option.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => {
                    setRole(option.id);
                    onOpenChange(false);
                  }}
                  className={cn(
                    "flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2.5 rounded-2xl px-2.5 py-2 text-start text-xs font-semibold transition-colors",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
                    isSelected
                      ? "border border-cobalt/25 bg-sky-50/90 text-cobalt"
                      : "border border-transparent text-slate-ink hover:bg-sky-50/55"
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <IconOrb
                      icon={<OptionIcon className="h-3.5 w-3.5" />}
                      variant={isSelected ? "cobalt" : option.orbVariant}
                      size="sm"
                      className="h-8 w-8 md:h-8 md:w-8"
                    />
                    <span className="truncate">{optionLabel}</span>
                  </span>

                  {isSelected && (
                    <Check
                      className="h-4 w-4 shrink-0 text-cobalt"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
