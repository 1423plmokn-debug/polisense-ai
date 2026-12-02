"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { MotionConfig } from "framer-motion";
import { Bell, Languages, Search } from "lucide-react";
import { StatusPill } from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import { cn } from "@/lib/utils";
import { BrandMark } from "./BrandMark";
import { LiveAlertsDrawer } from "./LiveAlertsDrawer";
import {
  DesktopNavLinks,
  DesktopNavLinksFallback,
  MobileNavLinks,
  MobileNavLinksFallback,
  RouteChangeObserver,
} from "./NavItems";
import { QuickSearchDrawer } from "./QuickSearchDrawer";
import { RoleSelectorMenu } from "./RoleSelectorMenu";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { locale, toggleLocale, t } = useLocale();
  const [searchOpen, setSearchOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [liveAlertCount, setLiveAlertCount] = useState<number | null>(null);

  const closeTransientMenus = useCallback(() => {
    setRoleMenuOpen(false);
  }, []);

  const closeAllTransientUi = useCallback(() => {
    setSearchOpen(false);
    setAlertsOpen(false);
    setRoleMenuOpen(false);
  }, []);

  const openSearch = useCallback(() => {
    setAlertsOpen(false);
    setRoleMenuOpen(false);
    setSearchOpen(true);
  }, []);

  const openAlerts = useCallback(() => {
    setSearchOpen(false);
    setRoleMenuOpen(false);
    setAlertsOpen(true);
  }, []);

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
  }, []);

  const closeAlerts = useCallback(() => {
    setAlertsOpen(false);
  }, []);

  const handleRoleMenuOpenChange = useCallback((next: boolean) => {
    if (next) {
      setSearchOpen(false);
      setAlertsOpen(false);
    }
    setRoleMenuOpen(next);
  }, []);

  // Optional Cmd/Ctrl+K shortcut to open Quick District Search.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [openSearch]);

  const toggleLocaleAriaLabel =
    locale === "ar" ? t.header.switchToEn : t.header.switchToAr;

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh w-full flex-col overflow-x-clip">
        <Suspense fallback={null}>
          <RouteChangeObserver onRouteChange={closeAllTransientUi} />
        </Suspense>

        <header className="sticky top-0 z-40 w-full">
          <div className="mx-auto w-full max-w-[1440px] px-3 py-3 md:px-4 md:py-4 xl:px-6 xl:py-5">
            <div
              className={cn(
                "bento-card frosted-nav flex items-center justify-between gap-2 rounded-full px-2.5 py-1.5 md:hidden",
                "bg-white/88 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_16px_40px_-12px_rgba(0,102,255,0.12)]"
              )}
            >
              <BrandMark compact onNavigate={closeAllTransientUi} />

              <div className="flex shrink-0 items-center gap-1.5">
                <StatusPill
                  variant="live"
                  label={locale === "ar" ? "مباشر" : "Live"}
                  className="shrink-0"
                />

                <button
                  type="button"
                  onClick={toggleLocale}
                  aria-label={toggleLocaleAriaLabel}
                  className={cn(
                    "inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full",
                    "border border-ice-border bg-white/90 px-2.5 text-xs font-bold text-slate-ink",
                    "shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_10px_-4px_rgba(0,102,255,0.12)]",
                    "transition-colors hover:border-cobalt/30 hover:text-cobalt focus-visible:outline-2 focus-visible:outline-cobalt"
                  )}
                >
                  <span className={locale === "ar" ? "font-en" : "font-ar"}>
                    {locale === "ar" ? t.header.enShort : t.header.arShort}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={openSearch}
                  aria-label={t.header.searchButton}
                  className={cn(
                    "inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full",
                    "border border-ice-border bg-white/90 text-slate-ink",
                    "shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_10px_-4px_rgba(0,102,255,0.12)]",
                    "transition-colors hover:border-cobalt/30 hover:text-cobalt focus-visible:outline-2 focus-visible:outline-cobalt"
                  )}
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div
              className={cn(
                "bento-card frosted-nav hidden items-center justify-between gap-2 rounded-full px-2.5 py-1.5 md:flex lg:gap-3 lg:px-3 xl:px-4 xl:py-2",
                "bg-white/88 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_18px_45px_-12px_rgba(0,102,255,0.12)]"
              )}
            >
              <BrandMark onNavigate={closeAllTransientUi} />

              <div className="flex min-w-0 items-center justify-center">
                <Suspense
                  fallback={
                    <DesktopNavLinksFallback onNavigate={closeAllTransientUi} />
                  }
                >
                  <DesktopNavLinks onNavigate={closeAllTransientUi} />
                </Suspense>
              </div>

              <div className="flex shrink-0 items-center gap-1 lg:gap-1.5 xl:gap-2">
                <button
                  type="button"
                  onClick={openSearch}
                  aria-label={t.header.searchButton}
                  title={t.header.searchPlaceholder}
                  className={cn(
                    "inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full",
                    "border border-ice-border bg-white/85 px-2.5 text-xs font-semibold text-slate-muted",
                    "shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-4px_rgba(0,102,255,0.1)]",
                    "transition-all duration-150 hover:border-cobalt/30 hover:bg-white hover:text-cobalt focus-visible:outline-2 focus-visible:outline-cobalt xl:px-3.5"
                  )}
                >
                  <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="hidden whitespace-nowrap xl:inline">
                    {t.header.searchButton}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={toggleLocale}
                  aria-label={toggleLocaleAriaLabel}
                  title={toggleLocaleAriaLabel}
                  className={cn(
                    "inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full",
                    "border border-ice-border bg-white/85 px-2.5 text-xs font-bold text-slate-ink",
                    "shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-4px_rgba(0,102,255,0.1)]",
                    "transition-all duration-150 hover:border-cobalt/30 hover:bg-white focus-visible:outline-2 focus-visible:outline-cobalt xl:px-3"
                  )}
                >
                  <Languages
                    className="hidden h-3.5 w-3.5 shrink-0 text-cobalt xl:inline"
                    aria-hidden="true"
                  />
                  <span className="flex items-center gap-1 whitespace-nowrap">
                    <span
                      className={cn(
                        "xl:hidden",
                        locale === "ar" ? "font-en" : "font-ar"
                      )}
                    >
                      {locale === "ar" ? t.header.enShort : t.header.arShort}
                    </span>
                    <span
                      className={cn(
                        "font-ar hidden xl:inline",
                        locale === "ar"
                          ? "text-cobalt"
                          : "font-medium text-slate-muted"
                      )}
                    >
                      {t.header.arShort}
                    </span>
                    <span
                      aria-hidden="true"
                      className="hidden text-slate-muted/50 xl:inline"
                    >
                      |
                    </span>
                    <span
                      className={cn(
                        "font-en hidden xl:inline",
                        locale === "en"
                          ? "text-cobalt"
                          : "font-medium text-slate-muted"
                      )}
                    >
                      {t.header.enShort}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={openAlerts}
                  aria-label={t.header.alertsTitle}
                  title={t.header.alertsTitle}
                  className={cn(
                    "relative inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-full",
                    "border border-ice-border bg-white/85 text-slate-ink",
                    "shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_4px_12px_-4px_rgba(0,102,255,0.1)]",
                    "transition-all duration-150 hover:border-cobalt/30 hover:bg-white hover:text-cobalt focus-visible:outline-2 focus-visible:outline-cobalt"
                  )}
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  {liveAlertCount !== null && liveAlertCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute end-2.5 top-2.5 h-2 w-2 rounded-full bg-cobalt ring-2 ring-white"
                    />
                  )}
                </button>

                <RoleSelectorMenu
                  open={roleMenuOpen}
                  onOpenChange={handleRoleMenuOpenChange}
                />
              </div>
            </div>
          </div>
        </header>

        {/* Main workspace MUST NOT be wrapped in a blocking Suspense boundary */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 pb-24 pt-1 md:px-4 md:pb-8 xl:px-6">
          {children}
        </main>

        <div className="pb-safe frosted-nav fixed inset-x-3 bottom-3 z-50 rounded-[24px] border border-ice-border bg-white/88 px-1.5 pt-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_20px_48px_-12px_rgba(0,102,255,0.18),0_8px_20px_-4px_rgba(15,23,42,0.08)] md:hidden">
          <Suspense
            fallback={
              <MobileNavLinksFallback onNavigate={closeTransientMenus} />
            }
          >
            <MobileNavLinks onNavigate={closeTransientMenus} />
          </Suspense>
        </div>

        <QuickSearchDrawer open={searchOpen} onClose={closeSearch} />

        <LiveAlertsDrawer
          open={alertsOpen}
          onClose={closeAlerts}
          onLiveCountChange={setLiveAlertCount}
        />
      </div>
    </MotionConfig>
  );
}
