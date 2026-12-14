from __future__ import annotations

import hashlib
import hmac
import json
import time

import pytest
from fastapi.testclient import TestClient

from app.business.website_intake import opportunity_from_payload, valid_signature
from app.core.config import get_settings
from app.main import create_app
from app.services.supabase_service import SupabaseUnavailable, get_supabase_service

SECRET = "test-secret-not-used-in-production"


def payload():
    return {
        "form": "example-form",
        "submission": {
            "_date": "2026-12-14T10:00:00",
            "name": "Example Visitor",
            "email": "example@example.com",
            "project_type": "web-system",
            "message": "Example project",
            "offer_interest": "plan:plan-pro",
            "source_page": "servicos/sistemas",
            "stage": "WON",
        },
    }


def signed(body, timestamp):
    digest = hmac.new(SECRET.encode(), str(timestamp).encode() + b"." + body, hashlib.sha256).hexdigest()
    return f"t={timestamp},v1={digest}"


def test_signature_covers_body_and_timestamp():
    body = json.dumps(payload()).encode()
    assert valid_signature(SECRET, signed(body, 1000), body, 1000)
    assert not valid_signature(SECRET, signed(body, 1000), body + b" ", 1000)
    assert not valid_signature(SECRET, signed(body, 1000), body, 1301)
    assert not valid_signature(SECRET, "t=1000,v1=x", body, 1000)


def test_mapping_ignores_privileged_fields_and_is_stable():
    p = payload()
    row = opportunity_from_payload(p, "example-form")
    assert row["stage"] == "NEW"
    assert row["source"] == "WEBSITE"
    assert "plan:plan-pro" in row["notes"]
    assert row == opportunity_from_payload(p, "example-form")
    p["submission"]["id"] = "arbitrary-user-input"
    assert row == opportunity_from_payload(p, "example-form")
    p["submission"]["_date"] = "2026-12-14T10:01:00"
    assert row["id"] != opportunity_from_payload(p, "example-form")["id"]
    with pytest.raises(ValueError):
        opportunity_from_payload(p, "other-form")
    p["submission"]["email"] = "invalid"
    with pytest.raises(ValueError):
        opportunity_from_payload(p, "example-form")


class Storage:
    configured = True

    def __init__(self):
        self.rows = {}
        self.fail = False

    async def insert_website_opportunity(self, row):
        if self.fail:
            raise SupabaseUnavailable("storage unavailable")
        self.rows.setdefault(row["id"], row)


def test_webhook_requires_signature_and_deduplicates(monkeypatch):
    storage = Storage()
    app = create_app()
    app.dependency_overrides[get_supabase_service] = lambda: storage
    body = json.dumps(payload()).encode()
    path = "/api/v1/webhooks/formspree"
    with TestClient(app) as client:
        assert client.post(path, content=body).status_code == 503
    monkeypatch.setenv("FORMSPREE_SIGNING_SECRET", SECRET)
    monkeypatch.setenv("FORMSPREE_FORM_ID", "example-form")
    get_settings.cache_clear()
    app = create_app()
    app.dependency_overrides[get_supabase_service] = lambda: storage
    with TestClient(app) as client:
        assert client.post(path, content=body).status_code == 401
        headers = {"Formspree-Signature": signed(body, int(time.time()))}
        assert client.post(path, content=body + b"x", headers=headers).status_code == 401
        assert client.post(path, content=body, headers=headers).status_code == 204
        assert client.post(path, content=body, headers=headers).status_code == 204
        assert len(storage.rows) == 1
        storage.fail = True
        assert client.post(path, content=body, headers=headers).status_code == 503
