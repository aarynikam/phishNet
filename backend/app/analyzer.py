import re
from urllib.parse import urlparse
from app.attachment_scanner import scan_attachments_metadata
from app.auth_analyzer import analyze_email_authentication
from app.url_detector import analyze_urls_advanced, detect_lookalike_domain

URGENCY_PHRASES = [
    "urgent",
    "immediately",
    "within 24 hours",
    "within 12 hours",
    "action required",
    "final notice",
    "account suspended",
    "account will be suspended",
    "mailbox will be suspended",
    "unusual login",
    "unrecognized device",
    "verify your account",
    "verify your password",
    "confirm your identity",
]

CREDENTIAL_OR_PAYMENT_KEYWORDS = [
    "password",
    "pin",
    "otp",
    "one-time password",
    "login",
    "credentials",
    "wire transfer",
    "bank details",
    "card information",
    "tax refund",
]


def _contains_whole_phrase(text: str, phrase: str) -> bool:
    """Match a keyword or phrase on word boundaries so substrings like 'shipping' don't match 'pin'."""
    return re.search(rf"\b{re.escape(phrase)}\b", text) is not None


def _extract_domain(header_value: str) -> str:
    if not header_value:
        return ""
    match = re.search(r"[\w.+-]+@([\w.-]+)", header_value)
    if match:
        return match.group(1).lower().strip(".")
    parsed = urlparse(header_value if "://" in header_value else f"http://{header_value}")
    return (parsed.hostname or "").lower().strip(".")


def analyze_email_rules(parsed: dict, raw_email: str = "") -> dict:
    """
    Combines email header/content heuristics with SPF/DKIM/DMARC authentication analysis,
    advanced URL/domain checks, and non-executing attachment metadata inspection.
    """
    headers = parsed.get("headers") or {}
    subject = parsed.get("subject") or ""
    body = parsed.get("body") or ""
    urls = parsed.get("urls") or []
    attachments = parsed.get("attachments") or []

    combined_text = f"{subject}\n{body}".lower()
    findings: list[str] = []
    rule_score = 0.0

    from_header = headers.get("from") or ""
    reply_to_header = headers.get("reply_to") or ""
    return_path_header = headers.get("return_path") or ""

    from_domain = _extract_domain(from_header)
    reply_to_domain = _extract_domain(reply_to_header)
    return_path_domain = _extract_domain(return_path_header)

    if from_domain and reply_to_domain and from_domain != reply_to_domain:
        rule_score += 20.0
        findings.append(
            f"Reply-To domain ('{reply_to_domain}') differs from sender From domain ('{from_domain}')."
        )

    if from_domain and return_path_domain and from_domain != return_path_domain:
        rule_score += 12.0
        findings.append(
            f"Return-Path domain ('{return_path_domain}') does not match From domain ('{from_domain}')."
        )

    has_lookalike_sender = False
    for label, dom in (("From", from_domain), ("Reply-To", reply_to_domain), ("Return-Path", return_path_domain)):
        lookalike_target = detect_lookalike_domain(dom)
        if lookalike_target:
            rule_score += 25.0
            has_lookalike_sender = True
            findings.append(
                f"Lookalike {label} domain '{dom}' closely resembles '{lookalike_target}'."
            )

    matched_urgency = [
        phrase for phrase in URGENCY_PHRASES if _contains_whole_phrase(combined_text, phrase)
    ]
    if matched_urgency:
        urgency_points = min(20.0, len(matched_urgency) * 6.0)
        rule_score += urgency_points
        findings.append(
            f"Urgency or pressure language detected: {', '.join(matched_urgency[:4])}."
        )

    matched_sensitive = [
        kw for kw in CREDENTIAL_OR_PAYMENT_KEYWORDS if _contains_whole_phrase(combined_text, kw)
    ]
    if matched_sensitive:
        sensitive_points = min(18.0, len(matched_sensitive) * 6.0)
        rule_score += sensitive_points
        findings.append(
            f"Credential or financial request keywords detected: {', '.join(matched_sensitive[:4])}."
        )

    auth_info = analyze_email_authentication(raw_email, parsed)
    url_info = analyze_urls_advanced(urls, html_links=parsed.get("html_links"))
    att_info = scan_attachments_metadata(attachments)

    findings.extend(auth_info["findings"])
    findings.extend(url_info["findings"])
    findings.extend(att_info["findings"])

    rule_score = round(
        min(
            100.0,
            rule_score
            + auth_info["auth_risk_score"]
            + url_info["url_risk_score"]
            + att_info["attachment_risk_score"],
        ),
        1,
    )

    if not findings:
        findings.append("No suspicious header mismatches, auth failures, risky links, or high-risk attachments detected.")

    return {
        "rule_score": rule_score,
        "findings": findings,
        "auth_analysis": auth_info,
        "url_analysis": url_info,
        "attachment_analysis": att_info,
        "signals": {
            "has_urgency": bool(matched_urgency),
            "has_credential_request": bool(matched_sensitive),
            "has_lookalike_sender": has_lookalike_sender,
            "has_lookalike_link": bool(url_info.get("has_lookalike_domain")),
            "has_disguised_link": bool(url_info.get("has_disguised_link")),
        },
    }