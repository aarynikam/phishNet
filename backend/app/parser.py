from email import policy
from email.parser import BytesParser
from html.parser import HTMLParser
import re

URL_REGEX = re.compile(r"https?://[^\s<>\"']+|www\.[^\s<>\"']+", re.IGNORECASE)


class _AnchorExtractor(HTMLParser):
    """Extracts (href, visible_text) pairs from HTML <a> tags safely."""

    def __init__(self) -> None:
        super().__init__()
        self.links: list[dict[str, str]] = []
        self._current_href: str | None = None
        self._text_parts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() == "a":
            attr_map = dict(attrs)
            href = (attr_map.get("href") or "").strip()
            if href:
                self._current_href = href
                self._text_parts = []

    def handle_data(self, data: str) -> None:
        if self._current_href is not None:
            self._text_parts.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "a" and self._current_href is not None:
            visible = " ".join("".join(self._text_parts).split())
            self.links.append({"href": self._current_href, "text": visible})
            self._current_href = None
            self._text_parts = []


def _extract_html_links(text: str) -> list[dict[str, str]]:
    if "<a" not in text.lower():
        return []
    extractor = _AnchorExtractor()
    try:
        extractor.feed(text)
        extractor.close()
    except Exception:
        return []
    return extractor.links


def parse_raw_email(raw_content: str) -> dict:
    """Safely parse raw email text or .eml content into headers, body, and URLs."""
    msg = BytesParser(policy=policy.default).parsebytes(raw_content.encode("utf-8", errors="replace"))

    headers = {
        "from": msg.get("From", ""),
        "reply_to": msg.get("Reply-To", ""),
        "return_path": msg.get("Return-Path", ""),
        "received": msg.get_all("Received", []),
        "message_id": msg.get("Message-ID", ""),
    }

    body_parts = []
    attachments = []

    if msg.is_multipart():
        for part in msg.walk():
            disposition = part.get_content_disposition()
            content_type = part.get_content_type()
            if disposition == "attachment":
                attachments.append({
                    "filename": part.get_filename() or "unnamed_attachment",
                    "content_type": content_type,
                })
            elif content_type in ("text/plain", "text/html"):
                try:
                    body_parts.append(part.get_content())
                except Exception:
                    payload = part.get_payload(decode=True)
                    if payload:
                        body_parts.append(payload.decode("utf-8", errors="replace"))
    else:
        try:
            body_parts.append(msg.get_content())
        except Exception:
            payload = msg.get_payload(decode=True)
            if payload:
                body_parts.append(payload.decode("utf-8", errors="replace"))

    full_body = "\n".join(str(b) for b in body_parts)
    html_links = _extract_html_links(full_body)
    urls = list(dict.fromkeys(URL_REGEX.findall(full_body)))
    for link in html_links:
        href = link["href"]
        if href.lower().startswith(("http://", "https://", "www.")) and href not in urls:
            urls.append(href)

    return {
        "subject": msg.get("Subject", "(No Subject)"),
        "to": msg.get("To", ""),
        "headers": headers,
        "body": full_body,
        "urls": urls,
        "html_links": html_links,
        "attachments": attachments,
    }