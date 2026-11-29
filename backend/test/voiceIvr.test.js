import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { toSpeech, MATERIAL_MENU } from "../services/ivrPrompts.js";

test("speech text reads rupees as words and spells lot references", () => {
  assert.equal(toSpeech("5 kilos is about ₹3,575.", "en"), "5 kilos is about 3,575 rupees.");
  assert.equal(toSpeech("अनुमान ₹3,575 है।", "hi"), "अनुमान 3,575 रुपये है।");
  assert.equal(toSpeech("Lot VOICE-AB12 created. Say “haan”.", "en"), "Lot VOICE, A, B, 1, 2 created. Say haan.");
});

test("every keypad material has a seeded price category", () => {
  const seeded = new Set(["copper", "PCB", "batteries", "LCD", "aluminum", "motors", "cables"]);
  for (const option of MATERIAL_MENU) assert.ok(seeded.has(option.category), option.category);
});

// Live stack: API_TEST_URL=http://localhost:3000/api npm test
// Simulates Twilio's form posts. No Twilio token is configured in the keyless
// stack, so requests are unsigned. This is not a real phone call.
const base = process.env.API_TEST_URL;

// When the stack has Twilio configured, the webhooks correctly reject unsigned
// requests (403), so these unsigned tests do not apply. Signature checking is
// covered by the offline signature tests.
const SKIP_WHEN_SIGNED = "Twilio is configured on this stack, so unsigned webhook posts are rejected by design. Run these against a keyless stack.";
const twilioEnforced = async () => Boolean((await (await fetch(`${base}/integrations`)).json()).twilio);

const call = () => {
  const from = `+9166${String(Date.now()).slice(-8)}`;
  const callSid = `CA${crypto.randomUUID().replace(/-/g, "")}`;
  let seq = 1;
  const post = async (path, fields = {}, useSeq = seq) => {
    const response = await fetch(`${base}${path}${path.endsWith("gather") ? `?seq=${useSeq}` : ""}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ From: from, CallSid: callSid, ...fields })
    });
    assert.equal(response.status, 200);
    const xml = await response.text();
    const nextSeq = Number(xml.match(/seq=(\d+)/)?.[1]);
    if (nextSeq) seq = nextSeq;
    return { xml, said: [...xml.matchAll(/<Say[^>]*>([\s\S]*?)<\/Say>/g)].map((m) => m[1]).join(" "), gather: xml.match(/<Gather([^>]*)>/)?.[1] || "" };
  };
  return {
    start: () => post("/voice/incoming"),
    keys: (Digits, useSeq) => post("/voice/gather", { Digits }, useSeq),
    speak: (SpeechResult, Confidence = "0.92") => post("/voice/gather", { SpeechResult, Confidence }),
    get seq() { return seq; }
  };
};

test("phone callers can speak to the shared engine and confirm with a key", { skip: !base }, async (t) => {
  if (await twilioEnforced()) return t.skip(SKIP_WHEN_SIGNED);
  const phone = call();
  const welcome = await phone.start();
  assert.match(welcome.gather, /input="dtmf"/);

  const menu = await phone.keys("2");
  assert.match(menu.gather, /input="dtmf speech"/);
  assert.match(menu.gather, /language="en-IN"/);
  assert.match(menu.said, /just say what you need/);

  const price = await phone.speak("What is the price of five kilos of copper?");
  assert.match(price.said, /Copper recorded range is \d[\d,]* rupees to \d[\d,]* rupees per kilo, dated/);
  assert.match(price.said, /Anything else\?/);

  const prepared = await phone.speak("I want to sell 5 kg copper, pin code 110001");
  assert.match(prepared.said, /Sell 5 kg copper, worth about/);
  assert.match(prepared.said, /Press one or say yes to confirm/);

  const confirmSeq = phone.seq;
  const created = await phone.keys("1");
  assert.match(created.said, /Lot VOICE, [A-Z0-9, ]+ created. Bidding is open for 15 minutes/);
  const retried = await phone.keys("1", confirmSeq);
  assert.equal(retried.said, created.said, "a retried Twilio request replays instead of creating a second lot");

  assert.match((await phone.speak("Who is offering how much?")).said, /offers?:/i);
  for (const sensitive of ["Accept the second offer", "Has my payment come?", "What are my earnings?"]) {
    assert.match((await phone.speak(sensitive)).said, /caller ID can be faked/, sensitive);
  }
  assert.match((await phone.speak("mumble", "0.1")).said, /did not catch that/);
});

test("keypad sale is handed to the engine and can be cancelled", { skip: !base }, async (t) => {
  if (await twilioEnforced()) return t.skip(SKIP_WHEN_SIGNED);
  const phone = call();
  await phone.start();
  await phone.keys("2");
  assert.match((await phone.keys("4")).said, /What material would you like to sell/);
  assert.match((await phone.keys("2")).said, /PIN code/);
  assert.match((await phone.keys("110001")).said, /1, 1, 0, 0, 0, 1/);
  assert.match((await phone.keys("1")).said, /How much weight/);
  const prepared = await phone.keys("5");
  assert.match(prepared.said, /Sell 5 kg copper, worth about/);
  assert.match((await phone.keys("2")).said, /no transaction was changed/);
  assert.match((await phone.keys("0")).said, /Press one for today's price/);
});

test("Hindi callers hear Hindi engine replies", { skip: !base }, async (t) => {
  if (await twilioEnforced()) return t.skip(SKIP_WHEN_SIGNED);
  const phone = call();
  await phone.start();
  const menu = await phone.keys("1");
  assert.match(menu.gather, /language="hi-IN"/);
  const price = await phone.speak("paanch kilo copper ka bhaav kya hai");
  assert.match(price.said, /रुपये/);
  assert.match(price.said, /और कुछ\?/);
});
