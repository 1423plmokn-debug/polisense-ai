from functools import lru_cache
from pathlib import Path
from typing import Dict, List

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    """Application settings loaded strictly from /backend/.env and environment variables."""

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    DATABASE_URL: str = ""
    GEMINI_API_KEY: str = ""
    CORS_ORIGINS: str = "http://localhost:3000"

    @property
    def cors_origins_list(self) -> List[str]:
        origins = [
            origin.strip().rstrip("/")
            for origin in self.CORS_ORIGINS.split(",")
            if origin.strip()
        ]
        return origins or ["http://localhost:3000"]

    @property
    def supabase_configured(self) -> bool:
        return bool(
            self.SUPABASE_URL.strip() and self.SUPABASE_SERVICE_ROLE_KEY.strip()
        )


# Official 18 Iraqi Governorates lookup matching src/lib/iraqGovernorates.ts & 004_seed_governorates.sql
GOVERNORATE_ALIAS_MAP: Dict[str, str] = {
    "iq01": "IQ01", "iqg01": "IQ01", "anbar": "IQ01", "al-anbar": "IQ01",
    "iq02": "IQ02", "iqg02": "IQ02", "basrah": "IQ02", "al-basrah": "IQ02", "basra": "IQ02",
    "iq03": "IQ03", "iqg03": "IQ03", "muthanna": "IQ03", "al-muthanna": "IQ03",
    "iq04": "IQ04", "iqg04": "IQ04", "najaf": "IQ04", "al-najaf": "IQ04",
    "iq05": "IQ05", "iqg05": "IQ05", "qadissiya": "IQ05", "al-qadissiya": "IQ05", "qadisiyah": "IQ05",
    "iq06": "IQ06", "iqg06": "IQ06", "sulaymaniyah": "IQ06", "al-sulaymaniyah": "IQ06",
    "iq07": "IQ07", "iqg07": "IQ07", "babil": "IQ07", "babylon": "IQ07",
    "iq08": "IQ08", "iqg08": "IQ08", "baghdad": "IQ08",
    "iq09": "IQ09", "iqg09": "IQ09", "duhok": "IQ09", "dahuk": "IQ09",
    "iq10": "IQ10", "iqg10": "IQ10", "diyala": "IQ10",
    "iq11": "IQ11", "iqg11": "IQ11", "erbil": "IQ11", "arbil": "IQ11",
    "iq12": "IQ12", "iqg12": "IQ12", "kerbala": "IQ12", "karbala": "IQ12",
    "iq13": "IQ13", "iqg13": "IQ13", "kirkuk": "IQ13",
    "iq14": "IQ14", "iqg14": "IQ14", "maysan": "IQ14", "missan": "IQ14",
    "iq15": "IQ15", "iqg15": "IQ15", "nineveh": "IQ15", "ninewa": "IQ15",
    "iq16": "IQ16", "iqg16": "IQ16", "salah_al_din": "IQ16", "salah al-din": "IQ16", "salahaddin": "IQ16",
    "iq17": "IQ17", "iqg17": "IQ17", "thi_qar": "IQ17", "thi-qar": "IQ17", "dhi qar": "IQ17",
    "iq18": "IQ18", "iqg18": "IQ18", "wasit": "IQ18", "wassit": "IQ18",
}


def normalize_governorate_id(raw: str | None) -> str | None:
    """Normalizes slugs, IQ01-IQ18, or IQG01-IQG18 into canonical IQ01-IQ18 IDs."""
    if not raw:
        return None
    cleaned = raw.strip().lower()
    if not cleaned:
        return None
    return GOVERNORATE_ALIAS_MAP.get(cleaned, raw.strip().upper())


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
