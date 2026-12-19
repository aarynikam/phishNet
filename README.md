\# PhishNet — AI-Powered Phishing \& Email Threat Intelligence Platform



PhishNet is a defensive email analysis sandbox that inspects raw email content or `.eml` files safely—without executing attachments or visiting embedded URLs—to produce explainable phishing risk assessments.



\## Key Features

\- \*\*Hybrid Risk Scoring (0–100):\*\* Combines deterministic rule-based checks (60%) with a TF-IDF + Logistic Regression classifier (40%) to classify emails into \*\*Low\*\*, \*\*Medium\*\*, \*\*High\*\*, or \*\*Critical\*\* risk tiers.

\- \*\*Header \& Authentication Inspection:\*\* Parses `From`, `Reply-To`, and `Return-Path` mismatches alongside `SPF`, `DKIM`, and `DMARC` status indicators.

\- \*\*Static URL \& Attachment Metadata Analysis:\*\* Flags raw IP links, URL shorteners, punycode domains, and high-risk attachment extensions safely as untrusted text.

\- \*\*ML Promotion Gate:\*\* Evaluates candidate models on an independent holdout test set (precision, recall, F1) before promoting updated `.joblib` artifacts.

\- \*\*User Accounts, History \& Reports:\*\* Supports guest scans or PBKDF2-authenticated accounts with SQLite-persisted sessions, user-scoped scan history, and downloadable `.txt` threat reports.



\## Tech Stack

\- \*\*Backend:\*\* Python, FastAPI, Uvicorn, scikit-learn, joblib, SQLite

\- \*\*Frontend:\*\* React, Vite, Tailwind CSS



\## Project Structure

```text

phishnet/

├── backend/

│   ├── app/

│   │   ├── main.py                 # FastAPI endpoints \& CORS/upload guards

│   │   ├── config.py               # Environment-driven configuration

│   │   ├── parser.py               # Safe raw/.eml email \& header parser

│   │   ├── analyzer.py             # Rule-based scoring engine

│   │   ├── auth\_analyzer.py        # SPF / DKIM / DMARC parser

│   │   ├── url\_detector.py         # Static URL heuristic checks

│   │   ├── attachment\_scanner.py   # Safe attachment metadata checks

│   │   ├── ml\_model.py             # Active classifier wrapper

│   │   ├── ml\_pipeline.py          # Training, evaluation \& promotion gate

│   │   ├── database.py             # SQLite scan history persistence

│   │   ├── auth\_users.py           # User registration, PBKDF2 \& SQLite sessions

│   │   └── artifacts/

│   │       └── phishnet\_model.joblib

│   ├── data/

│   │   ├── emails\_dataset.csv

│   │   └── test\_dataset.csv

│   ├── .env.example

│   ├── Dockerfile

│   └── requirements.txt

└── frontend/

&#x20;   ├── src/

&#x20;   │   └── App.jsx

&#x20;   └── package.json

