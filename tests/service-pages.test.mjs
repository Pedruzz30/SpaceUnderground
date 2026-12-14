import { test } from "node:test";
import assert from "node:assert/strict";
import { SERVICE_PAGES, renderServicePage } from "../scripts/service-pages.mjs";
import { ROUTES, SITE_URL, SITE_NAME, OG_IMAGE } from "../site.config.js";

test("every static service page has a unique sitemap route, title and canonical", () => {
  const routes = SERVICE_PAGES.map(page => page.route);
  assert.equal(new Set(routes).size, routes.length);
  assert.equal(new Set(SERVICE_PAGES.map(page => page.title)).size, routes.length);
  for (const page of SERVICE_PAGES) {
    assert.ok(ROUTES.includes(page.route));
    const html = renderServicePage(page, { siteUrl: SITE_URL, siteName: SITE_NAME, ogImage: OG_IMAGE });
    assert.ok(html.includes('rel="canonical" href="' + new URL(page.route, SITE_URL).href + '"'));
    assert.ok(html.includes('href="../../?service=' + page.route.split("/")[1] + '#project-request"'));
    assert.match(html, /<html lang="pt-BR">/);
    assert.equal((html.match(/<h1>/g) || []).length, 1);
  }
});
