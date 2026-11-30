"""Curated skill catalog: aliases, prerequisites and learning resources."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from app.normalize import normalize

_CATALOG_PATH = Path(__file__).parent / "resources" / "skills_catalog.json"


@lru_cache
def _catalog() -> dict[str, Any]:
    with _CATALOG_PATH.open(encoding="utf-8") as handle:
        return json.load(handle)


@lru_cache
def _alias_index() -> dict[str, str]:
    index: dict[str, str] = {}
    for key, entry in _catalog()["skills"].items():
        index[normalize(key)] = key
        index[normalize(entry.get("name"))] = key
        for alias in entry.get("aliases", []):
            index[normalize(alias)] = key
    return index


def canonical_key(name: str | None) -> str | None:
    if not name:
        return None
    return _alias_index().get(normalize(name))


def skill_entry(name: str | None) -> dict[str, Any] | None:
    key = canonical_key(name)
    if key is None:
        return None
    return _catalog()["skills"][key]


def display_name(name: str) -> str:
    entry = skill_entry(name)
    return entry["name"] if entry else str(name).strip()


def prerequisites(name: str | None) -> list[str]:
    entry = skill_entry(name)
    if not entry:
        return []
    return [display_name(item) for item in entry.get("prerequisites", [])]


def resources(name: str | None) -> list[dict[str, str]]:
    entry = skill_entry(name)
    if not entry:
        return []
    return entry.get("resources", [])


def importance(name: str | None) -> str:
    entry = skill_entry(name)
    return (entry or {}).get("importance", "common")


def skill_fields(name: str | None) -> list[str]:
    entry = skill_entry(name)
    return (entry or {}).get("fields", [])


def field_relevance(name: str | None, field: str | None) -> bool:
    if not field:
        return False
    wanted = normalize(field)
    return any(normalize(item) == wanted or wanted in normalize(item) or normalize(item) in wanted for item in skill_fields(name))