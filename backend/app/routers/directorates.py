from typing import Dict, List, Optional

from fastapi import APIRouter, Header, HTTPException, Query, status

from app.config import normalize_governorate_id
from app.db import get_supabase, run_db, verify_directorate_bearer
from app.routers.intelligence import invalidate_overview_cache
from app.schemas import (
    BilingualText,
    CitizenIncident,
    CrisisCluster,
    DirectorateIncidentsResponse,
    GovernorateSummary,
    IncidentStatus,
    IncidentStatusUpdateRequest,
)
from app.services.mcda_engine import localize_district_name_ar

router = APIRouter(tags=["directorates"])


def _map_incident(
    row: dict,
    district_names: Dict[str, BilingualText],
    fallback_gov_name: BilingualText,
) -> CitizenIncident:
    did = str(row.get("district_id") or "")
    return CitizenIncident(
        id=str(row["id"]),
        governorate_id=str(row["governorate_id"]),
        district_id=did or str(row["governorate_id"]),
        district_name=district_names.get(did, fallback_gov_name),
        lat=float(row["lat"]),
        lng=float(row["lng"]),
        description_text=str(row.get("description_text") or ""),
        outage_hours=int(row.get("outage_hours") or 0),
        generator_amp_price_iqd=int(row.get("generator_amp_price_iqd") or 0),
        image_url=str(row.get("image_url") or ""),
        ai_verified=bool(row.get("ai_verified")),
        ai_issue_type=str(row.get("ai_issue_type") or "Grid Fault"),
        ai_severity=row.get("ai_severity") or "medium",
        ai_confidence=float(row.get("ai_confidence") or 0.0),
        cluster_id=str(row["cluster_id"]) if row.get("cluster_id") else None,
        status=row.get("status") or "new",
        created_at=str(row.get("created_at") or ""),
    )


async def _get_directorate_incidents_impl(
    governorate_id: str,
    status_filter: Optional[IncidentStatus],
    authorization: Optional[str],
) -> DirectorateIncidentsResponse:
    canonical_gov_id = normalize_governorate_id(governorate_id)
    if not canonical_gov_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="governorate_id query parameter is required.",
        )

    await verify_directorate_bearer(authorization, canonical_gov_id)
    sb = get_supabase()

    def _query_directorate() -> tuple[dict, List[dict], List[dict], List[dict]]:
        gov_rows = (
            sb.table("governorates")
            .select("id, pcode, name_en, name_ar, centroid_lng, centroid_lat")
            .eq("id", canonical_gov_id)
            .limit(1)
            .execute()
            .data
            or []
        )
        if not gov_rows:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Governorate '{governorate_id}' not found.",
            )
        gov_row = gov_rows[0]

        dist_rows = (
            sb.table("districts")
            .select("id, name_en, name_ar, priority_score")
            .eq("governorate_id", canonical_gov_id)
            .execute()
            .data
            or []
        )

        cluster_rows = (
            sb.table("crisis_clusters")
            .select(
                "id, governorate_id, district_id, centroid_lat, centroid_lng, "
                "report_count, avg_severity, is_verified_crisis"
            )
            .eq("governorate_id", canonical_gov_id)
            .order("updated_at", desc=True)
            .execute()
            .data
            or []
        )

        inc_q = (
            sb.table("citizen_incidents")
            .select(
                "id, governorate_id, district_id, lat, lng, description_text, "
                "outage_hours, generator_amp_price_iqd, image_url, ai_verified, "
                "ai_issue_type, ai_severity, ai_confidence, cluster_id, status, created_at"
            )
            .eq("governorate_id", canonical_gov_id)
            .eq("ai_verified", True)
        )
        if status_filter:
            inc_q = inc_q.eq("status", status_filter)
        inc_rows = inc_q.order("created_at", desc=True).execute().data or []

        return gov_row, dist_rows, cluster_rows, inc_rows

    gov_row, dist_rows, cluster_rows, inc_rows = await run_db(_query_directorate)

    gov_name = BilingualText(
        en=str(gov_row["name_en"]),
        ar=str(gov_row["name_ar"]),
    )
    district_names: Dict[str, BilingualText] = {
        str(d["id"]): BilingualText(
            en=str(d["name_en"]),
            ar=localize_district_name_ar(str(d["name_en"]), d.get("name_ar")),
        )
        for d in dist_rows
    }

    avg_priority = (
        round(
            sum(float(d.get("priority_score") or 0.0) for d in dist_rows)
            / len(dist_rows),
            2,
        )
        if dist_rows
        else 0.0
    )

    gov_summary = GovernorateSummary(
        id=str(gov_row["id"]),
        pcode=str(gov_row["pcode"]),
        name=gov_name,
        centroid=(float(gov_row["centroid_lng"]), float(gov_row["centroid_lat"])),
        avg_priority=avg_priority,
        verified_reports_count=len(inc_rows),
    )

    clusters = [
        CrisisCluster(
            id=str(c["id"]),
            governorate_id=str(c["governorate_id"]),
            district_id=str(c.get("district_id") or canonical_gov_id),
            centroid_lat=float(c["centroid_lat"]),
            centroid_lng=float(c["centroid_lng"]),
            report_count=int(c["report_count"]),
            avg_severity=float(c["avg_severity"]),
            is_verified_crisis=bool(c["is_verified_crisis"]),
        )
        for c in cluster_rows
    ]

    incidents = [
        _map_incident(row, district_names, gov_name) for row in inc_rows
    ]

    return DirectorateIncidentsResponse(
        governorate=gov_summary,
        rls_isolated=True,
        clusters=clusters,
        incidents=incidents,
    )


async def _patch_incident_status_impl(
    incident_id: str,
    payload: IncidentStatusUpdateRequest,
    authorization: Optional[str],
) -> CitizenIncident:
    sb = get_supabase()

    existing_resp = await run_db(
        lambda: sb.table("citizen_incidents")
        .select("id, governorate_id, district_id")
        .eq("id", incident_id)
        .limit(1)
        .execute()
    )
    existing_rows = existing_resp.data or []
    if not existing_rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Incident '{incident_id}' not found.",
        )

    gov_id = str(existing_rows[0]["governorate_id"])
    await verify_directorate_bearer(authorization, gov_id)

    def _update_and_fetch() -> tuple[dict, dict, dict | None]:
        upd_resp = (
            sb.table("citizen_incidents")
            .update({"status": payload.status})
            .eq("id", incident_id)
            .execute()
        )
        updated = (upd_resp.data or [None])[0]
        if not updated:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Failed to update incident '{incident_id}'.",
            )

        gov_row = (
            sb.table("governorates")
            .select("name_en, name_ar")
            .eq("id", gov_id)
            .limit(1)
            .execute()
            .data
            or [{"name_en": gov_id, "name_ar": gov_id}]
        )[0]

        dist_row = None
        if updated.get("district_id"):
            dist_list = (
                sb.table("districts")
                .select("id, name_en, name_ar")
                .eq("id", updated["district_id"])
                .limit(1)
                .execute()
                .data
                or []
            )
            dist_row = dist_list[0] if dist_list else None

        return updated, gov_row, dist_row

    updated, gov_row, dist_row = await run_db(_update_and_fetch)

    if payload.status == "resolved":
        await run_db(
            lambda: sb.rpc(
                "recompute_governorate_clusters",
                {"p_governorate_id": gov_id},
            ).execute()
        )

    fallback_name = BilingualText(
        en=str(gov_row["name_en"]),
        ar=str(gov_row["name_ar"]),
    )
    dist_map: Dict[str, BilingualText] = {}
    if dist_row:
        dist_en = str(dist_row["name_en"])
        dist_map[str(dist_row["id"])] = BilingualText(
            en=dist_en,
            ar=localize_district_name_ar(dist_en, dist_row.get("name_ar")),
        )

    invalidate_overview_cache()

    return _map_incident(updated, dist_map, fallback_name)


@router.get("/api/v1/directorate/incidents", response_model=DirectorateIncidentsResponse)
async def get_directorate_incidents_primary(
    governorate_id: str = Query(...),
    status_filter: Optional[IncidentStatus] = Query(default=None, alias="status"),
    authorization: Optional[str] = Header(default=None),
) -> DirectorateIncidentsResponse:
    """Primary endpoint matching src/lib/api.ts fetchDirectorateIncidents()."""
    return await _get_directorate_incidents_impl(
        governorate_id=governorate_id,
        status_filter=status_filter,
        authorization=authorization,
    )


@router.get("/api/v1/directorates/incidents", response_model=DirectorateIncidentsResponse)
async def get_directorate_incidents_alias(
    governorate_id: str = Query(...),
    status_filter: Optional[IncidentStatus] = Query(default=None, alias="status"),
    authorization: Optional[str] = Header(default=None),
) -> DirectorateIncidentsResponse:
    """Route alias for directorate incidents query."""
    return await _get_directorate_incidents_impl(
        governorate_id=governorate_id,
        status_filter=status_filter,
        authorization=authorization,
    )


@router.patch("/api/v1/directorate/incidents/{incident_id}", response_model=CitizenIncident)
async def patch_directorate_incident_primary(
    incident_id: str,
    payload: IncidentStatusUpdateRequest,
    authorization: Optional[str] = Header(default=None),
) -> CitizenIncident:
    """Primary endpoint matching src/lib/api.ts updateIncidentStatus()."""
    return await _patch_incident_status_impl(
        incident_id=incident_id,
        payload=payload,
        authorization=authorization,
    )


@router.patch("/api/v1/directorates/incidents/{incident_id}", response_model=CitizenIncident)
async def patch_directorate_incident_alias(
    incident_id: str,
    payload: IncidentStatusUpdateRequest,
    authorization: Optional[str] = Header(default=None),
) -> CitizenIncident:
    """Route alias for directorate incident status update."""
    return await _patch_incident_status_impl(
        incident_id=incident_id,
        payload=payload,
        authorization=authorization,
    )
