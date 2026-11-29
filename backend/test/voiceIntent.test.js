import test from "node:test";
import assert from "node:assert/strict";
import { parseVoiceIntent, extractQuantity, extractMaterial, extractOfferIndex, isConfirmation, isCancellation } from "../services/voiceIntent.js";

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

test("Whisper-style Devanagari and accented transcripts resolve like typed text", () => {
  // Transcripts seen from real WhatsApp voice notes in a Hindi session.
  const cases = [
    ["पाँच किलो कॉपर का भाव क्या है?", { intent: "CHECK_PRICE", material: "copper", quantityKg: 5 }],
    ["मुझे कॉपर बेचना है 5 किलो, और मेरा पिन कोड है 110001, हाँ", { intent: "CREATE_LOT", material: "copper", quantityKg: 5, pincode: "110001" }],
    ["कॉपर", { intent: null, material: "copper", quantityKg: null }],
    ["KÓPUR", { intent: null, material: "copper", quantityKg: null }],
    ["दस किलो वायर का रेट बताओ", { intent: "CHECK_PRICE", material: "cables", quantityKg: 10 }],
    ["रिसाइकलर ढूंढो", { intent: "FIND_RECYCLERS", material: null, quantityKg: null }],
    ["कौन कितना दे रहा है", { intent: "VIEW_BIDS", material: null, quantityKg: null }],
    ["दूसरा ऑफ़र स्वीकार करो", { intent: "ACCEPT_BID", material: null, quantityKg: null }]
  ];
  for (const [text, expected] of cases) {
    const actual = parseVoiceIntent(text);
    assert.equal(actual.intent, expected.intent, text);
    assert.equal(actual.entities.material, expected.material, text);
    assert.equal(actual.entities.quantityKg, expected.quantityKg, text);
    if (expected.pincode) assert.equal(actual.entities.pincode, expected.pincode, text);
  }
  assert.equal(parseVoiceIntent("दूसरा ऑफ़र स्वीकार करो").entities.offerIndex, 1, "nukta spelling still finds the second offer");
  assert.equal(isConfirmation("हाँ, कन्फ़र्म करो"), true);
  assert.equal(isConfirmation("हां कंफर्म करो"), true);
  assert.equal(isCancellation("कैंसल"), true);
  assert.equal(isCancellation("हाँ कन्फर्म करो"), false);
});
