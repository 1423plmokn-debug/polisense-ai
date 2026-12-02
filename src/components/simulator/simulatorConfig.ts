import type { Dictionary } from "@/dictionaries/types";
import type {
  BudgetCurrency,
  InterventionType,
  Locale,
  OptimizationStrategy,
  SimulationMode,
} from "@/types/polisense";

/** Official reference exchange rate used across simulator USD/IQD conversions. */
export const IQD_PER_USD = 1310;

export const DEFAULT_BUDGET_USD = 50_000_000;
export const SLIDER_MIN_USD = 10_000;
export const SLIDER_MAX_USD = 500_000_000;
export const SLIDER_STEPS = 1000;

const LOG_MIN_USD = Math.log10(SLIDER_MIN_USD);
const LOG_MAX_USD = Math.log10(SLIDER_MAX_USD);

/**
 * Converts a user-entered monetary amount from the active currency into USD.
 */
export function toUsd(amount: number, currency: BudgetCurrency): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    return 0;
  }
  return currency === "IQD" ? amount / IQD_PER_USD : amount;
}

/**
 * Converts a USD monetary amount into the requested display currency.
 */
export function fromUsd(usdAmount: number, currency: BudgetCurrency): number {
  if (!Number.isFinite(usdAmount)) {
    return 0;
  }
  return currency === "IQD" ? Math.round(usdAmount * IQD_PER_USD) : usdAmount;
}

/**
 * Formats a standard numeric value in the active locale.
 */
export function formatNumber(
  value: number,
  locale: Locale,
  maxDecimals = 1
): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat(locale === "ar" ? "ar-IQ" : "en-US", {
    maximumFractionDigits: maxDecimals,
  }).format(safeValue);
}

/**
 * Formats a numeric value using compact notation (e.g. 50K, 5M, 1.3B).
 */
export function formatCompactNumber(
  value: number,
  locale: Locale,
  maxDecimals = 1
): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat(locale === "ar" ? "ar-IQ" : "en-US", {
    notation: "compact",
    maximumFractionDigits: maxDecimals,
  }).format(safeValue);
}

export interface FormatCurrencyOptions {
  compact?: boolean;
  maxDecimals?: number;
  alreadyConverted?: boolean;
}

/**
 * Formats a monetary value (stored in USD by default) in the active currency (USD or IQD).
 */
export function formatCurrencyAmount(
  amountUsd: number,
  currency: BudgetCurrency,
  locale: Locale,
  options: FormatCurrencyOptions = {}
): string {
  const { compact = false, maxDecimals, alreadyConverted = false } = options;
  const targetAmount = alreadyConverted
    ? Number.isFinite(amountUsd)
      ? amountUsd
      : 0
    : fromUsd(amountUsd, currency);

  const resolvedMaxDecimals =
    maxDecimals ??
    (compact
      ? 1
      : currency === "USD" && targetAmount > 0 && targetAmount < 100
        ? 2
        : 0);

  return new Intl.NumberFormat(locale === "ar" ? "ar-IQ" : "en-US", {
    style: "currency",
    currency,
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: resolvedMaxDecimals,
  }).format(targetAmount);
}

/**
 * Maps a USD amount onto the 0..1000 logarithmic slider scale ($10K to $500M).
 */
export function usdToLogSlider(usdAmount: number): number {
  if (!Number.isFinite(usdAmount) || usdAmount <= SLIDER_MIN_USD) {
    return 0;
  }
  if (usdAmount >= SLIDER_MAX_USD) {
    return SLIDER_STEPS;
  }
  const ratio =
    (Math.log10(usdAmount) - LOG_MIN_USD) / (LOG_MAX_USD - LOG_MIN_USD);
  return Math.max(0, Math.min(SLIDER_STEPS, Math.round(ratio * SLIDER_STEPS)));
}

/**
 * Converts a 0..1000 logarithmic slider position back to a clean USD figure.
 */
export function logSliderToUsd(sliderValue: number): number {
  const clamped = Math.max(0, Math.min(SLIDER_STEPS, sliderValue));
  if (clamped === 0) {
    return SLIDER_MIN_USD;
  }
  if (clamped === SLIDER_STEPS) {
    return SLIDER_MAX_USD;
  }

  const raw = Math.pow(
    10,
    LOG_MIN_USD + (clamped / SLIDER_STEPS) * (LOG_MAX_USD - LOG_MIN_USD)
  );

  let stepSize = 1_000_000;
  if (raw < 100_000) {
    stepSize = 1_000;
  } else if (raw < 1_000_000) {
    stepSize = 10_000;
  } else if (raw < 10_000_000) {
    stepSize = 100_000;
  } else if (raw < 100_000_000) {
    stepSize = 500_000;
  }

  const rounded = Math.round(raw / stepSize) * stepSize;
  return Math.max(SLIDER_MIN_USD, Math.min(SLIDER_MAX_USD, rounded));
}

export interface QuickScalePreset {
  id: "local" | "directorate" | "federal";
  budgetUsd: number;
  tierLabel: Record<Locale, string>;
  dictKey: "presetLocal" | "presetDirectorate" | "presetFederal";
}

export const QUICK_SCALE_PRESETS: readonly QuickScalePreset[] = [
  {
    id: "local",
    budgetUsd: 50_000,
    tierLabel: { en: "Local", ar: "محلي" },
    dictKey: "presetLocal",
  },
  {
    id: "directorate",
    budgetUsd: 5_000_000,
    tierLabel: { en: "Directorate", ar: "مديرية" },
    dictKey: "presetDirectorate",
  },
  {
    id: "federal",
    budgetUsd: 100_000_000,
    tierLabel: { en: "Federal", ar: "اتحادي" },
    dictKey: "presetFederal",
  },
] as const;

export function formatPresetLabel(
  preset: QuickScalePreset,
  currency: BudgetCurrency,
  locale: Locale,
  t: Dictionary
): string {
  if (currency === "USD") {
    return t.routes.simulator[preset.dictKey];
  }
  const compactAmount = formatCurrencyAmount(
    preset.budgetUsd,
    "IQD",
    locale,
    { compact: true }
  );
  return `${compactAmount} ${preset.tierLabel[locale]}`;
}

export interface InterventionScaleDefinition {
  type: InterventionType;
  minUsd: number;
  maxUsd: number | null;
  orbVariant: "cobalt" | "cyan" | "emerald" | "slate";
  labelKey:
    | "scaleLocalRehab"
    | "scaleSolarMicrogrid"
    | "scaleHybridBess"
    | "scaleSubstation";
  rangeKey:
    | "scaleLocalRehabRange"
    | "scaleSolarMicrogridRange"
    | "scaleHybridBessRange"
    | "scaleSubstationRange";
  descKey:
    | "scaleLocalRehabDesc"
    | "scaleSolarMicrogridDesc"
    | "scaleHybridBessDesc"
    | "scaleSubstationDesc";
}

export const INTERVENTION_SCALES: readonly InterventionScaleDefinition[] = [
  {
    type: "grid_rehab",
    minUsd: 15_000,
    maxUsd: 80_000,
    orbVariant: "cyan",
    labelKey: "scaleLocalRehab",
    rangeKey: "scaleLocalRehabRange",
    descKey: "scaleLocalRehabDesc",
  },
  {
    type: "solar_microgrid",
    minUsd: 150_000,
    maxUsd: 1_000_000,
    orbVariant: "emerald",
    labelKey: "scaleSolarMicrogrid",
    rangeKey: "scaleSolarMicrogridRange",
    descKey: "scaleSolarMicrogridDesc",
  },
  {
    type: "hybrid_bess",
    minUsd: 1_000_000,
    maxUsd: 10_000_000,
    orbVariant: "cobalt",
    labelKey: "scaleHybridBess",
    rangeKey: "scaleHybridBessRange",
    descKey: "scaleHybridBessDesc",
  },
  {
    type: "new_substation",
    minUsd: 10_000_000,
    maxUsd: null,
    orbVariant: "slate",
    labelKey: "scaleSubstation",
    rangeKey: "scaleSubstationRange",
    descKey: "scaleSubstationDesc",
  },
] as const;

export function getInterventionScaleMeta(
  type: InterventionType
): InterventionScaleDefinition {
  return (
    INTERVENTION_SCALES.find((item) => item.type === type) ??
    INTERVENTION_SCALES[0]
  );
}

export function formatInterventionLabel(
  type: InterventionType,
  t: Dictionary
): string {
  const meta = getInterventionScaleMeta(type);
  return t.routes.simulator[meta.labelKey];
}

export function formatInterventionRange(
  scale: InterventionScaleDefinition,
  currency: BudgetCurrency,
  locale: Locale,
  t: Dictionary
): string {
  if (currency === "USD") {
    return t.routes.simulator[scale.rangeKey];
  }
  const minFormatted = formatCurrencyAmount(scale.minUsd, "IQD", locale, {
    compact: true,
  });
  if (scale.maxUsd === null) {
    return locale === "ar" ? `${minFormatted} فأكثر` : `${minFormatted}+`;
  }
  const maxFormatted = formatCurrencyAmount(scale.maxUsd, "IQD", locale, {
    compact: true,
  });
  return `${minFormatted} – ${maxFormatted}`;
}

export function formatStrategyLabel(
  strategy: OptimizationStrategy,
  t: Dictionary
): string {
  switch (strategy) {
    case "max_population":
      return t.routes.simulator.maxPopulation;
    case "fastest_relief":
      return t.routes.simulator.fastestRelief;
    case "clean_solar":
      return t.routes.simulator.cleanSolar;
  }
}

export function formatSimulationModeLabel(
  mode: SimulationMode,
  t: Dictionary
): string {
  return mode === "resolve_deficit"
    ? t.routes.simulator.resolveDeficitMode
    : t.routes.simulator.fixedBudgetMode;
}
