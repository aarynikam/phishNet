from email import policy
from email.parser import BytesParser
import re

URL_REGEX = re.compile(r"https?://[^\s<>\"']+|www\.[^\s<>\"']+", re.IGNORECASE)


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
    urls = list(dict.fromkeys(URL_REGEX.findall(full_body)))

    return {
        "subject": msg.get("Subject", "(No Subject)"),
        "to": msg.get("To", ""),
        "headers": headers,
        "body": full_body,
        "urls": urls,
        "attachments": attachments,
    }