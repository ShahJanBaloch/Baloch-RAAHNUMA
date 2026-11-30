"""Feedback text analysis (Module 8A).

Small, voluntary pilot data is analysed descriptively. Nothing here claims
statistical significance, and identifiers are stripped before analysis.
"""

from __future__ import annotations

import re
from collections import Counter
from functools import lru_cache
from typing import Iterable

from app.schemas import (
    FeedbackAnalysisResult,
    FeedbackEntry,
    FeedbackFrequency,
    FeedbackTheme,
    SatisfactionTrendPoint,
)

MIN_SAMPLE = 5


@lru_cache(maxsize=1)
def _analysis_backend():
    """Probe the estimators themselves; `import sklearn` can succeed on hosts
    where the compiled extensions are blocked."""
    try:
        from sklearn.cluster import AgglomerativeClustering
        from sklearn.feature_extraction.text import CountVectorizer, TfidfVectorizer

        return AgglomerativeClustering, CountVectorizer, TfidfVectorizer
    except Exception:  # pragma: no cover - depends on the host
        return None


def analysis_backend_available() -> bool:
    return _analysis_backend() is not None

_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")
_PHONE = re.compile(r"\+?\d[\d\s-]{7,}\d")

_STOPWORDS = {
    "the", "and", "for", "that", "with", "this", "have", "from", "your", "you",
    "are", "was", "were", "will", "would", "can", "could", "should", "about",
    "into", "than", "then", "them", "they", "their", "there", "but", "not",
    "more", "most", "very", "also", "just", "some", "any", "all", "our",
    "please", "would", "like", "need", "want", "make", "made", "using", "use",
}


def _count_terms(texts: list[str], limit: int) -> list[FeedbackFrequency]:
    counts: Counter[str] = Counter()
    for text in texts:
        words = [word for word in re.findall(r"[a-z0-9]+", text.lower()) if len(word) > 3 and word not in _STOPWORDS]
        counts.update(words)
        counts.update(f"{left} {right}" for left, right in zip(words, words[1:]))
    return [FeedbackFrequency(text=term, count=count) for term, count in counts.most_common(limit)]


def _clean(text: str | None) -> str:
    if not text:
        return ""
    value = _EMAIL.sub(" ", str(text))
    value = _PHONE.sub(" ", value)
    return " ".join(value.split())


def _frequent_terms(texts: Iterable[str], limit: int = 10) -> list[FeedbackFrequency]:
    corpus = [text for text in texts if text]
    if not corpus:
        return []
    backend = _analysis_backend()
    if backend is None:
        return _count_terms(corpus, limit)
    try:
        _, CountVectorizer, _ = backend

        vectorizer = CountVectorizer(ngram_range=(1, 2), stop_words="english", max_features=200)
        matrix = vectorizer.fit_transform(corpus)
        totals = matrix.sum(axis=0).A1
        names = vectorizer.get_feature_names_out()
        ranked = sorted(zip(names, totals), key=lambda pair: (-pair[1], pair[0]))
        return [FeedbackFrequency(text=str(name), count=int(count)) for name, count in ranked[:limit]]
    except Exception:
        # Missing scikit-learn or an empty vocabulary after stop-word removal.
        return _count_terms(corpus, limit)


def _suggestion_themes(texts: list[str]) -> list[FeedbackTheme]:
    if len(texts) < MIN_SAMPLE:
        return []
    backend = _analysis_backend()
    if backend is None:
        return []
    try:
        AgglomerativeClustering, _, TfidfVectorizer = backend

        vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), min_df=1)
        # AgglomerativeClustering requires dense input in recent scikit-learn.
        matrix = vectorizer.fit_transform(texts).toarray()
    except Exception:
        return []

    n_clusters = min(4, max(2, len(texts) // 4))
    if n_clusters < 2 or matrix.shape[0] < n_clusters or matrix.shape[1] < 2:
        return []

    try:
        model = AgglomerativeClustering(n_clusters=n_clusters, metric="cosine", linkage="average")
        labels = model.fit_predict(matrix)
    except Exception:
        return []

    names = vectorizer.get_feature_names_out()
    themes: list[FeedbackTheme] = []
    for label in sorted(set(labels)):
        indexes = [index for index, value in enumerate(labels) if value == label]
        cluster_matrix = matrix[indexes]
        mean_scores = cluster_matrix.mean(axis=0)
        keywords = [names[index] for index in mean_scores.argsort()[::-1][:3] if mean_scores[index] > 0]
        themes.append(
            FeedbackTheme(
                theme=", ".join(keywords) if keywords else "General feedback",
                count=len(indexes),
                keywords=keywords,
                examples=[texts[index] for index in indexes[:2]],
            )
        )
    return sorted(themes, key=lambda theme: (-theme.count, theme.theme))


def _satisfaction(entries: list[FeedbackEntry]) -> tuple[float | None, dict[str, int], list[SatisfactionTrendPoint]]:
    ratings = [entry.overall_rating for entry in entries if entry.overall_rating is not None]
    average = round(sum(ratings) / len(ratings), 1) if ratings else None
    distribution = {str(score): 0 for score in range(1, 6)}
    for rating in ratings:
        distribution[str(rating)] += 1

    monthly: dict[str, list[int]] = {}
    for entry in entries:
        if entry.overall_rating is None or not entry.created_at:
            continue
        month = entry.created_at[:7]
        if len(month) == 7 and month[4] == "-":
            monthly.setdefault(month, []).append(entry.overall_rating)

    trend = [
        SatisfactionTrendPoint(
            month=month,
            average=round(sum(values) / len(values), 1),
            count=len(values),
        )
        for month, values in sorted(monthly.items())
    ]
    return average, distribution, trend


def analyze_feedback(entries: list[FeedbackEntry]) -> FeedbackAnalysisResult:
    suggestions = [_clean(entry.suggestions) for entry in entries]
    difficulties = [_clean(entry.main_difficulty) for entry in entries]
    suggestion_texts = [text for text in suggestions if text]
    difficulty_texts = [text for text in difficulties if text]

    average, distribution, trend = _satisfaction(entries)
    sample_size = len(entries)
    reliable = sample_size >= MIN_SAMPLE

    themes = _suggestion_themes(suggestion_texts) if reliable else []
    frequent_terms = _frequent_terms(suggestion_texts + difficulty_texts)

    if sample_size == 0:
        summary = "No feedback has been recorded yet."
    elif not reliable:
        summary = (
            f"{sample_size} response(s) recorded. The sample is too small for automated theme "
            "grouping, so the original comments and simple frequency counts are shown instead."
        )
    elif not analysis_backend_available():
        summary = (
            f"{sample_size} responses recorded; average satisfaction {average}/5. Automated "
            "theme grouping is unavailable on this server, so frequency counts and the original "
            "comments are shown instead. Results are descriptive only."
        )
    else:
        summary = (
            f"{sample_size} responses recorded; average satisfaction {average}/5. "
            f"{len(themes)} suggestion theme(s) were grouped from the submitted text. "
            "Results are descriptive only."
        )

    return FeedbackAnalysisResult(
        sample_size=sample_size,
        reliability="descriptive_only" if reliable else "insufficient_sample",
        average_satisfaction=average,
        satisfaction_distribution=distribution,
        satisfaction_trend=trend,
        suggestion_themes=themes,
        frequent_terms=frequent_terms,
        difficulties=_frequent_terms(difficulty_texts, limit=8),
        original_suggestions=suggestion_texts[:30],
        original_difficulties=difficulty_texts[:30],
        summary=summary,
        disclaimer=(
            "This is a descriptive summary of a small voluntary pilot. It is not a "
            "statistically significant evaluation and must not be generalised to all students."
        ),
    )
