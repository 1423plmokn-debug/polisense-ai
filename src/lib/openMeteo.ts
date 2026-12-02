export interface OpenMeteoHourlyPoint {
  timestamp: string;
  hourLabel: string;
  tempC: number;
}

export interface OpenMeteoThermalSummary {
  latitude: number;
  longitude: number;
  timezone: string;
  currentTempC: number;
  peakTempC: number;
  minTempC: number;
  peakTimestamp: string;
  fetchedAt: string;
  hourly: OpenMeteoHourlyPoint[];
}

export type OpenMeteoResult =
  | { status: "success"; data: OpenMeteoThermalSummary }
  | { status: "error"; message: string };

interface RawOpenMeteoResponse {
  latitude?: number;
  longitude?: number;
  timezone?: string;
  current?: {
    time?: string;
    temperature_2m?: number;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: Array<number | null>;
  };
}

const OPEN_METEO_BASE = "https://api.open-meteo.com/v1/forecast";
const OPEN_METEO_TIMEOUT_MS = 10_000;

function extractHourLabel(isoTimestamp: string): string {
  const timePart = isoTimestamp.split("T")[1];
  if (!timePart) return isoTimestamp;
  return timePart.slice(0, 5);
}

/**
 * Fetches live real-time hourly air temperature forecast from the public Open-Meteo API
 * for any Iraqi governorate or district coordinate (Asia/Baghdad timezone, zero API key required).
 */
export async function fetchOpenMeteoThermal(
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<OpenMeteoResult> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, OPEN_METEO_TIMEOUT_MS);

  const handleExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      return { status: "error", message: "Open-Meteo request aborted." };
    }
    signal.addEventListener("abort", handleExternalAbort, { once: true });
  }

  const params = new URLSearchParams({
    latitude: latitude.toFixed(4),
    longitude: longitude.toFixed(4),
    hourly: "temperature_2m",
    current: "temperature_2m",
    forecast_days: "1",
    timezone: "Asia/Baghdad",
  });

  try {
    const response = await fetch(`${OPEN_METEO_BASE}?${params.toString()}`, {
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        status: "error",
        message: `Open-Meteo responded with HTTP ${response.status}`,
      };
    }

    const payload = (await response.json()) as RawOpenMeteoResponse;
    const rawTimes = payload.hourly?.time ?? [];
    const rawTemps = payload.hourly?.temperature_2m ?? [];

    const hourly: OpenMeteoHourlyPoint[] = [];
    for (let i = 0; i < Math.min(rawTimes.length, rawTemps.length); i++) {
      const temp = rawTemps[i];
      if (typeof temp === "number" && Number.isFinite(temp)) {
        hourly.push({
          timestamp: rawTimes[i],
          hourLabel: extractHourLabel(rawTimes[i]),
          tempC: temp,
        });
      }
    }

    if (hourly.length === 0) {
      return {
        status: "error",
        message: "Open-Meteo returned empty hourly temperature data.",
      };
    }

    let peakPoint = hourly[0];
    let minTempC = hourly[0].tempC;
    for (const point of hourly) {
      if (point.tempC > peakPoint.tempC) {
        peakPoint = point;
      }
      if (point.tempC < minTempC) {
        minTempC = point.tempC;
      }
    }

    const currentTempC =
      typeof payload.current?.temperature_2m === "number" &&
      Number.isFinite(payload.current.temperature_2m)
        ? payload.current.temperature_2m
        : hourly[0].tempC;

    return {
      status: "success",
      data: {
        latitude: payload.latitude ?? latitude,
        longitude: payload.longitude ?? longitude,
        timezone: payload.timezone ?? "Asia/Baghdad",
        currentTempC,
        peakTempC: peakPoint.tempC,
        minTempC,
        peakTimestamp: peakPoint.timestamp,
        fetchedAt: payload.current?.time ?? hourly[0].timestamp,
        hourly,
      },
    };
  } catch (error: unknown) {
    return {
      status: "error",
      message:
        error instanceof Error && error.message
          ? error.message
          : "Unable to reach Open-Meteo Forecast API.",
    };
  } finally {
    clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener("abort", handleExternalAbort);
    }
  }
}
