from typing import Dict, List

from fastapi import APIRouter

from app.config import normalize_governorate_id
from app.db import get_supabase, run_db
from app.schemas import BilingualText, OptimizeRequest, OptimizeResponse
from app.services.optimizer_engine import run_optimization

router = APIRouter(tags=["simulator"])


async def _handle_optimize(payload: OptimizeRequest) -> OptimizeResponse:
    sb = get_supabase()
    canonical_gov_id = normalize_governorate_id(payload.governorate_id)

    def _load_scope() -> tuple[List[dict], List[dict]]:
        gov_rows = (
            sb.table("governorates")
            .select("id, name_en, name_ar")
            .execute()
            .data
            or []
        )

        dist_q = sb.table("districts").select(
            "id, governorate_id, name_en, name_ar, population, solar_ghi, "
            "avg_dist_to_substation_km, priority_score, recommended_intervention, "
            "factors_json"
        )
        if canonical_gov_id:
            dist_q = dist_q.eq("governorate_id", canonical_gov_id)
        if payload.district_id:
            dist_q = dist_q.eq("id", payload.district_id)

        dist_rows = dist_q.order("priority_score", desc=True).execute().data or []
        return gov_rows, dist_rows

    gov_rows, dist_rows = await run_db(_load_scope)
    gov_names: Dict[str, BilingualText] = {
        str(g["id"]): BilingualText(en=str(g["name_en"]), ar=str(g["name_ar"]))
        for g in gov_rows
    }

    return run_optimization(
        request=payload,
        districts=dist_rows,
        gov_names=gov_names,
    )


@router.post("/api/v1/intelligence/optimize", response_model=OptimizeResponse)
async def optimize_intelligence_budget(payload: OptimizeRequest) -> OptimizeResponse:
    """Primary endpoint matching src/lib/api.ts runBudgetOptimization()."""
    return await _handle_optimize(payload)


@router.post("/api/v1/simulator/optimize", response_model=OptimizeResponse)
async def optimize_simulator_budget(payload: OptimizeRequest) -> OptimizeResponse:
    """Route alias for budget simulation optimization."""
    return await _handle_optimize(payload)
