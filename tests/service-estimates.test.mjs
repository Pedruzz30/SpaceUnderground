import { test } from "node:test";
import assert from "node:assert/strict";
import { formatServiceEstimate } from "../src/scripts/service-estimates.js";

test("same BRL estimates and durations are localized, never converted", () => {
  assert.deepEqual(formatServiceEstimate("e-commerce", "pt-BR"), { budget: "R$ 4.000 – R$ 8.000", timeline: "5–9 semanas" });
  assert.deepEqual(formatServiceEstimate("e-commerce", "en"), { budget: "R$ 4,000 – R$ 8,000", timeline: "5–9 weeks" });
  assert.deepEqual(formatServiceEstimate("automation", "en"), { budget: "From R$ 5,000", timeline: "4–10 weeks" });
  assert.deepEqual(formatServiceEstimate("automation"), { budget: "A partir de R$ 5.000", timeline: "4–10 semanas" });
});

test("open-scope estimates and unknown products have no invented price", () => {
  assert.deepEqual(formatServiceEstimate("ai-solution"), { budget: "Sob escopo", timeline: "Sob escopo" });
  assert.deepEqual(formatServiceEstimate("other", "en"), { budget: "To define", timeline: "To define" });
  assert.deepEqual(formatServiceEstimate("unknown"), { budget: "", timeline: "" });
  assert.deepEqual(formatServiceEstimate("constructor"), { budget: "", timeline: "" });
});
