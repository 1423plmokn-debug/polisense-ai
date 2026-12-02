import math
from typing import Any, Dict, List, Optional, Tuple

from app.schemas import BilingualText, ExplainableFactor, InterventionType

# Official Arabic names/transliterations for Iraq ADM2 districts (101 geoBoundaries districts)
IRAQ_DISTRICT_NAMES_AR: Dict[str, str] = {
    "Abu Al-Khaseeb": "أبو الخصيب",
    "Afaq": "عفك",
    "Ain Al-Tamur": "عين التمر",
    "Al-Adhamiya": "الأعظمية",
    "Al-Amadiya": "العمادية",
    "Al-Amara": "العمارة",
    "Al-Baaj": "البعاج",
    "Al-Basrah": "البصرة",
    "Al-Chibayish": "الجبايش",
    "Al-Daur": "الدور",
    "Al-Diwaniya": "الديوانية",
    "Al-Falluja": "الفلوجة",
    "Al-Faw": "الفاو",
    "Al-Hai": "الحي",
    "Al-Hamdaniya": "الحمدانية",
    "Al-Hamza": "الحمزة",
    "Al-Hashimiya": "الهاشمية",
    "Al-Hatra": "الحضر",
    "Al-Hawiga": "الحويجة",
    "Al-Hilla": "الحلة",
    "Al-Hindiya": "الهندية",
    "Al-Kadhmiyah": "الكاظمية",
    "Al-Kahla": "الكحلاء",
    "Al-Kaim": "القائم",
    "Al-Karkh": "الكرخ",
    "Al-Khalis": "الخالص",
    "Al-Khidhir": "الخضر",
    "Al-Kufa": "الكوفة",
    "Al-Kut": "الكوت",
    "Al-Mada'in": "المدائن",
    "Al-Mahaweel": "المحاويل",
    "Al-Mahmoudiya": "المحمودية",
    "Al-Maimouna": "الميمونة",
    "Al-Manathera": "المناذرة",
    "Al-Mejar Al-Kabir": "المجر الكبير",
    "Al-Midaina": "المدينة",
    "Al-Mosul": "الموصل",
    "Al-Muqdadiya": "المقدادية",
    "Al-Mussyab": "المسيب",
    "Al-Najaf": "النجف",
    "Al-Namaniya": "النعمانية",
    "Al-Nasiriya": "الناصرية",
    "Al-Qurna": "القرنة",
    "Al-Ramadi": "الرمادي",
    "Al-Rifai": "الرفاعي",
    "Al-Risafa": "الرصافة",
    "Al-Rumaitha": "الرميثة",
    "Al-Rutba": "الرطبة",
    "Al-Salman": "السلمان",
    "Al-Samawa": "السماوة",
    "Al-Shamiya": "الشامية",
    "Al-Shatra": "الشطرة",
    "Al-Shikhan": "الشيخان",
    "Al-Shirqat": "الشرقاط",
    "Al-Sulaymaniyah": "السليمانية",
    "Al-Suwaira": "الصويرة",
    "Al-Thawra": "الصدر (الثورة)",
    "Al-Zibar": "الزيبار",
    "Al-Zubair": "الزبير",
    "Ali Al-Gharbi": "علي الغربي",
    "Ana": "عانة",
    "Aqra": "عقرة",
    "Badra": "بدرة",
    "Balad": "بلد",
    "Baladruz": "بلدروز",
    "Baquba": "بعقوبة",
    "Beygee": "بيجي",
    "Chamchamal": "جمجمال",
    "Daquq": "داقوق",
    "Derbendikhan": "دربندخان",
    "Dibis": "دبس",
    "Dokan": "دوكان",
    "Duhok": "دهوك",
    "Erbil": "أربيل",
    "Haditha": "حديثة",
    "Halabcha": "حلبجة",
    "Heet": "هيت",
    "Kalar": "كلار",
    "Kerbela": "كربلاء",
    "Khanaqin": "خانقين",
    "Kifri": "كفري",
    "Kirkuk": "كركوك",
    "Koysinjaq": "كويسنجق",
    "Makhmour": "مخمور",
    "Panjwin": "بنجوين",
    "Pshdar": "بشدر",
    "Qalat Saleh": "قلعة صالح",
    "Rania": "رانيا",
    "Rawanduz": "رواندز",
    "Samarra": "سامراء",
    "Shaqlawa": "شقلاوة",
    "Sharbazher": "شارباژێڕ",
    "Shat Al-Arab": "شط العرب",
    "Sinjar": "سنجار",
    "Sumail": "سميل",
    "Suq Al-Shoyokh": "سوق الشيوخ",
    "Telafar": "تلعفر",
    "Tikrit": "تكريت",
    "Tilkaef": "تلكيف",
    "Tooz Khurmato": "طوزخورماتو",
    "Zakho": "زاخو",
}

_DISTRICT_AR_BY_LOWER: Dict[str, str] = {
    k.lower(): v for k, v in IRAQ_DISTRICT_NAMES_AR.items()
}


def localize_district_name_ar(
    name_en: str,
    existing_ar: Optional[str] = None,
) -> str:
    """Returns canonical Arabic district name if existing_ar is missing or unlocalized English."""
    cleaned_ar = (existing_ar or "").strip()
    cleaned_en = (name_en or "").strip()
    if cleaned_ar and any("\u0600" <= ch <= "\u06ff" for ch in cleaned_ar):
        return cleaned_ar
    mapped = _DISTRICT_AR_BY_LOWER.get(cleaned_en.lower())
    if mapped:
        return mapped
    if cleaned_en:
        return f"قضاء {cleaned_en}"
    return cleaned_ar or cleaned_en


def compute_alpha_maturity(verified_reports_count: int) -> float:
    """
    Adaptive maturity weight (alpha) blending satellite/grid baselines (1 - alpha)
    with verified citizen crisis clusters (alpha). Starts at 0.15 and caps at 0.45.
    """
    reports = max(0, verified_reports_count)
    return round(min(0.45, 0.15 + 0.05 * reports), 3)


def recommend_intervention(
    *,
    population: int,
    solar_ghi: float,
    substations_count: int,
    hospitals_count: int,
    avg_dist_to_substation_km: float,
) -> InterventionType:
    """Selects the engineering intervention tier from district grid & solar metrics."""
    if avg_dist_to_substation_km >= 14.0 or (substations_count == 0 and population >= 80_000):
        return "new_substation"
    if solar_ghi >= 5.5 and avg_dist_to_substation_km >= 7.0:
        return "hybrid_bess"
    if solar_ghi >= 5.2 and (population < 80_000 or hospitals_count >= 1):
        return "solar_microgrid"
    return "grid_rehab"


def score_district_mcda(
    *,
    population: int,
    viirs_nightlight: float,
    solar_ghi: float,
    substations_count: int,
    hospitals_count: int,
    avg_dist_to_substation_km: float,
    current_temp_c: float,
    verified_reports_count: int = 0,
    avg_report_severity: float = 0.0,
    source_completeness: float = 1.0,
) -> Tuple[float, float, float, InterventionType, List[ExplainableFactor]]:
    """
    Computes Adaptive MCDA priority_score (0..100), confidence_score (0..1),
    alpha_maturity, recommended_intervention, and ExplainableFactor[] attributions.
    """
    alpha = compute_alpha_maturity(verified_reports_count)
    baseline_scale = (1.0 - alpha) / 0.85

    # 1. Nightlight Deficit (0..100): lower VIIRS radiance per capita yields higher deficit
    pop_safe = max(population, 1_000)
    radiance_ref = max(0.2, min(40.0, viirs_nightlight))
    pop_log = math.log10(pop_safe)
    expected_radiance = max(2.0, (pop_log - 2.5) * 6.0)
    nightlight_deficit_norm = max(
        0.0,
        min(100.0, ((expected_radiance - radiance_ref) / expected_radiance) * 100.0),
    )

    # 2. Seasonal Thermal Grid Load Stress (0..100): captures both summer AC surges
    #    above 22C and winter heating/cold-snap demand below 22C
    if current_temp_c >= 22.0:
        thermal_stress_norm = max(
            0.0,
            min(100.0, 18.0 + ((current_temp_c - 22.0) / 26.0) * 82.0),
        )
    else:
        thermal_stress_norm = max(
            8.0,
            min(44.0, 14.0 + (22.0 - current_temp_c) * 2.1),
        )

    # 3. Substation Proximity & Capacity Deficit Gap (0..100)
    #    Uses smooth asymptotic distance scaling across Iraq's 0-80km+ span plus
    #    population-density per substation and unbacked hospital exposure to break ties.
    pop_per_substation = (pop_safe / 45_000.0) / (max(0, substations_count) + 0.5)
    hospital_sub_gap = max(0, hospitals_count - substations_count * 2)
    dist_component = 70.0 * (
        1.0 - math.exp(-max(0.0, avg_dist_to_substation_km) / 26.0)
    )
    density_penalty = min(
        30.0,
        pop_per_substation * 3.2
        + hospital_sub_gap * 1.4
        + (7.0 if substations_count == 0 else 0.0),
    )
    substation_gap_norm = min(100.0, dist_component + density_penalty)

    # 4. Critical Infrastructure & Population-Density Exposure (0..100)
    pop_density_score = min(
        48.0,
        max(12.0, (pop_log - 3.3) * 19.0 + min(8.0, pop_per_substation * 0.9)),
    )
    hospital_score = min(44.0, hospitals_count * 6.5)
    deficit_exposure = min(
        8.0,
        (1.0 if substations_count == 0 else 0.35 / max(1, substations_count)) * 8.0,
    )
    critical_infra_norm = min(100.0, pop_density_score + hospital_score + deficit_exposure)

    # 5. Live Citizen Crises (0..100)
    severity_factor = avg_report_severity if avg_report_severity > 0 else (2.0 if verified_reports_count > 0 else 0.0)
    citizen_crisis_norm = min(
        100.0,
        verified_reports_count * 18.0 + (severity_factor / 3.0) * (35.0 if verified_reports_count > 0 else 0.0),
    )

    # Adaptive weights summing to 100% for explainable attribution
    w_nightlight = round(30.0 * baseline_scale, 2)
    w_thermal = round(20.0 * baseline_scale, 2)
    w_substation = round(20.0 * baseline_scale, 2)
    w_infra = round(15.0 * baseline_scale, 2)
    w_crises = round(max(0.0, 100.0 - (w_nightlight + w_thermal + w_substation + w_infra)), 2)

    # Baseline grid-severity composite over the 4 physical/satellite dimensions
    baseline_composite = (
        nightlight_deficit_norm * 0.36
        + substation_gap_norm * 0.29
        + thermal_stress_norm * 0.18
        + critical_infra_norm * 0.17
    )
    if verified_reports_count > 0:
        combined_score = (1.0 - alpha) * baseline_composite + alpha * citizen_crisis_norm + min(
            12.0, verified_reports_count * 3.5
        )
    else:
        # Subtle tie-breaker from substation distance & load per capita avoids uniform clamps
        tie_breaker = min(3.5, avg_dist_to_substation_km * 0.03 + min(1.5, pop_per_substation * 0.18))
        combined_score = baseline_composite + tie_breaker

    priority_score = round(
        min(100.0, max(0.0, combined_score)),
        2,
    )

    # Confidence reflects data completeness + corroboration by field reports
    completeness_clamped = max(0.0, min(1.0, source_completeness))
    field_boost = min(0.25, verified_reports_count * 0.04)
    confidence_score = round(
        min(0.99, 0.35 + 0.45 * completeness_clamped + field_boost),
        3,
    )

    intervention = recommend_intervention(
        population=population,
        solar_ghi=solar_ghi,
        substations_count=substations_count,
        hospitals_count=hospitals_count,
        avg_dist_to_substation_km=avg_dist_to_substation_km,
    )

    factors: List[ExplainableFactor] = [
        ExplainableFactor(
            key="nightlight_deficit",
            label=BilingualText(
                en="NASA VIIRS Nightlight Deficit",
                ar="عجز الإضاءة الليلية الفضائية",
            ),
            weight_pct=w_nightlight,
            raw_value=round(viirs_nightlight, 2),
            unit="nW/cm²",
            source_name="NASA VIIRS Black Marble",
        ),
        ExplainableFactor(
            key="thermal_stress",
            label=BilingualText(
                en="Thermal Grid Load Stress",
                ar="الإجهاد الحراري للأحمال",
            ),
            weight_pct=w_thermal,
            raw_value=round(current_temp_c, 1),
            unit="°C",
            source_name="Open-Meteo Live Thermal",
        ),
        ExplainableFactor(
            key="substation_gap",
            label=BilingualText(
                en="Substation Proximity Gap",
                ar="فجوة البعد عن المحطات",
            ),
            weight_pct=w_substation,
            raw_value=round(avg_dist_to_substation_km, 2),
            unit="km",
            source_name="OpenStreetMap Power Grid",
        ),
        ExplainableFactor(
            key="critical_infra",
            label=BilingualText(
                en="Critical Hospitals & Population",
                ar="المستشفيات الحرجة والكثافة السكانية",
            ),
            weight_pct=w_infra,
            raw_value=float(hospitals_count),
            unit="hospitals",
            source_name="OSM & HDX Iraq",
        ),
        ExplainableFactor(
            key="citizen_crises",
            label=BilingualText(
                en="AI-Verified Citizen Crises",
                ar="بلاغات المواطنين الموثقة",
            ),
            weight_pct=w_crises,
            raw_value=float(verified_reports_count),
            unit="reports",
            source_name="Gemini Vision & PostGIS DBSCAN",
        ),
    ]

    return priority_score, confidence_score, alpha, intervention, factors


def parse_factors_json(raw: Any) -> List[ExplainableFactor]:
    """Safely deserializes JSONB `factors_json` into ExplainableFactor models."""
    if not isinstance(raw, list):
        return []
    parsed: List[ExplainableFactor] = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        try:
            parsed.append(ExplainableFactor.model_validate(item))
        except Exception:
            continue
    return parsed
