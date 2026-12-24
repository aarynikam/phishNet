# PhishNet — Explainable Rule and ML Based Phishing Analysis Prototype

PhishNet is an **explainable rule and ML based phishing analysis prototype** that inspects pasted email text or `.eml` files as untrusted text—without executing attachments or visiting embedded URLs—to produce transparent phishing risk assessments.

## Key Features
- **Hybrid Risk Scoring (0–100) with Minimum Overrides:** Combines deterministic rule-based checks (60%) with a TF-IDF + Logistic Regression classifier (40%) to classify emails into **Low**, **Medium**, **High**, or **Critical** risk tiers, with minimum-tier overrides for high-risk combinations (e.g., credential request + urgency, or credential request + lookalike domain/disguised link).
- **ML Explainability:** Displays the top words/n-grams from the TF-IDF + Logistic Regression model that pushed the score toward phishing.
- **Header & Authentication Inspection:** Parses `From`, `Reply-To`, and `Return-Path` domain mismatches and reads `SPF`, `DKIM`, and `DMARC` status indicators from email headers (**note: SPF, DKIM, and DMARC are read from headers, not cryptographically or DNS-verified**).
- **Static URL, Disguised Link & Lookalike Domain Checks:** Flags raw IP links, URL shorteners, punycode domains, suspicious TLDs, disguised HTML `<a href>` links whose visible address differs from the destination, and lookalike/typosquatted domains (e.g. `paypa1.com`) without flagging genuine domains.
- **Whole-Word Keyword Matching & Safe Attachment Metadata:** Uses word-boundary matching for urgency and credential keywords (so `"pin"` does not match `"shipping"`), and inspects attachment filenames/MIME types without opening payloads.
- **Scoped Access Control & Input Limits:** Guest analysis works without saving to SQLite; signed-in users can view only their own scan history and download reports via `X-Auth-Token` headers. Pasted text length, streaming `.eml` upload size, and history `limit` (`1–100`) are enforced.
- **Train / Validation / Locked Test ML Pipeline:** `backend/scripts/prepare_dataset.py` prepares deduplicated, PII-scrubbed splits, and `backend/app/ml_pipeline.py` tunes/promotes on validation only, runs stratified cross-validation on training data, and saves full metrics (confusion matrix, precision, recall, F1, false positive rate) to `backend/app/artifacts/evaluation_report.json`.

## Tech Stack
- **Backend:** Python, FastAPI, Uvicorn, scikit-learn, joblib, SQLite, pytest
- **Frontend:** React, Vite, Tailwind CSS

## Project Structure
```text
phishnet/
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI endpoints, access control & upload guards
│   │   ├── config.py               # Environment-driven configuration
│   │   ├── parser.py               # Safe raw/.eml email, header & HTML link parser
│   │   ├── analyzer.py             # Rule-based scoring engine & whole-word matching
│   │   ├── auth_analyzer.py        # SPF / DKIM / DMARC header reader (not verified)
│   │   ├── url_detector.py         # Static URL, disguised link & lookalike checks
│   │   ├── attachment_scanner.py   # Safe attachment metadata checks
│   │   ├── ml_model.py             # Active classifier wrapper & top-word explainer
│   │   ├── ml_pipeline.py          # Train/val/test evaluation & promotion gate
│   │   ├── database.py             # SQLite user-scoped scan history persistence
│   │   ├── auth_users.py           # User registration, PBKDF2 & SQLite sessions
│   │   └── artifacts/
│   │       └── phishnet_model.joblib
│   ├── data/
│   │   ├── emails_dataset.csv
│   │   ├── val_dataset.csv
│   │   └── test_dataset.csv
│   ├── scripts/
│   │   └── prepare_dataset.py      # Repeatable public corpus download & prep script
│   ├── tests/
│   │   └── test_phishnet.py        # Pytest suite using temporary PHISHNET_DB_PATH
│   ├── .env.example
│   ├── Dockerfile
│   └── requirements.txt
└── frontend/
    ├── src/
    │   └── App.jsx
    └── package.json
```

## Running Locally
1. **Backend:**
   ```bash
   cd backend
   pip install -r requirements.txt
   uvicorn app.main:app --reload
   ```
2. **Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. **Tests (uses a temporary SQLite DB via `PHISHNET_DB_PATH`):**
   ```bash
   cd backend
   python -m pytest -v
   ```
4. **Dataset Preparation & Model Evaluation:**
   ```bash
   cd backend
   python scripts/prepare_dataset.py --download --max-per-class 2000
   python -m app.ml_pipeline
   ```
