from collections import defaultdict
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp

from app.schemas import (
    BilingualText,
    ExplainableFactor,
    InterventionAllocation,
    InterventionType,
    OptimizationStrategy,
    OptimizeRequest,
    OptimizeResponse,
)
from app.services.mcda_engine import localize_district_name_ar

IQD_PER_USD = 1310.0
CLEAN_INTERVENTION_TIERS: tuple[InterventionType, ...] = (
    "solar_microgrid",
    "hybrid_bess",
)

TIER_SPECS: Dict[InterventionType, Dict[str, float]] = {
    "grid_rehab": {
        "base_cost_usd": 35_000.0,
        "min_cost_usd": 15_000.0,
        "max_cost_usd": 80_000.0,
        "coverage_ratio": 0.04,
        "speed_weight": 1.45,
        "clean_weight": 0.85,
    },
    "solar_microgrid": {
        "base_cost_usd": 380_000.0,
        "min_cost_usd": 150_000.0,
        "max_cost_usd": 1_000_000.0,
        "coverage_ratio": 0.14,
        "speed_weight": 1.15,
        "clean_weight": 1.55,
    },
    "hybrid_bess": {
        "base_cost_usd": 3_200_000.0,
        "min_cost_usd": 1_000_000.0,
        "max_cost_usd": 10_000_000.0,
        "coverage_ratio": 0.35,
        "speed_weight": 1.05,
        "clean_weight": 1.45,
    },
    "new_substation": {
        "base_cost_usd": 14_000_000.0,
        "min_cost_usd": 10_000_000.0,
        "max_cost_usd": 45_000_000.0,
        "coverage_ratio": 0.72,
        "speed_weight": 0.72,
        "clean_weight": 0.75,
    },
}


@dataclass
class CandidateProject:
    district_id: str
    governorate_id: str
    district_name: BilingualText
    governorate_name: BilingualText
    intervention_type: InterventionType
    estimated_cost_usd: float
    citizens_covered: int
    priority_score: float
    solar_ghi: float
    objective_value: float


def _build_candidates_for_district(
    district: dict,
    gov_names: Dict[str, BilingualText],
    strategy: OptimizationStrategy,
) -> List[CandidateProject]:
    dist_id = str(district["id"])
    gov_id = str(district["governorate_id"])
    pop = max(int(district.get("population") or 0), 5_000)
    priority = max(1.0, float(district.get("priority_score") or 0.0))
    solar_ghi = max(0.0, float(district.get("solar_ghi") or 0.0))
    dist_gap = max(0.5, float(district.get("avg_dist_to_substation_km") or 0.0))
    recommended = str(district.get("recommended_intervention") or "grid_rehab")

    name_en = str(district.get("name_en") or dist_id)
    d_name = BilingualText(
        en=name_en,
        ar=localize_district_name_ar(name_en, district.get("name_ar")),
    )
    g_name = gov_names.get(gov_id, BilingualText(en=gov_id, ar=gov_id))

    deficit_factor = max(0.15, priority / 100.0)
    pop_scale = max(0.5, min(2.2, pop / 180_000.0))
    gap_scale = max(0.8, min(1.5, 0.85 + dist_gap / 30.0))

    candidates: List[CandidateProject] = []
    for tier, spec in TIER_SPECS.items():
        raw_cost = spec["base_cost_usd"] * (0.75 + 0.25 * pop_scale) * (
            gap_scale if tier in ("hybrid_bess", "new_substation") else 1.0
        )
        cost = round(
            max(spec["min_cost_usd"], min(spec["max_cost_usd"], raw_cost)),
            2,
        )

        raw_covered = int(
            round(pop * spec["coverage_ratio"] * (0.5 + 0.5 * deficit_factor))
        )
        covered = max(500, min(pop, raw_covered))

        rec_bonus = 1.15 if tier == recommended else 1.0
        if strategy == "max_population":
            obj = float(covered) * (0.65 + priority / 100.0) * rec_bonus
        elif strategy == "fastest_relief":
            obj = (
                priority
                * spec["speed_weight"]
                * max(1.0, covered / 1_000.0)
                * rec_bonus
            )
        else:  # clean_solar
            solar_mult = max(0.5, solar_ghi / 5.5)
            obj = (
                priority
                * spec["clean_weight"]
                * solar_mult
                * max(1.0, covered / 1_000.0)
                * rec_bonus
            )

        candidates.append(
            CandidateProject(
                district_id=dist_id,
                governorate_id=gov_id,
                district_name=d_name,
                governorate_name=g_name,
                intervention_type=tier,
                estimated_cost_usd=cost,
                citizens_covered=covered,
                priority_score=round(priority, 2),
                solar_ghi=solar_ghi,
                objective_value=max(1.0, obj),
            )
        )

    return candidates


def _solve_fixed_budget_milp(
    candidates: List[CandidateProject],
    budget_usd: float,
    fairness_cap: bool,
    single_district_mode: bool,
) -> List[CandidateProject]:
    affordable = [c for c in candidates if c.estimated_cost_usd <= budget_usd]
    if not affordable:
        return []

    n = len(affordable)
    c_obj = np.array([-cand.objective_value for cand in affordable], dtype=float)

    rows: List[np.ndarray] = []
    upper_bounds: List[float] = []

    # 1. Total budget cap constraint
    cost_row = np.array([cand.estimated_cost_usd for cand in affordable], dtype=float)
    rows.append(cost_row)
    upper_bounds.append(budget_usd)

    # 2. District mutual exclusivity: max 1 primary intervention per district
    #    (unless targeting a single district, where multi-tier stack is allowed)
    if not single_district_mode:
        by_district: Dict[str, List[int]] = defaultdict(list)
        for idx, cand in enumerate(affordable):
            by_district[cand.district_id].append(idx)

        for indices in by_district.values():
            if len(indices) > 1:
                row = np.zeros(n, dtype=float)
                for idx in indices:
                    row[idx] = 1.0
                rows.append(row)
                upper_bounds.append(1.0)

    # 3. Governorate fairness cap (max 35% of budget per governorate when >=3 governorates exist)
    gov_indices: Dict[str, List[int]] = defaultdict(list)
    for idx, cand in enumerate(affordable):
        gov_indices[cand.governorate_id].append(idx)

    if fairness_cap and len(gov_indices) >= 3:
        cap_usd = budget_usd * 0.35
        for indices in gov_indices.values():
            row = np.zeros(n, dtype=float)
            for idx in indices:
                row[idx] = affordable[idx].estimated_cost_usd
            rows.append(row)
            upper_bounds.append(cap_usd)

    A = np.vstack(rows)
    lb = np.full(len(upper_bounds), -np.inf, dtype=float)
    ub = np.array(upper_bounds, dtype=float)

    res = milp(
        c=c_obj,
        integrality=np.ones(n, dtype=int),
        bounds=Bounds(0.0, 1.0),
        constraints=LinearConstraint(A, lb, ub),
    )

    if res.success and res.x is not None:
        selected = [affordable[i] for i in range(n) if res.x[i] >= 0.5]
        if selected:
            return sorted(selected, key=lambda x: x.priority_score, reverse=True)

    # Deterministic greedy fallback weighted by objective/cost efficiency
    ranked = sorted(
        affordable,
        key=lambda x: x.objective_value / max(1.0, x.estimated_cost_usd),
        reverse=True,
    )
    selected_greedy: List[CandidateProject] = []
    used_districts: set[str] = set()
    spent_by_gov: Dict[str, float] = defaultdict(float)
    remaining = budget_usd
    cap_per_gov = budget_usd * 0.35 if (fairness_cap and len(gov_indices) >= 3) else budget_usd

    for cand in ranked:
        if not single_district_mode and cand.district_id in used_districts:
            continue
        if cand.estimated_cost_usd > remaining:
            continue
        if spent_by_gov[cand.governorate_id] + cand.estimated_cost_usd > cap_per_gov:
            continue
        selected_greedy.append(cand)
        used_districts.add(cand.district_id)
        spent_by_gov[cand.governorate_id] += cand.estimated_cost_usd
        remaining -= cand.estimated_cost_usd

    return selected_greedy


def _solve_resolve_deficit(
    districts: List[dict],
    gov_names: Dict[str, BilingualText],
    strategy: OptimizationStrategy,
) -> List[CandidateProject]:
    """
    Reverse Budget Mode: selects the optimal intervention per district in scope
    needed to resolve its current MCDA grid deficit.
    """
    selected: List[CandidateProject] = []
    for dist in districts:
        candidates = _build_candidates_for_district(dist, gov_names, strategy)
        if not candidates:
            continue

        priority = float(dist.get("priority_score") or 0.0)
        pop = int(dist.get("population") or 0)
        solar = float(dist.get("solar_ghi") or 0.0)
        gap_km = float(dist.get("avg_dist_to_substation_km") or 0.0)

        if strategy == "clean_solar" and solar >= 5.0:
            preferred: InterventionType = "hybrid_bess" if pop >= 100_000 else "solar_microgrid"
        elif strategy == "fastest_relief":
            preferred = "solar_microgrid" if priority >= 55.0 else "grid_rehab"
        else:
            if gap_km >= 14.0 or pop >= 220_000:
                preferred = "new_substation"
            elif priority >= 65.0 or pop >= 90_000:
                preferred = "hybrid_bess"
            elif priority >= 35.0:
                preferred = "solar_microgrid"
            else:
                preferred = "grid_rehab"

        chosen = next(
            (c for c in candidates if c.intervention_type == preferred),
            candidates[0],
        )
        selected.append(chosen)

    return sorted(selected, key=lambda x: x.priority_score, reverse=True)


def run_optimization(
    *,
    request: OptimizeRequest,
    districts: List[dict],
    gov_names: Dict[str, BilingualText],
) -> OptimizeResponse:
    """Executes open-scale MILP budget optimization or reverse deficit estimation."""
    if not districts:
        return OptimizeResponse(
            total_budget_used_usd=0.0,
            total_citizens_covered=0,
            deficit_reduction_pct=0.0,
            clean_energy_share_pct=0.0,
            projects_selected_count=0,
            recommended_budget_usd=0.0 if request.mode == "resolve_deficit" else None,
            allocations=[],
            factor_breakdown=[],
        )

    scoped_districts = districts
    if request.district_id:
        scoped_districts = [
            d for d in districts if str(d["id"]) == request.district_id
        ] or districts

    if request.mode == "resolve_deficit":
        selected = _solve_resolve_deficit(
            scoped_districts,
            gov_names,
            request.strategy,
        )
    else:
        candidates: List[CandidateProject] = []
        for dist in scoped_districts:
            candidates.extend(
                _build_candidates_for_district(dist, gov_names, request.strategy)
            )
        selected = _solve_fixed_budget_milp(
            candidates=candidates,
            budget_usd=max(0.0, float(request.budget_usd)),
            fairness_cap=request.fairness_cap,
            single_district_mode=bool(request.district_id),
        )

    total_budget_used = round(sum(s.estimated_cost_usd for s in selected), 2)
    clean_budget_used = sum(
        s.estimated_cost_usd
        for s in selected
        if s.intervention_type in CLEAN_INTERVENTION_TIERS
    )
    if total_budget_used > 0:
        clean_energy_share_pct = round(
            min(100.0, (clean_budget_used / total_budget_used) * 100.0),
            1,
        )
    elif selected:
        clean_count = sum(
            1 for s in selected if s.intervention_type in CLEAN_INTERVENTION_TIERS
        )
        clean_energy_share_pct = round((clean_count / len(selected)) * 100.0, 1)
    else:
        clean_energy_share_pct = 0.0

    total_covered = sum(s.citizens_covered for s in selected)
    total_pop = max(1, sum(max(int(d.get("population") or 0), 5_000) for d in scoped_districts))

    avg_selected_priority = (
        sum(s.priority_score for s in selected) / len(selected) if selected else 0.0
    )
    coverage_share = min(1.0, total_covered / total_pop)
    deficit_reduction_pct = round(
        min(95.0, coverage_share * (0.45 + 0.55 * (avg_selected_priority / 100.0)) * 100.0),
        2,
    )

    allocations = [
        InterventionAllocation(
            district_id=s.district_id,
            district_name=s.district_name,
            governorate_name=s.governorate_name,
            intervention_type=s.intervention_type,
            estimated_cost_usd=s.estimated_cost_usd,
            citizens_covered=s.citizens_covered,
            priority_score=s.priority_score,
        )
        for s in selected
    ]

    factor_acc: Dict[str, Tuple[ExplainableFactor, float, float, int]] = {}
    for dist in scoped_districts:
        raw_factors = dist.get("factors_json")
        if not isinstance(raw_factors, list):
            continue
        for item in raw_factors:
            if not isinstance(item, dict):
                continue
            try:
                f = ExplainableFactor.model_validate(item)
            except Exception:
                continue
            prev = factor_acc.get(f.key)
            if prev is None:
                factor_acc[f.key] = (f, f.weight_pct, f.raw_value, 1)
            else:
                factor_acc[f.key] = (
                    prev[0],
                    prev[1] + f.weight_pct,
                    prev[2] + f.raw_value,
                    prev[3] + 1,
                )

    factor_breakdown: List[ExplainableFactor] = []
    for template, sum_w, sum_r, cnt in factor_acc.values():
        factor_breakdown.append(
            ExplainableFactor(
                key=template.key,
                label=template.label,
                weight_pct=round(sum_w / cnt, 1),
                raw_value=round(sum_r / cnt, 2),
                unit=template.unit,
                source_name=template.source_name,
            )
        )

    return OptimizeResponse(
        total_budget_used_usd=total_budget_used,
        total_citizens_covered=total_covered,
        deficit_reduction_pct=deficit_reduction_pct,
        clean_energy_share_pct=clean_energy_share_pct,
        projects_selected_count=len(allocations),
        recommended_budget_usd=(
            total_budget_used if request.mode == "resolve_deficit" else None
        ),
        allocations=allocations,
        factor_breakdown=factor_breakdown,
    )
