from datetime import datetime, timezone
import json
import sqlite3
from pathlib import Path

from app.config import DB_PATH, SESSION_TTL_HOURS

def init_db() -> None:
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
            CREATE TABLE IF NOT EXISTS analysis_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                analyzed_at TEXT NOT NULL,
                subject TEXT NOT NULL,
                sender_from TEXT NOT NULL,
                reply_to TEXT NOT NULL,
                overall_risk_level TEXT NOT NULL,
                combined_risk_score REAL NOT NULL,
                result_json TEXT NOT NULL
            )
            """
        )
        columns = [
            row[1] for row in conn.execute("PRAGMA table_info(analysis_history)").fetchall()
        ]
        if "user_id" not in columns:
            conn.execute("ALTER TABLE analysis_history ADD COLUMN user_id INTEGER")
        conn.commit()


def save_analysis(result: dict, user_id: int | None = None) -> int:
    init_db()
    headers = result.get("headers", {})
    analyzed_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")

    with sqlite3.connect(DB_PATH) as conn:
        cursor = conn.execute(
            """
            INSERT INTO analysis_history (
                user_id,
                analyzed_at,
                subject,
                sender_from,
                reply_to,
                overall_risk_level,
                combined_risk_score,
                result_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                analyzed_at,
                result.get("subject", "(No Subject)"),
                headers.get("from", ""),
                headers.get("reply_to", ""),
                result.get("overall_risk_level", "Low"),
                float(result.get("combined_risk_score", 0.0)),
                json.dumps(result),
            ),
        )
        conn.commit()
        return int(cursor.lastrowid)


def list_history(limit: int = 20, user_id: int | None = None) -> list[dict]:
    init_db()
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        if user_id is not None:
            rows = conn.execute(
                """
                SELECT id, user_id, analyzed_at, subject, sender_from, reply_to,
                       overall_risk_level, combined_risk_score
                FROM analysis_history
                WHERE user_id = ?
                ORDER BY id DESC
                LIMIT ?
                """,
                (user_id, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT id, user_id, analyzed_at, subject, sender_from, reply_to,
                       overall_risk_level, combined_risk_score
                FROM analysis_history
                WHERE user_id IS NULL
                ORDER BY id DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
        return [dict(row) for row in rows]


def get_analysis_by_id(scan_id: int, user_id: int | None = None) -> dict | None:
    init_db()
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        if user_id is not None:
            row = conn.execute(
                """
                SELECT id, user_id, analyzed_at, result_json
                FROM analysis_history
                WHERE id = ? AND user_id = ?
                """,
                (scan_id, user_id),
            ).fetchone()
        else:
            row = conn.execute(
                """
                SELECT id, user_id, analyzed_at, result_json
                FROM analysis_history
                WHERE id = ?
                """,
                (scan_id,),
            ).fetchone()

        if not row:
            return None
        parsed = json.loads(row["result_json"])
        parsed["id"] = row["id"]
        parsed["analyzed_at"] = row["analyzed_at"]
        return parsed