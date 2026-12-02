import type {
  ApiResult,
  CitizenIncident,
  CitizenReportSubmissionResponse,
  DirectorateIncidentsResponse,
  DistrictDetailResponse,
  IncidentStatus,
  OptimizeRequest,
  OptimizeResponse,
  OverviewResponse,
  ProvenanceLogEntry,
} from "@/types/polisense";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const GET_TIMEOUT_MS = 15_000;
const MUTATION_TIMEOUT_MS = 10_000;
const OFFLINE_CACHE_TTL_MS = 8_000;
const OVERVIEW_CACHE_TTL_MS = 60_000;

interface OfflineCacheEntry {
  message: string;
  expiresAt: number;
}

interface DataCacheEntry<T> {
  data: T;
  expiresAt: number;
}

const offlineGetCache = new Map<string, OfflineCacheEntry>();
const overviewMemoryCache = new Map<string, DataCacheEntry<OverviewResponse>>();
const districtDetailMemoryCache = new Map<
  string,
  DataCacheEntry<DistrictDetailResponse>
>();

export function clearOfflineApiCache(): void {
  offlineGetCache.clear();
  overviewMemoryCache.clear();
  districtDetailMemoryCache.clear();
}

export function invalidateOverviewMemoryCache(): void {
  overviewMemoryCache.clear();
  districtDetailMemoryCache.clear();
}

function getOverviewCacheKey(governorateId?: string): string {
  return governorateId?.trim().toLowerCase() || "__all__";
}

export function getCachedOverview(
  governorateId?: string
): OverviewResponse | null {
  const entry = overviewMemoryCache.get(getOverviewCacheKey(governorateId));
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    overviewMemoryCache.delete(getOverviewCacheKey(governorateId));
    return null;
  }
  return entry.data;
}

export function getCachedDistrictDetail(
  districtId?: string | null
): DistrictDetailResponse | null {
  if (!districtId) return null;
  const entry = districtDetailMemoryCache.get(districtId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    districtDetailMemoryCache.delete(districtId);
    return null;
  }
  return entry.data;
}

export interface ApiRequestOptions extends RequestInit {
  forceRetry?: boolean;
}

function buildApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const base = API_BASE_URL.replace(/\/+$/, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

function createAuthHeaders(token?: string): HeadersInit | undefined {
  if (!token) {
    return undefined;
  }
  return {
    Authorization: `Bearer ${token}`,
  };
}

async function extractErrorMessage(response: Response): Promise<string> {
  const fallback = `HTTP ${response.status}${
    response.statusText ? ` ${response.statusText}` : ""
  }`;

  try {
    const rawText = await response.text();
    if (!rawText) {
      return fallback;
    }

    try {
      const parsed: unknown = JSON.parse(rawText);
      if (parsed && typeof parsed === "object") {
        const record = parsed as Record<string, unknown>;
        if (typeof record.message === "string" && record.message.trim()) {
          return record.message;
        }
        if (typeof record.error === "string" && record.error.trim()) {
          return record.error;
        }
        if (typeof record.detail === "string" && record.detail.trim()) {
          return record.detail;
        }
        if (Array.isArray(record.detail) && record.detail.length > 0) {
          const messages = record.detail
            .map((item) => {
              if (item && typeof item === "object" && "msg" in item) {
                const msg = (item as { msg?: unknown }).msg;
                return typeof msg === "string" ? msg : "";
              }
              return typeof item === "string" ? item : "";
            })
            .filter(Boolean);
          if (messages.length > 0) {
            return messages.join("; ");
          }
        }
      }
    } catch {
      // Response was non-JSON text; fall through to return rawText.
    }

    return rawText;
  } catch {
    return fallback;
  }
}

/**
 * Executes a JSON HTTP request against the Polisense API with a 10s AbortController timeout
 * and non-throwing status-discriminated error handling.
 */
export async function requestJson<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<ApiResult<T>> {
  const { forceRetry = false, ...fetchOptions } = options;
  const method = (fetchOptions.method ?? "GET").toUpperCase();
  const isGet = method === "GET";
  const cacheKey = buildApiUrl(path);

  if (isGet) {
    if (forceRetry) {
      offlineGetCache.delete(cacheKey);
    } else {
      const cached = offlineGetCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return {
          status: "offline",
          message: cached.message,
        };
      }
    }
  }

  const timeoutMs = isGet ? GET_TIMEOUT_MS : MUTATION_TIMEOUT_MS;
  const controller = new AbortController();
  let timedOut = false;

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const externalSignal = fetchOptions.signal;
  const handleExternalAbort = () => {
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      return {
        status: "offline",
        message: "Request was aborted before dispatch.",
      };
    }
    externalSignal.addEventListener("abort", handleExternalAbort, {
      once: true,
    });
  }

  const headers = new Headers(fetchOptions.headers);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  const isFormData =
    typeof FormData !== "undefined" && fetchOptions.body instanceof FormData;

  if (
    !isFormData &&
    fetchOptions.body !== undefined &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(cacheKey, {
      ...fetchOptions,
      headers,
      signal: controller.signal,
      cache: fetchOptions.cache ?? "no-store",
    });
  } catch (error: unknown) {
    const offlineMessage = timedOut
      ? `Request timed out after ${timeoutMs}ms while reaching the server.`
      : error instanceof Error && error.name === "AbortError"
        ? "Request was aborted while reaching the server."
        : error instanceof Error && error.message
          ? error.message
          : "Unable to connect to the Polisense backend service.";

    if (isGet) {
      offlineGetCache.set(cacheKey, {
        message: offlineMessage,
        expiresAt: Date.now() + OFFLINE_CACHE_TTL_MS,
      });
    }

    return {
      status: "offline",
      message: offlineMessage,
    };
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", handleExternalAbort);
    }
  }

  if (isGet) {
    offlineGetCache.delete(cacheKey);
  }

  if (!response.ok) {
    const message = await extractErrorMessage(response);
    return {
      status: "error",
      message,
      statusCode: response.status,
    };
  }

  try {
    const data = (await response.json()) as T;
    return { status: "success", data };
  } catch {
    return {
      status: "error",
      message: "Received an invalid JSON payload from the server.",
      statusCode: response.status,
    };
  }
}

/**
 * Fetches national or governorate-filtered grid intelligence overview KPIs, GeoJSON, and rankings.
 */
export async function fetchOverview(
  governorateId?: string,
  options?: { forceRetry?: boolean }
): Promise<ApiResult<OverviewResponse>> {
  if (!options?.forceRetry) {
    const cached = getCachedOverview(governorateId);
    if (cached) {
      return { status: "success", data: cached };
    }
  }

  const params = new URLSearchParams();
  if (governorateId) {
    params.set("governorate_id", governorateId);
  }
  const query = params.toString();
  const res = await requestJson<OverviewResponse>(
    `/api/v1/intelligence/overview${query ? `?${query}` : ""}`,
    { forceRetry: options?.forceRetry }
  );
  if (res.status === "success") {
    overviewMemoryCache.set(getOverviewCacheKey(governorateId), {
      data: res.data,
      expiresAt: Date.now() + OVERVIEW_CACHE_TTL_MS,
    });
  }
  return res;
}

/**
 * Fetches detailed telemetry, explainable MCDA factors, and hourly thermal load for a district.
 */
export async function fetchDistrictDetail(
  districtId: string,
  options?: { forceRetry?: boolean }
): Promise<ApiResult<DistrictDetailResponse>> {
  if (!options?.forceRetry) {
    const cached = getCachedDistrictDetail(districtId);
    if (cached) {
      return { status: "success", data: cached };
    }
  }

  const res = await requestJson<DistrictDetailResponse>(
    `/api/v1/intelligence/districts/${encodeURIComponent(districtId)}`,
    { forceRetry: options?.forceRetry }
  );
  if (res.status === "success") {
    districtDetailMemoryCache.set(districtId, {
      data: res.data,
      expiresAt: Date.now() + OVERVIEW_CACHE_TTL_MS,
    });
  }
  return res;
}

/**
 * Runs budget optimization across interventions under the selected strategy and fairness constraints.
 */
export async function runBudgetOptimization(
  payload: OptimizeRequest
): Promise<ApiResult<OptimizeResponse>> {
  return requestJson<OptimizeResponse>("/api/v1/intelligence/optimize", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Fetches governorate-isolated incidents and spatial crisis clusters for the directorate view.
 */
export async function fetchDirectorateIncidents(
  governorateId: string,
  status?: IncidentStatus,
  token?: string,
  options?: { forceRetry?: boolean }
): Promise<ApiResult<DirectorateIncidentsResponse>> {
  const params = new URLSearchParams({ governorate_id: governorateId });
  if (status) {
    params.set("status", status);
  }
  return requestJson<DirectorateIncidentsResponse>(
    `/api/v1/directorate/incidents?${params.toString()}`,
    {
      headers: createAuthHeaders(token),
      forceRetry: options?.forceRetry,
    }
  );
}

/**
 * Updates the operational dispatch status of a verified citizen incident.
 */
export async function updateIncidentStatus(
  incidentId: string,
  status: "dispatched" | "resolved",
  token?: string
): Promise<ApiResult<CitizenIncident>> {
  const res = await requestJson<CitizenIncident>(
    `/api/v1/directorate/incidents/${encodeURIComponent(incidentId)}`,
    {
      method: "PATCH",
      headers: createAuthHeaders(token),
      body: JSON.stringify({ status }),
    }
  );
  if (res.status === "success") {
    invalidateOverviewMemoryCache();
  }
  return res;
}

/**
 * Submits a multipart citizen outage report for AI verification and geospatial clustering.
 */
export async function submitCitizenReport(
  formData: FormData
): Promise<ApiResult<CitizenReportSubmissionResponse>> {
  const res = await requestJson<CitizenReportSubmissionResponse>("/api/v1/reports", {
    method: "POST",
    body: formData,
  });
  if (res.status === "success" && res.data.verified) {
    invalidateOverviewMemoryCache();
  }
  return res;
}

/**
 * Fetches source synchronization provenance and audit log entries.
 */
export async function fetchProvenanceLogs(options?: {
  forceRetry?: boolean;
}): Promise<ApiResult<ProvenanceLogEntry[]>> {
  return requestJson<ProvenanceLogEntry[]>("/api/v1/provenance", {
    forceRetry: options?.forceRetry,
  });
}
