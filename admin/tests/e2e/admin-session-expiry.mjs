// Runs only against mock data. No production sign-ins or writes.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";
import { SESSION_POLICY_KEY, IDLE_MS, MAX_SESSION_MS } from "../../src/security/session-policy.js";

const base = "http://127.0.0.1:4188";
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--mode", "mock",
  "--host", "127.0.0.1", "--port", "4188", "--strictPort"], {
  env: { ...process.env, VITE_ADMIN_DATA_SOURCE: "mock" }, stdio: "inherit",
});
let browser;
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    try { ready = (await fetch(base)).ok; } catch {}
    if (ready) break;
    await sleep(250);
  }
  assert.ok(ready, "mock server starts");
  browser = await chromium.launch();
  const page = await browser.newPage({ locale: "pt-BR" });
  await page.goto(base + "/#/login");
  await page.waitForFunction(() => window.__spaceAdminDataSource === "mock");
  const signIn = async () => {
    await page.locator("#login-email").fill("owner@example.test");
    await page.locator("#login-password").fill("mock-password");
    await page.locator("[data-login-submit]").click();
    await page.locator(".admin-shell").waitFor();
  };
  const readClock = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), SESSION_POLICY_KEY);
  const modifyClock = (values) => page.evaluate(({ key, values }) => {
    const clock = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify({ ...clock, ...values }));
  }, { key: SESSION_POLICY_KEY, values });
  const checkResume = () => page.evaluate(() => window.dispatchEvent(new Event("focus")));
  const expectExpired = async () => {
    await page.locator("[data-login-form]").waitFor();
    await page.locator("[data-session-expired]").waitFor();
    assert.equal(await page.locator(".admin-shell").count(), 0);
    assert.equal(await readClock(), null);
  };

  await signIn();
  const initial = await readClock();
  await page.reload();
  await page.locator(".admin-shell").waitFor();
  assert.equal((await readClock()).startedAt, initial.startedAt, "reload cannot extend the absolute limit");
  const beforeFocus = await readClock();
  await checkResume();
  assert.equal((await readClock()).lastActivityAt, beforeFocus.lastActivityAt, "focus is not activity");
  await sleep(1100);
  await page.locator(".page").click({ position: { x: 5, y: 5 } });
  assert.ok((await readClock()).lastActivityAt > beforeFocus.lastActivityAt, "trusted input counts as activity");

  const now = Date.now();
  await modifyClock({ startedAt: now - 2 * IDLE_MS, lastActivityAt: now - IDLE_MS - 1000 });
  await checkResume();
  await expectExpired();

  await signIn();
  await modifyClock({ startedAt: Date.now() - 30 * 86400000, lastActivityAt: Date.now() - 30 * 86400000 });
  await checkResume();
  await expectExpired();

  await signIn();
  await modifyClock({ startedAt: Date.now() - MAX_SESSION_MS - 1000, lastActivityAt: Date.now() - 1000 });
  await checkResume();
  await expectExpired();

  await signIn();
  await modifyClock({ startedAt: Date.now() - 2 * IDLE_MS, lastActivityAt: Date.now() - IDLE_MS - 1000 });
  await page.reload();
  await expectExpired();

  await signIn();
  await page.evaluate(key => localStorage.removeItem(key), SESSION_POLICY_KEY);
  await page.reload();
  await expectExpired();
  console.log("Admin session expiry browser tests passed.");
} finally {
  await browser?.close();
  server.kill();
}
