import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

const base = process.env.API_TEST_URL;
const json = async (path, { token, body, method = "GET" } = {}) => {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: response.status, body: await response.json() };
};

test("collector command changes state only after confirmation, exactly once", { skip: !base }, async () => {
  const demo = await json("/demo/login", { method: "POST" });
  assert.equal(demo.status, 200);
  const token = demo.body.token;
  const collectorId = demo.body.user.id;
  const sessionKey = crypto.randomUUID();
  const turn = async (text, requestId = crypto.randomUUID()) => json("/assistant/turn", { method: "POST", token, body: { text, requestId, sessionKey, language: "hi" } });

  assert.equal((await json("/assistant/turn", { method: "POST", body: { text: "my payment", requestId: crypto.randomUUID() } })).status, 401);
  assert.equal((await json("/prices/sync", { method: "POST", body: { cityId: 113 } })).status, 401);
  assert.equal((await json("/prices/sync", { method: "POST", token, body: { cityId: 113 } })).status, 503);
  const recycler = await json("/auth/login", { method: "POST", body: { email: "delhi.ewaste@example.com", password: "Recycler@123", role: "recycler" } });
  assert.equal(recycler.status, 200);
  assert.equal((await json("/assistant/turn", { method: "POST", token: recycler.body.token, body: { text: "my payment", requestId: crypto.randomUUID() } })).status, 403);

  const clarificationSession = crypto.randomUUID();
  const clarifyTurn = (text) => json("/assistant/turn", { method: "POST", token, body: { text, requestId: crypto.randomUUID(), sessionKey: clarificationSession } });
  assert.equal((await clarifyTurn("I want to sell")).body.status, "clarification");
  assert.equal((await clarifyTurn("5 kg copper")).body.status, "confirmation_required");
  assert.equal((await clarifyTurn("cancel")).body.status, "cancelled");

  const price = await turn("Mere paas paanch kilo copper wire hai. Aaj kya bhaav milega?");
  assert.equal(price.body.intent, "CHECK_PRICE");
  assert.equal(price.body.data.quantityKg, 5);
  assert.equal(price.body.data.simulated, true);
  assert.equal(price.body.history.at(-1).data.indicativeTotal, price.body.data.indicativeTotal);
  const recyclers = await turn("Find a pickup recycler for copper");
  assert.equal(recyclers.body.intent, "FIND_RECYCLERS");
  assert.ok(recyclers.body.data.recyclers.length > 0);
  const prepareLot = await turn("Haan, mujhe bechna hai. Pickup wala recycler dhundo.");
  assert.equal(prepareLot.body.status, "confirmation_required", JSON.stringify(prepareLot.body));
  assert.equal(prepareLot.body.cards[0].type, "lot_preview");
  const before = await json(`/lots/collector/${collectorId}`, { token });
  const beforeCount = before.body.lots.length;

  const confirmId = crypto.randomUUID();
  const created = await turn("Haan, confirm karo", confirmId);
  assert.equal(created.body.status, "completed", JSON.stringify(created.body));
  assert.ok(created.body.data.lotId);
  assert.equal((await turn("Haan, confirm karo", confirmId)).body.data.lotId, created.body.data.lotId);
  const after = await json(`/lots/collector/${collectorId}`, { token });
  assert.equal(after.body.lots.length, beforeCount + 1);

  const bids = await turn("Kaun kitna de raha hai?");
  assert.equal(bids.body.intent, "VIEW_BIDS");
  assert.ok(bids.body.data.bids.length >= 2, JSON.stringify(bids.body));
  assert.ok(bids.body.data.bids.every((bid) => bid.simulated));
  const preparedBid = await turn("Doosra offer accept kar do");
  assert.equal(preparedBid.body.status, "confirmation_required", JSON.stringify(preparedBid.body));
  const openAuction = await json(`/lots/${created.body.data.lotId}/auction`, { token });
  assert.equal(openAuction.body.auction.status, "open");
  const acceptId = crypto.randomUUID();
  const accepted = await turn("Haan, confirm karo", acceptId);
  assert.equal(accepted.body.status, "completed", JSON.stringify(accepted.body));
  assert.equal((await turn("Haan, confirm karo", acceptId)).body.data.recyclerId, accepted.body.data.recyclerId);
  assert.equal(accepted.body.data.paymentStatus, "pending");
  const awarded = await json(`/lots/${created.body.data.lotId}/auction`, { token });
  assert.equal(awarded.body.auction.status, "awarded");
  const recyclerEmails = ["delhi.ewaste@example.com", "gurugram.green@example.com", "noida.circular@example.com", "faridabad.battery@example.com", "ghaziabad.scrap@example.com", "rohini.recycle@example.com", "dwarka.metal@example.com", "gnoida.eco@example.com", "narela.scrap@example.com", "southdelhi.rr@example.com"];
  let selectedRecycler = recycler.body;
  for (const email of recyclerEmails) {
    const login = await json("/auth/login", { method: "POST", body: { email, password: "Recycler@123", role: "recycler" } });
    if (login.body.user.id === accepted.body.data.recyclerId) { selectedRecycler = login.body; break; }
  }
  assert.equal(selectedRecycler.user.id, accepted.body.data.recyclerId);
  const recyclerLots = await json("/lots", { token: selectedRecycler.token });
  assert.ok(recyclerLots.body.lots.some((lot) => lot.id === created.body.data.lotId));
  const payment = await turn("Mera payment aaya kya?");
  assert.equal(payment.body.intent, "CHECK_PAYMENT");
  assert.equal(payment.body.data.paymentStatus, "pending");
  const earnings = await turn("Meri kamai kitni hui?");
  assert.equal(earnings.body.intent, "CHECK_EARNINGS");
  assert.ok(earnings.body.data.totalEarnings >= 0);
  const safety = await turn("Battery ko safely kaise rakhu?");
  assert.equal(safety.body.intent, "SAFETY_GUIDANCE");
  assert.match(safety.body.reply, /batter|dry|puncture/i);

  const passport = await json(`/lots/${created.body.data.lotId}/passport`, { token });
  assert.equal(passport.status, 200);
  const handover = await json(`/lots/${created.body.data.lotId}/handover`, { method: "POST", token: selectedRecycler.token, body: { signature: passport.body.passport.signature, finalWeight: 5, finalPrice: accepted.body.data.amount } });
  assert.equal(handover.status, 200, JSON.stringify(handover.body));
  assert.equal(handover.body.transaction.status, "completed");
  assert.equal(handover.body.transaction.paymentStatus, "pending");
});

test("audio transcription is collector-only and fails gracefully without Groq", { skip: !base }, async (context) => {
  const demo = await json("/demo/login", { method: "POST" });
  const form = () => {
    const body = new FormData();
    body.append("audio", new Blob([Buffer.alloc(512)], { type: "audio/webm" }), "test.webm");
    body.append("language", "hi");
    body.append("durationMs", "1000");
    return body;
  };
  const unauthorized = await fetch(`${base}/assistant/transcribe`, { method: "POST", body: form() });
  assert.equal(unauthorized.status, 401);
  const integrations = await json("/integrations");
  if (integrations.body.groq) return context.skip("Live Groq calls require a real recorded audio fixture and are verified manually.");
  const unavailable = await fetch(`${base}/assistant/transcribe`, { method: "POST", headers: { Authorization: `Bearer ${demo.body.token}` }, body: form() });
  assert.equal(unavailable.status, 503);
  assert.equal((await unavailable.json()).code, "TRANSCRIPTION_NOT_CONFIGURED");
});
