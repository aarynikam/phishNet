from dataclasses import dataclass
from pathlib import Path
import csv
import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score, precision_score, recall_score
from sklearn.pipeline import Pipeline

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
ACTIVE_MODEL_PATH = ARTIFACTS_DIR / "phishnet_model.joblib"


@dataclass
class EvaluationMetrics:
    precision: float
    recall: float
    f1: float


def load_samples(csv_path: Path) -> tuple[list[str], list[int]]:
    texts: list[str] = []
    labels: list[int] = []
    with csv_path.open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            subject = (row.get("subject") or "").strip()
            body = (row.get("body") or "").strip()
            label_raw = (row.get("label") or "").strip()
            if not subject and not body:
                continue
            combined = f"{subject}\n\n{body}".strip()
            texts.append(combined)
            labels.append(int(label_raw))
    return texts, labels


def build_pipeline() -> Pipeline:
    return Pipeline(
        [
            (
                "tfidf",
                TfidfVectorizer(
                    lowercase=True,
                    ngram_range=(1, 2),
                    max_features=5000,
                    stop_words="english",
                ),
            ),
            ("clf", LogisticRegression(max_iter=1000, class_weight="balanced")),
        ]
    )


def evaluate_model(model: Pipeline, texts: list[str], labels: list[int]) -> EvaluationMetrics:
    preds = model.predict(texts)
    return EvaluationMetrics(
        precision=round(float(precision_score(labels, preds, zero_division=0)), 4),
        recall=round(float(recall_score(labels, preds, zero_division=0)), 4),
        f1=round(float(f1_score(labels, preds, zero_division=0)), 4),
    )


def train_and_evaluate(
    train_csv: Path = DATA_DIR / "emails_dataset.csv",
    test_csv: Path = DATA_DIR / "test_dataset.csv",
    min_recall: float = 0.67,
) -> dict:
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

    train_texts, train_labels = load_samples(train_csv)
    test_texts, test_labels = load_samples(test_csv)

    candidate = build_pipeline()
    candidate.fit(train_texts, train_labels)
    candidate_metrics = evaluate_model(candidate, test_texts, test_labels)

    old_metrics: EvaluationMetrics | None = None
    if ACTIVE_MODEL_PATH.exists():
        current_model = joblib.load(ACTIVE_MODEL_PATH)
        old_metrics = evaluate_model(current_model, test_texts, test_labels)

    passes_recall = candidate_metrics.recall >= min_recall
    beats_or_matches_old = (
        True if old_metrics is None else candidate_metrics.f1 >= old_metrics.f1
    )
    promoted = passes_recall and beats_or_matches_old

    if promoted:
        joblib.dump(candidate, ACTIVE_MODEL_PATH)
        status = "Promoted new model to active production artifact."
    else:
        reasons = []
        if not passes_recall:
            reasons.append(f"recall {candidate_metrics.recall} < minimum {min_recall}")
        if not beats_or_matches_old and old_metrics is not None:
            reasons.append(f"F1 {candidate_metrics.f1} < current F1 {old_metrics.f1}")
        status = "Kept existing active model (" + "; ".join(reasons) + ")."

    return {
        "train_samples": len(train_texts),
        "test_samples": len(test_texts),
        "old_model_metrics": old_metrics.__dict__ if old_metrics else None,
        "candidate_model_metrics": candidate_metrics.__dict__,
        "promoted": promoted,
        "status": status,
        "model_path": str(ACTIVE_MODEL_PATH),
    }


if __name__ == "__main__":
    summary = train_and_evaluate()
    for k, v in summary.items():
        print(f"{k}: {v}")