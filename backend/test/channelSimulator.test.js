import test from "node:test";
import assert from "node:assert/strict";
import { describeVoiceTwiml } from "../services/channelSimulator.js";

test("TwiML is described as what the caller hears and what the line waits for", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><Response><Gather input="dtmf speech" numDigits="1" finishOnKey="" action="/api/voice/gather?seq=7" method="POST" timeout="8" language="hi-IN" speechTimeout="auto"><Say language="hi-IN">भाव 3,575 रुपये &amp; और कुछ?</Say></Gather><Say language="hi-IN">धन्यवाद</Say><Hangup/></Response>`;
  const described = describeVoiceTwiml(xml);
  assert.deepEqual(described.said, [{ language: "hi-IN", text: "भाव 3,575 रुपये & और कुछ?" }]);
  assert.deepEqual(described.onTimeout, [{ language: "hi-IN", text: "धन्यवाद" }]);
  assert.deepEqual(described.waitingFor, { keys: true, speech: true, numDigits: 1, finishOnKey: "", language: "hi-IN", seq: 7 });
  assert.equal(described.hungUp, false);

  const ended = describeVoiceTwiml(`<Response><Say language="en-IN">Thank you.</Say><Hangup/></Response>`);
  assert.equal(ended.waitingFor, null);
  assert.equal(ended.hungUp, true);
  assert.equal(ended.said[0].text, "Thank you.");
});

// Live stack: API_TEST_URL=http://localhost:3000/api npm test
const base = process.env.API_TEST_URL;
const json = async (path, { token, body } = {}) => {
  const response = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), "Content-Type": "application/json" },
    body: JSON.stringify(body || {})
  });
  return { status: response.status, body: await response.json() };
};

test("simulator routes the signed-in collector through the real WhatsApp and phone adapters", { skip: !base }, async () => {
  const token = (await json("/demo/login")).body.token;
  assert.equal((await json("/simulator/whatsapp", { body: { text: "help" } })).status, 401);

  assert.match((await json("/simulator/whatsapp", { token, body: { text: "ENGLISH" } })).body.reply, /Language set to English/);
  const price = await json("/simulator/whatsapp", { token, body: { text: "price of 5 kg copper" } });
  assert.equal(price.body.simulated, true);
  assert.match(price.body.reply, /Copper recorded range is ₹[\d,]+ to ₹[\d,]+ per kilo, dated/);
  // The simulator acts as the demo collector, so its seeded ledger is visible.
  assert.match((await json("/simulator/whatsapp", { token, body: { text: "Has my payment come?" } })).body.reply, /Payment for \S+ is (pending|received)/);
  await json("/simulator/whatsapp", { token, body: { text: "HINDI" } });

  const callSid = `SIM${Date.now()}abc`;
  const start = await json("/simulator/voice", { token, body: { event: "incoming", callSid } });
  assert.equal(start.body.waitingFor.speech, false);
  assert.match(start.body.said.map((s) => s.text).join(" "), /For English, press two/);
  const menu = await json("/simulator/voice", { token, body: { event: "gather", callSid, digits: "2", seq: start.body.waitingFor.seq } });
  assert.equal(menu.body.waitingFor.speech, true);
  const spoken = await json("/simulator/voice", { token, body: { event: "gather", callSid, speech: "Has my payment come?", confidence: 0.9, seq: menu.body.waitingFor.seq } });
  assert.match(spoken.body.said[0].text, /caller ID can be faked/);

  assert.equal((await json("/simulator/voice", { token, body: { event: "gather", callSid: "not-a-sim-call" } })).status, 400);
});
