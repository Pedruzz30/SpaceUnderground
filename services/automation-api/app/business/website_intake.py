"""Authenticate a Formspree delivery and map only accepted website fields."""
from __future__ import annotations

import hashlib
import hmac
import json
import re
from typing import Any
from uuid import NAMESPACE_URL, uuid5

PROJECT_TYPES = {
    "landing-page", "portfolio", "institutional-website", "e-commerce",
    "web-system", "automation", "ai-solution", "other",
}
MAX_BODY = 64 * 1024


def valid_signature(secret: str, header: str, body: bytes, now: int) -> bool:
    if not secret or len(header) > 512:
        return False
    parts = {}
    for item in header.split(","):
        key, sep, value = item.strip().partition("=")
        if not sep or key in parts:
            return False
        parts[key] = value
    timestamp = parts.get("t", "")
    digest = parts.get("v1", "")
    if not re.fullmatch(r"[0-9]{1,12}", timestamp) or not re.fullmatch(r"[0-9a-f]{64}", digest):
        return False
    if abs(now - int(timestamp)) > 300:
        return False
    expected = hmac.new(secret.encode(), timestamp.encode() + b"." + body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, digest)


def opportunity_from_payload(payload: Any, expected_form: str) -> dict[str, Any]:
    if not isinstance(payload, dict) or payload.get("form") != expected_form:
        raise ValueError("Unexpected form")
    submission = payload.get("submission")
    if not isinstance(submission, dict):
        raise ValueError("Missing submission")

    def field(key: str, maximum: int, required: bool = False) -> str:
        value = submission.get(key, "")
        if not isinstance(value, str) or "\x00" in value:
            raise ValueError("Invalid field")
        value = value.strip()
        if len(value) > maximum or (required and not value):
            raise ValueError("Invalid field length")
        return value

    name = field("name", 120, True)
    email = field("email", 254, True)
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
        raise ValueError("Invalid email")
    kind = field("project_type", 60, True)
    if kind not in PROJECT_TYPES:
        raise ValueError("Invalid project type")
    message = field("message", 8000, True)
    company = field("company", 160)
    budget = field("budget", 160)
    timeline = field("timeline", 160)
    offer = field("offer_interest", 100)
    source = field("source_page", 100)
    locale = field("locale", 16)
    outcome = field("desired_outcome", 100)
    date = field("_date", 100, True)
    if field("_gotcha", 200):
        raise ValueError("Spam field")
    # Formspree retries carry the same submission. Prefer its stable id when
    # present; otherwise use the documented date and normalized fields.
    external_id = field("_id", 200) or field("id", 200)
    canonical = json.dumps(
        [date, name, email, kind, message, company, budget, timeline, offer, source, locale, outcome],
        ensure_ascii=False, separators=(",", ":"),
    )
    identity = external_id or hashlib.sha256(canonical.encode()).hexdigest()
    # The primary key deduplicates retries atomically in Postgres.
    row_id = str(uuid5(NAMESPACE_URL, f"spaceunderground:formspree:{expected_form}:{identity}"))
    notes = "\n".join(
        f"{label}: {value}" for label, value in (
            ("Serviço", kind), ("Oferta", offer), ("Origem", source), ("Idioma", locale),
            ("Objetivo", outcome), ("Orçamento informado", budget), ("Prazo", timeline),
            ("Mensagem", message),
        ) if value
    )
    return {
        "id": row_id, "title": f"Website — {kind} — {company or name}",
        "stage": "NEW", "source": "WEBSITE", "priority": "MEDIUM",
        "contact_name": name, "email": email, "company": company or None,
        "notes": notes,
    }
