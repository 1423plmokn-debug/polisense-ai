"""In-memory sliding-window IP rate limiting and strict image upload validation."""

import math
import threading
import time
from collections import defaultdict, deque
from io import BytesIO
from typing import Deque, Dict, Tuple

from fastapi import Request
from PIL import Image, UnidentifiedImageError

MAX_UPLOAD_IMAGE_BYTES = 8 * 1024 * 1024  # 8 MB

ALLOWED_IMAGE_FORMATS: Dict[str, Tuple[str, str]] = {
    "JPEG": ("image/jpeg", "jpg"),
    "PNG": ("image/png", "png"),
    "WEBP": ("image/webp", "webp"),
}


class SlidingWindowRateLimiter:
    """Thread-safe in-memory per-IP sliding-window rate limiter."""

    def __init__(self, max_requests: int, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, client_key: str) -> Tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            q = self._hits[client_key]
            while q and q[0] <= cutoff:
                q.popleft()
            if len(q) >= self.max_requests:
                retry_after = max(1, math.ceil(self.window_seconds - (now - q[0])))
                return False, retry_after
            q.append(now)
            return True, 0

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


REPORT_RATE_LIMITER = SlidingWindowRateLimiter(max_requests=10, window_seconds=60)
OPTIMIZE_RATE_LIMITER = SlidingWindowRateLimiter(max_requests=30, window_seconds=60)


def extract_client_ip(request: Request) -> str:
    """Resolves caller IP cleanly behind reverse proxies (Render / Vercel)."""
    xff = request.headers.get("x-forwarded-for", "").strip()
    if xff:
        first_hop = xff.split(",")[0].strip()
        if first_hop:
            return first_hop
    x_real = request.headers.get("x-real-ip", "").strip()
    if x_real:
        return x_real
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def validate_uploaded_image(image_bytes: bytes) -> Tuple[str, str]:
    """
    Validates uploaded fault evidence bytes strictly via Pillow:
    enforces <= 8 MB size and allows only verified JPEG, PNG, or WEBP images.
    Returns (canonical_mime_type, safe_extension).
    """
    if not image_bytes:
        raise ValueError("EMPTY_IMAGE")
    if len(image_bytes) > MAX_UPLOAD_IMAGE_BYTES:
        raise ValueError("IMAGE_TOO_LARGE")

    try:
        with Image.open(BytesIO(image_bytes)) as img:
            detected_format = (img.format or "").upper()
            img.verify()
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as exc:
        raise ValueError("INVALID_IMAGE_FILE") from exc

    if detected_format not in ALLOWED_IMAGE_FORMATS:
        raise ValueError("UNSUPPORTED_IMAGE_FORMAT")

    try:
        with Image.open(BytesIO(image_bytes)) as img:
            img.load()
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as exc:
        raise ValueError("CORRUPT_IMAGE_PAYLOAD") from exc

    return ALLOWED_IMAGE_FORMATS[detected_format]
