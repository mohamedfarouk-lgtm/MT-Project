"""Minimal QMS + metasession API clients for MT_Validation (standalone)."""
from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request

import requests

QMS_BASE_URL = "https://qms-api.nagwa.com/v1"
# Keys are never stored in this project. Set them as environment variables
# (or in a .env file OUTSIDE the project, e.g. C:\Users\PC\mt-secrets\.env).
QMS_API_KEY = os.environ.get("QMS_API_KEY", "")
METASESSION_API_URL = "https://admin.classes.nagwa.com/api/v1/metasessions/{metasession_id}/"
DEFAULT_METASESSION_API_KEY = os.environ.get("METASESSION_API_KEY", "")

_SECTION_CACHE: dict[str, dict | None] = {}
_METASESSION_CACHE: dict[str, dict | None] = {}


def _qms_headers(*, json_body: bool = False) -> dict[str, str]:
    headers = {
        "accept": "application/json",
        "x-api-key": QMS_API_KEY,
    }
    if json_body:
        headers["Content-Type"] = "application/json"
    return headers


def _metasession_api_key() -> str:
    return DEFAULT_METASESSION_API_KEY


def fetch_section_data(section_id: str, *, retries: int = 3, backoff: float = 1.5) -> dict | None:
    """Fetch section payload from QMS GET /sections/{section_id}."""
    sid = str(section_id or "").strip()
    if not sid:
        return None
    if sid in _SECTION_CACHE:
        return _SECTION_CACHE[sid]

    url = f"{QMS_BASE_URL}/sections/{sid}"
    last_error = ""
    for attempt in range(1, retries + 1):
        try:
            response = requests.get(url, headers=_qms_headers(), timeout=30)
            if response.status_code == 404:
                _SECTION_CACHE[sid] = None
                return None
            response.raise_for_status()
            payload = response.json()
            if isinstance(payload, dict):
                _SECTION_CACHE[sid] = payload
                return payload
            last_error = f"unexpected response type {type(payload).__name__}"
        except Exception as exc:
            last_error = str(exc)
        if attempt < retries:
            time.sleep(backoff * attempt)

    _SECTION_CACHE[sid] = None
    return None


def fetch_metasession_data(metasession_id: str, *, retries: int = 3, backoff: float = 2.0) -> dict | None:
    """Fetch metasession ``data`` dict from the admin classes API."""
    mid = str(metasession_id or "").strip()
    if not mid or not mid.isdigit() or len(mid) != 12:
        return None
    if mid in _METASESSION_CACHE:
        return _METASESSION_CACHE[mid]

    url = METASESSION_API_URL.format(metasession_id=mid)
    request = urllib.request.Request(
        url,
        headers={
            "X-API-KEY": _metasession_api_key(),
            "User-Agent": "mt_validation/1.0",
            "Accept": "application/json",
        },
    )

    last_error = ""
    for attempt in range(1, retries + 1):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                body = response.read().decode("utf-8")
            payload = json.loads(body)
            if not payload.get("success"):
                last_error = "API returned success=false"
            else:
                data = payload.get("data")
                if isinstance(data, dict):
                    _METASESSION_CACHE[mid] = data
                    return data
                last_error = "API returned empty data"
        except urllib.error.HTTPError as exc:
            last_error = f"HTTP {exc.code} - {exc.reason}"
        except Exception as exc:
            last_error = str(exc)
        if attempt < retries:
            time.sleep(backoff)

    _METASESSION_CACHE[mid] = None
    return None


def clear_api_caches() -> None:
    """Reset per-run API caches (useful before batch validation)."""
    _SECTION_CACHE.clear()
    _METASESSION_CACHE.clear()
