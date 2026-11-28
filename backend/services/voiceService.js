import "dotenv/config";
import twilio from "twilio";
import Collector from "../models/Collector.js";
import Recycler from "../models/Recycler.js";
import VoiceSession from "../models/VoiceSession.js";
import { latestPrice } from "./businessActions.js";
import { handleConversationTurn, primeConversationSlots } from "./conversationEngine.js";
import { formatAssistantResult } from "./replyLanguage.js";
import {
  PROMPTS,
  SPEECH_HINTS,
  WELCOME_SEGMENTS,
  materialForDigit,
  sayLanguageFor,
  languageForDigit,
  priceLine,
  recyclerLine,
  noRecyclerLine,
  safetyLine,
  confirmPincodeLine,
  spellOutCode,
  toSpeech
} from "./ivrPrompts.js";

// Telephone channel. Callers can press keys (the original SIH keypad menus) or
// simply speak: Twilio speech recognition turns speech into text, which goes
// to the same Kabadi Mitra conversation engine used by the app and WhatsApp.
// Keypad sales are also handed to the engine, so phone lots get the same
// confirmation, 15-minute auction and duplicate protection. Caller ID is not
// strong identity, so the engine refuses bid acceptance, earnings and payment
// details on this channel.

const { VoiceResponse } = twilio.twiml;
const GATHER_ACTION = "/api/voice/gather";
const MIN_SPEECH_CONFIDENCE = 0.35;

const recyclerGroupFor = (category = "") => {
  const normalized = String(category).toLowerCase();
  if (["pcb", "lcd", "crt", "mobile", "television", "e_waste"].includes(normalized)) return "e_waste";
  if (["batteries", "battery", "motors"].includes(normalized)) return "hazardous";
  if (["mixed_plastic", "plastic"].includes(normalized)) return "plastic";
  if (["copper", "aluminum", "brass", "steel", "cables", "metal"].includes(normalized)) return "metal";
  return normalized;
};

const normalizePhone = (value = "") => {
  const raw = String(value).trim();
  return raw.startsWith("+") ? `+${raw.slice(1).replace(/\D/g, "")}` : raw.replace(/\D/g, "");
};

const formatAmount = (value) => Math.round(Number(value || 0)).toLocaleString("en-IN");
const rangeText = (low, high) => `${formatAmount(low)} to ${formatAmount(high)}`;

const getOrCreateCollector = async (phoneNumber, language) => {
  let collector = await Collector.findOne({ phone: phoneNumber });
  if (!collector) {
    collector = await Collector.create({ name: `Voice Collector ${phoneNumber.slice(-4)}`, phone: phoneNumber, channel: "voice", preferredLanguage: language || "en" });
  } else if (language && collector.preferredLanguage !== language) {
    collector.preferredLanguage = language;
    await collector.save();
  }
  return collector;
};

// Prefers a recycler whose service area mentions the caller's PIN code or its
// district prefix, then falls back to the highest-rated match.
const findRecyclerForCall = async (category, pincode) => {
  const candidates = await Recycler.find({ authorized: true, materialsAccepted: recyclerGroupFor(category) }).sort({ rating: -1 }).limit(20);
  if (!candidates.length) return null;
  if (pincode) {
    const exact = candidates.find((r) => (r.serviceArea || []).some((area) => String(area).includes(pincode)) || String(r.address || "").includes(pincode));
    if (exact) return exact;
    const nearby = candidates.find((r) => (r.serviceArea || []).some((area) => String(area).startsWith(pincode.slice(0, 3))));
    if (nearby) return nearby;
  }
  return candidates[0];
};

const resetToMainMenu = (session) => {
  session.state = "main_menu";
  session.intent = null;
  session.pendingMaterial = null;
  session.pendingPincode = null;
  session.pendingWeight = null;
  session.pendingEstimate = null;
  session.pendingRecycler = null;
};

const saveSession = async (session) => {
  session.lastMessageAt = new Date();
  await session.save();
};

// --- TwiML builders -------------------------------------------------------

const say = (twiml, lang, text) => twiml.say({ language: sayLanguageFor(lang) }, text);

// Speaks a prompt and waits for keys, or keys and speech. If nothing arrives
// before the timeout, says goodbye and hangs up rather than leaving dead air.
const gatherTwiml = (lang, seq, promptText, { numDigits = 1, finishOnKey = "", timeout = 8, speech = false } = {}) => {
  const twiml = new VoiceResponse();
  const options = { input: speech ? "dtmf speech" : "dtmf", numDigits, finishOnKey, action: `${GATHER_ACTION}?seq=${seq}`, method: "POST", timeout };
  if (speech) Object.assign(options, { language: sayLanguageFor(lang), speechTimeout: "auto", hints: SPEECH_HINTS });
  say(twiml.gather(options), lang, promptText);
  say(twiml, lang, PROMPTS.goodbye[lang]);
  twiml.hangup();
  return twiml.toString();
};

const hangupWith = (lang, text) => {
  const twiml = new VoiceResponse();
  say(twiml, lang, text);
  twiml.hangup();
  return twiml.toString();
};

const welcomeTwiml = (seq) => {
  const twiml = new VoiceResponse();
  const gather = twiml.gather({ input: "dtmf", numDigits: 1, finishOnKey: "", action: `${GATHER_ACTION}?seq=${seq}`, method: "POST", timeout: 10 });
  for (const segment of WELCOME_SEGMENTS) say(gather, segment.lang, segment.text);
  say(twiml, "en", PROMPTS.goodbye.en);
  twiml.hangup();
  return twiml.toString();
};

// --- Entry points ----------------------------------------------------------

// First request of a call: language is not known yet, so the welcome is said
// in both languages and the caller picks one with a key.
export const buildIncomingTwiml = async ({ from, callSid }) => {
  const phoneNumber = normalizePhone(from);
  await VoiceSession.findOneAndUpdate(
    { phoneNumber },
    { phoneNumber, callSid, state: "awaiting_language", language: null, intent: null, pendingMaterial: null, pendingPincode: null, pendingWeight: null, pendingEstimate: null, pendingRecycler: null, needsCallback: false, gatherSeq: 1, lastMessageAt: new Date() },
    { upsert: true }
  );
  return welcomeTwiml(1);
};

// Every key press or spoken phrase after the welcome arrives here.
export const buildGatherTwiml = async ({ from, callSid, digits = "", speechResult = "", confidence, seq }) => {
  const phoneNumber = normalizePhone(from);
  const session = (await VoiceSession.findOne({ phoneNumber })) || (await VoiceSession.create({ phoneNumber, callSid, state: "awaiting_language" }));
  if (callSid) session.callSid = callSid;
  const lang = session.language || "en";
  const digit = String(digits || "").trim();
  const spoken = String(speechResult || "").trim();

  // This request answers prompt `seq`; the next prompt gets a fresh number.
  const turnId = Number(seq) || Number(session.gatherSeq) || 0;
  session.gatherSeq = Math.max(Number(session.gatherSeq) || 0, turnId) + 1;
  const next = session.gatherSeq;
  const keys = (prompt, options = {}) => gatherTwiml(lang, next, prompt, options);
  const talk = (prompt, options = {}) => gatherTwiml(lang, next, prompt, { ...options, speech: true });
  const mainMenu = (prefix = "") => talk(`${prefix ? `${prefix} ` : ""}${PROMPTS.mainMenu[lang]}`);
  const materialMenu = (askText) => talk(`${askText} ${PROMPTS.materialMenu[lang]}`);

  // One engine turn. The call SID scopes conversation context to this call.
  const engineTurn = async (text) => {
    const collector = await getOrCreateCollector(phoneNumber, lang);
    const result = await handleConversationTurn({
      collectorId: collector._id,
      text,
      requestId: `${callSid || phoneNumber}:${turnId}`.slice(0, 100),
      language: lang,
      channel: "telephone",
      sessionKey: String(callSid || "primary").slice(0, 80)
    });
    resetToMainMenu(session);
    session.state = "speech_turn";
    if (result.intent === "CREATE_LOT" && result.status === "completed") session.lastLotReference = result.data?.reference || null;
    await saveSession(session);
    const reply = toSpeech(lang === "en" ? result.reply : formatAssistantResult(result, lang), lang);
    const followUp = result.status === "confirmation_required" ? PROMPTS.confirmByKey[lang] : PROMPTS.speechFollowUp[lang];
    return talk(`${reply} ${followUp}`);
  };

  if (session.state === "awaiting_language") {
    const chosen = languageForDigit(digit);
    if (!chosen) {
      await saveSession(session);
      return welcomeTwiml(next);
    }
    session.language = chosen;
    session.state = "main_menu";
    await saveSession(session);
    await getOrCreateCollector(phoneNumber, chosen);
    return gatherTwiml(chosen, next, PROMPTS.mainMenu[chosen], { speech: true });
  }

  // Speech from any menu goes to the conversation engine.
  if (spoken && !digit) {
    const score = Number(confidence);
    if (Number.isFinite(score) && score > 0 && score < MIN_SPEECH_CONFIDENCE) {
      await saveSession(session);
      return talk(PROMPTS.speechUnclear[lang]);
    }
    return engineTurn(spoken.slice(0, 500));
  }

  // Universal "back to main menu".
  if (digit === "0") {
    resetToMainMenu(session);
    await saveSession(session);
    return mainMenu();
  }

  // After a spoken turn, 1 and 2 answer a pending confirmation.
  if (session.state === "speech_turn") {
    if (digit === "1") return engineTurn("haan, confirm karo");
    if (digit === "2") return engineTurn("cancel");
    resetToMainMenu(session);
    await saveSession(session);
    return mainMenu();
  }

  if (session.state === "main_menu") {
    const choice = { "1": ["awaiting_material_price", "price", PROMPTS.askMaterialForPrice], "2": ["awaiting_material_recycler", "recycler", PROMPTS.askMaterialForRecycler], "3": ["awaiting_material_safety", "safety", PROMPTS.askMaterialForSafety], "4": ["awaiting_material_sale", "sale", PROMPTS.askMaterialForSale] }[digit];
    if (choice) {
      [session.state, session.intent] = choice;
      await saveSession(session);
      return materialMenu(choice[2][lang]);
    }
    if (digit === "9") {
      session.needsCallback = true;
      await saveSession(session);
      return hangupWith(lang, PROMPTS.callbackRequested[lang]);
    }
    await saveSession(session);
    return mainMenu(PROMPTS.invalidDigit[lang]);
  }

  if (["awaiting_material_price", "awaiting_material_recycler", "awaiting_material_safety", "awaiting_material_sale"].includes(session.state)) {
    const material = materialForDigit(digit);
    if (!material) {
      await saveSession(session);
      return materialMenu(PROMPTS.invalidDigit[lang]);
    }
    session.pendingMaterial = { name: material.label[lang], category: material.category, description: `${material.label.en} selected via voice IVR.`, condition: "unknown" };

    if (session.intent === "price") {
      const price = await latestPrice(material.category);
      resetToMainMenu(session);
      await saveSession(session);
      if (!price) return mainMenu(PROMPTS.invalidDigit[lang]);
      const range = rangeText(price.marketRangeMin ?? price.buyingPrice, price.marketRangeMax ?? price.quotedPrice);
      return mainMenu(priceLine(lang, material.label[lang], range));
    }
    if (session.intent === "safety") {
      resetToMainMenu(session);
      await saveSession(session);
      return mainMenu(safetyLine(lang, material.label[lang]));
    }
    session.state = "awaiting_pincode";
    await saveSession(session);
    return keys(PROMPTS.askPincode[lang], { numDigits: 6, finishOnKey: "#", timeout: 20 });
  }

  if (session.state === "awaiting_pincode") {
    if (!/^\d{6}$/.test(digit)) {
      await saveSession(session);
      return keys(PROMPTS.invalidPincode[lang], { numDigits: 6, finishOnKey: "#", timeout: 20 });
    }
    session.pendingPincode = digit;
    session.state = "confirming_pincode";
    await saveSession(session);
    return keys(confirmPincodeLine(lang, spellOutCode(digit)));
  }

  if (session.state === "confirming_pincode") {
    if (digit === "2") {
      session.state = "awaiting_pincode";
      session.pendingPincode = null;
      await saveSession(session);
      return keys(PROMPTS.askPincode[lang], { numDigits: 6, finishOnKey: "#", timeout: 20 });
    }
    if (digit !== "1") {
      await saveSession(session);
      return keys(`${PROMPTS.invalidDigit[lang]} ${confirmPincodeLine(lang, spellOutCode(session.pendingPincode))}`);
    }
    if (session.intent === "recycler") {
      const recycler = await findRecyclerForCall(session.pendingMaterial.category, session.pendingPincode);
      resetToMainMenu(session);
      await saveSession(session);
      if (!recycler) return mainMenu(noRecyclerLine[lang]);
      const ratingText = typeof recycler.rating === "number" ? recycler.rating.toFixed(1) : "4.5";
      return mainMenu(recyclerLine(lang, recycler.name, ratingText, recycler.address || ""));
    }
    session.state = "awaiting_weight";
    await saveSession(session);
    return keys(PROMPTS.askWeight[lang], { numDigits: 4, finishOnKey: "#", timeout: 20 });
  }

  if (session.state === "awaiting_weight") {
    const weight = Number(digit);
    if (!weight || weight <= 0 || weight > 5000) {
      await saveSession(session);
      return keys(PROMPTS.invalidWeight[lang], { numDigits: 4, finishOnKey: "#", timeout: 20 });
    }
    // Hand the keyed-in sale to the engine: it reads back the lot, waits for
    // explicit confirmation, then opens the 15-minute auction.
    const collector = await getOrCreateCollector(phoneNumber, lang);
    await primeConversationSlots({
      collectorId: collector._id,
      channel: "telephone",
      sessionKey: String(callSid || "primary").slice(0, 80),
      language: lang,
      slots: { material: session.pendingMaterial.category, quantityKg: weight, pincode: session.pendingPincode, lotId: null }
    });
    return engineTurn("sell");
  }

  // Unknown or retired state (e.g. a session from before this version).
  resetToMainMenu(session);
  await saveSession(session);
  return mainMenu();
};
