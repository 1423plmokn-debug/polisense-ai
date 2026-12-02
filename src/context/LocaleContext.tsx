"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { ar } from "@/dictionaries/ar";
import { en } from "@/dictionaries/en";
import type { Dictionary, Direction, Locale } from "@/dictionaries/types";

export const LOCALE_STORAGE_KEY = "polisense_locale";
const DEFAULT_LOCALE: Locale = "en";

const DICTIONARIES: Record<Locale, Dictionary> = {
  en,
  ar,
};

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

type Listener = () => void;
const listeners = new Set<Listener>();
let fallbackLocale: Locale = DEFAULT_LOCALE;
let storageFailed = false;

function isValidLocale(value: string | null): value is Locale {
  return value === "en" || value === "ar";
}

function getDirection(locale: Locale): Direction {
  return locale === "ar" ? "rtl" : "ltr";
}

function applyDocumentLocale(locale: Locale): void {
  if (typeof document === "undefined") {
    return;
  }
  const root = document.documentElement;
  const dir = getDirection(locale);
  if (root.dir !== dir) {
    root.dir = dir;
  }
  if (root.lang !== locale) {
    root.lang = locale;
  }
}

function getServerSnapshot(): Locale {
  return DEFAULT_LOCALE;
}

function getClientSnapshot(): Locale {
  if (typeof window === "undefined") {
    return DEFAULT_LOCALE;
  }
  try {
    const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isValidLocale(stored)) {
      return stored;
    }
    return storageFailed ? fallbackLocale : DEFAULT_LOCALE;
  } catch {
    return fallbackLocale;
  }
}

function subscribeLocale(listener: Listener): () => void {
  listeners.add(listener);

  if (typeof window === "undefined") {
    return () => {
      listeners.delete(listener);
    };
  }

  const handleStorage = (event: StorageEvent): void => {
    if (event.key === null || event.key === LOCALE_STORAGE_KEY) {
      applyDocumentLocale(getClientSnapshot());
      listener();
    }
  };

  window.addEventListener("storage", handleStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function notifyListeners(): void {
  listeners.forEach((listener) => {
    listener();
  });
}

export interface LocaleContextValue {
  locale: Locale;
  dir: Direction;
  isRtl: boolean;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  t: Dictionary;
}

const LocaleContext = createContext<LocaleContextValue | undefined>(undefined);

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore(
    subscribeLocale,
    getClientSnapshot,
    getServerSnapshot
  );

  useIsomorphicLayoutEffect(() => {
    applyDocumentLocale(locale);
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    fallbackLocale = next;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
        storageFailed = false;
      } catch {
        storageFailed = true;
      }
    }
    applyDocumentLocale(next);
    notifyListeners();
  }, []);

  const toggleLocale = useCallback(() => {
    const current = getClientSnapshot();
    const next: Locale = current === "ar" ? "en" : "ar";
    setLocale(next);
  }, [setLocale]);

  const value = useMemo<LocaleContextValue>(() => {
    const dir = getDirection(locale);
    return {
      locale,
      dir,
      isRtl: locale === "ar",
      setLocale,
      toggleLocale,
      t: DICTIONARIES[locale],
    };
  }, [locale, setLocale, toggleLocale]);

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error("useLocale must be used within a LocaleProvider");
  }
  return context;
}
