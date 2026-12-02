"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  InvestmentControlCard,
  type SimulatorDistrictOption,
  type SimulatorGovernorateOption,
} from "@/components/simulator/InvestmentControlCard";
import { MinisterialPrintReport } from "@/components/simulator/MinisterialPrintReport";
import { ScenarioResultsSection } from "@/components/simulator/ScenarioResultsSection";
import { DEFAULT_BUDGET_USD } from "@/components/simulator/simulatorConfig";
import { BentoCard, MetricSkeleton, StatusPill } from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import { fetchOverview, runBudgetOptimization } from "@/lib/api";
import { localizeDistrictName } from "@/lib/i18n";
import {
  findGovernorateMeta,
  IRAQ_GOVERNORATES,
} from "@/lib/iraqGovernorates";
import type {
  ApiResult,
  BudgetCurrency,
  OptimizeResponse,
  OptimizationStrategy,
  OverviewResponse,
  SimulationMode,
} from "@/types/polisense";

function extractAllLiveDistricts(
  overview: OverviewResponse | null
): SimulatorDistrictOption[] {
  if (!overview) return [];

  const byId = new Map<string, SimulatorDistrictOption>();

  for (const district of overview.top_priority_districts) {
    byId.set(district.id, {
      id: district.id,
      governorateId: district.governorate_id,
      name: district.name,
      priorityScore: district.priority_score,
    });
  }

  for (const feature of overview.districts_geojson.features) {
    const props = feature.properties;
    if (!props || typeof props !== "object") continue;

    const record = props as Record<string, unknown>;
    const rawId =
      typeof record.district_id === "string"
        ? record.district_id
        : typeof record.id === "string" || typeof record.id === "number"
          ? String(record.id)
          : typeof feature.id === "string" || typeof feature.id === "number"
            ? String(feature.id)
            : "";

    if (!rawId || byId.has(rawId)) continue;

    const govId =
      typeof record.governorate_id === "string" ? record.governorate_id : "";
    const nameEn =
      typeof record.name_en === "string" && record.name_en
        ? record.name_en
        : typeof record.name === "string" && record.name
          ? record.name
          : rawId;
    const nameAr =
      typeof record.name_ar === "string" && record.name_ar
        ? record.name_ar
        : nameEn;
    const priorityScore =
      typeof record.priority_score === "number" ? record.priority_score : null;

    byId.set(rawId, {
      id: rawId,
      governorateId: govId,
      name: {
        en: nameEn,
        ar: localizeDistrictName({ en: nameEn, ar: nameAr }, "ar"),
      },
      priorityScore,
    });
  }

  return Array.from(byId.values()).sort(
    (a, b) => (b.priorityScore ?? -1) - (a.priorityScore ?? -1)
  );
}

function buildGovernorateOptions(
  overview: OverviewResponse | null
): SimulatorGovernorateOption[] {
  const apiGovs = overview?.governorates ?? [];
  const usedApiIds = new Set<string>();

  const merged: SimulatorGovernorateOption[] = IRAQ_GOVERNORATES.map((meta) => {
    const matched = apiGovs.find(
      (gov) =>
        gov.pcode.toUpperCase() === meta.pcode ||
        gov.id.toLowerCase() === meta.id
    );
    if (matched) {
      usedApiIds.add(matched.id);
    }
    return {
      value: matched?.id ?? meta.id,
      pcode: meta.pcode,
      name: matched?.name ?? meta.name,
      avgPriority: matched?.avg_priority ?? null,
    };
  });

  for (const extra of apiGovs) {
    if (!usedApiIds.has(extra.id)) {
      merged.push({
        value: extra.id,
        pcode: extra.pcode,
        name: extra.name,
        avgPriority: extra.avg_priority,
      });
    }
  }

  return merged;
}

function resolveGovernorateValue(
  rawGovernorateId: string,
  options: SimulatorGovernorateOption[]
): string {
  const trimmed = rawGovernorateId.trim();
  if (!trimmed) return "";

  const direct = options.find((opt) => opt.value === trimmed);
  if (direct) return direct.value;

  const meta = findGovernorateMeta(trimmed);
  if (meta) {
    const byMeta = options.find(
      (opt) =>
        opt.pcode.toUpperCase() === meta.pcode ||
        opt.value.toLowerCase() === meta.id
    );
    if (byMeta) return byMeta.value;
  }

  return trimmed;
}

function SimulatorLoadingFallback() {
  return (
    <div className="space-y-5 md:space-y-6">
      <MetricSkeleton variant="card" />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 md:gap-5">
        <div className="xl:col-span-4">
          <MetricSkeleton variant="card" />
        </div>
        <div className="space-y-4 xl:col-span-8">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricSkeleton variant="kpi" count={4} />
          </div>
          <MetricSkeleton variant="chart" />
        </div>
      </div>
    </div>
  );
}

function SimulatorWorkspace() {
  const { locale, t } = useLocale();
  const searchParams = useSearchParams();

  const urlDistrictParam =
    searchParams.get("district_id") ?? searchParams.get("district") ?? "";
  const urlGovParam =
    searchParams.get("governorate_id") ?? searchParams.get("governorate") ?? "";

  const [currency, setCurrency] = useState<BudgetCurrency>("USD");
  const [mode, setMode] = useState<SimulationMode>("fixed_budget");
  const [budgetUsd, setBudgetUsd] = useState<number>(DEFAULT_BUDGET_USD);
  const [strategy, setStrategy] =
    useState<OptimizationStrategy>("max_population");
  const [fairnessCap, setFairnessCap] = useState<boolean>(true);
  const [governorateId, setGovernorateId] = useState<string>(urlGovParam);
  const [districtId, setDistrictId] = useState<string>(urlDistrictParam);

  const searchKey = `${urlGovParam}|${urlDistrictParam}`;
  const [prevSearchKey, setPrevSearchKey] = useState<string>(searchKey);
  if (searchKey !== prevSearchKey) {
    setPrevSearchKey(searchKey);
    setGovernorateId(urlGovParam);
    setDistrictId(urlDistrictParam);
  }

  const [overviewData, setOverviewData] = useState<OverviewResponse | null>(
    null
  );
  const [running, setRunning] = useState<boolean>(false);
  const [optResult, setOptResult] =
    useState<ApiResult<OptimizeResponse> | null>(null);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadOverview = async () => {
      const res = await fetchOverview();
      if (active && res.status === "success") {
        setOverviewData(res.data);
      }
    };
    void loadOverview();
    return () => {
      active = false;
    };
  }, []);

  const governorateOptions = useMemo(
    () => buildGovernorateOptions(overviewData),
    [overviewData]
  );

  const effectiveGovernorateId = useMemo(
    () => resolveGovernorateValue(governorateId, governorateOptions),
    [governorateId, governorateOptions]
  );

  const allLiveDistricts = useMemo(
    () => extractAllLiveDistricts(overviewData),
    [overviewData]
  );

  const filteredDistrictOptions = useMemo(() => {
    if (!effectiveGovernorateId) {
      return allLiveDistricts;
    }
    const selectedMeta = findGovernorateMeta(effectiveGovernorateId);
    const selectedOpt = governorateOptions.find(
      (opt) => opt.value === effectiveGovernorateId
    );

    return allLiveDistricts.filter((district) => {
      if (district.governorateId === effectiveGovernorateId) {
        return true;
      }
      if (
        selectedOpt &&
        district.governorateId.toUpperCase() === selectedOpt.pcode
      ) {
        return true;
      }
      if (selectedMeta) {
        const districtGovMeta = findGovernorateMeta(district.governorateId);
        if (districtGovMeta?.pcode === selectedMeta.pcode) {
          return true;
        }
      }
      return false;
    });
  }, [allLiveDistricts, effectiveGovernorateId, governorateOptions]);

  const handleGovernorateChange = useCallback(
    (nextGovId: string) => {
      setGovernorateId(nextGovId);
      if (!nextGovId) return;

      const currentDistrict = allLiveDistricts.find(
        (d) => d.id === districtId
      );
      if (!currentDistrict) return;

      const nextMeta = findGovernorateMeta(nextGovId);
      const districtMeta = findGovernorateMeta(currentDistrict.governorateId);
      const sameGovernorate =
        currentDistrict.governorateId === nextGovId ||
        (nextMeta && districtMeta && nextMeta.pcode === districtMeta.pcode);

      if (!sameGovernorate) {
        setDistrictId("");
      }
    },
    [allLiveDistricts, districtId]
  );

  const handleRunOptimization = useCallback(async () => {
    const safeBudgetUsd =
      mode === "resolve_deficit"
        ? budgetUsd > 0
          ? budgetUsd
          : DEFAULT_BUDGET_USD
        : budgetUsd;

    if (mode === "fixed_budget" && (!Number.isFinite(safeBudgetUsd) || safeBudgetUsd <= 0)) {
      return;
    }

    setRunning(true);
    const res = await runBudgetOptimization({
      budget_usd: safeBudgetUsd,
      currency,
      mode,
      strategy,
      governorate_id: effectiveGovernorateId ? effectiveGovernorateId : null,
      district_id: districtId.trim() ? districtId.trim() : null,
      fairness_cap: fairnessCap,
    });
    setOptResult(res);
    if (res.status === "success") {
      setGeneratedAt(new Date().toISOString());
    }
    setRunning(false);
  }, [
    budgetUsd,
    currency,
    districtId,
    effectiveGovernorateId,
    fairnessCap,
    mode,
    strategy,
  ]);

  const liveData = optResult?.status === "success" ? optResult.data : null;

  const activeScopeLabel = useMemo(() => {
    const selectedGov = governorateOptions.find(
      (opt) => opt.value === effectiveGovernorateId
    );
    const govText = selectedGov
      ? `${selectedGov.name[locale]} (${selectedGov.pcode})`
      : effectiveGovernorateId || t.routes.simulator.allIraqScope;

    if (!districtId.trim()) {
      return govText;
    }

    const matchedDistrict = allLiveDistricts.find(
      (d) => d.id === districtId.trim()
    );
    const districtText = matchedDistrict
      ? matchedDistrict.name[locale]
      : districtId.trim();

    return `${govText} — ${districtText}`;
  }, [
    allLiveDistricts,
    districtId,
    effectiveGovernorateId,
    governorateOptions,
    locale,
    t.routes.simulator.allIraqScope,
  ]);

  return (
    <>
      <div className="no-print space-y-5 md:space-y-6">
        <BentoCard padding="md" glow="cobalt">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <StatusPill variant={liveData ? "live" : "offline"} />
                <code
                  dir="ltr"
                  className="inline-flex items-center rounded-full border border-ice-border bg-white/85 px-3 py-1 font-mono text-xs font-medium text-cobalt"
                >
                  POST /api/v1/intelligence/optimize
                </code>
                <span className="inline-flex items-center rounded-full border border-ice-border bg-sky-50/75 px-3 py-1 text-xs font-semibold text-slate-ink">
                  {activeScopeLabel}
                </span>
              </div>
              <h1 className="text-xl font-bold tracking-tight text-slate-ink md:text-2xl">
                {t.routes.simulator.title}
              </h1>
              <p className="max-w-3xl text-sm text-slate-muted">
                {t.routes.simulator.subtitle}
              </p>
            </div>
          </div>
        </BentoCard>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 md:gap-5">
          <div className="min-w-0 xl:col-span-4">
            <InvestmentControlCard
              currency={currency}
              onCurrencyChange={setCurrency}
              mode={mode}
              onModeChange={setMode}
              budgetUsd={budgetUsd}
              onBudgetUsdChange={setBudgetUsd}
              governorateId={effectiveGovernorateId}
              onGovernorateIdChange={handleGovernorateChange}
              districtId={districtId}
              onDistrictIdChange={setDistrictId}
              strategy={strategy}
              onStrategyChange={setStrategy}
              fairnessCap={fairnessCap}
              onFairnessCapChange={setFairnessCap}
              governorateOptions={governorateOptions}
              districtOptions={filteredDistrictOptions}
              overviewSynced={overviewData !== null}
              running={running}
              onRunOptimization={() => void handleRunOptimization()}
            />
          </div>

          <div className="min-w-0 xl:col-span-8">
            <ScenarioResultsSection
              currency={currency}
              mode={mode}
              running={running}
              optResult={optResult}
              onRetryOptimization={() => void handleRunOptimization()}
            />
          </div>
        </div>
      </div>

      <MinisterialPrintReport
        liveData={liveData}
        currency={currency}
        mode={mode}
        strategy={strategy}
        budgetUsd={budgetUsd}
        fairnessCap={fairnessCap}
        scopeLabel={activeScopeLabel}
        generatedAt={generatedAt}
      />
    </>
  );
}

export default function SimulatorPage() {
  return (
    <Suspense fallback={<SimulatorLoadingFallback />}>
      <SimulatorWorkspace />
    </Suspense>
  );
}
