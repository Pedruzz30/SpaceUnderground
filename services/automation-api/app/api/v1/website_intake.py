"""Optional signed provider webhook. Never a public browser write endpoint."""
from __future__ import annotations

import json
import time

from fastapi import APIRouter, Depends, Request, Response

from app.business.website_intake import MAX_BODY, opportunity_from_payload, valid_signature
from app.core.config import get_settings
from app.core.errors import bad_request, not_configured, unauthorized, unavailable
from app.services.supabase_service import SupabaseError, SupabaseService, get_supabase_service

router = APIRouter(prefix="/webhooks", tags=["webhooks"])


@router.post("/formspree", status_code=204, include_in_schema=False)
async def formspree(
    request: Request,
    supabase: SupabaseService = Depends(get_supabase_service),
) -> Response:
    settings = get_settings()
    if not settings.formspree_signing_secret or not settings.formspree_form_id or not supabase.configured:
        raise not_configured("Website intake is not configured.")
    signature = request.headers.get("Formspree-Signature", "")
    if not signature:
        raise unauthorized("Invalid webhook signature.")
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_BODY:
            raise bad_request("Webhook payload too large.")
        body.extend(chunk)
    if not valid_signature(settings.formspree_signing_secret, signature, bytes(body), int(time.time())):
        raise unauthorized("Invalid webhook signature.")
    try:
        row = opportunity_from_payload(json.loads(body), settings.formspree_form_id)
    except (ValueError, TypeError, RecursionError) as error:
        raise bad_request("Invalid webhook payload.") from error
    try:
        await supabase.insert_website_opportunity(row)
    except SupabaseError as error:
        raise unavailable("Website intake storage is unavailable.") from error
    return Response(status_code=204)
