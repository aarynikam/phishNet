import re


def _extract_raw_headers(raw_email: str) -> dict[str, str]:
    """
    Extracts header blocks before the first blank line, unfolding folded lines.
    """
    if not raw_email:
        return {}

    header_section = re.split(r"\r?\n\r?\n", raw_email, maxsplit=1)[0]
    unfolded = re.sub(r"\r?\n[ \t]+", " ", header_section)

    collected: dict[str, list[str]] = {}
    for line in unfolded.splitlines():
        if ":" not in line:
            continue
        name, value = line.split(":", 1)
        key = name.strip().lower()
        val = value.strip()
        if key in {"authentication-results", "received-spf", "dkim-signature", "arc-authentication-results"}:
            collected.setdefault(key, []).append(val)

    return {k: " | ".join(v) for k, v in collected.items()}


def _parse_status(text: str, mechanism: str) -> str:
    """
    Looks for '<mechanism>=<status>' (e.g. spf=pass, dkim=fail, dmarc=pass).
    """
    if not text:
        return "not_present"
    match = re.search(rf"\b{mechanism}\s*=\s*(pass|fail|softfail|neutral|none|temperror|permerror)\b", text, re.IGNORECASE)
    if match:
        return match.group(1).lower()
    return "not_present"


def analyze_email_authentication(raw_email: str, parsed: dict | None = None) -> dict:
    """
    Inspects SPF, DKIM, and DMARC signals from email headers safely without executing content.
    """
    parsed = parsed or {}
    parsed_headers = parsed.get("headers") or {}

    raw_headers = _extract_raw_headers(raw_email)
    auth_results = (
        raw_headers.get("authentication-results")
        or raw_headers.get("arc-authentication-results")
        or str(parsed_headers.get("authentication_results") or "")
    )
    received_spf = (
        raw_headers.get("received-spf")
        or str(parsed_headers.get("received_spf") or "")
    )
    dkim_sig = (
        raw_headers.get("dkim-signature")
        or str(parsed_headers.get("dkim_signature") or "")
    )

    spf_status = _parse_status(auth_results, "spf")
    if spf_status == "not_present" and received_spf:
        spf_match = re.match(r"^(pass|fail|softfail|neutral|none|temperror|permerror)\b", received_spf.strip(), re.IGNORECASE)
        if spf_match:
            spf_status = spf_match.group(1).lower()

    dkim_status = _parse_status(auth_results, "dkim")
    if dkim_status == "not_present" and dkim_sig:
        dkim_status = "signature_present"

    dmarc_status = _parse_status(auth_results, "dmarc")

    findings: list[str] = []
    auth_risk_score = 0.0

    # SPF evaluation
    if spf_status == "fail":
        auth_risk_score += 22.0
        findings.append("SPF authentication FAILED — sending server is not authorized for the sender domain.")
    elif spf_status == "softfail":
        auth_risk_score += 14.0
        findings.append("SPF SOFTFAIL detected — sender IP is weakly/unfavorably matched for the domain.")
    elif spf_status in {"temperror", "permerror"}:
        auth_risk_score += 8.0
        findings.append(f"SPF check encountered a DNS/policy error ({spf_status}).")

    # DKIM evaluation
    if dkim_status == "fail":
        auth_risk_score += 22.0
        findings.append("DKIM signature verification FAILED — message integrity or domain signature is invalid.")
    elif dkim_status in {"temperror", "permerror"}:
        auth_risk_score += 8.0
        findings.append(f"DKIM check encountered an error ({dkim_status}).")

    # DMARC evaluation
    if dmarc_status == "fail":
        auth_risk_score += 25.0
        findings.append("DMARC authentication FAILED — sender alignment/policy check did not pass.")
    elif dmarc_status in {"temperror", "permerror"}:
        auth_risk_score += 8.0
        findings.append(f"DMARC evaluation encountered an error ({dmarc_status}).")

    # Only flag missing auth headers if full-looking headers exist (e.g. From + Subject/Received) without any auth headers
    has_any_auth_header = bool(auth_results or received_spf or dkim_sig)
    has_standard_headers = bool(parsed_headers.get("from")) and ("received:" in (raw_email or "").lower() or "dkim-signature:" in (raw_email or "").lower())
    if has_standard_headers and not has_any_auth_header:
        auth_risk_score += 8.0
        findings.append("No SPF, DKIM, or DMARC authentication headers found in message headers.")

    return {
        "spf": spf_status,
        "dkim": dkim_status,
        "dmarc": dmarc_status,
        "auth_risk_score": round(min(45.0, auth_risk_score), 1),
        "findings": findings,
    }