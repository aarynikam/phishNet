from fastapi import FastAPI, UploadFile, File, HTTPException, Header, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel
from app.parser import parse_raw_email
from app.analyzer import analyze_email_rules
from app.ml_model import PhishingClassifier
from app.database import init_db, save_analysis, list_history, get_analysis_by_id
from app.auth_users import register_user, login_user, get_user_from_token, logout_token
from app.config import CORS_ORIGINS, MAX_EML_BYTES, MAX_TEXT_CHARS

app = FastAPI(title="PhishNet API", version="0.7.0")
init_db()

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,    
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

classifier = PhishingClassifier()


class EmailTextRequest(BaseModel):
    raw_email: str


class AuthCredentials(BaseModel):
    username: str
    password: str


def _format_report_text(record: dict) -> str:
    headers = record.get("headers", {})
    urls = record.get("urls_found", [])
    attachments = record.get("attachments_found", [])
    rule_analysis = record.get("rule_analysis", {})
    auth_analysis = rule_analysis.get("auth_analysis", {})
    findings = rule_analysis.get("findings", [])

    lines = [
        "============================================================",
        "PHISHNET - EMAIL THREAT INTELLIGENCE REPORT",
        "============================================================",
        f"Scan ID: {record.get('id', 'N/A')}",
        f"Analyzed At: {record.get('analyzed_at', 'N/A')}",
        f"Subject: {record.get('subject', '(No Subject)')}",
        f"Overall Risk Level: {record.get('overall_risk_level', 'Low')}",
        f"Combined Risk Score: {record.get('combined_risk_score', 0)} / 100",
        f"Rule Score: {rule_analysis.get('rule_score', 0)} / 100",
        f"ML Phishing Probability: {round(float(record.get('ml_phishing_probability', 0)) * 100, 1)}%",
        "",
        "--- EMAIL AUTHENTICATION (SPF / DKIM / DMARC) ---",
        f"SPF: {auth_analysis.get('spf', 'not_present')}",
        f"DKIM: {auth_analysis.get('dkim', 'not_present')}",
        f"DMARC: {auth_analysis.get('dmarc', 'not_present')}",
        "",
        "--- HEADERS ---",
        f"From: {headers.get('from') or '-'}",
        f"Reply-To: {headers.get('reply_to') or '-'}",
        f"Return-Path: {headers.get('return_path') or '-'}",
        "",
        "--- EXTRACTED URLs ---",
    ]
    if urls:
        lines.extend(f"- {u}" for u in urls)
    else:
        lines.append("- None found")

    lines.extend(["", "--- ATTACHMENTS DETECTED ---"])
    if attachments:
        lines.extend(f"- {a}" for a in attachments)
    else:
        lines.append("- None found")

    lines.extend(["", "--- FINDINGS & EXPLANATIONS ---"])
    lines.extend(f"- {f}" for f in findings)

    lines.extend([
        "",
        "--- RECOMMENDED ACTION ---",
        "Verify sender identity through a trusted channel before clicking links, opening attachments, or sharing credentials.",
        record.get("disclaimer", ""),
        "============================================================",
    ])
    return "\n".join(lines)


def _resolve_user(token: str | None, required: bool = False) -> dict | None:
    clean_token = (token or "").strip()
    if not clean_token:
        if required:
            raise HTTPException(status_code=401, detail="Authentication required. Please sign in.")
        return None
    user = get_user_from_token(clean_token)
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired session token. Please sign in again.",
        )
    return user


def _run_full_analysis(raw_email: str, user_id: int | None = None) -> dict:
    parsed = parse_raw_email(raw_email)
    rule_result = analyze_email_rules(parsed, raw_email=raw_email)
    ml_prob = classifier.predict_probability(parsed["subject"], parsed["body"])
    ml_top_words = classifier.explain_phishing_words(parsed["subject"], parsed["body"])
    ml_score = round(ml_prob * 100, 1)

    combined_score = round(min(100.0, (rule_result["rule_score"] * 0.6) + (ml_score * 0.4)), 1)

    signals = rule_result.get("signals", {})
    has_cred = bool(signals.get("has_credential_request"))
    has_urgency = bool(signals.get("has_urgency"))
    has_lookalike = bool(signals.get("has_lookalike_sender") or signals.get("has_lookalike_link"))
    has_disguised = bool(signals.get("has_disguised_link"))

    if has_cred and (has_lookalike or has_disguised):
        if combined_score < 75.0:
            combined_score = 75.0
        rule_result["findings"].append(
            "Risk override applied: credential request with lookalike domain or disguised link -> Critical."
        )
    elif has_cred and has_urgency:
        if combined_score < 50.0:
            combined_score = 50.0
        rule_result["findings"].append(
            "Risk override applied: credential request with urgency -> at least High."
        )

    if combined_score >= 75:
        overall_risk = "Critical"
    elif combined_score >= 50:
        overall_risk = "High"
    elif combined_score >= 25:
        overall_risk = "Medium"
    else:
        overall_risk = "Low"

    result = {
        "subject": parsed["subject"],
        "headers": parsed["headers"],
        "urls_found": parsed["urls"],
        "attachments_found": parsed["attachments"],
        "rule_analysis": rule_result,
        "auth_analysis": rule_result.get("auth_analysis", {}),
        "url_analysis": rule_result.get("url_analysis", {}),
        "attachment_analysis": rule_result.get("attachment_analysis", {}),
        "ml_phishing_probability": ml_prob,
        "ml_top_words": ml_top_words,
        "combined_risk_score": combined_score,
        "overall_risk_level": overall_risk,
        "disclaimer": "Risk scores are estimates to support human judgment, not a guaranteed verdict.",
    }
    if user_id is not None:
        result["id"] = save_analysis(result, user_id=user_id)
    else:
        result["id"] = None
    return result


@app.get("/")
def health_check():
    return {"status": "PhishNet backend is running"}


@app.post("/api/auth/register")
def api_register(creds: AuthCredentials):
    try:
        return register_user(creds.username, creds.password)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/auth/login")
def api_login(creds: AuthCredentials):
    try:
        return login_user(creds.username, creds.password)
    except ValueError as exc:
        raise HTTPException(status_code=401, detail=str(exc))


@app.post("/api/auth/logout")
def api_logout(x_auth_token: str | None = Header(default=None)):
    logout_token(x_auth_token)
    return {"status": "Logged out"}


@app.get("/api/auth/me")
def api_me(x_auth_token: str | None = Header(default=None)):
    user = _resolve_user(x_auth_token, required=True)
    return {"user": user}


@app.post("/api/analyze/text")
def analyze_text(payload: EmailTextRequest, x_auth_token: str | None = Header(default=None)):
    user = _resolve_user(x_auth_token, required=False)
    if len(payload.raw_email) > MAX_TEXT_CHARS:
        raise HTTPException(
            status_code=413,
            detail=f"Email text exceeds maximum allowed length of {MAX_TEXT_CHARS} characters.",
        )
    user_id = user["user_id"] if user else None
    return _run_full_analysis(payload.raw_email, user_id=user_id)


@app.post("/api/analyze/eml")
async def analyze_eml(
    file: UploadFile = File(...),
    x_auth_token: str | None = Header(default=None),
):
    user = _resolve_user(x_auth_token, required=False)
    user_id = user["user_id"] if user else None
    chunks: list[bytes] = []
    total_bytes = 0
    chunk_size = 64 * 1024
    while True:
        chunk = await file.read(chunk_size)
        if not chunk:
            break
        total_bytes += len(chunk)
        if total_bytes > MAX_EML_BYTES:
            raise HTTPException(
                status_code=413,
                detail=f"File exceeds maximum allowed size of {MAX_EML_BYTES} bytes.",
            )
        chunks.append(chunk)
    content = b"".join(chunks).decode("utf-8", errors="replace")
    return _run_full_analysis(content, user_id=user_id)

@app.get("/api/history")
def get_history(
    limit: int = Query(default=20, ge=1, le=100),
    x_auth_token: str | None = Header(default=None),
):
    user = _resolve_user(x_auth_token, required=False)
    if not user:
        return {"items": []}
    return {"items": list_history(limit=limit, user_id=user["user_id"])}


@app.get("/api/history/{scan_id}")
def get_history_item(scan_id: int, x_auth_token: str | None = Header(default=None)):
    user = _resolve_user(x_auth_token, required=True)
    record = get_analysis_by_id(scan_id, user_id=user["user_id"])
    if not record:
        raise HTTPException(status_code=404, detail="Scan record not found")
    return record


@app.get("/api/reports/{scan_id}", response_class=PlainTextResponse)
def download_report(
    scan_id: int,
    x_auth_token: str | None = Header(default=None),
):
    user = _resolve_user(x_auth_token, required=True)
    record = get_analysis_by_id(scan_id, user_id=user["user_id"])
    if not record:
        raise HTTPException(status_code=404, detail="Report not found")
    report_text = _format_report_text(record)
    return PlainTextResponse(
        content=report_text,
        headers={"Content-Disposition": f'attachment; filename="phishnet_report_{scan_id}.txt"'},
    )