import logging
import uuid
from typing import Optional

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.db import get_supabase, run_db
from app.routers.intelligence import invalidate_overview_cache
from app.schemas import BilingualText, CitizenReportSubmissionResponse
from app.security import MAX_UPLOAD_IMAGE_BYTES, validate_uploaded_image
from app.services.mcda_engine import localize_district_name_ar
from app.services.vision_verifier import (
    compute_image_phash,
    screen_fault_photo_with_gemini,
)

logger = logging.getLogger("polisense.citizens")
router = APIRouter(tags=["citizens"])

STORAGE_BUCKET = "incident-photos"


async def _handle_citizen_report(
    lat: float,
    lng: float,
    category: str,
    outage_hours: int,
    generator_amp_price_iqd: int,
    description_text: str,
    image: Optional[UploadFile],
) -> CitizenReportSubmissionResponse:
    sb = get_supabase()

    # PostGIS ST_Contains RPC validates that coordinates lie inside Iraq.
    geo_resp = await run_db(
        lambda: sb.rpc(
            "resolve_point_admin_area",
            {"p_lng": lng, "p_lat": lat},
        ).execute()
    )
    geo_rows = geo_resp.data or []
    if not geo_rows:
        return CitizenReportSubmissionResponse(
            verified=False,
            rejection_reason=BilingualText(
                en="Submitted coordinates fall outside Iraq national boundaries.",
                ar="الإحداثيات المرسلة تقع خارج الحدود الجغرافية للعراق.",
            ),
        )

    admin = geo_rows[0]
    governorate_id = str(admin["governorate_id"])
    district_id = admin.get("district_id")
    detected_gov = BilingualText(
        en=str(admin.get("governorate_name_en") or governorate_id),
        ar=str(admin.get("governorate_name_ar") or governorate_id),
    )
    dist_name_en = str(admin.get("district_name_en") or district_id)
    detected_dist = (
        BilingualText(
            en=dist_name_en,
            ar=localize_district_name_ar(dist_name_en, admin.get("district_name_ar")),
        )
        if district_id
        else detected_gov
    )

    if image is None:
        return CitizenReportSubmissionResponse(
            verified=False,
            detected_governorate=detected_gov,
            detected_district=detected_dist,
            rejection_reason=BilingualText(
                en="Field photo evidence is required for automated AI verification.",
                ar="يرجى إرفاق صورة ميدانية للتحقق الآلي بالذكاء الاصطناعي.",
            ),
        )

    image_bytes = await image.read(MAX_UPLOAD_IMAGE_BYTES + 1)
    if not image_bytes:
        return CitizenReportSubmissionResponse(
            verified=False,
            detected_governorate=detected_gov,
            detected_district=detected_dist,
            rejection_reason=BilingualText(
                en="Uploaded image file was empty.",
                ar="ملف الصورة المرفق فارغ.",
            ),
        )
    if len(image_bytes) > MAX_UPLOAD_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Uploaded image exceeds the maximum allowed size of 8 MB.",
        )

    try:
        canonical_mime, file_ext = validate_uploaded_image(image_bytes)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or unsupported image file. Allowed formats: JPEG, PNG, WEBP (max 8 MB).",
        )

    phash = compute_image_phash(image_bytes)
    dup_resp = await run_db(
        lambda: sb.table("citizen_incidents")
        .select("id")
        .eq("image_phash", phash)
        .limit(1)
        .execute()
    )
    if dup_resp.data:
        return CitizenReportSubmissionResponse(
            verified=False,
            detected_governorate=detected_gov,
            detected_district=detected_dist,
            rejection_reason=BilingualText(
                en="Duplicate field photo detected. Please capture a fresh live photo of the fault.",
                ar="تم رصد صورة مكررة مسبقاً. يرجى التقاط صورة حية جديدة للعطل.",
            ),
        )

    try:
        screening = await run_db(
            lambda: screen_fault_photo_with_gemini(
                image_bytes=image_bytes,
                mime_type=canonical_mime,
                category=category,
                description_text=description_text,
            )
        )
    except Exception:
        logger.exception("Gemini Vision screening request failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI vision verification service is temporarily unavailable. Please retry.",
        )

    if not screening.verified:
        return CitizenReportSubmissionResponse(
            verified=False,
            ai_issue_type=screening.issue_type,
            ai_severity=screening.severity,
            ai_confidence=screening.confidence,
            detected_governorate=detected_gov,
            detected_district=detected_dist,
            rejection_reason=BilingualText(
                en=screening.rejection_reason_en
                or "Photo did not show verifiable electrical grid infrastructure damage.",
                ar=screening.rejection_reason_ar
                or "لم تُظهر الصورة دليلاً واضحاً على عطل في البنية التحتية الكهربائية.",
            ),
        )

    report_uuid = str(uuid.uuid4())
    storage_path = f"{governorate_id}/{report_uuid}.{file_ext}"

    def _upload_and_insert() -> tuple[str, str]:
        sb.storage.from_(STORAGE_BUCKET).upload(
            path=storage_path,
            file=image_bytes,
            file_options={"content-type": canonical_mime, "upsert": "true"},
        )
        public_url = sb.storage.from_(STORAGE_BUCKET).get_public_url(storage_path)

        insert_payload = {
            "id": report_uuid,
            "governorate_id": governorate_id,
            "district_id": district_id,
            "lat": lat,
            "lng": lng,
            "location": f"SRID=4326;POINT({lng:.6f} {lat:.6f})",
            "description_text": description_text or screening.issue_type,
            "outage_hours": max(0, min(24, outage_hours)),
            "generator_amp_price_iqd": max(0, generator_amp_price_iqd),
            "image_url": public_url,
            "image_phash": phash,
            "ai_verified": True,
            "ai_issue_type": screening.issue_type,
            "ai_severity": screening.severity,
            "ai_confidence": round(float(screening.confidence), 3),
            "status": "verified",
        }
        sb.table("citizen_incidents").insert(insert_payload).execute()
        return report_uuid, public_url

    try:
        inserted_id, _ = await run_db(_upload_and_insert)
    except Exception:
        logger.exception("Failed persisting verified citizen incident")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unable to store verified report evidence right now. Please retry.",
        )

    # Recompute PostGIS DBSCAN crisis clusters across the governorate.
    cluster_resp = await run_db(
        lambda: sb.rpc(
            "recompute_governorate_clusters",
            {"p_governorate_id": governorate_id},
        ).execute()
    )
    cluster_rows = cluster_resp.data or []
    verified_crises_count = (
        int(cluster_rows[0].get("verified_crises_count") or 0)
        if cluster_rows
        else 0
    )

    invalidate_overview_cache()

    return CitizenReportSubmissionResponse(
        verified=True,
        report_id=inserted_id,
        ai_issue_type=screening.issue_type,
        ai_severity=screening.severity,
        ai_confidence=round(float(screening.confidence), 3),
        detected_governorate=detected_gov,
        detected_district=detected_dist,
        cluster_triggered=verified_crises_count > 0,
    )


@router.post("/api/v1/reports", response_model=CitizenReportSubmissionResponse)
async def submit_citizen_report_primary(
    lat: float = Form(...),
    lng: float = Form(...),
    category: str = Form("transformer"),
    outage_hours: int = Form(0),
    generator_amp_price_iqd: int = Form(0),
    description_text: str = Form(""),
    image: Optional[UploadFile] = File(default=None),
) -> CitizenReportSubmissionResponse:
    """Primary endpoint matching src/lib/api.ts submitCitizenReport()."""
    return await _handle_citizen_report(
        lat=lat,
        lng=lng,
        category=category,
        outage_hours=outage_hours,
        generator_amp_price_iqd=generator_amp_price_iqd,
        description_text=description_text,
        image=image,
    )


@router.post("/api/v1/citizens/report", response_model=CitizenReportSubmissionResponse)
async def submit_citizen_report_alias(
    lat: float = Form(...),
    lng: float = Form(...),
    category: str = Form("transformer"),
    outage_hours: int = Form(0),
    generator_amp_price_iqd: int = Form(0),
    description_text: str = Form(""),
    image: Optional[UploadFile] = File(default=None),
) -> CitizenReportSubmissionResponse:
    """Route alias for citizen field report submission."""
    return await _handle_citizen_report(
        lat=lat,
        lng=lng,
        category=category,
        outage_hours=outage_hours,
        generator_amp_price_iqd=generator_amp_price_iqd,
        description_text=description_text,
        image=image,
    )
