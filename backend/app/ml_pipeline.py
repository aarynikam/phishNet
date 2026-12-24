from dataclasses import asdict, dataclass
from datetime import datetime, timezone
import csv
import json
from pathlib import Path
import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, f1_score, precision_score, recall_score
from sklearn.model_selection import StratifiedKFold, cross_validate
from sklearn.pipeline import Pipeline

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
ACTIVE_MODEL_PATH = ARTIFACTS_DIR / "phishnet_model.joblib"
EVAL_REPORT_PATH = ARTIFACTS_DIR / "evaluation_report.json"


@dataclass
class EvaluationMetrics:
    precision: float
    recall: float
    f1: float
    false_positive_rate: float
    confusion_matrix: dict[str, int]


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


def build_pipeline(c_value: float = 1.0) -> Pipeline:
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
            ("clf", LogisticRegression(C=c_value, max_iter=1000, class_weight="balanced")),
        ]
    )


def evaluate_model(model: Pipeline, texts: list[str], labels: list[int]) -> EvaluationMetrics:
    preds = model.predict(texts)
    tn, fp, fn, tp = confusion_matrix(labels, preds, labels=[0, 1]).ravel()
    fpr = float(fp / (fp + tn)) if (fp + tn) > 0 else 0.0
    return EvaluationMetrics(
        precision=round(float(precision_score(labels, preds, zero_division=0)), 4),
        recall=round(float(recall_score(labels, preds, zero_division=0)), 4),
        f1=round(float(f1_score(labels, preds, zero_division=0)), 4),
        false_positive_rate=round(fpr, 4),
        confusion_matrix={"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
    )


def run_stratified_cv(texts: list[str], labels: list[int], c_value: float, n_splits: int = 5) -> dict:
    min_class_count = min(labels.count(0), labels.count(1))
    splits = min(n_splits, min_class_count)
    if splits < 2:
        return {"splits": 0, "note": "Too few samples per class for cross-validation."}
    cv = StratifiedKFold(n_splits=splits, shuffle=True, random_state=42)
    scores = cross_validate(
        build_pipeline(c_value=c_value),
        texts,
        labels,
        cv=cv,
        scoring=("precision", "recall", "f1"),
    )
    return {
        "splits": splits,
        "precision_mean": round(float(scores["test_precision"].mean()), 4),
        "recall_mean": round(float(scores["test_recall"].mean()), 4),
        "f1_mean": round(float(scores["test_f1"].mean()), 4),
        "f1_std": round(float(scores["test_f1"].std()), 4),
    }


def train_and_evaluate(
    train_csv: Path = DATA_DIR / "emails_dataset.csv",
    val_csv: Path = DATA_DIR / "val_dataset.csv",
    test_csv: Path = DATA_DIR / "test_dataset.csv",
    min_recall: float = 0.67,
    report_path: Path = EVAL_REPORT_PATH,
) -> dict:
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

    train_texts, train_labels = load_samples(train_csv)
    val_texts, val_labels = load_samples(val_csv)
    test_texts, test_labels = load_samples(test_csv)

    # Tune hyperparameter C on validation set only
    best_c = 1.0
    best_model: Pipeline | None = None
    best_val_metrics: EvaluationMetrics | None = None
    tuning_results = []

    for c_val in (0.5, 1.0, 2.0):
        model = build_pipeline(c_value=c_val)
        model.fit(train_texts, train_labels)
        val_metrics = evaluate_model(model, val_texts, val_labels)
        tuning_results.append({"C": c_val, "val_f1": val_metrics.f1, "val_recall": val_metrics.recall})
        if best_val_metrics is None or val_metrics.f1 > best_val_metrics.f1:
            best_c = c_val
            best_model = model
            best_val_metrics = val_metrics

    assert best_model is not None and best_val_metrics is not None

    # Stratified cross-validation on training data only
    cv_summary = run_stratified_cv(train_texts, train_labels, c_value=best_c)

    # Promotion gate uses validation set only (never the locked test set)
    old_val_metrics: EvaluationMetrics | None = None
    if ACTIVE_MODEL_PATH.exists():
        current_model = joblib.load(ACTIVE_MODEL_PATH)
        old_val_metrics = evaluate_model(current_model, val_texts, val_labels)

    passes_recall = best_val_metrics.recall >= min_recall
    beats_or_matches_old = (
        True if old_val_metrics is None else best_val_metrics.f1 >= old_val_metrics.f1
    )
    promoted = passes_recall and beats_or_matches_old

    if promoted:
        joblib.dump(best_model, ACTIVE_MODEL_PATH)
        status = f"Promoted new model (C={best_c}) based on validation performance."
        active_model = best_model
    else:
        reasons = []
        if not passes_recall:
            reasons.append(f"val recall {best_val_metrics.recall} < minimum {min_recall}")
        if not beats_or_matches_old and old_val_metrics is not None:
            reasons.append(f"val F1 {best_val_metrics.f1} < current val F1 {old_val_metrics.f1}")
        status = "Kept existing active model (" + "; ".join(reasons) + ")."
        active_model = joblib.load(ACTIVE_MODEL_PATH) if ACTIVE_MODEL_PATH.exists() else best_model

    # Final evaluation on locked test set
    locked_test_metrics = evaluate_model(active_model, test_texts, test_labels)

    report = {
        "evaluated_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC"),
        "train_samples": len(train_texts),
        "val_samples": len(val_texts),
        "test_samples": len(test_texts),
        "best_C": best_c,
        "tuning_on_validation": tuning_results,
        "train_stratified_cv": cv_summary,
        "old_model_val_metrics": asdict(old_val_metrics) if old_val_metrics else None,
        "candidate_val_metrics": asdict(best_val_metrics),
        "promoted": promoted,
        "status": status,
        "locked_test_metrics": asdict(locked_test_metrics),
        "model_path": str(ACTIVE_MODEL_PATH),
    }

    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    return report


if __name__ == "__main__":
    summary = train_and_evaluate()
    print(json.dumps(summary, indent=2))
