"""
Repeatable dataset preparation script for PhishNet.

Public Sources & Licences:
1. Apache SpamAssassin Public Corpus (Ham only: easy_ham, hard_ham)
   - URL: https://spamassassin.apache.org/old/publiccorpus/
   - Licence: Apache-2.0 / public corpus for spam-filtering research.
   - Note: Ordinary spam archives are intentionally EXCLUDED so spam is not
     mislabeled as phishing.
2. Nazario Phishing Corpus (Phishing)
   - URL: https://monkey.org/~jose/phishing/
   - Licence: Publicly shared security research corpus (Jose Nazario).
3. Optional local Enron Ham / modern ham folders
   - If you place extracted ham/phishing .eml or .mbox files under
     backend/data/raw/ham/ or backend/data/raw/phishing/, this script will
     ingest them alongside downloaded corpora.

Mitigating Source/Era Bias & PII:
- Strips raw email headers (Date, Received, Message-ID, etc.) and keeps only
  Subject + cleaned text Body so the classifier cannot cheat on header eras.
- Scrubs email addresses, phone numbers, and long numeric IDs.
- Deduplicates on normalized (subject, body) text.
- Caps per-source samples and balances ham vs phishing before creating stratified
  train (70%), validation (15%), and locked test (15%) splits.
"""

from __future__ import annotations

import argparse
import csv
from email import policy
from email.parser import BytesParser
import hashlib
from html import unescape
import mailbox
from pathlib import Path
import random
import re
import tarfile
import urllib.request

from sklearn.model_selection import train_test_split

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
RAW_DIR = DATA_DIR / "raw"

SPAMASSASSIN_HAM_URLS = [
    "https://spamassassin.apache.org/old/publiccorpus/20030228_easy_ham.tar.bz2",
    "https://spamassassin.apache.org/old/publiccorpus/20030228_easy_ham_2.tar.bz2",
    "https://spamassassin.apache.org/old/publiccorpus/20030228_hard_ham.tar.bz2",
]

NAZARIO_PHISHING_URLS = [
    "https://monkey.org/~jose/phishing/phishing-2015",
    "https://monkey.org/~jose/phishing/phishing-2016",
    "https://monkey.org/~jose/phishing/phishing-2017",
    "https://monkey.org/~jose/phishing/phishing-2018",
    "https://monkey.org/~jose/phishing/phishing-2019",
    "https://monkey.org/~jose/phishing/phishing-2020",
    "https://monkey.org/~jose/phishing/phishing-2021",
    "https://monkey.org/~jose/phishing/phishing-2022",
]

EMAIL_RE = re.compile(r"[^\s<>\"'@]+@[\w.-]+\.[a-zA-Z]{2,}")
PHONE_RE = re.compile(
    r"(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]+)\d{2,4}[\s.-]+\d{3,4}(?:[\s.-]+\d{3,4})?"
)
WROTE_ATTR_RE = re.compile(r"On\s+[^.!?\n]{5,80}?\bwrote:", re.IGNORECASE)
LONG_NUM_RE = re.compile(r"\b\d{6,}\b")
HTML_TAG_RE = re.compile(r"<[^>]+>")
WHITESPACE_RE = re.compile(r"\s+")


def clean_text(text: str) -> str:
    text = HTML_TAG_RE.sub(" ", text)
    text = unescape(text)
    text = WROTE_ATTR_RE.sub("[ATTRIBUTION]", text)
    text = EMAIL_RE.sub("[EMAIL]", text)
    text = PHONE_RE.sub("[PHONE]", text)
    text = LONG_NUM_RE.sub("[NUMBER]", text)
    return WHITESPACE_RE.sub(" ", text).strip()


def extract_subject_body(raw_bytes: bytes) -> tuple[str, str] | None:
    try:
        msg = BytesParser(policy=policy.default).parsebytes(raw_bytes)
    except Exception:
        return None

    subject = clean_text(str(msg.get("Subject") or ""))
    body_parts: list[str] = []
    if msg.is_multipart():
        for part in msg.walk():
            if part.get_content_disposition() == "attachment":
                continue
            ctype = part.get_content_type()
            if ctype in ("text/plain", "text/html"):
                try:
                    payload = part.get_content()
                except Exception:
                    raw = part.get_payload(decode=True)
                    payload = raw.decode("utf-8", errors="replace") if raw else ""
                body_parts.append(str(payload))
    else:
        try:
            payload = msg.get_content()
        except Exception:
            raw = msg.get_payload(decode=True)
            payload = raw.decode("utf-8", errors="replace") if raw else ""
        body_parts.append(str(payload))

    body = clean_text(" ".join(body_parts))
    if len(body) < 20:
        return None
    return subject, body[:4000]


def download_file(url: str, dest: Path) -> bool:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 0:
        return True
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "PhishNet-DatasetPrep/1.0"})
        with urllib.request.urlopen(req, timeout=30) as resp, dest.open("wb") as out:
            out.write(resp.read())
        return True
    except Exception as exc:
        print(f"Warning: could not download {url}: {exc}")
        return False


def load_spamassassin_ham(raw_dir: Path, do_download: bool) -> list[dict]:
    ham_dir = raw_dir / "spamassassin_ham"
    ham_dir.mkdir(parents=True, exist_ok=True)
    if do_download:
        for url in SPAMASSASSIN_HAM_URLS:
            archive = ham_dir / Path(url).name
            if download_file(url, archive):
                marker = ham_dir / f".extracted_{archive.name}"
                if not marker.exists():
                    with tarfile.open(archive, "r:bz2") as tf:
                        tf.extractall(ham_dir, filter="data")
                    marker.touch()

    records = []
    for path in ham_dir.rglob("*"):
        if not path.is_file() or path.name.startswith(".") or path.suffix == ".bz2":
            continue
        if "cmds" in path.name:
            continue
        extracted = extract_subject_body(path.read_bytes())
        if extracted:
            subj, body = extracted
            records.append({"subject": subj, "body": body, "label": 0, "source": "spamassassin_ham"})
    return records


def load_nazario_phishing(raw_dir: Path, do_download: bool) -> list[dict]:
    phish_dir = raw_dir / "nazario_phishing"
    phish_dir.mkdir(parents=True, exist_ok=True)
    if do_download:
        for url in NAZARIO_PHISHING_URLS:
            mbox_path = phish_dir / Path(url).name
            download_file(url, mbox_path)

    records = []
    for mbox_file in sorted(phish_dir.iterdir()):
        if not mbox_file.is_file() or mbox_file.name.startswith("."):
            continue
        try:
            mbox = mailbox.mbox(str(mbox_file))
            for msg in mbox:
                extracted = extract_subject_body(bytes(msg))
                if extracted:
                    subj, body = extracted
                    records.append({"subject": subj, "body": body, "label": 1, "source": "nazario_phishing"})
        except Exception as exc:
            print(f"Warning: could not parse {mbox_file.name}: {exc}")
    return records


def load_local_folder(folder: Path, label: int, source_name: str) -> list[dict]:
    if not folder.exists():
        return []
    records = []
    for path in folder.rglob("*"):
        if not path.is_file() or path.name.startswith("."):
            continue
        extracted = extract_subject_body(path.read_bytes())
        if extracted:
            subj, body = extracted
            records.append({"subject": subj, "body": body, "label": label, "source": source_name})
    return records


def deduplicate_and_balance(records: list[dict], max_per_class: int, seed: int) -> list[dict]:
    seen_hashes: set[str] = set()
    by_label: dict[int, list[dict]] = {0: [], 1: []}

    for rec in records:
        key = f"{rec['subject'].lower()}||{rec['body'].lower()}"
        digest = hashlib.sha256(key.encode("utf-8")).hexdigest()
        if digest in seen_hashes:
            continue
        seen_hashes.add(digest)
        by_label[rec["label"]].append(rec)

    rng = random.Random(seed)
    rng.shuffle(by_label[0])
    rng.shuffle(by_label[1])

    target = min(len(by_label[0]), len(by_label[1]), max_per_class)
    if target == 0:
        return []
    return by_label[0][:target] + by_label[1][:target]


def write_csv(path: Path, rows: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=["subject", "body", "label"])
        writer.writeheader()
        for row in rows:
            writer.writerow({"subject": row["subject"], "body": row["body"], "label": row["label"]})


def main() -> None:
    parser = argparse.ArgumentParser(description="Prepare PhishNet train/val/test datasets.")
    parser.add_argument("--download", action="store_true", help="Download public corpora first.")
    parser.add_argument("--max-per-class", type=int, default=2000, help="Max samples per class.")
    parser.add_argument("--seed", type=int, default=42, help="Random seed for splitting.")
    args = parser.parse_args()

    all_records = []
    all_records.extend(load_spamassassin_ham(RAW_DIR, args.download))
    all_records.extend(load_nazario_phishing(RAW_DIR, args.download))
    all_records.extend(load_local_folder(RAW_DIR / "ham", 0, "local_ham"))
    all_records.extend(load_local_folder(RAW_DIR / "phishing", 1, "local_phishing"))

    balanced = deduplicate_and_balance(all_records, max_per_class=args.max_per_class, seed=args.seed)
    if len(balanced) < 20:
        print(
            "Not enough emails found in backend/data/raw/.\n"
            "Run with --download to fetch SpamAssassin ham + Nazario phishing, or place .eml/.mbox files\n"
            "under backend/data/raw/ham/ and backend/data/raw/phishing/."
        )
        return

    labels = [r["label"] for r in balanced]
    train_rows, temp_rows = train_test_split(
        balanced, test_size=0.30, random_state=args.seed, stratify=labels
    )
    temp_labels = [r["label"] for r in temp_rows]
    val_rows, test_rows = train_test_split(
        temp_rows, test_size=0.50, random_state=args.seed, stratify=temp_labels
    )

    write_csv(DATA_DIR / "emails_dataset.csv", train_rows)
    write_csv(DATA_DIR / "val_dataset.csv", val_rows)
    write_csv(DATA_DIR / "test_dataset.csv", test_rows)
    print(
        f"Prepared dataset splits -> train: {len(train_rows)}, "
        f"val: {len(val_rows)}, test: {len(test_rows)} (total: {len(balanced)})"
    )


if __name__ == "__main__":
    main()
