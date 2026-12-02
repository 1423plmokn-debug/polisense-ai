import hashlib
from io import BytesIO
from typing import Literal, Optional

import imagehash
from google import genai
from google.genai import types
from PIL import Image
from pydantic import BaseModel, Field

from app.config import get_settings
from app.security import validate_uploaded_image


class VisionScreeningSchema(BaseModel):
    verified: bool
    issue_type: str = Field(
        description="Classified electrical infrastructure fault (e.g. 'Distribution Transformer Fault', 'Downed Overhead Cables', 'Substation Arc/Damage', 'Feeder Panel Outage')."
    )
    severity: Literal["critical", "medium", "low"]
    confidence: float = Field(ge=0.0, le=1.0)
    rejection_reason_en: Optional[str] = None
    rejection_reason_ar: Optional[str] = None


def compute_image_phash(image_bytes: bytes) -> str:
    """
    Computes a perceptual hash (pHash) via Pillow + imagehash to detect duplicate
    fault photos, falling back to SHA-256 hex digest if decoding fails.
    """
    try:
        with Image.open(BytesIO(image_bytes)) as img:
            rgb = img.convert("RGB")
            return str(imagehash.phash(rgb))
    except Exception:
        return hashlib.sha256(image_bytes).hexdigest()[:32]


GEMINI_VISION_MODELS = ("gemini-3.5-flash-lite", "gemini-3.5-flash")


def screen_fault_photo_with_gemini(
    *,
    image_bytes: bytes,
    mime_type: str,
    category: str,
    description_text: str,
) -> VisionScreeningSchema:
    """
    Uses google-genai (gemini-3.5-flash-lite with gemini-3.5-flash fallback)
    multimodal structured output to verify authentic electrical grid infrastructure
    damage in Iraq.
    """
    settings = get_settings()
    if not settings.GEMINI_API_KEY.strip():
        return VisionScreeningSchema(
            verified=False,
            issue_type="Configuration Required",
            severity="low",
            confidence=0.0,
            rejection_reason_en="GEMINI_API_KEY is not configured on the backend server.",
            rejection_reason_ar="مفتاح واجهة Gemini Vision غير مهيأ على الخادم الخلفي.",
        )

    try:
        canonical_mime, _ = validate_uploaded_image(image_bytes)
    except ValueError:
        return VisionScreeningSchema(
            verified=False,
            issue_type="Invalid Image Upload",
            severity="low",
            confidence=0.0,
            rejection_reason_en="Invalid or unsupported image file. Upload a valid JPEG, PNG, or WEBP photo up to 8 MB.",
            rejection_reason_ar="ملف الصورة غير صالح أو غير مدعوم. يرجى رفع صورة بصيغة JPEG أو PNG أو WEBP بحجم أقصى 8 ميجابايت.",
        )

    client = genai.Client(api_key=settings.GEMINI_API_KEY.strip())

    prompt = (
        "You are an electrical grid verification inspector for Iraq's Ministry of Electricity.\n"
        "Analyze the attached image and citizen field report (which may be in Iraqi Arabic or English).\n"
        f"Reported Category: {category or 'unspecified'}\n"
        f"Citizen Description: {description_text or 'none provided'}\n\n"
        "Rules:\n"
        "1. Accept (verified=true) ONLY if the photo clearly depicts electrical infrastructure, "
        "distribution transformers, overhead/underground power cables, utility poles, electrical "
        "substations, distribution panels/breakers, or dark outage/voltage evidence consistent with "
        "field infrastructure.\n"
        "2. Reject (verified=false) selfies, memes, screenshots of text/games, blank frames, "
        "unrelated indoor scenes, or stock images.\n"
        "3. Provide concise issue_type, severity ('critical', 'medium', or 'low'), confidence (0.0-1.0), "
        "and bilingual rejection_reason_en / rejection_reason_ar if rejected."
    )

    response = None
    last_exc: Optional[Exception] = None
    for model_name in GEMINI_VISION_MODELS:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=[
                    types.Part.from_bytes(
                        data=image_bytes,
                        mime_type=canonical_mime or mime_type or "image/jpeg",
                    ),
                    prompt,
                ],
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=VisionScreeningSchema,
                    temperature=0.1,
                ),
            )
            break
        except Exception as exc:
            last_exc = exc
            if "NOT_FOUND" in str(exc) or "404" in str(exc):
                continue
            raise

    if response is None and last_exc is not None:
        raise last_exc

    if response.parsed is not None and isinstance(response.parsed, VisionScreeningSchema):
        return response.parsed

    if response.text:
        return VisionScreeningSchema.model_validate_json(response.text)

    return VisionScreeningSchema(
        verified=False,
        issue_type="Unverified Submission",
        severity="low",
        confidence=0.0,
        rejection_reason_en="AI vision screening did not return a structured classification.",
        rejection_reason_ar="تعذر إتمام التصنيف الآلي للصورة المرفقة.",
    )
