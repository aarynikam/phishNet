from pathlib import Path

DANGEROUS_EXTENSIONS = {
    ".exe",
    ".scr",
    ".bat",
    ".cmd",
    ".com",
    ".pif",
    ".ps1",
    ".psm1",
    ".vbs",
    ".vbe",
    ".js",
    ".jse",
    ".wsf",
    ".wsh",
    ".jar",
    ".hta",
    ".iso",
    ".img",
    ".lnk",
    ".msi",
    ".reg",
}

MACRO_OR_ARCHIVE_EXTENSIONS = {
    ".docm",
    ".xlsm",
    ".pptm",
    ".zip",
    ".rar",
    ".7z",
    ".ace",
}

COMMON_DECOY_EXTENSIONS = {".pdf", ".doc", ".docx", ".xls", ".xlsx", ".jpg", ".png", ".txt"}


def scan_attachments_metadata(attachments: list) -> dict:
    """
    Inspects attachment filenames/metadata only without executing or opening payloads.
    Accepts list of filenames (strings) or dicts containing filename / content_type.
    """
    findings: list[str] = []
    risk_penalty = 0.0
    flagged_files: list[str] = []

    for item in attachments or []:
        if isinstance(item, dict):
            filename = (item.get("filename") or item.get("name") or "").strip()
            content_type = (item.get("content_type") or "").strip().lower()
        else:
            filename = str(item or "").strip()
            content_type = ""

        if not filename:
            continue

        lower_name = filename.lower()
        path_obj = Path(lower_name)
        ext = path_obj.suffix

        # Check double extensions like "statement.pdf.exe"
        parts = lower_name.split(".")
        has_double_ext = False
        if len(parts) >= 3:
            second_last_ext = f".{parts[-2]}"
            if ext in DANGEROUS_EXTENSIONS and second_last_ext in COMMON_DECOY_EXTENSIONS:
                has_double_ext = True

        if has_double_ext:
            risk_penalty += 25.0
            flagged_files.append(filename)
            findings.append(
                f"Double-extension attachment detected ('{filename}') attempting to disguise an executable."
            )
        elif ext in DANGEROUS_EXTENSIONS:
            risk_penalty += 22.0
            flagged_files.append(filename)
            findings.append(
                f"High-risk executable/script attachment detected ('{filename}') — do not run or open."
            )
        elif ext in MACRO_OR_ARCHIVE_EXTENSIONS:
            risk_penalty += 10.0
            flagged_files.append(filename)
            findings.append(
                f"Archive or macro-capable attachment ('{filename}') may hide payloads or require caution."
            )

        if any(tag in content_type for tag in ("x-msdownload", "x-msdos-program", "javascript", "x-sh")):
            if filename not in flagged_files:
                risk_penalty += 18.0
                flagged_files.append(filename)
            findings.append(
                f"Suspicious MIME content-type '{content_type}' on attachment '{filename}'."
            )

    return {
        "flagged_attachments": flagged_files,
        "attachment_risk_score": round(min(45.0, risk_penalty), 1),
        "findings": findings,
    }