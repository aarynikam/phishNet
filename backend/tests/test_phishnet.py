import os
import sqlite3
import tempfile
from pathlib import Path

# Set PHISHNET_DB_PATH to a temporary database BEFORE importing the app
_TEST_DB_DIR = tempfile.TemporaryDirectory()
_TEST_DB_PATH = str(Path(_TEST_DB_DIR.name) / "test_phishnet.db")
os.environ["PHISHNET_DB_PATH"] = _TEST_DB_PATH

from fastapi.testclient import TestClient  # noqa: E402
import pytest  # noqa: E402

import app.main as main_module  # noqa: E402
from app.analyzer import analyze_email_rules  # noqa: E402
from app.parser import parse_raw_email  # noqa: E402
from app.url_detector import detect_lookalike_domain  # noqa: E402


@pytest.fixture(autouse=True)
def clean_db():
    """Reset tables in the temporary test database before each test."""
    main_module.init_db()
    with sqlite3.connect(_TEST_DB_PATH) as conn:
        for table in ("sessions", "analysis_history", "users"):
            try:
                conn.execute(f"DELETE FROM {table}")
            except sqlite3.OperationalError:
                pass
        conn.commit()
    yield


client = TestClient(main_module.app)


def _register_and_login(username: str, password: str = "secret123") -> dict:
    res = client.post("/api/auth/register", json={"username": username, "password": password})
    assert res.status_code == 200, res.text
    return res.json()


# --- Task 1: Access Control & 401 Handling ---

def test_guest_analysis_works_and_is_not_saved():
    res = client.post("/api/analyze/text", json={"raw_email": "Subject: Hello\n\nJust checking in."})
    assert res.status_code == 200
    data = res.json()
    assert data["id"] is None
    assert client.get("/api/history").json()["items"] == []


def test_guest_cannot_access_user_scan_or_report():
    alice = _register_and_login("alice")
    scan = client.post(
        "/api/analyze/text",
        json={"raw_email": "Subject: Private\n\nConfidential email."},
        headers={"X-Auth-Token": alice["token"]},
    ).json()
    scan_id = scan["id"]
    assert scan_id is not None

    assert client.get(f"/api/history/{scan_id}").status_code == 401
    assert client.get(f"/api/reports/{scan_id}").status_code == 401


def test_user_cannot_access_other_users_scan_or_report():
    alice = _register_and_login("alice_owner")
    bob = _register_and_login("bob_other")
    scan_id = client.post(
        "/api/analyze/text",
        json={"raw_email": "Subject: Alice Note\n\nHello."},
        headers={"X-Auth-Token": alice["token"]},
    ).json()["id"]

    assert client.get(f"/api/history/{scan_id}", headers={"X-Auth-Token": bob["token"]}).status_code == 404
    assert client.get(f"/api/reports/{scan_id}", headers={"X-Auth-Token": bob["token"]}).status_code == 404


def test_invalid_and_expired_tokens_return_401():
    assert client.get("/api/auth/me", headers={"X-Auth-Token": "invalid-token"}).status_code == 401
    assert client.get("/api/history", headers={"X-Auth-Token": "invalid-token"}).status_code == 401
    assert client.post(
        "/api/analyze/text",
        json={"raw_email": "Subject: Hi\n\nBody"},
        headers={"X-Auth-Token": "invalid-token"},
    ).status_code == 401

    alice = _register_and_login("alice_exp")
    with sqlite3.connect(_TEST_DB_PATH) as conn:
        conn.execute("UPDATE sessions SET expires_at = '2000-01-01 00:00:00 UTC' WHERE token = ?", (alice["token"],))
        conn.commit()
    assert client.get("/api/history", headers={"X-Auth-Token": alice["token"]}).status_code == 401


# --- Task 4: Minimum-Level Scoring Overrides ---

def test_scoring_override_credential_plus_urgency_is_at_least_high():
    res = client.post(
        "/api/analyze/text",
        json={"raw_email": "Subject: Action Required\n\nPlease verify your password immediately."},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["overall_risk_level"] in ("High", "Critical")
    assert data["combined_risk_score"] >= 50.0


def test_scoring_override_credential_plus_lookalike_is_critical():
    res = client.post(
        "/api/analyze/text",
        json={"raw_email": "From: Support <help@paypa1.com>\nSubject: Account\n\nEnter your password."},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["overall_risk_level"] == "Critical"
    assert data["combined_risk_score"] >= 75.0


def test_normal_email_stays_low():
    res = client.post(
        "/api/analyze/text",
        json={
            "raw_email": (
                "From: Rohan Kulkarni <rohan@acmecorp.in>\n"
                "Subject: Tomorrow lab schedule\n\n"
                "Hi, please review the project notes before tomorrow's 11 AM session."
            )
        },
    )
    assert res.status_code == 200
    assert res.json()["overall_risk_level"] == "Low"


# --- Task 5: Whole-Word Keyword Matching ---

def test_whole_word_keyword_matching_avoids_substrings():
    benign = parse_raw_email("Subject: Shipping update\n\nIn my opinion, the shipping is on time.")
    res_benign = analyze_email_rules(benign)
    assert not res_benign["signals"]["has_credential_request"]
    assert res_benign["rule_score"] == 0.0

    phish = parse_raw_email("Subject: Security\n\nPlease enter your PIN to continue.")
    res_phish = analyze_email_rules(phish)
    assert res_phish["signals"]["has_credential_request"]


# --- Task 6: Disguised HTML Links ---

def test_disguised_html_link_flagged_and_normal_anchor_ignored():
    disguised = parse_raw_email(
        'Content-Type: text/html\nSubject: Notice\n\n<a href="http://evil-steal.com/login">https://paypal.com/verify</a>'
    )
    res_bad = analyze_email_rules(disguised)
    assert res_bad["url_analysis"]["has_disguised_link"] is True

    normal = parse_raw_email(
        'Content-Type: text/html\nSubject: Docs\n\n<a href="https://docs.python.org">Click here</a>'
    )
    res_good = analyze_email_rules(normal)
    assert res_good["url_analysis"]["has_disguised_link"] is False


# --- Task 7: Lookalike Domains ---

def test_lookalike_domains_flagged_while_genuine_domains_safe():
    assert detect_lookalike_domain("paypa1.com") == "paypal.com"
    assert detect_lookalike_domain("rnicrosoft.com") == "microsoft.com"
    assert detect_lookalike_domain("paypal.com") is None
    assert detect_lookalike_domain("accounts.google.com") is None
    assert detect_lookalike_domain("acmecorp.in") is None


# --- Task 8: Input, Upload & History Limits ---

def test_pasted_text_length_limit_returns_413(monkeypatch):
    monkeypatch.setattr(main_module, "MAX_TEXT_CHARS", 50)
    res = client.post("/api/analyze/text", json={"raw_email": "x" * 51})
    assert res.status_code == 413


def test_eml_upload_size_limit_returns_413(monkeypatch):
    monkeypatch.setattr(main_module, "MAX_EML_BYTES", 40)
    res = client.post(
        "/api/analyze/eml",
        files={"file": ("oversize.eml", b"a" * 41, "message/rfc822")},
    )
    assert res.status_code == 413


def test_history_limit_restricted_to_1_to_100():
    assert client.get("/api/history?limit=0").status_code == 422
    assert client.get("/api/history?limit=101").status_code == 422
    assert client.get("/api/history?limit=1").status_code == 200
    assert client.get("/api/history?limit=100").status_code == 200
