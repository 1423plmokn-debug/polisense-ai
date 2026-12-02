import type * as GeoJSON from "geojson";

export type Locale = "en" | "ar";

export type UserRole = "public" | "ministry" | "directorate";

export type BilingualText = {
  en: string;
  ar: string;
};

export interface GovernorateSummary {
  id: string;
  pcode: string;
  name: BilingualText;
  centroid: [number, number];
  avg_priority: number;
  verified_reports_count: number;
}

export type InterventionType =
  | "solar_microgrid"
  | "grid_rehab"
  | "hybrid_bess"
  | "new_substation";

export interface DistrictMetrics {
  id: string;
  governorate_id: string;
  name: BilingualText;
  population: number;
  viirs_nightlight: number;
  solar_ghi: number;
  substations_count: number;
  hospitals_count: number;
  avg_dist_to_substation_km: number;
  current_temp_c: number;
  priority_score: number;
  confidence_score: number;
  alpha_maturity: number;
  recommended_intervention: InterventionType;
  verified_reports_count: number;
}

export interface ExplainableFactor {
  key: string;
  label: BilingualText;
  weight_pct: number;
  raw_value: number;
  unit: string;
  source_name: string;
}

export interface DistrictDetailResponse extends DistrictMetrics {
  factors: ExplainableFactor[];
  hourly_thermal_load: Array<{ timestamp: string; temp_c: number }>;
  data_provenance_timestamp: string;
}

export interface OverviewKpis {
  avg_priority: number;
  grid_deficit_pct: number;
  solar_index: number;
  active_verified_crises: number;
}

export interface OverviewResponse {
  kpis: OverviewKpis;
  districts_geojson: GeoJSON.FeatureCollection;
  top_priority_districts: DistrictMetrics[];
  governorates: GovernorateSummary[];
  last_synced_at: string;
}

export type OptimizationStrategy =
  | "max_population"
  | "fastest_relief"
  | "clean_solar";

export type BudgetCurrency = "USD" | "IQD";

export type SimulationMode = "fixed_budget" | "resolve_deficit";

export interface OptimizeRequest {
  budget_usd: number;
  currency?: BudgetCurrency;
  mode?: SimulationMode;
  strategy: OptimizationStrategy;
  governorate_id?: string | null;
  district_id?: string | null;
  fairness_cap: boolean;
}

export interface InterventionAllocation {
  district_id: string;
  district_name: BilingualText;
  governorate_name: BilingualText;
  intervention_type: InterventionType;
  estimated_cost_usd: number;
  citizens_covered: number;
  priority_score: number;
}

export interface OptimizeResponse {
  total_budget_used_usd: number;
  total_citizens_covered: number;
  deficit_reduction_pct: number;
  clean_energy_share_pct?: number;
  projects_selected_count: number;
  recommended_budget_usd?: number;
  allocations: InterventionAllocation[];
  factor_breakdown: ExplainableFactor[];
}

export type IncidentStatus = "new" | "verified" | "dispatched" | "resolved";

export interface CitizenIncident {
  id: string;
  governorate_id: string;
  district_id: string;
  district_name: BilingualText;
  lat: number;
  lng: number;
  description_text: string;
  outage_hours: number;
  generator_amp_price_iqd: number;
  image_url: string;
  ai_verified: boolean;
  ai_issue_type: string;
  ai_severity: "critical" | "medium" | "low";
  ai_confidence: number;
  cluster_id: string | null;
  status: IncidentStatus;
  created_at: string;
}

export interface CrisisCluster {
  id: string;
  governorate_id: string;
  district_id: string;
  centroid_lat: number;
  centroid_lng: number;
  report_count: number;
  avg_severity: number;
  is_verified_crisis: boolean;
}

export interface DirectorateIncidentsResponse {
  governorate: GovernorateSummary;
  rls_isolated: boolean;
  clusters: CrisisCluster[];
  incidents: CitizenIncident[];
}

export interface CitizenReportSubmissionResponse {
  verified: boolean;
  report_id?: string;
  ai_issue_type?: string;
  ai_severity?: string;
  ai_confidence?: number;
  detected_governorate?: BilingualText;
  detected_district?: BilingualText;
  cluster_triggered?: boolean;
  rejection_reason?: BilingualText;
}

export interface ProvenanceLogEntry {
  id: string;
  source_name: string;
  source_url: string;
  records_updated: number;
  synced_at: string;
  sync_status: "synced" | "running" | "error";
}

export type ApiResult<T> =
  | { status: "success"; data: T }
  | { status: "offline"; message: string }
  | { status: "error"; message: string; statusCode?: number };
