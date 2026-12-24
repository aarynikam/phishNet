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

PROTECTED_DOMAINS = [
    "paypal.com",
    "microsoft.com",
    "apple.com",
    "google.com",
    "amazon.com",
    "netflix.com",
    "docusign.com",
    "linkedin.com",
    "sbi.co.in",
    "hdfcbank.com",
    "icicibank.com",
    "chase.com",
]


def _edit_distance_at_most_one(a: str, b: str) -> bool:
    """Return True if strings a and b differ by at most 1 insertion, deletion, or substitution."""
    if a == b:
        return True
    if abs(len(a) - len(b)) > 1:
        return False
    if len(a) == len(b):
        return sum(ch1 != ch2 for ch1, ch2 in zip(a, b)) <= 1
    shorter, longer = (a, b) if len(a) < len(b) else (b, a)
    i = j = diffs = 0
    while i < len(shorter) and j < len(longer):
        if shorter[i] != longer[j]:
            diffs += 1
            if diffs > 1:
                return False
            j += 1
        else:
            i += 1
            j += 1
    return True


def _normalize_homoglyphs(label: str) -> str:
    return (
        label.replace("0", "o")
        .replace("1", "l")
        .replace("3", "e")
        .replace("5", "s")
        .replace("rn", "m")
        .replace("vv", "w")
    )


def detect_lookalike_domain(domain: str) -> str | None:
    """
    Detect lookalike/typosquatting domains (e.g. paypa1.com, rnicrosoft.com)
    while never flagging genuine protected domains or their subdomains.
    """
    host = (domain or "").lower().strip(".")
    if not host or "." not in host:
        return None

    for genuine in PROTECTED_DOMAINS:
        if host == genuine or host.endswith(f".{genuine}"):
            return None

    labels = host.split(".")
    # Use the main domain label before the TLD (e.g. 'paypa1' in 'paypa1.com' or 'sbi' in 'sb1.co.in')
    main_label = labels[-3] if len(labels) >= 3 and labels[-2] in {"co", "com", "org", "net"} else labels[-2]
    if len(main_label) < 4:
        return None

    normalized = _normalize_homoglyphs(main_label)
    for genuine in PROTECTED_DOMAINS:
        genuine_label = genuine.split(".")[0]
        if len(genuine_label) < 5:
            continue
        if normalized == genuine_label or _edit_distance_at_most_one(main_label, genuine_label):
            return genuine
    return None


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


_DOMAIN_LIKE_RE = re.compile(
    r"^(?:https?://|www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:/.*)?$",
    re.IGNORECASE,
)


def _normalize_host(host: str) -> str:
    return host[4:] if host.startswith("www.") else host


def _looks_like_url_or_domain(text: str) -> bool:
    cleaned = (text or "").strip()
    if not cleaned or " " in cleaned:
        return False
    return bool(_DOMAIN_LIKE_RE.match(cleaned))


def analyze_urls_advanced(urls: list[str], html_links: list[dict[str, str]] | None = None) -> dict:
    """
    Static URL & domain risk inspection without making network requests.
    """
    findings: list[str] = []
    suspicious_urls: list[str] = []
    score = 0.0
    has_disguised_link = False
    has_lookalike_domain = False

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

        lookalike_target = detect_lookalike_domain(host)
        if lookalike_target:
            score += 25.0
            has_lookalike_domain = True
            url_flagged = True
            findings.append(
                f"Lookalike link domain '{host}' closely resembles '{lookalike_target}'."
            )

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

    for link in html_links or []:
        href = (link.get("href") or "").strip()
        visible = (link.get("text") or "").strip()
        if not href or not _looks_like_url_or_domain(visible):
            continue
        href_host = _normalize_host(_extract_host(href))
        visible_host = _normalize_host(_extract_host(visible))
        if href_host and visible_host and href_host != visible_host:
            score += 25.0
            has_disguised_link = True
            findings.append(
                f"Disguised HTML link: visible text '{visible}' points to a different destination '{href}'."
            )
            if href not in suspicious_urls:
                suspicious_urls.append(href)

    return {
        "suspicious_urls": suspicious_urls,
        "url_risk_score": round(min(45.0, score), 1),
        "has_disguised_link": has_disguised_link,
        "has_lookalike_domain": has_lookalike_domain,
        "findings": findings,
    }