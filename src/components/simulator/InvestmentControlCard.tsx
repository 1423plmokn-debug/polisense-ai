"use client";

import React, { useId, useState } from "react";
import {
  Building2,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Coins,
  Compass,
  MapPin,
  Scale,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
  Zap,
} from "lucide-react";
import { BentoCard, ElectricButton, IconOrb } from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import { cn } from "@/lib/utils";
import type {
  BilingualText,
  BudgetCurrency,
  OptimizationStrategy,
  SimulationMode,
} from "@/types/polisense";
import {
  formatCurrencyAmount,
  formatNumber,
  formatPresetLabel,
  fromUsd,
  logSliderToUsd,
  QUICK_SCALE_PRESETS,
  SLIDER_MAX_USD,
  SLIDER_MIN_USD,
  SLIDER_STEPS,
  toUsd,
  usdToLogSlider,
} from "./simulatorConfig";

export interface SimulatorGovernorateOption {
  value: string;
  pcode: string;
  name: BilingualText;
  avgPriority: number | null;
}

export interface SimulatorDistrictOption {
  id: string;
  governorateId: string;
  name: BilingualText;
  priorityScore: number | null;
}

export interface InvestmentControlCardProps {
  currency: BudgetCurrency;
  onCurrencyChange: (next: BudgetCurrency) => void;
  mode: SimulationMode;
  onModeChange: (next: SimulationMode) => void;
  budgetUsd: number;
  onBudgetUsdChange: (nextUsd: number) => void;
  governorateId: string;
  onGovernorateIdChange: (nextGovId: string) => void;
  districtId: string;
  onDistrictIdChange: (nextDistrictId: string) => void;
  strategy: OptimizationStrategy;
  onStrategyChange: (next: OptimizationStrategy) => void;
  fairnessCap: boolean;
  onFairnessCapChange: (next: boolean) => void;
  governorateOptions: SimulatorGovernorateOption[];
  districtOptions: SimulatorDistrictOption[];
  overviewSynced: boolean;
  running: boolean;
  onRunOptimization: () => void;
}

function formatEditableAmount(
  usdAmount: number,
  currency: BudgetCurrency
): string {
  const converted = fromUsd(usdAmount, currency);
  if (currency === "IQD") {
    return String(Math.round(converted));
  }
  if (converted > 0 && converted < 100 && !Number.isInteger(converted)) {
    return converted.toFixed(2);
  }
  return String(Math.round(converted));
}

export function InvestmentControlCard({
  currency,
  onCurrencyChange,
  mode,
  onModeChange,
  budgetUsd,
  onBudgetUsdChange,
  governorateId,
  onGovernorateIdChange,
  districtId,
  onDistrictIdChange,
  strategy,
  onStrategyChange,
  fairnessCap,
  onFairnessCapChange,
  governorateOptions,
  districtOptions,
  overviewSynced,
  running,
  onRunOptimization,
}: InvestmentControlCardProps) {
  const { locale, t } = useLocale();
  const budgetRangeId = useId();
  const budgetInputId = useId();
  const govSelectId = useId();
  const districtControlId = useId();
  const fairnessSwitchId = useId();

  const [inputRaw, setInputRaw] = useState<string>(() =>
    formatEditableAmount(budgetUsd, currency)
  );
  const [advancedOpen, setAdvancedOpen] = useState<boolean>(false);

  const handleCurrencySwitch = (nextCurrency: BudgetCurrency) => {
    if (nextCurrency === currency) return;
    onCurrencyChange(nextCurrency);
    setInputRaw(formatEditableAmount(budgetUsd, nextCurrency));
  };

  const handleSliderChange = (rawSlider: string) => {
    const step = Number(rawSlider);
    if (!Number.isFinite(step)) return;
    const nextUsd = logSliderToUsd(step);
    onBudgetUsdChange(nextUsd);
    setInputRaw(formatEditableAmount(nextUsd, currency));
  };

  const handlePresetSelect = (presetBudgetUsd: number) => {
    onBudgetUsdChange(presetBudgetUsd);
    setInputRaw(formatEditableAmount(presetBudgetUsd, currency));
  };

  const handleNumericInputChange = (rawValue: string) => {
    setInputRaw(rawValue);
    const trimmed = rawValue.trim();
    if (!trimmed) return;
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed) && parsed > 0) {
      onBudgetUsdChange(toUsd(parsed, currency));
    }
  };

  const parsedInput = Number(inputRaw.trim());
  const isFixedBudgetValid =
    inputRaw.trim() !== "" && Number.isFinite(parsedInput) && parsedInput > 0;
  const canRun = mode === "resolve_deficit" || isFixedBudgetValid;

  const sliderValue = usdToLogSlider(budgetUsd);
  const secondaryCurrency: BudgetCurrency = currency === "USD" ? "IQD" : "USD";
  const hasCustomDistrictOverride =
    Boolean(districtId.trim()) &&
    !districtOptions.some((district) => district.id === districtId);

  const strategyOptions: Array<{
    value: OptimizationStrategy;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      value: "max_population",
      label: t.routes.simulator.maxPopulation,
      icon: <Users className="h-4 w-4 shrink-0" aria-hidden="true" />,
    },
    {
      value: "fastest_relief",
      label: t.routes.simulator.fastestRelief,
      icon: <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />,
    },
    {
      value: "clean_solar",
      label: t.routes.simulator.cleanSolar,
      icon: <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />,
    },
  ];

  const sliderTicks = [10_000, 1_000_000, 50_000_000, 500_000_000] as const;

  return (
    <BentoCard
      padding="md"
      glow="cyan"
      className="min-w-0"
      header={
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <IconOrb
              icon={<SlidersHorizontal className="h-5 w-5" />}
              variant="cobalt"
            />
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-ink md:text-lg">
                {t.routes.simulator.optimizerTitle}
              </h2>
              <p className="truncate text-xs text-slate-muted">
                {t.routes.simulator.exchangeRateNote}
              </p>
            </div>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-muted uppercase">
              <Coins className="h-3.5 w-3.5 text-cobalt" aria-hidden="true" />
              {t.routes.simulator.currencyLabel}
            </span>
            <span
              dir="ltr"
              className="text-[11px] font-medium text-slate-muted tabular-nums"
            >
              1 USD = {formatNumber(1310, locale, 0)} IQD
            </span>
          </div>

          <div
            role="group"
            aria-label={t.routes.simulator.currencyLabel}
            className="grid grid-cols-2 gap-1.5 rounded-full border border-ice-border bg-sky-50/60 p-1"
          >
            {(["USD", "IQD"] as const).map((currOption) => {
              const active = currency === currOption;
              return (
                <button
                  key={currOption}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleCurrencySwitch(currOption)}
                  className={cn(
                    "flex min-h-[44px] touch-manipulation cursor-pointer items-center justify-center rounded-full px-3 text-xs font-bold transition-all",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
                    active
                      ? "btn-electric text-white"
                      : "text-slate-600 hover:bg-white/80 hover:text-cobalt"
                  )}
                >
                  {currOption === "USD"
                    ? t.routes.simulator.usd
                    : t.routes.simulator.iqd}
                </button>
              );
            })}
          </div>
        </div>

        {mode === "fixed_budget" ? (
          <div className="space-y-3 rounded-2xl border border-ice-border bg-white/75 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor={budgetRangeId}
                className="text-sm font-semibold text-slate-ink"
              >
                {t.routes.simulator.budgetCap}
              </label>
              <div className="flex flex-col items-end">
                <span
                  dir="ltr"
                  className="rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-cobalt tabular-nums"
                >
                  {formatCurrencyAmount(budgetUsd, currency, locale)}
                </span>
                <span
                  dir="ltr"
                  className="mt-1 text-[11px] font-medium text-slate-muted tabular-nums"
                >
                  ≈{" "}
                  {formatCurrencyAmount(budgetUsd, secondaryCurrency, locale, {
                    compact: true,
                  })}
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <input
                id={budgetRangeId}
                type="range"
                min={0}
                max={SLIDER_STEPS}
                step={1}
                value={sliderValue}
                onChange={(e) => handleSliderChange(e.target.value)}
                aria-valuetext={formatCurrencyAmount(
                  budgetUsd,
                  currency,
                  locale
                )}
                className="min-h-[44px] w-full touch-manipulation cursor-pointer accent-cobalt"
              />
              <div
                dir="ltr"
                className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-medium text-slate-muted tabular-nums"
              >
                {sliderTicks.map((tickUsd) => (
                  <span key={tickUsd}>
                    {formatCurrencyAmount(tickUsd, currency, locale, {
                      compact: true,
                    })}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor={budgetInputId} className="sr-only">
                {t.routes.simulator.budgetCap}
              </label>
              <div className="relative flex items-center">
                <input
                  id={budgetInputId}
                  dir="ltr"
                  type="number"
                  min={1}
                  step="any"
                  inputMode="decimal"
                  value={inputRaw}
                  onChange={(e) => handleNumericInputChange(e.target.value)}
                  placeholder={t.routes.simulator.budgetInputPlaceholder}
                  className={cn(
                    "min-h-[44px] w-full rounded-2xl border bg-white/95 py-2 ps-3.5 pe-16 text-sm font-semibold text-slate-ink tabular-nums outline-none transition",
                    isFixedBudgetValid
                      ? "border-ice-border focus:border-cobalt focus:ring-2 focus:ring-cobalt/20"
                      : "border-cobalt/50 bg-sky-50/50 focus:border-cobalt focus:ring-2 focus:ring-cobalt/25"
                  )}
                />
                <span className="pointer-events-none absolute end-3.5 text-xs font-bold text-cobalt">
                  {currency}
                </span>
              </div>

              {!isFixedBudgetValid ? (
                <p className="text-xs font-medium text-cobalt">
                  {locale === "ar"
                    ? "أدخل أي مبلغ استثماري موجب لتشغيل التحسين."
                    : "Enter any positive capital amount to run optimization."}
                </p>
              ) : budgetUsd < SLIDER_MIN_USD || budgetUsd > SLIDER_MAX_USD ? (
                <p className="text-[11px] font-medium text-slate-muted tabular-nums">
                  {locale === "ar"
                    ? "نطاق مفتوح مفعّل: المبلغ المدخل خارج نطاق المنزلق السريع وسيتم إرساله كما هو."
                    : "Open-scale active: custom amount exceeds slider bounds and will be optimized directly."}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
              {QUICK_SCALE_PRESETS.map((preset) => {
                const isPresetActive =
                  Math.abs(budgetUsd - preset.budgetUsd) <=
                  preset.budgetUsd * 0.005;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isPresetActive}
                    onClick={() => handlePresetSelect(preset.budgetUsd)}
                    className={cn(
                      "flex min-h-[44px] touch-manipulation cursor-pointer items-center justify-center rounded-xl border px-2.5 py-2 text-center text-xs font-semibold tabular-nums transition-all",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
                      isPresetActive
                        ? "border-cobalt/45 bg-sky-50 text-cobalt ring-1 ring-cobalt/20"
                        : "border-ice-border bg-white/90 text-slate-600 hover:border-cobalt/30 hover:text-cobalt"
                    )}
                  >
                    <span dir="ltr" className="truncate">
                      {formatPresetLabel(preset, currency, locale, t)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-cobalt/25 bg-gradient-to-br from-sky-50/90 to-cyan-50/60 p-4">
            <div className="flex items-start gap-3">
              <IconOrb
                icon={<Calculator className="h-4 w-4" />}
                variant="cyan"
                size="sm"
              />
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-bold tracking-wide text-cobalt uppercase">
                  {t.routes.simulator.resolveDeficitMode}
                </p>
                <p className="text-xs leading-relaxed text-slate-700">
                  {t.routes.simulator.reverseModeHint}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="md:hidden">
          <ElectricButton
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            loading={running}
            disabled={!canRun}
            icon={<Zap className="h-4 w-4" />}
            onClick={onRunOptimization}
          >
            {t.actions.runOptimization}
          </ElectricButton>
        </div>

        <button
          type="button"
          aria-expanded={advancedOpen}
          onClick={() => setAdvancedOpen((prev) => !prev)}
          className="flex min-h-[44px] w-full touch-manipulation cursor-pointer items-center justify-between gap-2 rounded-2xl border border-ice-border bg-white/90 px-4 py-2.5 text-sm font-semibold text-slate-ink shadow-xs transition hover:border-cobalt/30 hover:text-cobalt md:hidden"
        >
          <span>
            {locale === "ar" ? "خيارات هندسية متقدمة" : "Advanced Parameters"}
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-cobalt transition-transform duration-200",
              advancedOpen && "rotate-180"
            )}
            aria-hidden="true"
          />
        </button>

        <div
          className={cn(
            "space-y-5",
            advancedOpen ? "block" : "hidden md:block"
          )}
        >
          <div className="space-y-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-muted uppercase">
              <Calculator
                className="h-3.5 w-3.5 text-cobalt"
                aria-hidden="true"
              />
              {t.routes.simulator.modeLabel}
            </span>

            <div
              role="group"
              aria-label={t.routes.simulator.modeLabel}
              className="grid grid-cols-1 gap-2 sm:grid-cols-2"
            >
              {(
                [
                  {
                    value: "fixed_budget" as const,
                    label: t.routes.simulator.fixedBudgetMode,
                  },
                  {
                    value: "resolve_deficit" as const,
                    label: t.routes.simulator.resolveDeficitMode,
                  },
                ] as const
              ).map((option) => {
                const active = mode === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onModeChange(option.value)}
                    className={cn(
                      "flex min-h-[44px] touch-manipulation cursor-pointer items-center justify-center rounded-2xl border px-3 py-2 text-center text-xs font-semibold transition-all",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
                      active
                        ? "border-cobalt/40 bg-sky-50/90 text-cobalt shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_6px_16px_-6px_rgba(0,102,255,0.22)] ring-1 ring-cobalt/20"
                        : "border-ice-border bg-white/85 text-slate-600 hover:border-cobalt/25 hover:text-slate-ink"
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-ice-border bg-white/75 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-muted uppercase">
              <Compass
                className="h-3.5 w-3.5 text-cobalt"
                aria-hidden="true"
              />
              {t.routes.simulator.targetScopeLabel}
            </span>
            {overviewSynced ? (
              <span className="text-[11px] font-semibold text-emerald-600">
                {t.status.live}
              </span>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={govSelectId}
              className="block text-xs font-semibold text-slate-ink"
            >
              {t.routes.simulator.selectGovernorate}
            </label>
            <div className="relative">
              <Building2
                aria-hidden="true"
                className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-muted"
              />
              <select
                id={govSelectId}
                value={governorateId}
                onChange={(e) => onGovernorateIdChange(e.target.value)}
                className="min-h-[44px] w-full rounded-2xl border border-ice-border bg-white/95 py-2 ps-10 pe-3.5 text-sm font-medium text-slate-ink outline-none transition focus:border-cobalt focus:ring-2 focus:ring-cobalt/20"
              >
                <option value="">{t.routes.simulator.allIraqScope}</option>
                {governorateOptions.map((gov) => (
                  <option key={gov.value} value={gov.value}>
                    {gov.name[locale]} ({gov.pcode})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={districtControlId}
                className="block text-xs font-semibold text-slate-ink"
              >
                {t.routes.simulator.districtOverrideLabel}
              </label>
              {districtId ? (
                <button
                  type="button"
                  onClick={() => onDistrictIdChange("")}
                  className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1 rounded-full px-3 text-xs font-semibold text-cobalt hover:bg-sky-50 focus-visible:outline-2 focus-visible:outline-cobalt"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{locale === "ar" ? "مسح" : "Clear"}</span>
                </button>
              ) : null}
            </div>

            {districtOptions.length > 0 ? (
              <div className="relative">
                <MapPin
                  aria-hidden="true"
                  className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-muted"
                />
                <select
                  id={districtControlId}
                  value={districtId}
                  onChange={(e) => onDistrictIdChange(e.target.value)}
                  className="min-h-[44px] w-full rounded-2xl border border-ice-border bg-white/95 py-2 ps-10 pe-3.5 text-sm font-medium text-slate-ink outline-none transition focus:border-cobalt focus:ring-2 focus:ring-cobalt/20"
                >
                  <option value="">
                    {locale === "ar"
                      ? "جميع الأقضية ضمن النطاق"
                      : "All Districts in Scope"}
                  </option>
                  {hasCustomDistrictOverride ? (
                    <option value={districtId}>{districtId}</option>
                  ) : null}
                  {districtOptions.map((district) => (
                    <option key={district.id} value={district.id}>
                      {district.name[locale]}
                      {district.priorityScore !== null
                        ? ` (${formatNumber(district.priorityScore, locale, 1)})`
                        : ""}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="relative">
                <MapPin
                  aria-hidden="true"
                  className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-muted"
                />
                <input
                  id={districtControlId}
                  type="text"
                  value={districtId}
                  onChange={(e) => onDistrictIdChange(e.target.value)}
                  placeholder={t.routes.simulator.districtOverridePlaceholder}
                  className="min-h-[44px] w-full rounded-2xl border border-ice-border bg-white/95 py-2 ps-10 pe-3.5 text-sm font-medium text-slate-ink placeholder:text-slate-muted/80 outline-none transition focus:border-cobalt focus:ring-2 focus:ring-cobalt/20"
                />
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="text-sm font-semibold text-slate-ink">
            {t.routes.simulator.strategySelector}
          </p>
          <div className="flex flex-col gap-2">
            {strategyOptions.map((opt) => {
              const active = strategy === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onStrategyChange(opt.value)}
                  aria-pressed={active}
                  className={cn(
                    "flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-start text-sm font-semibold transition",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
                    active
                      ? "btn-electric border-transparent text-white"
                      : "border-ice-border bg-white/85 text-slate-ink hover:border-cobalt/30 hover:bg-sky-50/60"
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {opt.icon}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {active ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-ice-border bg-white/80 p-3.5">
          <div className="flex min-w-0 items-start gap-2.5">
            <Scale
              className="mt-0.5 h-4 w-4 shrink-0 text-cobalt"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <label
                htmlFor={fairnessSwitchId}
                className="block cursor-pointer text-sm font-semibold text-slate-ink"
              >
                {t.routes.simulator.fairnessCap}
              </label>
              <p className="text-xs leading-snug text-slate-muted">
                {t.routes.simulator.fairnessCapHint}
              </p>
            </div>
          </div>

          <button
            id={fairnessSwitchId}
            type="button"
            role="switch"
            aria-checked={fairnessCap}
            onClick={() => onFairnessCapChange(!fairnessCap)}
            className={cn(
              "flex min-h-[44px] min-w-[60px] shrink-0 cursor-pointer items-center rounded-full border p-1.5 transition",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
              fairnessCap
                ? "justify-end border-cobalt/30 bg-cobalt"
                : "justify-start border-ice-border bg-slate-200"
            )}
          >
            <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
          </button>
        </div>

        <div className="hidden md:block">
          <ElectricButton
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            loading={running}
            disabled={!canRun}
            icon={<Zap className="h-4 w-4" />}
            onClick={onRunOptimization}
          >
            {t.actions.runOptimization}
          </ElectricButton>
        </div>
        </div>
      </div>
    </BentoCard>
  );
}
