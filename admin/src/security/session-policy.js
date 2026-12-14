// Local UX policy, independent of the renewable Supabase access token.
// Only an explicit sign-in or verified email link starts a new clock.
// RLS and Supabase Auth remain responsible for backend authorization.
export const SESSION_POLICY_KEY = "space-admin:session-policy:v1";
export const EXPIRED_NOTICE_KEY = "space-admin:session-expired:v1";
export const IDLE_MS = 15 * 60 * 1000;
export const MAX_SESSION_MS = 8 * 60 * 60 * 1000;

export function newSessionClock(sessionId, now = Date.now()) {
  return { sessionId, startedAt: now, lastActivityAt: now };
}

export function sessionExpiry(clock, sessionId, now = Date.now()) {
  if (!sessionId || clock?.sessionId !== sessionId) return "missing";
  const { startedAt, lastActivityAt } = clock;
  if (![startedAt, lastActivityAt, now].every(Number.isFinite)
      || startedAt > lastActivityAt || lastActivityAt > now) return "invalid";
  if (now - startedAt >= MAX_SESSION_MS) return "absolute";
  if (now - lastActivityAt >= IDLE_MS) return "idle";
  return null;
}

export function touchSessionClock(clock, sessionId, now = Date.now()) {
  return sessionExpiry(clock, sessionId, now) ? null : { ...clock, lastActivityAt: now };
}

// Decoded only to bind the local clock to the session (not for authorization).
// A refresh or MFA upgrade changes the access token, not its session_id.
export function sessionIdFromToken(token) {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const data = JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, "=")));
    return typeof data.session_id === "string" && data.session_id ? data.session_id : null;
  } catch {
    return null;
  }
}

function readClock() {
  try { return JSON.parse(window.localStorage.getItem(SESSION_POLICY_KEY)); } catch { return null; }
}

function writeClock(clock) {
  try {
    window.localStorage.setItem(SESSION_POLICY_KEY, JSON.stringify(clock));
    return true;
  } catch { return false; }
}

export function startSessionPolicy(session) {
  if (typeof window === "undefined") return true;
  if (!session?.sessionId) return false;
  return writeClock(newSessionClock(session.sessionId));
}

export function currentSessionExpiry(session, now = Date.now()) {
  if (typeof window === "undefined") return null;
  return sessionExpiry(readClock(), session?.sessionId, now);
}

export function recordSessionActivity(session, now = Date.now()) {
  const clock = touchSessionClock(readClock(), session?.sessionId, now);
  return Boolean(clock && writeClock(clock));
}

export function clearSessionPolicy(session) {
  try {
    if (readClock()?.sessionId === session?.sessionId) window.localStorage.removeItem(SESSION_POLICY_KEY);
  } catch { /* Fail closed when storage is unavailable. */ }
}

export function showExpiredNotice() {
  try { window.sessionStorage.setItem(EXPIRED_NOTICE_KEY, "1"); } catch {}
}

export function hasExpiredNotice() {
  try { return window.sessionStorage.getItem(EXPIRED_NOTICE_KEY) === "1"; } catch { return false; }
}

export function clearExpiredNotice() {
  try { window.sessionStorage.removeItem(EXPIRED_NOTICE_KEY); } catch {}
}

// Real user actions only. Visibility, focus, timers, and token refresh do not
// reset the clock. All resume paths check wall-clock time before accepting input.
export function watchSessionPolicy({ getSession, onExpire, windowRef = window, documentRef = document }) {
  let expired = false;
  let lastWrite = 0;
  const check = (activity = false, event) => {
    if (expired) return;
    const session = getSession();
    if (!session) { lastWrite = 0; return; }
    const now = Date.now();
    const reason = currentSessionExpiry(session, now);
    if (reason) {
      expired = true;
      if (event?.cancelable) event.preventDefault();
      event?.stopImmediatePropagation?.();
      onExpire(reason);
      return;
    }
    if (activity && event?.isTrusted && documentRef.visibilityState === "visible" && now - lastWrite >= 1000) {
      if (!recordSessionActivity(session, now)) {
        expired = true;
        event.preventDefault?.();
        event.stopImmediatePropagation?.();
        onExpire("storage");
        return;
      }
      lastWrite = now;
    }
  };
  const onInput = (event) => check(true, event);
  const onResume = () => check();
  const onStorage = (event) => { if (event.key === SESSION_POLICY_KEY || event.key === null) check(); };
  const events = ["pointerdown", "keydown", "wheel", "touchstart", "input", "click", "submit"];
  events.forEach(type => windowRef.addEventListener(type, onInput, true));
  ["focus", "pageshow"].forEach(type => windowRef.addEventListener(type, onResume));
  documentRef.addEventListener("visibilitychange", onResume);
  windowRef.addEventListener("storage", onStorage);
  const interval = windowRef.setInterval(onResume, 1000);
  return () => {
    windowRef.clearInterval(interval);
    events.forEach(type => windowRef.removeEventListener(type, onInput, true));
    ["focus", "pageshow"].forEach(type => windowRef.removeEventListener(type, onResume));
    documentRef.removeEventListener("visibilitychange", onResume);
    windowRef.removeEventListener("storage", onStorage);
  };
}
