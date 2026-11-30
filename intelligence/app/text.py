"""Deterministic text similarity helpers.

The field-of-interest score blends a transparent token-coverage ratio with an
optional TF-IDF cosine similarity. TF-IDF is only an enhancement: when
scikit-learn is unavailable the coverage ratio still runs.
"""

from __future__ import annotations

from functools import lru_cache

from app.normalize import tokens


@lru_cache(maxsize=1)
def _tfidf_backend():
    """Import scikit-learn once. Some hosts allow `import sklearn` but block the
    compiled extensions, so probe the actual estimators instead of the package."""
    try:
        from sklearn.feature_extraction.text import TfidfVectorizer
        from sklearn.metrics.pairwise import cosine_similarity

        return TfidfVectorizer, cosine_similarity
    except Exception:  # pragma: no cover - depends on the host
        return None


def sklearn_available() -> bool:
    return _tfidf_backend() is not None


def token_coverage(source: set[str], target: set[str]) -> float:
    """Share of the student's meaningful tokens found in the opportunity text."""
    if not source:
        return 0.0
    if not target:
        return 0.0
    return len(source & target) / len(source)


def tfidf_cosine(left: str, right: str) -> float:
    """Cosine similarity between two short texts on a shared vocabulary."""
    backend = _tfidf_backend()
    if backend is None:
        return 0.0
    if not tokens(left) or not tokens(right):
        return 0.0
    try:
        vectorizer_class, cosine_similarity = backend
        vectorizer = vectorizer_class(
            stop_words="english",
            ngram_range=(1, 2),
            sublinear_tf=True,
            lowercase=True,
        )
        matrix = vectorizer.fit_transform([left, right])
        return float(cosine_similarity(matrix[0:1], matrix[1:2])[0][0])
    except ValueError:
        return 0.0