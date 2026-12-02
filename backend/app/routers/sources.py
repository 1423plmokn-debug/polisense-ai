from typing import List

from fastapi import APIRouter

from app.db import get_supabase, run_db
from app.routers.intelligence import invalidate_overview_cache
from app.schemas import EtlSyncResponse, ProvenanceLogEntry
from app.services.etl_pipeline import run_full_etl

router = APIRouter(tags=["sources"])


async def _fetch_provenance_impl() -> List[ProvenanceLogEntry]:
    sb = get_supabase()
    resp = await run_db(
        lambda: sb.table("data_provenance_logs")
        .select("id, source_name, source_url, records_updated, synced_at, sync_status")
        .order("synced_at", desc=True)
        .execute()
    )
    rows = resp.data or []
    return [
        ProvenanceLogEntry(
            id=str(row["id"]),
            source_name=str(row["source_name"]),
            source_url=str(row["source_url"]),
            records_updated=int(row["records_updated"]),
            synced_at=str(row["synced_at"]),
            sync_status=row["sync_status"],
        )
        for row in rows
    ]


@router.get("/api/v1/provenance", response_model=List[ProvenanceLogEntry])
async def get_provenance_logs_primary() -> List[ProvenanceLogEntry]:
    """Primary endpoint matching src/lib/api.ts fetchProvenanceLogs()."""
    return await _fetch_provenance_impl()


@router.get("/api/v1/sources/provenance", response_model=List[ProvenanceLogEntry])
async def get_provenance_logs_alias() -> List[ProvenanceLogEntry]:
    """Route alias for source provenance audit logs."""
    return await _fetch_provenance_impl()


@router.post("/api/v1/admin/sync-etl", response_model=EtlSyncResponse)
async def trigger_admin_etl_sync() -> EtlSyncResponse:
    """Triggers real-data geospatial ETL ingestion on demand."""
    res = await run_full_etl()
    invalidate_overview_cache()
    return res


@router.post("/api/v1/sources/sync", response_model=EtlSyncResponse)
async def trigger_sources_etl_sync() -> EtlSyncResponse:
    """Route alias for triggering real-data geospatial ETL ingestion."""
    res = await run_full_etl()
    invalidate_overview_cache()
    return res
