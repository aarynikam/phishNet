from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import os
import secrets
import sqlite3

from app.config import DB_PATH, SESSION_TTL_HOURS


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _format_utc(dt: datetime) -> str:
    return dt.strftime("%Y-%m-%d %H:%M:%S UTC")


def _parse_utc(value: str | None) -> datetime | None:
    if not value:
        return None
    cleaned = value.replace(" UTC", "").strip()
    try:
        return datetime.strptime(cleaned, "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def init_users_table() -> None:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                username TEXT NOT NULL,
                created_at TEXT NOT NULL,
                expires_at TEXT
            )
            """
        )
        session_columns = [
            row[1] for row in conn.execute("PRAGMA table_info(sessions)").fetchall()
        ]
        if "expires_at" not in session_columns:
            conn.execute("ALTER TABLE sessions ADD COLUMN expires_at TEXT")
        conn.commit()


def _hash_password(password: str, salt_hex: str | None = None) -> str:
    salt = bytes.fromhex(salt_hex) if salt_hex else os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return f"{salt.hex()}${digest.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt_hex, expected_hex = stored_hash.split("$", 1)
    except ValueError:
        return False
    computed_hex = _hash_password(password, salt_hex).split("$", 1)[1]
    return hmac.compare_digest(computed_hex, expected_hex)


def _create_session(user_id: int, username: str) -> str:
    init_users_table()
    token = secrets.token_urlsafe(24)
    now = _utc_now()
    expires_at = _format_utc(now + timedelta(hours=max(1, SESSION_TTL_HOURS)))

    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            INSERT INTO sessions (token, user_id, username, created_at, expires_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (token, user_id, username, _format_utc(now), expires_at),
        )
        conn.commit()
    return token


def register_user(username: str, password: str) -> dict:
    init_users_table()
    clean_username = (username or "").strip().lower()
    if len(clean_username) < 3:
        raise ValueError("Username must be at least 3 characters long.")
    if len(password or "") < 6:
        raise ValueError("Password must be at least 6 characters long.")

    pw_hash = _hash_password(password)
    created_at = _format_utc(_utc_now())

    with sqlite3.connect(DB_PATH) as conn:
        existing = conn.execute(
            "SELECT id FROM users WHERE username = ?", (clean_username,)
        ).fetchone()
        if existing:
            raise ValueError("That username is already taken.")

        cursor = conn.execute(
            "INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)",
            (clean_username, pw_hash, created_at),
        )
        conn.commit()
        user_id = int(cursor.lastrowid)

    token = _create_session(user_id, clean_username)
    return {"token": token, "user": {"user_id": user_id, "username": clean_username}}


def login_user(username: str, password: str) -> dict:
    init_users_table()
    clean_username = (username or "").strip().lower()

    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        row = conn.execute(
            "SELECT id, username, password_hash FROM users WHERE username = ?",
            (clean_username,),
        ).fetchone()

    if not row or not _verify_password(password or "", row["password_hash"]):
        raise ValueError("Invalid username or password.")

    user_id = int(row["id"])
    uname = row["username"]
    token = _create_session(user_id, uname)
    return {"token": token, "user": {"user_id": user_id, "username": uname}}


def get_user_from_token(token: str | None) -> dict | None:
    if not token:
        return None
    clean_token = token.strip()
    init_users_table()

    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        row = conn.execute(
            "SELECT user_id, username, expires_at FROM sessions WHERE token = ?",
            (clean_token,),
        ).fetchone()
        if not row:
            return None

        expires_dt = _parse_utc(row["expires_at"])
        if expires_dt is not None and expires_dt <= _utc_now():
            conn.execute("DELETE FROM sessions WHERE token = ?", (clean_token,))
            conn.commit()
            return None

    return {"user_id": int(row["user_id"]), "username": row["username"]}


def logout_token(token: str | None) -> None:
    if not token:
        return
    init_users_table()
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token.strip(),))
        conn.commit()