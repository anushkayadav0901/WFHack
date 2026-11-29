import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

// Runs against a live keyless stack: API_TEST_URL=http://localhost:3000/api npm test
// No Twilio token is configured there, so the webhook accepts unsigned posts;
// this exercises the real engine and MongoDB, not a live WhatsApp message.
const base = process.env.API_TEST_URL;

// When the stack has Twilio configured, the webhook correctly rejects unsigned
// requests (403), so these unsigned tests do not apply. Signature checking is
// covered by the offline signature tests.
const SKIP_WHEN_SIGNED = "Twilio is configured on this stack, so unsigned webhook posts are rejected by design. Run these against a keyless stack.";
const twilioEnforced = async () => Boolean((await (await fetch(`${base}/integrations`)).json()).twilio);

const send = async (from, body, messageSid = `SM${crypto.randomUUID().replace(/-/g, "")}`) => {
  const response = await fetch(`${base}/whatsapp/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ From: from, Body: body, MessageSid: messageSid, NumMedia: "0" })
  });
  assert.equal(response.status, 200);
  const xml = await response.text();
  return xml.match(/<Message>([\s\S]*?)<\/Message>/)?.[1] || "";
};

test("WhatsApp sells through the shared engine with confirmation and retry protection", { skip: !base }, async (t) => {
  if (await twilioEnforced()) return t.skip(SKIP_WHEN_SIGNED);
  const from = `whatsapp:+9177${String(Date.now()).slice(-8)}`;
  assert.match(await send(from, "ENGLISH"), /Language set to English/);
  assert.match(await send(from, "I want to sell copper"), /How many kilograms of copper/);
  assert.match(await send(from, "5"), /PIN code/, "a bare number answers the outstanding quantity question");
  assert.match(await send(from, "110001"), /Sell 5 kg copper, worth about/);

  const confirmSid = `SM${crypto.randomUUID().replace(/-/g, "")}`;
  const created = await send(from, "yes", confirmSid);
  const reference = created.match(/Lot (\S+) created/)?.[1];
  assert.ok(reference, created);
  assert.equal(await send(from, "yes", confirmSid), created, "a Twilio retry of the same MessageSid replays the result");

  assert.match(await send(from, "Who is offering how much?"), /offers?:/i);
  assert.match(await send(from, "Has my payment come?"), /payment|No payment records/i);
});

test("WhatsApp Hindi replies are localized from engine data", { skip: !base }, async (t) => {
  if (await twilioEnforced()) return t.skip(SKIP_WHEN_SIGNED);
  const from = `whatsapp:+9188${String(Date.now()).slice(-8)}`;
  const reply = await send(from, "Paanch kilo copper ka bhaav kya hai?");
  assert.match(reply, /प्रति किलो/);
  assert.match(reply, /5 किलो/);
});

test("WhatsApp cannot access an existing app account without trusted linking", { skip: !base }, async (t) => {
  if (await twilioEnforced()) return t.skip(SKIP_WHEN_SIGNED);
  const reply = await send("whatsapp:9999888877", "Has my payment come?");
  assert.match(reply, /not linked|सुरक्षित रूप से जोड़ा नहीं गया/i);
});
