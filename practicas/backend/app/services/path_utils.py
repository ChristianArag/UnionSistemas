"""Nested dict/list helpers for dotted JSON paths (supports array indices)."""

from __future__ import annotations

from typing import Any


def get_by_path(data: dict[str, Any], path: str) -> Any:
    """Resolve a dotted path (e.g. 'a.b.0.c') against nested dicts/lists."""
    current: Any = data
    for key in path.split("."):
        if key.isdigit():
            idx = int(key)
            if not isinstance(current, list) or idx >= len(current):
                return None
            current = current[idx]
            continue
        if not isinstance(current, dict) or key not in current:
            return None
        current = current[key]
    return current


def set_by_path(data: dict[str, Any], path: str, value: Any) -> None:
    """Set a value at a dotted path, creating dicts/lists as needed."""
    keys = path.split(".")
    current: Any = data
    for i, key in enumerate(keys[:-1]):
        nxt = keys[i + 1]
        wants_list = nxt.isdigit()
        if key.isdigit():
            idx = int(key)
            if not isinstance(current, list):
                return
            while len(current) <= idx:
                current.append({} if not wants_list else [])
            if wants_list and not isinstance(current[idx], list):
                current[idx] = []
            elif not wants_list and not isinstance(current[idx], dict):
                current[idx] = {}
            current = current[idx]
            continue

        if key not in current or current[key] is None:
            current[key] = [] if wants_list else {}
        elif wants_list and not isinstance(current[key], list):
            current[key] = []
        elif not wants_list and not isinstance(current[key], dict):
            current[key] = {}
        current = current[key]

    last = keys[-1]
    if last.isdigit():
        idx = int(last)
        if not isinstance(current, list):
            return
        while len(current) <= idx:
            current.append(None)
        current[idx] = value
    else:
        current[last] = value
