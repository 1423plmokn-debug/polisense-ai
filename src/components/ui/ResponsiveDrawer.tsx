"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  motion,
  useDragControls,
  useReducedMotion,
  type PanInfo,
} from "framer-motion";
import { X } from "lucide-react";
import { useLocale } from "@/context/LocaleContext";
import { cn } from "@/lib/utils";

export type ResponsiveDrawerSize = "md" | "lg";
export type ResponsiveDrawerBreakpoint = "md" | "lg";

export interface ResponsiveDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  headerIcon?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: ResponsiveDrawerSize;
  sheetBreakpoint?: ResponsiveDrawerBreakpoint;
}

const BREAKPOINT_QUERIES: Record<ResponsiveDrawerBreakpoint, string> = {
  md: "(min-width: 768px)",
  lg: "(min-width: 1024px)",
};

function emptySubscribe(): () => void {
  return () => {};
}

function getServerTrueSnapshot(): boolean {
  return true;
}

function getServerFalseSnapshot(): boolean {
  return false;
}

const DESKTOP_SIZE_CLASSES: Record<ResponsiveDrawerSize, string> = {
  md: "md:w-[440px] lg:w-[480px]",
  lg: "md:w-[560px] lg:w-[640px]",
};

/**
 * Responsive 2.5D drawer: logical-end Side Drawer on desktop and swipe-to-dismiss Bottom Sheet on mobile/tablet.
 */
export function ResponsiveDrawer({
  open,
  onClose,
  title,
  subtitle,
  headerIcon,
  children,
  footer,
  size = "md",
  sheetBreakpoint = "md",
}: ResponsiveDrawerProps) {
  const { dir, t } = useLocale();
  const titleId = useId();
  const subtitleId = useId();
  const reducedMotion = useReducedMotion();
  const dragControls = useDragControls();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  const mediaQueryStr = BREAKPOINT_QUERIES[sheetBreakpoint];

  const subscribeMedia = useCallback(
    (callback: () => void) => {
      if (typeof window === "undefined") {
        return () => {};
      }
      const mq = window.matchMedia(mediaQueryStr);
      mq.addEventListener("change", callback);
      return () => {
        mq.removeEventListener("change", callback);
      };
    },
    [mediaQueryStr]
  );

  const getMediaSnapshot = useCallback(
    () =>
      typeof window === "undefined"
        ? true
        : window.matchMedia(mediaQueryStr).matches,
    [mediaQueryStr]
  );

  const isClient = useSyncExternalStore(
    emptySubscribe,
    getServerTrueSnapshot,
    getServerFalseSnapshot
  );
  const isDesktop = useSyncExternalStore(
    subscribeMedia,
    getMediaSnapshot,
    getServerTrueSnapshot
  );

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousActive =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const rafId = window.requestAnimationFrame(() => {
      panelRef.current?.focus({ preventScroll: true });
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousActive?.focus?.({ preventScroll: true });
    };
  }, [open]);

  const handleMobileDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (!isDesktop && (info.offset.y > 90 || info.velocity.y > 450)) {
      onCloseRef.current();
    }
  };

  if (!isClient) {
    return null;
  }

  const desktopSlideX = dir === "rtl" ? "-100%" : "100%";
  const springTransition = reducedMotion
    ? { duration: 0.01 }
    : { type: "spring" as const, damping: 32, stiffness: 360, mass: 0.85 };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="responsive-drawer-backdrop"
          aria-hidden="true"
          onClick={() => onCloseRef.current()}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={reducedMotion ? { duration: 0.01 } : { duration: 0.2 }}
          className="fixed inset-0 z-50 bg-slate-900/25 backdrop-blur-sm"
        />
      )}

      {open && (
        <motion.div
          key={isDesktop ? "responsive-drawer-desktop" : "responsive-drawer-mobile"}
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={subtitle ? subtitleId : undefined}
          tabIndex={-1}
          initial={isDesktop ? { x: desktopSlideX } : { y: "100%" }}
          animate={isDesktop ? { x: 0 } : { y: 0 }}
          exit={isDesktop ? { x: desktopSlideX } : { y: "100%" }}
          transition={springTransition}
          drag={isDesktop ? false : "y"}
          dragControls={dragControls}
          dragListener={false}
          dragConstraints={isDesktop ? undefined : { top: 0 }}
          dragElastic={isDesktop ? undefined : { top: 0, bottom: 0.45 }}
          dragSnapToOrigin={!isDesktop}
          onDragEnd={isDesktop ? undefined : handleMobileDragEnd}
          className={cn(
            "fixed z-50 flex flex-col overflow-hidden border border-ice-border bg-white/95 text-start shadow-[0_24px_64px_-12px_rgba(0,102,255,0.2),0_8px_24px_-4px_rgba(15,23,42,0.08)] backdrop-blur-2xl outline-none",
            isDesktop
              ? cn(
                  "inset-y-0 end-0 w-full max-w-[92vw] rounded-s-[26px] rounded-e-none border-e-0",
                  DESKTOP_SIZE_CLASSES[size]
                )
              : "inset-x-0 bottom-0 max-h-[82dvh] rounded-t-3xl border-b-0 shadow-2xl"
          )}
        >
          {!isDesktop && (
            <div
              onPointerDown={(event) => dragControls.start(event)}
              className="flex cursor-grab touch-none items-center justify-center pt-3 pb-1.5 active:cursor-grabbing"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-11 rounded-full bg-slate-300/80"
              />
            </div>
          )}

          <div
            onPointerDown={(event) => {
              if (!isDesktop) {
                dragControls.start(event);
              }
            }}
            className={cn(
              "flex items-start justify-between gap-3 border-b border-ice-border/80 px-5 pb-4 md:px-6 md:pt-5",
              isDesktop ? "pt-5" : "touch-none pt-2"
            )}
          >
            <div className="flex min-w-0 flex-1 items-start gap-3">
              {headerIcon && (
                <div className="shrink-0 pt-0.5">{headerIcon}</div>
              )}
              <div className="min-w-0 flex-1">
                <h2
                  id={titleId}
                  className="text-base leading-snug font-bold tracking-tight text-slate-ink md:text-lg"
                >
                  {title}
                </h2>
                {subtitle && (
                  <p
                    id={subtitleId}
                    className="mt-1 text-xs leading-relaxed text-slate-muted md:text-sm"
                  >
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onCloseRef.current()}
              onPointerDown={(event) => event.stopPropagation()}
              aria-label={t.states.close}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-ice-border bg-white/90 text-slate-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] transition-colors hover:border-cobalt/30 hover:bg-sky-50/90 hover:text-cobalt focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt active:scale-95"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div
            className={cn(
              "min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 md:px-6 md:py-5",
              !footer && !isDesktop && "pb-safe"
            )}
          >
            {children}
          </div>

          {footer && (
            <div
              className={cn(
                "shrink-0 border-t border-ice-border/80 bg-sky-50/40 px-5 py-4 md:px-6",
                !isDesktop && "pb-safe"
              )}
            >
              {footer}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
