import logging
from contextlib import asynccontextmanager
from typing import Dict

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.routers import citizens, directorates, intelligence, simulator, sources
from app.security import (
    OPTIMIZE_RATE_LIMITER,
    REPORT_RATE_LIMITER,
    extract_client_ip,
)

logger = logging.getLogger("polisense.api")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    if not settings.supabase_configured:
        logger.warning(
            "Polisense.AI started without SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY. "
            "Populate /backend/.env before calling database-backed routes."
        )
    if not settings.GEMINI_API_KEY.strip():
        logger.warning(
            "GEMINI_API_KEY is empty in /backend/.env; AI vision verification will decline uploads until set."
        )
    yield


settings = get_settings()

app = FastAPI(
    title="Polisense.AI Backend API",
    description=(
        "Geospatial intelligence, Adaptive MCDA scoring, MILP budget optimization, "
        "and Gemini Vision citizen triage API for Iraq's power sector."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

RATE_LIMITED_REPORT_PATHS = {"/api/v1/reports", "/api/v1/citizens/report"}
RATE_LIMITED_OPTIMIZE_PATHS = {
    "/api/v1/intelligence/optimize",
    "/api/v1/simulator/optimize",
}

SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(self), geolocation=(self)",
}


@app.middleware("http")
async def security_and_rate_limit_middleware(request: Request, call_next):
    path = request.url.path.rstrip("/") or "/"
    if request.method == "POST":
        client_ip = extract_client_ip(request)
        if path in RATE_LIMITED_REPORT_PATHS:
            allowed, retry_after = REPORT_RATE_LIMITER.check(client_ip)
            if not allowed:
                return JSONResponse(
                    status_code=429,
                    content={
                        "detail": "Rate limit exceeded for citizen report submissions. Please retry shortly."
                    },
                    headers={"Retry-After": str(retry_after), **SECURITY_HEADERS},
                )
        elif path in RATE_LIMITED_OPTIMIZE_PATHS:
            allowed, retry_after = OPTIMIZE_RATE_LIMITER.check(client_ip)
            if not allowed:
                return JSONResponse(
                    status_code=429,
                    content={
                        "detail": "Rate limit exceeded for budget optimization requests. Please retry shortly."
                    },
                    headers={"Retry-After": str(retry_after), **SECURITY_HEADERS},
                )

    response = await call_next(request)
    for header, value in SECURITY_HEADERS.items():
        response.headers.setdefault(header, value)
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(intelligence.router)
app.include_router(simulator.router)
app.include_router(citizens.router)
app.include_router(directorates.router)
app.include_router(sources.router)


@app.get("/health", tags=["system"])
async def health_check() -> Dict[str, object]:
    cfg = get_settings()
    return {
        "status": "ok",
        "service": "polisense-ai-backend",
        "supabase_configured": cfg.supabase_configured,
        "gemini_configured": bool(cfg.GEMINI_API_KEY.strip()),
    }
