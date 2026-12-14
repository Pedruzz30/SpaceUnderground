// This suite is deliberately read-only: all external API requests are mocked.
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = "http://127.0.0.1:4175";
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", "4175", "--strictPort"], { stdio: "inherit" });
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    try { ready = (await fetch(base)).ok; } catch {}
    if (ready) break;
    await sleep(200);
  }
  assert.ok(ready, "preview server starts");
  browser = await chromium.launch({ headless: true });
  const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "*" };
  const page = await browser.newPage({ locale: "pt-BR", reducedMotion: "reduce" });
  let failProjects = false;
  let submissions = 0;
  let submittedBody = "";
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === base) return route.continue();
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (url.hostname.endsWith(".supabase.co")) {
      if (url.pathname === "/rest/v1/plans" && failProjects) return route.fulfill({ status: 503, headers: cors, json: { error: "offline" } });
      if (url.pathname === "/rest/v1/projects" && failProjects) return route.fulfill({ status: 503, headers: cors, json: { error: "offline" } });
      return route.fulfill({ status: 200, headers: cors, json: [] });
    }
    if (url.hostname === "formspree.io") {
      submissions++;
      submittedBody = route.request().postData() || "";
      await sleep(200);
      return route.fulfill({ status: 200, headers: cors, json: { ok: true } });
    }
    return route.abort();
  });
  await page.goto(base, { waitUntil: "domcontentloaded" });
  const state = page.locator("#work");
  await page.waitForFunction(() => document.querySelector("#work")?.getAttribute("data-projects-source") === "empty");
  assert.equal(await state.locator(".signal-ui__slot[data-category]").count(), 0);
  assert.equal(await state.locator("[data-viewer-link][href]").count(), 0);
  failProjects = true;
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelector("#work")?.getAttribute("data-projects-source") === "unavailable");
  assert.equal(await state.locator(".signal-ui__slot[data-category]").count(), 0);
  assert.equal(await state.locator("[data-viewer-link][href]").count(), 0);
  await page.locator('[data-project="plan-plus"]').first().click();
  await page.locator("[data-dialog-contact]").click();
  assert.equal(await page.locator("[name=offer_interest]").inputValue(), "plan:plan-plus");
  assert.equal(await page.locator("[data-offer-context]").isVisible(), true);
  await page.locator("[data-clear-offer]").click();
  assert.equal(await page.locator("[data-offer-context]").isVisible(), false);
  await page.locator('[data-recurring="essential"]').click();
  assert.equal(await page.locator("[name=offer_interest]").inputValue(), "recurring:essential");
  assert.equal(await page.locator("#project-need").inputValue(), "other");
  await page.locator('[data-product-option][data-value="e-commerce"]').click();
  assert.equal(await page.locator("#project-budget").inputValue(), "R$ 4.000 – R$ 8.000");
  await page.locator("#project-budget").fill("R$ 7.000");
  await page.locator('[data-locale-switch="en"]').click();
  assert.equal(await page.locator("#project-budget").inputValue(), "R$ 7.000");
  assert.equal(await page.locator("#project-timeline").inputValue(), "5–9 weeks");
  await page.locator("#project-name").fill("Test User");
  await page.locator("#project-email").fill("test@example.com");
  await page.locator("#project-message").fill("Mock test; never sent to production.");
  await page.locator("#project-request").evaluate(form => { form.requestSubmit(); form.requestSubmit(); });
  await page.waitForFunction(() => document.querySelector("#project-request")?.getAttribute("aria-busy") === "false");
  assert.equal(submissions, 1);
  assert.match(submittedBody, /recurring:essential/);
  assert.match(submittedBody, /source_page/);
  assert.equal(await page.locator("[data-offer-context]").isVisible(), false);
  assert.equal(await page.locator("#project-name").inputValue(), "");
  for (const path of ["/servicos/sites/", "/servicos/sistemas/", "/servicos/automacao/"]) {
    const response = await page.goto(base + path);
    assert.equal(response.status(), 200);
    assert.equal(await page.locator("h1").count(), 1);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/servicos/sistemas/");
  await page.locator(".cta").click();
  assert.equal(await page.locator("#project-need").inputValue(), "web-system");
  assert.ok(await page.locator(".project-form__privacy").first().isVisible());
  const mobileLayout = await page.evaluate(() => ({
    width: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    overflow: [...document.querySelectorAll("body *")].map(el => {
      const rect = el.getBoundingClientRect();
      return { tag: el.tagName, class: String(el.className).slice(0, 100), right: Math.round(rect.right), left: Math.round(rect.left), width: Math.round(rect.width), section: el.closest("section")?.id };
    }).filter(el => el.right > window.innerWidth + 2 || el.left < -2).sort((a, b) => b.right - a.right).slice(0, 25),
  }));
  assert.ok(mobileLayout.scrollWidth <= mobileLayout.width + 1, "home horizontal overflow: " + JSON.stringify(mobileLayout));
  await page.goto(base + "/servicos/automacao/");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, "service page fits mobile");
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new DOMException("Blocked", "SecurityError"); } });
  });
  await page.goto(base + "/?service=automacao#project-request");
  assert.equal(await page.locator("#project-need").inputValue(), "automation");
  console.log("Public reliability smoke tests passed (all external APIs mocked).");
} finally {
  await browser?.close();
  server.kill();
}
