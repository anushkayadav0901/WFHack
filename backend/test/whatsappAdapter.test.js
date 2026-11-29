import test from "node:test";
import assert from "node:assert/strict";
import twilio from "twilio";
import { createWhatsAppHandler, normalizePhone } from "../services/whatsappService.js";
import { verifyTwilioSignature, twilioWebhookUrl } from "../services/twilioWebhook.js";

// Fake dependencies: no MongoDB or provider calls. They record what the adapter
// sends to the shared engine so routing, identity and idempotency are checked.
const harness = (overrides = {}) => {
  const calls = { turns: [], primed: [], transcribed: [], downloads: [] };
  const sessions = new Map();
  const deps = {
    getSession: async (phone) => {
      if (!sessions.has(phone)) sessions.set(phone, { phoneNumber: phone, language: "hi" });
      return sessions.get(phone);
    },
    saveSession: async () => {},
    getOrCreateCollector: async (phone) => ({ _id: `collector-${phone}`, channel: "whatsapp" }),
    runTurn: async (args) => {
      calls.turns.push(args);
      return { intent: "CHECK_PRICE", status: "answered", reply: "copper reference range is ₹700 to ₹730 per kilo.", data: { material: "copper", minPerKg: 700, maxPerKg: 730, quantityKg: 5, indicativeTotal: 3575, simulated: true } };
    },
    primeMaterial: async (args) => { calls.primed.push(args); },
    downloadMedia: async (url) => { calls.downloads.push(url); return Buffer.alloc(1024); },
    transcribe: async (args) => { calls.transcribed.push(args); return "Mere paas paanch kilo copper wire hai, kya bhaav milega?"; },
    canTranscribe: () => true,
    classifyPhoto: async () => ({ validScrapImage: true, validImage: true, imageType: "scrap_item", detectedObject: "copper cable", detectedItem: "copper cable", matchingCatalogId: "copper_scrap", category: "copper_scrap", customCategory: null, confidence: 0.91, uncertain: false }),
    canClassify: () => true,
    priceText: async () => "Today's fair price for copper: ₹700–₹730/kg.",
    newRequestId: () => "generated-id",
    ...overrides
  };
  return { handle: createWhatsAppHandler(deps), calls, sessions };
};

test("WhatsApp text goes to the shared engine with the Twilio MessageSid as request ID", async () => {
  const { handle, calls } = harness();
  const reply = await handle({ from: "whatsapp:+91 98765-43210", body: "5 kilo copper ka bhaav?", messageSid: "SM123" });
  assert.equal(calls.turns.length, 1);
  assert.deepEqual(
    { channel: calls.turns[0].channel, requestId: calls.turns[0].requestId, language: calls.turns[0].language, collectorId: calls.turns[0].collectorId, text: calls.turns[0].text },
    { channel: "whatsapp", requestId: "SM123", language: "hi", collectorId: "collector-+919876543210", text: "5 kilo copper ka bhaav?" }
  );
  assert.equal(calls.turns[0].identityVerified, true, "a channel-owned WhatsApp account is scoped to its verified sender number");
  assert.match(reply, /प्रति किलो/, "Hindi users get the localized engine reply");
});

test("an existing app account is not silently treated as WhatsApp-linked", async () => {
  const { handle, calls } = harness({ getOrCreateCollector: async () => ({ _id: "existing-app-collector", channel: "app" }) });
  await handle({ from: "whatsapp:+919000000010", body: "Has my payment come?", messageSid: "SM-unlinked" });
  assert.equal(calls.turns[0].identityVerified, false);
});

test("English sessions receive the engine's English reply", async () => {
  const { handle, sessions } = harness();
  sessions.set("+911111111111", { phoneNumber: "+911111111111", language: "en" });
  const reply = await handle({ from: "whatsapp:+911111111111", body: "copper price", messageSid: "SM1" });
  assert.match(reply, /reference range/);
});

test("voice notes are transcribed, echoed back and routed through the engine", async () => {
  const { handle, calls } = harness();
  const reply = await handle({ from: "whatsapp:+919000000001", mediaUrl: "https://api.twilio.com/media/1", mediaType: "audio/ogg; codecs=opus", messageSid: "SM-audio" });
  assert.equal(calls.transcribed[0].mimetype, "audio/ogg; codecs=opus");
  assert.equal(calls.transcribed[0].language, "hi");
  assert.equal(calls.turns[0].text, "Mere paas paanch kilo copper wire hai, kya bhaav milega?");
  assert.equal(calls.turns[0].requestId, "SM-audio");
  assert.match(reply, /^🎙️ सुना: "Mere paas paanch kilo copper wire hai/);
});

test("voice notes fail honestly when transcription is unavailable or too long", async () => {
  const unavailable = harness({ canTranscribe: () => false });
  assert.match(await unavailable.handle({ from: "+919000000002", mediaUrl: "u", mediaType: "audio/ogg" }), /लिखकर/);
  assert.equal(unavailable.calls.turns.length, 0);

  const tooLong = harness({ transcribe: async () => { const error = new Error("long"); error.code = "AUDIO_DURATION_INVALID"; throw error; } });
  assert.match(await tooLong.handle({ from: "+919000000003", mediaUrl: "u", mediaType: "audio/ogg" }), /20 सेकंड/);
  assert.equal(tooLong.calls.turns.length, 0);
});

test("a photo primes the engine with the identified material instead of creating a lot", async () => {
  const { handle, calls } = harness();
  const reply = await handle({ from: "+919000000004", mediaUrl: "https://api.twilio.com/media/2", mediaType: "image/jpeg" });
  assert.equal(calls.turns.length, 0, "no lot or auction is created from a photo alone");
  assert.equal(calls.primed.length, 1);
  assert.equal(calls.primed[0].channel, "whatsapp");
  assert.equal(calls.primed[0].material, "copper");
  assert.match(reply, /91%/);
});

test("a photo of a person gets a specific reason and selects nothing", async () => {
  const person = { validScrapImage: false, validImage: false, invalidImage: true, imageType: "person", matchingCatalogId: null, category: null, customCategory: null, confidence: 0.98, message: "The uploaded image contains a person rather than a scrap item. Please upload an image of a recyclable or scrap material." };
  const { handle, calls, sessions } = harness({ classifyPhoto: async () => person });
  assert.match(await handle({ from: "+919000000010", mediaUrl: "u", mediaType: "image/jpeg" }), /व्यक्ति/);
  sessions.set("+919000000011", { phoneNumber: "+919000000011", language: "en" });
  assert.match(await handle({ from: "+919000000011", mediaUrl: "u", mediaType: "image/jpeg" }), /contains a person/);
  assert.equal(calls.primed.length, 0, "no material is selected for an invalid photo");
});

test("a real item outside the price list is named, not priced as something else", async () => {
  const wood = { validScrapImage: true, validImage: true, imageType: "scrap_item", detectedObject: "broken wooden bed", matchingCatalogId: null, category: null, customCategory: "Wood / Furniture Scrap", confidence: 0.88, uncertain: false };
  const { handle, calls } = harness({ classifyPhoto: async () => wood });
  const reply = await handle({ from: "+919000000012", mediaUrl: "u", mediaType: "image/jpeg" });
  assert.match(reply, /broken wooden bed/);
  assert.match(reply, /Wood \/ Furniture Scrap/);
  assert.match(reply, /सूची में नहीं/, "says plainly that there is no price for it");
  assert.equal(calls.primed.length, 0);
});

test("language switch and help are answered without touching the engine", async () => {
  const { handle, calls, sessions } = harness();
  assert.match(await handle({ from: "+919000000005", body: "ENGLISH" }), /Language set to English/);
  assert.equal(sessions.get("+919000000005").language, "en");
  assert.match(await handle({ from: "+919000000005", body: "help" }), /Kabadi Mitra/);
  assert.equal(calls.turns.length, 0);
});

test("missing MessageSid falls back to a generated request ID", async () => {
  const { handle, calls } = harness();
  await handle({ from: "+919000000006", body: "payment" });
  assert.equal(calls.turns[0].requestId, "generated-id");
});

test("phone numbers are normalized from WhatsApp addresses", () => {
  assert.equal(normalizePhone("whatsapp:+91 98765 43210"), "+919876543210");
  assert.equal(normalizePhone("98765-43210"), "9876543210");
});

const fakeReq = ({ signature, url = "/api/whatsapp/webhook", host = "abc.ngrok.app", proto = "https", body = {} } = {}) => ({
  originalUrl: url,
  protocol: "http",
  body,
  get: (name) => ({ "x-twilio-signature": signature, host, "x-forwarded-proto": proto }[name.toLowerCase()])
});
const fakeRes = () => {
  const res = { statusCode: 200, sent: null };
  res.status = (code) => { res.statusCode = code; return res; };
  res.type = () => res;
  res.send = (value) => { res.sent = value; return res; };
  return res;
};

test("Twilio signature check accepts genuine requests and rejects forged ones", () => {
  const token = "test-auth-token-not-real";
  const body = { From: "whatsapp:+919000000007", Body: "copper price", MessageSid: "SM9" };
  const url = "https://abc.ngrok.app/api/whatsapp/webhook";
  const signature = twilio.getExpectedTwilioSignature(token, url, body);
  const middleware = verifyTwilioSignature({ authToken: () => token, enforce: () => true });

  let passed = false;
  middleware(fakeReq({ signature, body }), fakeRes(), () => { passed = true; });
  assert.equal(passed, true);

  for (const req of [fakeReq({ body }), fakeReq({ signature: "forged", body }), fakeReq({ signature, body: { ...body, Body: "accept offer" } })]) {
    const res = fakeRes();
    let called = false;
    middleware(req, res, () => { called = true; });
    assert.equal(called, false);
    assert.equal(res.statusCode, 403);
  }
});

test("Twilio signature check is skipped for keyless startup or explicit opt-out", () => {
  for (const options of [{ authToken: () => "" }, { authToken: () => "token", enforce: () => false }]) {
    let passed = false;
    verifyTwilioSignature(options)(fakeReq(), fakeRes(), () => { passed = true; });
    assert.equal(passed, true);
  }
});

test("webhook URL prefers PUBLIC_BASE_URL over forwarded headers", () => {
  const previous = process.env.PUBLIC_BASE_URL;
  try {
    process.env.PUBLIC_BASE_URL = "https://kabadi.example.org/";
    assert.equal(twilioWebhookUrl(fakeReq()), "https://kabadi.example.org/api/whatsapp/webhook");
    delete process.env.PUBLIC_BASE_URL;
    assert.equal(twilioWebhookUrl(fakeReq()), "https://abc.ngrok.app/api/whatsapp/webhook");
  } finally {
    if (previous === undefined) delete process.env.PUBLIC_BASE_URL; else process.env.PUBLIC_BASE_URL = previous;
  }
});
