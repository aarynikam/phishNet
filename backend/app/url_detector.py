from urllib.parse import urlparse
import ipaddress
import re

SHORTENER_DOMAINS = {
    "bit.ly",
    "tinyurl.com",
    "t.co",
    "goo.gl",
    "ow.ly",
    "is.gd",
    "buff.ly",
    "cutt.ly",
    "rb.gy",
    "shorturl.at",
}

SUSPICIOUS_TLDS = {
    ".xyz",
    ".top",
    ".click",
    ".gq",
    ".ml",
    ".ga",
    ".cf",
    ".tk",
    ".zip",
    ".mov",
    ".rest",
}

IMPERSONATED_BRANDS = [
    "paypal",
    "microsoft",
    "apple",
    "google",
    "amazon",
    "netflix",
    "bank",
    "sbi",
    "hdfc",
    "icici",
    "docusign",
    "linkedin",
]


def _extract_host(url: str) -> str:
    candidate = (url or "").strip()
    if "://" not in candidate:
        candidate = f"http://{candidate}"
    try:
        parsed = urlparse(candidate)
        host = (parsed.hostname or "").lower().strip(".")
        return host
    except ValueError:
        return ""


def _is_ip_address(host: str) -> bool:
    if not host:
        return False
    try:
        ipaddress.ip_address(host)
        return True
    except ValueError:
        return bool(re.fullmatch(r"\d{1,3}(?:\.\d{1,3}){3}", host))


def analyze_urls_advanced(urls: list[str]) -> dict:
    """
    Static URL & domain risk inspection without making network requests.
    """
    findings: list[str] = []
    suspicious_urls: list[str] = []
    score = 0.0

    for raw_url in urls or []:
        url = (raw_url or "").strip()
        host = _extract_host(url)
        if not host:
            continue

        url_flagged = False

        if _is_ip_address(host):
            score += 20.0
            url_flagged = True
            findings.append(f"URL uses a raw IP address instead of a domain name: {url}")

        if host in SHORTENER_DOMAINS or any(host.endswith(f".{d}") for d in SHORTENER_DOMAINS):
            score += 12.0
            url_flagged = True
            findings.append(f"URL uses a link shortener that hides the final destination: {url}")

        if "xn--" in host:
            score += 22.0
            url_flagged = True
            findings.append(f"Punycode/IDN domain detected ('{host}'), often used in lookalike attacks.")

        for tld in SUSPICIOUS_TLDS:
            if host.endswith(tld):
                score += 10.0
                url_flagged = True
                findings.append(f"URL uses a high-risk/uncommon TLD ('{tld}') in host '{host}'.")
                break

        labels = host.split(".")
        if len(labels) >= 4:
            score += 8.0
            url_flagged = True
            findings.append(f"Excessive subdomains ({len(labels)} labels) in URL host '{host}'.")

        # Brand keyword appears in host, e.g., "secure-login-bank-verify.xyz" or "paypal.evil.com"
        for brand in IMPERSONATED_BRANDS:
            if brand in host:
                registrable = ".".join(labels[-2:]) if len(labels) >= 2 else host
                if brand not in registrable or "-" in host:
                    score += 12.0
                    url_flagged = True
                    findings.append(
                        f"Potential brand impersonation pattern ('{brand}') in domain '{host}'."
                    )
                    break

        if url_flagged and url not in suspicious_urls:
            suspicious_urls.append(url)

    return {
        "suspicious_urls": suspicious_urls,
        "url_risk_score": round(min(45.0, score), 1),
        "findings": findings,
    }