from pathlib import Path
import joblib
from app.ml_pipeline import ACTIVE_MODEL_PATH, build_pipeline, load_samples, DATA_DIR


class PhishingClassifier:
    def __init__(self) -> None:
        self.model = None
        if ACTIVE_MODEL_PATH.exists():
            self.model = joblib.load(ACTIVE_MODEL_PATH)
        else:
            train_csv = DATA_DIR / "emails_dataset.csv"
            if train_csv.exists():
                texts, labels = load_samples(train_csv)
                if texts and len(set(labels)) > 1:
                    pipe = build_pipeline()
                    pipe.fit(texts, labels)
                    self.model = pipe

    def predict_probability(self, subject: str, body: str) -> float:
        text = f"{subject or ''}\n\n{body or ''}".strip()
        if not text:
            return 0.0
        if self.model is None:
            return 0.5
        proba = float(self.model.predict_proba([text])[0][1])
        return round(min(1.0, max(0.0, proba)), 4)

    def explain_phishing_words(self, subject: str, body: str, top_n: int = 5) -> list[dict]:
        """Return the top words/ngrams pushing the TF-IDF + LogisticRegression score toward phishing."""
        text = f"{subject or ''}\n\n{body or ''}".strip()
        if not text or self.model is None:
            return []
        try:
            tfidf = self.model.named_steps["tfidf"]
            clf = self.model.named_steps["clf"]
            matrix = tfidf.transform([text])
            feature_names = tfidf.get_feature_names_out()
            coefs = clf.coef_[0]
        except Exception:
            return []

        contributions = []
        for idx, tfidf_val in zip(matrix.indices, matrix.data):
            weight = float(tfidf_val * coefs[idx])
            if weight > 0:
                contributions.append((weight, str(feature_names[idx])))

        contributions.sort(key=lambda item: item[0], reverse=True)
        return [
            {"word": word, "weight": round(weight, 4)}
            for weight, word in contributions[:top_n]
        ]