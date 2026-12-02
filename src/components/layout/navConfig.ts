"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  Building2,
  ClipboardCheck,
  Database,
  Globe,
  Landmark,
  LayoutDashboard,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import type { Dictionary, Locale } from "@/dictionaries/types";
import type { UserRole } from "@/types/polisense";

export interface NavRouteItem {
  id: "overview" | "simulator" | "directorates" | "reports" | "sources";
  href: string;
  icon: LucideIcon;
  getLabel: (t: Dictionary) => string;
  getCompactLabel: (locale: Locale) => string;
}

export const NAV_ROUTES: readonly NavRouteItem[] = [
  {
    id: "overview",
    href: "/overview",
    icon: LayoutDashboard,
    getLabel: (t) => t.nav.overview,
    getCompactLabel: (locale) => (locale === "ar" ? "القيادة" : "Overview"),
  },
  {
    id: "simulator",
    href: "/simulator",
    icon: SlidersHorizontal,
    getLabel: (t) => t.nav.simulator,
    getCompactLabel: (locale) => (locale === "ar" ? "الميزانية" : "Simulator"),
  },
  {
    id: "directorates",
    href: "/directorates",
    icon: Building2,
    getLabel: (t) => t.nav.directorates,
    getCompactLabel: (locale) => (locale === "ar" ? "المديريات" : "Directorates"),
  },
  {
    id: "reports",
    href: "/report",
    icon: ClipboardCheck,
    getLabel: (t) => t.nav.reports,
    getCompactLabel: (locale) => (locale === "ar" ? "البلاغات" : "Reports"),
  },
  {
    id: "sources",
    href: "/sources",
    icon: Database,
    getLabel: (t) => t.nav.sources,
    getCompactLabel: (locale) => (locale === "ar" ? "المصادر" : "Sources"),
  },
] as const;

export function isRouteActive(pathname: string | null, href: string): boolean {
  if (!pathname) {
    return false;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export interface RoleOption {
  id: UserRole;
  icon: LucideIcon;
  getLabel: (t: Dictionary) => string;
  orbVariant: "slate" | "cobalt" | "cyan";
}

export const ROLE_OPTIONS: readonly RoleOption[] = [
  {
    id: "public",
    icon: Globe,
    getLabel: (t) => t.roles.public,
    orbVariant: "slate",
  },
  {
    id: "ministry",
    icon: Landmark,
    getLabel: (t) => t.roles.ministry,
    orbVariant: "cobalt",
  },
  {
    id: "directorate",
    icon: Building2,
    getLabel: (t) => t.roles.directorate,
    orbVariant: "cyan",
  },
] as const;

const ROLE_STORAGE_KEY = "polisense_role";
const DEFAULT_ROLE: UserRole = "public";

type Listener = () => void;
const roleListeners = new Set<Listener>();
let fallbackRole: UserRole = DEFAULT_ROLE;
let roleStorageFailed = false;

function isValidRole(value: string | null): value is UserRole {
  return value === "public" || value === "ministry" || value === "directorate";
}

function getRoleServerSnapshot(): UserRole {
  return DEFAULT_ROLE;
}

function getRoleClientSnapshot(): UserRole {
  if (typeof window === "undefined") {
    return DEFAULT_ROLE;
  }
  try {
    const stored = window.localStorage.getItem(ROLE_STORAGE_KEY);
    if (isValidRole(stored)) {
      return stored;
    }
    return roleStorageFailed ? fallbackRole : DEFAULT_ROLE;
  } catch {
    return fallbackRole;
  }
}

function subscribeRole(listener: Listener): () => void {
  roleListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      roleListeners.delete(listener);
    };
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === ROLE_STORAGE_KEY) {
      listener();
    }
  };

  window.addEventListener("storage", onStorage);
  return () => {
    roleListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useUserRole(): {
  role: UserRole;
  setRole: (next: UserRole) => void;
} {
  const role = useSyncExternalStore(
    subscribeRole,
    getRoleClientSnapshot,
    getRoleServerSnapshot
  );

  const setRole = useCallback((next: UserRole) => {
    fallbackRole = next;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(ROLE_STORAGE_KEY, next);
        roleStorageFailed = false;
      } catch {
        roleStorageFailed = true;
      }
    }
    roleListeners.forEach((listener) => listener());
  }, []);

  return { role, setRole };
}
