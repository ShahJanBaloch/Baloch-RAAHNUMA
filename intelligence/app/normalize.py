"""Text normalization shared by every engine."""

from __future__ import annotations

import re

EDUCATION_RANK = {
    "Matric": 1,
    "Intermediate": 2,
    "Bachelor": 3,
    "Master": 4,
    "MPhil": 5,
    "PhD": 6,
}

WILDCARD_SCOPE = {
    "all",
    "any",
    "pakistan",
    "all pakistan",
    "national",
    "nationwide",
    "all districts",
    "all provinces",
    "open to all",
}

_STOPWORDS = {
    "a",
    "an",
    "and",
    "are",
    "as",
    "at",
    "be",
    "by",
    "for",
    "from",
    "in",
    "is",
    "it",
    "of",
    "on",
    "or",
    "the",
    "to",
    "with",
    "will",
    "who",
    "that",
}

_TOKEN_RE = re.compile(r"[a-z0-9+#.]+")


def normalize(value: str | None) -> str:
    if not value:
        return ""
    text = str(value).lower().replace("&", " and ")
    text = re.sub(r"\s+", " ", text)
    return text.strip(" .,;:-")


def tokens(value: str | None) -> list[str]:
    return [token for token in _TOKEN_RE.findall(normalize(value)) if token not in _STOPWORDS]


def token_set(value: str | None) -> set[str]:
    return set(tokens(value))


def text_matches(left: str | None, right: str | None) -> bool:
    """Loose comparison used for programmes, districts and nationalities."""
    a, b = normalize(left), normalize(right)
    if not a or not b:
        return False
    if a == b:
        return True
    return a in b or b in a


def is_wildcard_scope(values: list[str] | None) -> bool:
    if not values:
        return False
    return any(normalize(value) in WILDCARD_SCOPE for value in values)


def iso(value) -> str | None:
    return value.isoformat() if value else None


def join_list(values: list[str]) -> str:
    return ", ".join(values)