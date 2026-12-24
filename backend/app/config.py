import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _parse_origins(raw: str | None) -> list[str]:
    if not raw:
        return ["http://localhost:5173", "http://127.0.0.1:5173"]
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


CORS_ORIGINS: list[str] = _parse_origins(os.getenv("PHISHNET_CORS_ORIGINS"))

_raw_db = os.getenv("PHISHNET_DB_PATH", str(BASE_DIR / "phishnet_history.db"))
DB_PATH: Path = Path(_raw_db) if Path(_raw_db).is_absolute() else (BASE_DIR / _raw_db)

SESSION_TTL_HOURS: int = int(os.getenv("PHISHNET_SESSION_TTL_HOURS", "24"))
MAX_EML_BYTES: int = int(os.getenv("PHISHNET_MAX_EML_BYTES", str(5 * 1024 * 1024)))
MAX_TEXT_CHARS: int = int(os.getenv("PHISHNET_MAX_TEXT_CHARS", "100000"))