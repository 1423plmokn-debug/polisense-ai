"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGroup, motion } from "framer-motion";
import { useLocale } from "@/context/LocaleContext";
import { cn } from "@/lib/utils";
import { isRouteActive, NAV_ROUTES } from "./navConfig";

interface NavLinksProps {
  onNavigate?: () => void;
}

export function DesktopNavLinks({ onNavigate }: NavLinksProps) {
  const pathname = usePathname();
  const { t, locale, dir } = useLocale();

  return (
    <LayoutGroup id={`desktop-nav-${dir}`}>
      <nav
        aria-label={t.header.menuHint}
        className="flex min-w-0 items-center gap-0.5 lg:gap-1"
      >
        {NAV_ROUTES.map((route) => {
          const active = isRouteActive(pathname, route.href);
          const Icon = route.icon;
          const fullLabel = route.getLabel(t);
          const compactLabel = route.getCompactLabel(locale);

          return (
            <Link
              key={route.id}
              href={route.href}
              onNavigate={onNavigate}
              aria-current={active ? "page" : undefined}
              title={fullLabel}
              className={cn(
                "relative inline-flex min-h-[44px] min-w-[44px] shrink-0 touch-manipulation items-center justify-center gap-1.5 rounded-full whitespace-nowrap",
                "px-2 text-[11px] font-semibold transition-colors duration-150 lg:px-3 lg:text-xs xl:px-3.5 xl:text-[13px]",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
                active
                  ? "text-white"
                  : "text-slate-muted hover:bg-sky-50/75 hover:text-slate-ink"
              )}
            >
              {active && (
                <motion.span
                  layoutId="polisense-desktop-nav-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  aria-hidden="true"
                  className="btn-electric absolute inset-0 rounded-full"
                />
              )}

              <Icon
                aria-hidden="true"
                className={cn(
                  "relative z-10 hidden h-3.5 w-3.5 shrink-0 lg:inline-block xl:h-4 xl:w-4",
                  active ? "text-white" : "text-slate-muted"
                )}
              />

              <span className="relative z-10 xl:hidden">{compactLabel}</span>
              <span className="relative z-10 hidden xl:inline">{fullLabel}</span>
            </Link>
          );
        })}
      </nav>
    </LayoutGroup>
  );
}

export function DesktopNavLinksFallback({ onNavigate }: NavLinksProps) {
  const { t, locale } = useLocale();

  return (
    <nav
      aria-label={t.header.menuHint}
      className="flex min-w-0 items-center gap-0.5 lg:gap-1"
    >
      {NAV_ROUTES.map((route) => {
        const Icon = route.icon;
        const fullLabel = route.getLabel(t);
        const compactLabel = route.getCompactLabel(locale);

        return (
          <Link
            key={route.id}
            href={route.href}
            onNavigate={onNavigate}
            className={cn(
              "relative inline-flex min-h-[44px] min-w-[44px] shrink-0 touch-manipulation items-center justify-center gap-1.5 rounded-full whitespace-nowrap",
              "px-2 text-[11px] font-semibold text-slate-muted transition-colors duration-150 hover:bg-sky-50/75 hover:text-slate-ink lg:px-3 lg:text-xs xl:px-3.5 xl:text-[13px]",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
            )}
          >
            <Icon
              aria-hidden="true"
              className="hidden h-3.5 w-3.5 shrink-0 text-slate-muted lg:inline-block xl:h-4 xl:w-4"
            />
            <span className="xl:hidden">{compactLabel}</span>
            <span className="hidden xl:inline">{fullLabel}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function MobileNavLinks({ onNavigate }: NavLinksProps) {
  const pathname = usePathname();
  const { t, locale, dir } = useLocale();

  return (
    <LayoutGroup id={`mobile-nav-${dir}`}>
      <nav
        aria-label={t.header.menuHint}
        className="grid grid-cols-5 items-center gap-1"
      >
        {NAV_ROUTES.map((route) => {
          const active = isRouteActive(pathname, route.href);
          const Icon = route.icon;
          const compactLabel = route.getCompactLabel(locale);
          const fullLabel = route.getLabel(t);

          return (
            <Link
              key={route.id}
              href={route.href}
              onNavigate={onNavigate}
              aria-current={active ? "page" : undefined}
              aria-label={fullLabel}
              className={cn(
                "relative flex min-h-[46px] min-w-[44px] touch-manipulation flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-center transition-colors",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
                active
                  ? "text-white"
                  : "text-slate-muted hover:bg-sky-50/70 hover:text-slate-ink"
              )}
            >
              {active && (
                <motion.span
                  layoutId="polisense-mobile-nav-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  aria-hidden="true"
                  className="btn-electric absolute inset-0 rounded-2xl"
                />
              )}

              <Icon
                aria-hidden="true"
                className={cn(
                  "relative z-10 h-[18px] w-[18px] shrink-0",
                  active ? "text-white" : "text-slate-muted"
                )}
              />
              <span className="relative z-10 max-w-full truncate text-[10px] font-semibold leading-tight">
                {compactLabel}
              </span>
            </Link>
          );
        })}
      </nav>
    </LayoutGroup>
  );
}

export function MobileNavLinksFallback({ onNavigate }: NavLinksProps) {
  const { t, locale } = useLocale();

  return (
    <nav
      aria-label={t.header.menuHint}
      className="grid grid-cols-5 items-center gap-1"
    >
      {NAV_ROUTES.map((route) => {
        const Icon = route.icon;
        const compactLabel = route.getCompactLabel(locale);
        const fullLabel = route.getLabel(t);

        return (
          <Link
            key={route.id}
            href={route.href}
            onNavigate={onNavigate}
            aria-label={fullLabel}
            className="flex min-h-[46px] min-w-[44px] touch-manipulation flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-center text-slate-muted transition-colors hover:bg-sky-50/70 hover:text-slate-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
          >
            <Icon
              aria-hidden="true"
              className="h-[18px] w-[18px] shrink-0 text-slate-muted"
            />
            <span className="max-w-full truncate text-[10px] font-semibold leading-tight">
              {compactLabel}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

export function RouteChangeObserver({
  onRouteChange,
}: {
  onRouteChange: () => void;
}) {
  const pathname = usePathname();
  const previousPathname = useRef<string | null>(pathname);

  useEffect(() => {
    if (previousPathname.current !== pathname) {
      previousPathname.current = pathname;
      onRouteChange();
    }
  }, [pathname, onRouteChange]);

  return null;
}
