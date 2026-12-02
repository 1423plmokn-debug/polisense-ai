from typing import Any, Dict, List, Literal, Optional, Tuple

from pydantic import BaseModel, Field

InterventionType = Literal[
    "solar_microgrid",
    "grid_rehab",
    "hybrid_bess",
    "new_substation",
]

OptimizationStrategy = Literal[
    "max_population",
    "fastest_relief",
    "clean_solar",
]

BudgetCurrency = Literal["USD", "IQD"]
SimulationMode = Literal["fixed_budget", "resolve_deficit"]
IncidentStatus = Literal["new", "verified", "dispatched", "resolved"]
IncidentSeverity = Literal["critical", "medium", "low"]
ProvenanceSyncStatus = Literal["synced", "running", "error"]


class BilingualText(BaseModel):
    en: str
    ar: str


class GovernorateSummary(BaseModel):
    id: str
    pcode: str
    name: BilingualText
    centroid: Tuple[float, float]
    avg_priority: float = 0.0
    verified_reports_count: int = 0


class DistrictMetrics(BaseModel):
    id: str
    governorate_id: str
    name: BilingualText
    population: int = 0
    viirs_nightlight: float = 0.0
    solar_ghi: float = 0.0
    substations_count: int = 0
    hospitals_count: int = 0
    avg_dist_to_substation_km: float = 0.0
    current_temp_c: float = 0.0
    priority_score: float = 0.0
    confidence_score: float = 0.0
    alpha_maturity: float = 0.15
    recommended_intervention: InterventionType = "grid_rehab"
    verified_reports_count: int = 0


class ExplainableFactor(BaseModel):
    key: str
    label: BilingualText
    weight_pct: float
    raw_value: float
    unit: str
    source_name: str


class HourlyThermalPoint(BaseModel):
    timestamp: str
    temp_c: float


class DistrictDetailResponse(DistrictMetrics):
    factors: List[ExplainableFactor] = Field(default_factory=list)
    hourly_thermal_load: List[HourlyThermalPoint] = Field(default_factory=list)
    data_provenance_timestamp: str


class OverviewKpis(BaseModel):
    avg_priority: float = 0.0
    grid_deficit_pct: float = 0.0
    solar_index: float = 0.0
    active_verified_crises: int = 0


class OverviewResponse(BaseModel):
    kpis: OverviewKpis
    districts_geojson: Dict[str, Any]
    top_priority_districts: List[DistrictMetrics] = Field(default_factory=list)
    governorates: List[GovernorateSummary] = Field(default_factory=list)
    last_synced_at: str


class OptimizeRequest(BaseModel):
    budget_usd: float = Field(default=50_000_000.0, ge=0.0)
    currency: Optional[BudgetCurrency] = "USD"
    mode: Optional[SimulationMode] = "fixed_budget"
    strategy: OptimizationStrategy = "max_population"
    governorate_id: Optional[str] = None
    district_id: Optional[str] = None
    fairness_cap: bool = True


class InterventionAllocation(BaseModel):
    district_id: str
    district_name: BilingualText
    governorate_name: BilingualText
    intervention_type: InterventionType
    estimated_cost_usd: float
    citizens_covered: int
    priority_score: float


class OptimizeResponse(BaseModel):
    total_budget_used_usd: float
    total_citizens_covered: int
    deficit_reduction_pct: float
    clean_energy_share_pct: float = 0.0
    projects_selected_count: int
    recommended_budget_usd: Optional[float] = None
    allocations: List[InterventionAllocation] = Field(default_factory=list)
    factor_breakdown: List[ExplainableFactor] = Field(default_factory=list)


class CitizenIncident(BaseModel):
    id: str
    governorate_id: str
    district_id: str
    district_name: BilingualText
    lat: float
    lng: float
    description_text: str
    outage_hours: int
    generator_amp_price_iqd: int
    image_url: str
    ai_verified: bool
    ai_issue_type: str
    ai_severity: IncidentSeverity
    ai_confidence: float
    cluster_id: Optional[str] = None
    status: IncidentStatus
    created_at: str


class IncidentStatusUpdateRequest(BaseModel):
    status: Literal["dispatched", "resolved"]


class CrisisCluster(BaseModel):
    id: str
    governorate_id: str
    district_id: str
    centroid_lat: float
    centroid_lng: float
    report_count: int
    avg_severity: float
    is_verified_crisis: bool


class DirectorateIncidentsResponse(BaseModel):
    governorate: GovernorateSummary
    rls_isolated: bool = True
    clusters: List[CrisisCluster] = Field(default_factory=list)
    incidents: List[CitizenIncident] = Field(default_factory=list)


class CitizenReportSubmissionResponse(BaseModel):
    verified: bool
    report_id: Optional[str] = None
    ai_issue_type: Optional[str] = None
    ai_severity: Optional[str] = None
    ai_confidence: Optional[float] = None
    detected_governorate: Optional[BilingualText] = None
    detected_district: Optional[BilingualText] = None
    cluster_triggered: Optional[bool] = None
    rejection_reason: Optional[BilingualText] = None


class ProvenanceLogEntry(BaseModel):
    id: str
    source_name: str
    source_url: str
    records_updated: int
    synced_at: str
    sync_status: ProvenanceSyncStatus


class EtlSyncResponse(BaseModel):
    status: str
    districts_updated: int
    assets_updated: int
    provenance_entries: List[ProvenanceLogEntry] = Field(default_factory=list)
    synced_at: str
