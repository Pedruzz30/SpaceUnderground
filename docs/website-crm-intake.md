# Website → CRM intake (opt-in)

The existing public Formspree form remains unchanged. The Automation API can
receive a **Simple Webhook** from Formspree and insert a new WEBSITE opportunity
in the existing CRM. No anonymous database write grant or schema change is
needed. No new provider is purchased or configured by this code.

## Configure only after approval and staging validation

1. Confirm the Formspree subscription includes Simple Webhooks (Professional or
   Business per the provider docs). Check the form's actual `form` value in a
   signed example. Do not guess it from the public submission endpoint.
2. In the existing Render Automation API, configure server-only
   `FORMSPREE_SIGNING_SECRET` (the webhook signing secret) and
   `FORMSPREE_FORM_ID` (the exact provider payload form value).
   Never put either secret in a VITE variable, repo, frontend or logs.
3. Set the Formspree Simple Webhook to
   `https://space-underground-automation.onrender.com/api/v1/webhooks/formspree`.
   See https://help.formspree.io/articles/plugins/webhooks/ and
   https://help.formspree.io/articles/advanced-features/verify-webhook-signatures.
4. With approval, send one clearly labeled test contact through the real form.
   Confirm receipt in Formspree and exactly one NEW / WEBSITE opportunity in
   Admin. Retry the same delivery and verify the opportunity is not changed
   or duplicated. Remove the test lead through Admin after validation.
5. Confirm the service returns 2xx within the provider's three-second
   delivery budget. A sleeping Render instance or slow database can delay
   delivery; Formspree retries. If timing remains unreliable, use an always-on
   endpoint or durable intake queue only after cost/architecture review.

The route is disabled (503) until both credentials are set. The signature
covers timestamp and raw body, uses constant-time comparison, rejects
timestamps beyond five minutes, limits body size, checks the form and accepts
only bounded website fields. The storage operation uses a deterministic
primary key and ignore-duplicates, so a retry cannot overwrite CRM edits.
Deduplication uses the documented submission date and normalized fields;
no arbitrary submitted id controls the primary key. Verify actual provider retry identity
before enabling production. No payload or email is intentionally logged.

## Metrics

The existing CRM can report WEBSITE opportunities and WON deals. Website
pageviews and visitor-to-lead rates require a separate traffic denominator,
not fabricated from contacts. Use aggregate analytics only after selecting
a provider, confirming cost and documenting privacy handling. The form
already provides an explicit source page and offer in the submission.

## Rollback

Disable the webhook in Formspree first, then remove the two server-only
settings. The existing email/form workflow continues. Never delete real
opportunities to roll back code.
