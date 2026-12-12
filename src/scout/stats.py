"""Pure functions over postings. No I/O (docs/04-LLD.md section 5)."""

import re

from scout.config import MAX_POSTINGS
from scout.models import Posting


def _norm(text: str | None) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", "", (text or "").lower())).strip()


def dedupe(postings: list[Posting]) -> list[Posting]:
    """Keep the first posting per Adzuna id, then per (title, company, city). Cap at MAX_POSTINGS."""
    seen_ids, seen_keys, out = set(), set(), []
    for p in postings:
        key = (_norm(p.title), _norm(p.company), _norm((p.location or "").split(",")[0]))
        if p.id in seen_ids or key in seen_keys:
            continue
        seen_ids.add(p.id)
        seen_keys.add(key)
        out.append(p)
    return out[:MAX_POSTINGS]
