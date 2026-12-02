import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx
from fastapi import APIRouter, HTTPException, Query, status

from app.config import normalize_governorate_id
from app.db import get_supabase, run_db
from app.schemas import (
    BilingualText,
    DistrictDetailResponse,
    DistrictMetrics,
    GovernorateSummary,
    HourlyThermalPoint,
    InterventionType,
    OverviewKpis,
    OverviewResponse,
)
from app.services.mcda_engine import localize_district_name_ar, parse_factors_json

router = APIRouter(prefix="/api/v1/intelligence", tags=["intelligence"])

OVERVIEW_CACHE_TTL_SECONDS = 60.0
_overview_cache: Dict[str, Tuple[float, OverviewResponse]] = {}


def invalidate_overview_cache() -> None:
    """Clears all cached overview payloads after citizen report submission or ETL sync."""
    _overview_cache.clear()


VALID_INTERVENTIONS = {
    "solar_microgrid",
    "grid_rehab",
    "hybrid_bess",
    "new_substation",
}


def _to_district_metrics(
    row: dict,
    verified_counts: Dict[str, int],
) -> DistrictMetrics:
    raw_int = str(row.get("recommended_intervention") or "grid_rehab")
    intervention: InterventionType = (
        raw_int if raw_int in VALID_INTERVENTIONS else "grid_rehab"  # type: ignore[assignment]
    )
    did = str(row["id"])
    name_en = str(row.get("name_en") or did)
    name_ar = localize_district_name_ar(name_en, row.get("name_ar"))
    return DistrictMetrics(
        id=did,
        governorate_id=str(row["governorate_id"]),
        name=BilingualText(
            en=name_en,
            ar=name_ar,
        ),
        population=int(row.get("population") or 0),
        viirs_nightlight=float(row.get("viirs_nightlight") or 0.0),
        solar_ghi=float(row.get("solar_ghi") or 0.0),
        substations_count=int(row.get("substations_count") or 0),
        hospitals_count=int(row.get("hospitals_count") or 0),
        avg_dist_to_substation_km=float(row.get("avg_dist_to_substation_km") or 0.0),
        current_temp_c=float(row.get("current_temp_c") or 0.0),
        priority_score=float(row.get("priority_score") or 0.0),
        confidence_score=float(row.get("confidence_score") or 0.0),
        alpha_maturity=float(row.get("alpha_maturity") or 0.15),
        recommended_intervention=intervention,
        verified_reports_count=verified_counts.get(did, 0),
    )


async def _fetch_hourly_thermal_from_open_meteo(
    lat: float,
    lng: float,
) -> List[HourlyThermalPoint]:
    params = {
        "latitude": f"{lat:.4f}",
        "longitude": f"{lng:.4f}",
        "hourly": "temperature_2m",
        "forecast_days": "1",
        "timezone": "Asia/Baghdad",
    }
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                "https://api.open-meteo.com/v1/forecast",
                params=params,
                timeout=8.0,
            )
            resp.raise_for_status()
            payload = resp.json()
            hourly = payload.get("hourly") or {}
            times = hourly.get("time") or []
            temps = hourly.get("temperature_2m") or []
            return [
                HourlyThermalPoint(timestamp=str(t), temp_c=float(c))
                for t, c in zip(times, temps)
                if isinstance(c, (int, float))
            ]
    except Exception:
        return []


@router.get("/overview", response_model=OverviewResponse)
async def get_intelligence_overview(
    governorate_id: Optional[str] = Query(default=None),
) -> OverviewResponse:
    """Returns national or governorate-scoped MCDA KPIs, GeoJSON, and priority rankings."""
    canonical_gov_id = normalize_governorate_id(governorate_id)
    cache_key = canonical_gov_id or "__all__"
    cached_entry = _overview_cache.get(cache_key)
    now_mono = time.monotonic()
    if cached_entry is not None:
        cached_at, cached_payload = cached_entry
        if now_mono - cached_at < OVERVIEW_CACHE_TTL_SECONDS:
            return cached_payload

    sb = get_supabase()

    def _query_overview() -> tuple[
        List[dict], List[dict], List[dict], List[dict], Dict[str, Any]
    ]:
        gov_rows = (
            sb.table("governorates")
            .select("id, pcode, name_en, name_ar, centroid_lng, centroid_lat")
            .order("id")
            .execute()
            .data
            or []
        )

        dist_q = sb.table("districts").select(
            "id, governorate_id, name_en, name_ar, population, viirs_nightlight, "
            "solar_ghi, substations_count, hospitals_count, avg_dist_to_substation_km, "
            "current_temp_c, priority_score, confidence_score, alpha_maturity, "
            "recommended_intervention, updated_at"
        )
        if canonical_gov_id:
            dist_q = dist_q.eq("governorate_id", canonical_gov_id)
        dist_rows = dist_q.order("priority_score", desc=True).execute().data or []

        inc_q = (
            sb.table("citizen_incidents")
            .select("district_id, governorate_id")
            .eq("ai_verified", True)
            .in_("status", ["new", "verified", "dispatched"])
        )
        if canonical_gov_id:
            inc_q = inc_q.eq("governorate_id", canonical_gov_id)
        inc_rows = inc_q.execute().data or []

        cluster_q = (
            sb.table("crisis_clusters")
            .select("id, governorate_id")
            .eq("is_verified_crisis", True)
        )
        if canonical_gov_id:
            cluster_q = cluster_q.eq("governorate_id", canonical_gov_id)
        cluster_rows = cluster_q.execute().data or []

        geo_resp = sb.rpc(
            "get_districts_geojson",
            {"p_governorate_id": canonical_gov_id},
        ).execute()
        geojson = (
            geo_resp.data
            if isinstance(geo_resp.data, dict)
            else {"type": "FeatureCollection", "features": []}
        )

        return gov_rows, dist_rows, inc_rows, cluster_rows, geojson

    gov_rows, dist_rows, inc_rows, cluster_rows, geojson = await run_db(
        _query_overview
    )

    verified_by_district: Dict[str, int] = {}
    verified_by_gov: Dict[str, int] = {}
    for row in inc_rows:
        did = row.get("district_id")
        gid = row.get("governorate_id")
        if did:
            verified_by_district[str(did)] = (
                verified_by_district.get(str(did), 0) + 1
            )
        if gid:
            verified_by_gov[str(gid)] = verified_by_gov.get(str(gid), 0) + 1

    district_models = [
        _to_district_metrics(row, verified_by_district) for row in dist_rows
    ]

    priorities_by_gov: Dict[str, List[float]] = {}
    for d in district_models:
        priorities_by_gov.setdefault(d.governorate_id, []).append(d.priority_score)

    governorate_models: List[GovernorateSummary] = []
    for g in gov_rows:
        gid = str(g["id"])
        gov_scores = priorities_by_gov.get(gid, [])
        avg_p = round(sum(gov_scores) / len(gov_scores), 2) if gov_scores else 0.0
        governorate_models.append(
            GovernorateSummary(
                id=gid,
                pcode=str(g["pcode"]),
                name=BilingualText(
                    en=str(g["name_en"]),
                    ar=str(g["name_ar"]),
                ),
                centroid=(float(g["centroid_lng"]), float(g["centroid_lat"])),
                avg_priority=avg_p,
                verified_reports_count=verified_by_gov.get(gid, 0),
            )
        )

    if district_models:
        avg_priority = round(
            sum(d.priority_score for d in district_models) / len(district_models),
            2,
        )
        solar_index = round(
            sum(d.solar_ghi for d in district_models) / len(district_models),
            2,
        )
        grid_deficit_pct = round(min(100.0, avg_priority * 0.72), 1)
        last_synced = str(
            dist_rows[0].get("updated_at") or datetime.now(timezone.utc).isoformat()
        )
    else:
        avg_priority = 0.0
        solar_index = 0.0
        grid_deficit_pct = 0.0
        last_synced = datetime.now(timezone.utc).isoformat()

    if isinstance(geojson, dict) and isinstance(geojson.get("features"), list):
        for feat in geojson["features"]:
            if isinstance(feat, dict) and isinstance(feat.get("properties"), dict):
                props = feat["properties"]
                en_val = str(props.get("name_en") or props.get("name") or "")
                props["name_ar"] = localize_district_name_ar(
                    en_val, props.get("name_ar")
                )

    response = OverviewResponse(
        kpis=OverviewKpis(
            avg_priority=avg_priority,
            grid_deficit_pct=grid_deficit_pct,
            solar_index=solar_index,
            active_verified_crises=len(cluster_rows),
        ),
        districts_geojson=geojson,
        top_priority_districts=district_models[:12],
        governorates=governorate_models,
        last_synced_at=last_synced,
    )
    _overview_cache[cache_key] = (time.monotonic(), response)
    return response


@router.get("/districts/{district_id}", response_model=DistrictDetailResponse)
async def get_district_detail(district_id: str) -> DistrictDetailResponse:
    """Returns district telemetry, explainable MCDA factors, and live hourly thermal curve."""
    sb = get_supabase()

    def _query_district() -> tuple[dict, dict | None, int]:
        dist_resp = (
            sb.table("districts")
            .select(
                "id, governorate_id, name_en, name_ar, population, viirs_nightlight, "
                "solar_ghi, substations_count, hospitals_count, avg_dist_to_substation_km, "
                "current_temp_c, priority_score, confidence_score, alpha_maturity, "
                "recommended_intervention, factors_json, updated_at"
            )
            .eq("id", district_id)
            .limit(1)
            .execute()
        )
        rows = dist_resp.data or []
        if not rows:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"District '{district_id}' not found.",
            )
        dist_row = rows[0]

        gov_resp = (
            sb.table("governorates")
            .select("centroid_lat, centroid_lng")
            .eq("id", dist_row["governorate_id"])
            .limit(1)
            .execute()
        )
        gov_row = (gov_resp.data or [None])[0]

        inc_resp = (
            sb.table("citizen_incidents")
            .select("id", count="exact")
            .eq("district_id", district_id)
            .eq("ai_verified", True)
            .in_("status", ["new", "verified", "dispatched"])
            .execute()
        )
        verified_cnt = int(inc_resp.count or 0)
        return dist_row, gov_row, verified_cnt

    dist_row, gov_row, verified_cnt = await run_db(_query_district)
    base_metrics = _to_district_metrics(dist_row, {district_id: verified_cnt})

    hourly_thermal: List[HourlyThermalPoint] = []
    if gov_row:
        hourly_thermal = await _fetch_hourly_thermal_from_open_meteo(
            float(gov_row["centroid_lat"]),
            float(gov_row["centroid_lng"]),
        )

    factors = parse_factors_json(dist_row.get("factors_json"))
    provenance_ts = str(
        dist_row.get("updated_at") or datetime.now(timezone.utc).isoformat()
    )

    return DistrictDetailResponse(
        **base_metrics.model_dump(),
        factors=factors,
        hourly_thermal_load=hourly_thermal,
        data_provenance_timestamp=provenance_ts,
    )
