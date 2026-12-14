import assert from "node:assert/strict";
import { test } from "node:test";
import {
  IDLE_MS, MAX_SESSION_MS, newSessionClock, sessionExpiry,
  sessionIdFromToken, touchSessionClock,
} from "../src/security/session-policy.js";

const start = 1_800_000_000_000;
const id = "session-one";

test("15-minute idle boundary, including sleep and 30 days away", () => {
  const clock = newSessionClock(id, start);
  assert.equal(sessionExpiry(clock, id, start + IDLE_MS - 1), null);
  assert.equal(sessionExpiry(clock, id, start + IDLE_MS), "idle");
  assert.equal(sessionExpiry(clock, id, start + 30 * 86400000), "absolute");
  assert.equal(touchSessionClock(clock, id, start + IDLE_MS), null);
});

test("active sessions still expire at eight hours", () => {
  let clock = newSessionClock(id, start);
  for (let elapsed = 60000; elapsed < MAX_SESSION_MS; elapsed += 60000) {
    clock = touchSessionClock(clock, id, start + elapsed);
    assert.ok(clock);
    assert.equal(clock.startedAt, start);
  }
  assert.equal(sessionExpiry(clock, id, start + MAX_SESSION_MS), "absolute");
});

test("stale, missing, corrupted, mismatched and future clocks fail closed", () => {
  assert.equal(sessionExpiry(null, id, start), "missing");
  assert.equal(sessionExpiry(newSessionClock(id, start), "other", start), "missing");
  assert.equal(sessionExpiry(newSessionClock(id, start), id, start - 1), "invalid");
  assert.equal(sessionExpiry({ sessionId: id, startedAt: NaN, lastActivityAt: start }, id, start), "invalid");
});

test("token renewal does not start a new session clock", () => {
  const jwt = (claims) => "header." + Buffer.from(JSON.stringify(claims)).toString("base64url") + ".signature";
  assert.equal(sessionIdFromToken(jwt({ session_id: id, iat: 1 })), id);
  assert.equal(sessionIdFromToken(jwt({ session_id: id, iat: 2, aal: "aal2" })), id);
  assert.equal(sessionIdFromToken("malformed"), null);
  assert.equal(sessionIdFromToken(jwt({ sub: "user" })), null);
});
