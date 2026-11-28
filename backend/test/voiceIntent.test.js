import test from "node:test";
import assert from "node:assert/strict";
import { parseVoiceIntent, extractQuantity, extractMaterial, extractOfferIndex, isConfirmation } from "../services/voiceIntent.js";

test("Hindi, Marathi, English and Hinglish commands resolve core intents", () => {
  const examples = [
    ["Mere paas paanch kilo copper wire hai. Aaj kya bhaav milega?", "CHECK_PRICE", "copper", 5],
    ["माझ्याकडे पाच किलो तांबे आहे, काय भाव?", "CHECK_PRICE", "copper", 5],
    ["I want to sell 2 kg batteries", "CREATE_LOT", "batteries", 2],
    ["Pickup wala recycler dhundo", "FIND_RECYCLERS", null, null],
    ["Kaun kitna de raha hai?", "VIEW_BIDS", null, null],
    ["Doosra offer accept kar do", "ACCEPT_BID", null, null],
    ["Meri aaj ki kamai kitni hui?", "CHECK_EARNINGS", null, null],
    ["Mera payment aaya kya?", "CHECK_PAYMENT", null, null],
    ["Battery safely kaise rakhu?", "SAFETY_GUIDANCE", "batteries", null]
  ];
  for (const [command, intent, material, quantityKg] of examples) {
    const actual = parseVoiceIntent(command);
    assert.equal(actual.intent, intent, command);
    assert.equal(actual.entities.material, material, command);
    assert.equal(actual.entities.quantityKg, quantityKg, command);
  }
});

test("quantity and offer extraction do not confuse offer numbers with kilograms", () => {
  assert.equal(extractQuantity("५ किलो तांबे"), 5);
  assert.equal(extractQuantity("2.5 kg cable"), 2.5);
  assert.equal(extractMaterial("copper wire"), "copper");
  assert.equal(extractOfferIndex("Doosra offer accept karo"), 1);
  assert.equal(extractQuantity("Doosra offer accept karo"), null);
  assert.equal(isConfirmation("haan confirm karo"), true);
  assert.equal(isConfirmation("kaun kitna de raha hai"), false);
});

test("quantity extraction tolerates a short speech-transcription prefix before a number", () => {
  const actual = parseVoiceIntent("Mere pospanch kilo copper wire high. Aaj kia bhaav milaga.");
  assert.equal(actual.intent, "CHECK_PRICE");
  assert.equal(actual.entities.material, "copper");
  assert.equal(actual.entities.quantityKg, 5);
});
