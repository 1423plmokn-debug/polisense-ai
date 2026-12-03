"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, RefreshCw, Shield, ShieldAlert } from "lucide-react";
import { DirectorateTriageMap } from "@/components/directorates/DirectorateTriageMap";
import { IncidentCard } from "@/components/directorates/IncidentCard";
import { PhotoPreviewModal } from "@/components/directorates/PhotoPreviewModal";
import {
  BentoCard,
  ElectricButton,
  EmptySyncState,
  IconOrb,
  MetricSkeleton,
  StatusPill,
} from "@/components/ui";
import { useLocale } from "@/context/LocaleContext";
import {
  fetchDirectorateIncidents,
  updateIncidentStatus,
} from "@/lib/api";
import {
  findGovernorateMeta,
  IRAQ_GOVERNORATES,
} from "@/lib/iraqGovernorates";
import { cn } from "@/lib/utils";
import type {
  ApiResult,
  CitizenIncident,
  DirectorateIncidentsResponse,
  IncidentStatus,
} from "@/types/polisense";

type TriageFilter =
  | "all"
  | "critical"
  | "verified_clusters"
  | "dispatched"
  | "resolved";

function DirectoratesWorkspace() {
  const { locale, t } = useLocale();
  const searchParams = useSearchParams();
  const govSelectId = useId();

  const govParam = searchParams.get("governorate");
  const initialGovPcode = useMemo(
    () => findGovernorateMeta(govParam)?.pcode ?? "IQ08",
    [govParam]
  );

  const [selectedGovPcode, setSelectedGovPcode] =
    useState<string>(initialGovPcode);
  const [activeFilter, setActiveFilter] = useState<TriageFilter>("all");
  const [loading, setLoading] = useState<boolean>(true);
  const [result, setResult] =
    useState<ApiResult<DirectorateIncidentsResponse> | null>(null);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(
    null
  );
  const [previewIncident, setPreviewIncident] =
    useState<CitizenIncident | null>(null);
  const [updatingMap, setUpdatingMap] = useState<
    Record<string, "dispatched" | "resolved" | undefined>
  >({});
  const [toast, setToast] = useState<{
    type: "success" | "info";
    text: string;
  } | null>(null);

  const governorateMeta = useMemo(
    () => findGovernorateMeta(selectedGovPcode) ?? IRAQ_GOVERNORATES[7],
    [selectedGovPcode]
  );

  const apiStatusParam: IncidentStatus | undefined =
    activeFilter === "dispatched"
      ? "dispatched"
      : activeFilter === "resolved"
        ? "resolved"
        : undefined;

  const loadIncidents = useCallback(
    async (forceRetry = false) => {
      setLoading(true);
      const res = await fetchDirectorateIncidents(
        governorateMeta.id,
        apiStatusParam,
        undefined,
        { forceRetry }
      );
      setResult(res);
      setLoading(false);
    },
    [apiStatusParam, governorateMeta.id]
  );

  useEffect(() => {
    let active = true;
    const init = async () => {
      setLoading(true);
      const res = await fetchDirectorateIncidents(
        governorateMeta.id,
        apiStatusParam
      );
      if (!active) return;
      setResult(res);
      setLoading(false);
    };
    void init();
    return () => {
      active = false;
    };
  }, [apiStatusParam, governorateMeta.id]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleUpdateIncident = async (
    incidentId: string,
    nextStatus: "dispatched" | "resolved"
  ) => {
    setUpdatingMap((prev) => ({ ...prev, [incidentId]: nextStatus }));
    const res = await updateIncidentStatus(incidentId, nextStatus);
    setUpdatingMap((prev) => {
      const copy = { ...prev };
      delete copy[incidentId];
      return copy;
    });

    if (res.status === "success") {
      setResult((prev) => {
        if (!prev || prev.status !== "success") return prev;
        return {
          status: "success",
          data: {
            ...prev.data,
            incidents: prev.data.incidents.map((item) =>
              item.id === incidentId ? res.data : item
            ),
          },
        };
      });
      setToast({
        type: "success",
        text:
          nextStatus === "dispatched"
            ? t.routes.directorates.dispatchSuccessToast
            : t.routes.directorates.resolvedSuccessToast,
      });
    } else {
      setToast({
        type: "info",
        text: `${t.routes.directorates.actionErrorToast} (${res.message})`,
      });
    }
  };

  const liveData = result?.status === "success" ? result.data : null;
  const errorMessage =
    result && result.status !== "success" ? result.message : undefined;

  const filteredIncidents = useMemo(() => {
    if (!liveData) return [];
    return liveData.incidents.filter((item) => {
      if (activeFilter === "critical") {
        return item.ai_severity === "critical";
      }
      if (activeFilter === "verified_clusters") {
        return item.cluster_id !== null && item.ai_verified;
      }
      if (activeFilter === "dispatched") {
        return item.status === "dispatched";
      }
      if (activeFilter === "resolved") {
        return item.status === "resolved";
      }
      return true;
    });
  }, [activeFilter, liveData]);

  const filterPills: Array<{ id: TriageFilter; label: string }> = [
    { id: "all", label: t.routes.directorates.filterAll },
    { id: "critical", label: t.routes.directorates.filterCritical },
    { id: "verified_clusters", label: t.routes.directorates.filterClusters },
    { id: "dispatched", label: t.routes.directorates.filterDispatched },
    { id: "resolved", label: t.routes.directorates.filterResolved },
  ];

  return (
    <div className="space-y-4 md:space-y-5">
      <BentoCard padding="md" glow="cobalt" className="min-w-0">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill
                variant="rls"
                label={t.routes.directorates.rlsActive}
              />
              <StatusPill variant={liveData ? "live" : "offline"} />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-ink md:text-2xl">
              {t.routes.directorates.title}
            </h1>
            <p className="max-w-3xl text-xs leading-relaxed text-slate-muted md:text-sm">
              {t.routes.directorates.subtitle}
            </p>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <div className="w-full min-w-[220px] sm:w-auto sm:flex-1 lg:flex-none">
              <label htmlFor={govSelectId} className="sr-only">
                {t.routes.directorates.directorateView}
              </label>
              <select
                id={govSelectId}
                value={governorateMeta.pcode}
                onChange={(e) => {
                  setSelectedGovPcode(e.target.value);
                  setSelectedIncidentId(null);
                }}
                className="min-h-[44px] w-full touch-manipulation cursor-pointer rounded-full border border-ice-border bg-white/92 px-4 text-sm font-semibold text-slate-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_6px_16px_-6px_rgba(0,102,255,0.12)] outline-none transition focus:border-cobalt focus:ring-2 focus:ring-cobalt/20"
              >
                {IRAQ_GOVERNORATES.map((gov) => (
                  <option key={gov.pcode} value={gov.pcode}>
                    {gov.name[locale]} ({gov.pcode})
                  </option>
                ))}
              </select>
            </div>

            <ElectricButton
              type="button"
              variant="secondary"
              size="md"
              loading={loading}
              icon={<RefreshCw className="h-4 w-4" />}
              onClick={() => void loadIncidents(true)}
            >
              {t.actions.refresh}
            </ElectricButton>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ice-border/80 pt-3.5">
          {filterPills.map((pill) => {
            const active = activeFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveFilter(pill.id)}
                className={cn(
                  "inline-flex min-h-[44px] touch-manipulation cursor-pointer items-center rounded-full border px-4 text-xs font-semibold transition",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt",
                  active
                    ? "btn-electric border-transparent text-white"
                    : "border-ice-border bg-white/90 text-slate-ink hover:border-cobalt/30 hover:text-cobalt"
                )}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </BentoCard>

      {toast ? (
        <div
          role="status"
          className="bento-card flex items-center justify-between gap-3 border-emerald-200 bg-emerald-50/90 px-4 py-3 text-xs font-semibold text-emerald-800"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-emerald-live"
              aria-hidden="true"
            />
            <span>{toast.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="min-h-[44px] cursor-pointer px-2 text-xs font-bold text-emerald-700 hover:underline"
          >
            {t.states.close}
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-4 md:gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <DirectorateTriageMap
            governorateMeta={governorateMeta}
            clusters={liveData?.clusters ?? []}
            incidents={filteredIncidents}
            selectedIncidentId={selectedIncidentId}
            loading={loading}
            isLive={Boolean(liveData)}
            onSelectIncident={setSelectedIncidentId}
            onRetry={() => void loadIncidents(true)}
          />
        </div>

        <div className="min-w-0 lg:col-span-5">
          <BentoCard
            padding="md"
            glow="cobalt"
            header={
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <IconOrb
                    icon={<ShieldAlert className="h-5 w-5" />}
                    variant="cobalt"
                  />
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-bold text-slate-ink md:text-lg">
                      {t.routes.directorates.liveIncidentsTitle}
                    </h2>
                    <p className="truncate text-xs text-slate-muted">
                      {governorateMeta.name[locale]}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Shield
                    className="h-4 w-4 text-emerald-live"
                    aria-hidden="true"
                  />
                  {liveData ? (
                    <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-bold text-cobalt tabular-nums">
                      {filteredIncidents.length}
                    </span>
                  ) : null}
                </div>
              </div>
            }
          >
            {loading && !liveData ? (
              <div className="space-y-3">
                <MetricSkeleton variant="card" count={3} />
              </div>
            ) : liveData ? (
              filteredIncidents.length > 0 ? (
                <div className="space-y-3">
                  {filteredIncidents.map((incident) => (
                    <IncidentCard
                      key={incident.id}
                      incident={incident}
                      selected={selectedIncidentId === incident.id}
                      updatingStatus={updatingMap[incident.id] ?? null}
                      onSelect={setSelectedIncidentId}
                      onPreviewPhoto={setPreviewIncident}
                      onUpdateStatus={(id, status) =>
                        void handleUpdateIncident(id, status)
                      }
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-ice-border bg-ice-canvas/70 p-6 text-center text-sm font-medium text-slate-muted">
                  {t.routes.directorates.noIncidentsMatch}
                </div>
              )
            ) : (
              <EmptySyncState
                endpoint={`GET /api/v1/directorate/incidents?governorate_id=${governorateMeta.id}`}
                errorMessage={errorMessage}
                onRetry={() => void loadIncidents(true)}
                retrying={loading}
              />
            )}
          </BentoCard>
        </div>
      </div>

      <PhotoPreviewModal
        incident={previewIncident}
        onClose={() => setPreviewIncident(null)}
      />
    </div>
  );
}

function DirectoratesFallback() {
  return (
    <div className="space-y-4 md:space-y-5">
      <MetricSkeleton variant="card" />
      <div className="grid grid-cols-1 gap-4 md:gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <MetricSkeleton variant="chart" className="h-[460px]" />
        </div>
        <div className="lg:col-span-5">
          <MetricSkeleton variant="card" count={3} />
        </div>
      </div>
    </div>
  );
}

export default function DirectoratesPage() {
  return (
    <Suspense fallback={<DirectoratesFallback />}>
      <DirectoratesWorkspace />
    </Suspense>
  );
}
