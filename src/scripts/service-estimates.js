// Service-specific estimates, independent from the broader commercial plans.
// Keep prices in BRL and duration in weeks; localize presentation only.
const ESTIMATES = Object.freeze({
  "landing-page": { budget: [800, 1500], weeks: [1, 3] },
  portfolio: { budget: [1200, 2500], weeks: [2, 4] },
  "institutional-website": { budget: [2500, 4500], weeks: [3, 6] },
  "e-commerce": { budget: [4000, 8000], weeks: [5, 9] },
  "web-system": { budget: [6000, 12000], weeks: [6, 12] },
  automation: { budget: [5000], weeks: [4, 10] },
  "ai-solution": { scoped: true },
  other: {},
});

export function formatServiceEstimate(key, locale = "pt-BR") {
  const en = locale === "en";
  const estimate = ESTIMATES[key];
  if (!Object.hasOwn(ESTIMATES, key)) return { budget: "", timeline: "" };
  const pending = en ? "To define" : "A definir";
  if (estimate.scoped) {
    const scoped = en ? "Scoped" : "Sob escopo";
    return { budget: scoped, timeline: scoped };
  }
  const number = new Intl.NumberFormat(en ? "en-US" : "pt-BR");
  // Explicit grouping keeps four-digit BRL amounts consistent across engines.
  const amount = (n) => "R$ " + number.format(n);
  const budget = !estimate.budget ? pending
    : estimate.budget.length === 1 ? (en ? "From " : "A partir de ") + amount(estimate.budget[0])
    : estimate.budget.map(amount).join(" – ");
  const timeline = estimate.weeks ? estimate.weeks.join("–") + (en ? " weeks" : " semanas") : pending;
  return { budget, timeline };
}
