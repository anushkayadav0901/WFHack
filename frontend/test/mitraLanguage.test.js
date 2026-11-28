import test from "node:test";
import assert from "node:assert/strict";
import { formatAssistantResult, speechLocale } from "../src/services/mitraLanguage.js";

test("selected language drives speech locale and a price from backend data", () => {
  const result = { intent: "CHECK_PRICE", status: "answered", data: { material: "copper", quantityKg: 5, minPerKg: 680, maxPerKg: 750, indicativeTotal: 3575, sourceDate: "2026-11-27T00:00:00.000Z", simulated: true } };
  assert.equal(speechLocale("hi"), "hi-IN");
  assert.equal(speechLocale("mr"), "mr-IN");
  assert.match(formatAssistantResult(result, "hi"), /3,575/);
  assert.match(formatAssistantResult(result, "mr"), /3,575/);
  assert.match(formatAssistantResult(result, "hi"), /2026|२०२६/, "recorded price date is spoken");
  assert.doesNotMatch(formatAssistantResult(result, "hi"), /आज/, "dated rates are not presented as today's live price");
  assert.match(formatAssistantResult(result, "hi"), /कॉपर/, "material names are localized");
});

test("acceptance confirmation repeats exact stored offer terms", () => {
  const result = { intent: "ACCEPT_BID", status: "confirmation_required", cards: [{ type: "bid", index: 2, recyclerName: "Demo Buyer", amount: 3600, pickupAvailable: true, simulated: true }] };
  for (const language of ["en", "hi", "mr"]) {
    const spoken = formatAssistantResult({ ...result, reply: "Accept offer 2 from Demo Buyer for ₹3,600? Pickup is available. This is a simulated demonstration bid." }, language);
    assert.match(spoken, /Demo Buyer/);
    assert.match(spoken, /3,600/);
  }
});
