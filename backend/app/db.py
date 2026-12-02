from functools import lru_cache
from typing import Any, Callable, TypeVar

from fastapi import HTTPException, status
from starlette.concurrency import run_in_threadpool
from supabase import Client, create_client

from app.config import get_settings

T = TypeVar("T")


@lru_cache(maxsize=1)
def _build_service_client() -> Client:
    settings = get_settings()
    if not settings.supabase_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Supabase is not configured. Populate SUPABASE_URL and "
                "SUPABASE_SERVICE_ROLE_KEY in /backend/.env."
            ),
        )
    return create_client(
        settings.SUPABASE_URL.strip(),
        settings.SUPABASE_SERVICE_ROLE_KEY.strip(),
    )


def get_supabase() -> Client:
    """Returns the cached Supabase service-role client or raises HTTP 503 if unconfigured."""
    try:
        return _build_service_client()
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Failed to initialize Supabase client: {exc}",
        ) from exc


async def run_db(fn: Callable[..., T], *args: Any, **kwargs: Any) -> T:
    """Runs synchronous Supabase SDK calls in FastAPI's threadpool without blocking the event loop."""
    return await run_in_threadpool(fn, *args, **kwargs)


async def verify_directorate_bearer(
    authorization: str | None,
    requested_governorate_id: str | None = None,
) -> dict[str, Any] | None:
    """
    Validates an optional Supabase JWT Bearer token against `directorate_profiles`.
    Returns the profile dict when a Bearer header is supplied, or None for unauthenticated
    public/service views. Raises HTTP 401/403 on invalid token or cross-governorate access.
    """
    if not authorization:
        return None

    parts = authorization.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Authorization header format. Expected 'Bearer <token>'.",
        )

    token = parts[1].strip()
    sb = get_supabase()

    def _lookup_profile() -> dict[str, Any]:
        user_resp = sb.auth.get_user(token)
        user = getattr(user_resp, "user", None)
        if not user or not getattr(user, "id", None):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired Supabase session token.",
            )

        prof_resp = (
            sb.table("directorate_profiles")
            .select("user_id, role, governorate_id, full_name")
            .eq("user_id", str(user.id))
            .limit(1)
            .execute()
        )
        rows = prof_resp.data or []
        if not rows:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No directorate profile is assigned to this account.",
            )
        return rows[0]

    profile = await run_db(_lookup_profile)
    role = profile.get("role")
    assigned_gov = profile.get("governorate_id")

    if (
        role == "governorate_director"
        and requested_governorate_id
        and assigned_gov != requested_governorate_id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                f"RLS tenant isolation: director is scoped strictly to {assigned_gov}, "
                f"cannot access {requested_governorate_id}."
            ),
        )

    return profile
