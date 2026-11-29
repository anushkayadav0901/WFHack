import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import Collector from "../models/Collector.js";
import WhatsAppSession from "../models/WhatsAppSession.js";
import { latestPrice } from "./businessActions.js";
import { handleConversationTurn, primeMaterialFromPhoto } from "./conversationEngine.js";
import { classifyImage, isGeminiConfigured, transcribeAudio } from "./geminiService.js";
import { isGroqTranscriptionConfigured, transcribeVoiceNote } from "./groqTranscriptionService.js";
import { formatAssistantResult } from "./replyLanguage.js";
import {
  audioTooLongLine,
  audioTranscribeFailedLine,
  audioUnclearLine,
  categoryLabel,
  defaultHelpLine,
  detectLanguageSwitch,
  geminiNotConfiguredLine,
  heardLine,
  invalidPhotoLine,
  languageSwitchedLine,
  materialIdentifiedLine,
  materialNotIdentifiedLine,
  materialUnpricedLine,
  messageTooLongLine,
  priceNotFoundLine,
  priceOnlyLine,
  voiceNotConfiguredLine
} from "./whatsappPrompts.js";

// WhatsApp is a channel adapter over the shared Kabadi Mitra conversation
// engine (the same one behind /api/assistant/turn). Business rules, explicit
// confirmation, 15-minute auctions and duplicate protection all live in the
// engine; this file only handles phone identity, language preference, media
// (voice notes and photos) and turning engine results into chat text.

const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
const uploadsDir = path.resolve("uploads");

export const normalizePhone = (value = "") => {
  const raw = String(value).replace(/^whatsapp:/i, "").trim();
  return raw.startsWith("+") ? `+${raw.slice(1).replace(/\D/g, "")}` : raw.replace(/\D/g, "");
};
const formatMoney = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const isHelp = (lower) => ["help", "menu", "hi", "hello", "मदद", "नमस्ते"].includes(lower);

// Gemini names items from the app's catalogue (or as a custom category); chat
// prices come from the seeded price board, which uses broader groups. Only
// confident mappings are listed, so an item without a price is reported as
// such instead of being priced as something else.
const PRICE_CATEGORIES = new Set(["copper", "PCB", "batteries", "LCD", "CRT", "mixed_plastic", "aluminum", "brass", "steel", "motors", "cables", "e_waste"]);
const CATALOG_TO_PRICE_CATEGORY = {
  copper_scrap: "copper", copper_wire_scrap: "cables", aluminium_scrap: "aluminum", brass_scrap: "brass",
  iron_scrap: "steel", stainless_steel: "steel", almirah_iron_steel: "steel", mixed_metal: "steel", oil_tin_empty: "steel",
  hard_plastic: "mixed_plastic", soft_plastic_film: "mixed_plastic",
  lithium_battery: "batteries", lithium_car_bike_battery: "batteries", black_battery_lead: "batteries", white_battery_inverter: "batteries",
  lcd_led_monitor: "LCD", laptop_screen: "LCD", crt_monitor: "CRT", crt_television: "CRT",
  electric_motor_copper: "motors", copper_fan: "motors", transformer_scrap: "motors",
  mixed_e_waste: "e_waste", desktop_cpu: "e_waste", printer_scan: "e_waste", laser_printer: "e_waste", ups_e_waste: "e_waste", server_scrap: "e_waste", hard_drive_scrap: "e_waste", tablet_scrap: "e_waste", smartphone_scrap: "PCB", basic_mobile_phone: "PCB"
};
const materialFromClassification = (result) => {
  const id = result.matchingCatalogId || result.category || "";
  const category = CATALOG_TO_PRICE_CATEGORY[id] || (PRICE_CATEGORIES.has(id) ? id : null);
  const confidence = Number(result.confidence || 0);
  return {
    name: result.detectedObject || result.detectedItem || result.customCategory || result.recommendedCategory || "this item",
    category,
    custom: result.customCategory || result.recommendedCategory || null,
    uncertain: Boolean(result.uncertain),
    confidence: Math.round(confidence <= 1 ? confidence * 100 : confidence)
  };
};

// ----- default (database / provider backed) dependencies -----

const getSession = async (phoneNumber) => (await WhatsAppSession.findOne({ phoneNumber })) || WhatsAppSession.create({ phoneNumber });
const saveSession = async (session) => { session.lastMessageAt = new Date(); await session.save(); };

const getOrCreateCollector = async (phoneNumber, language) => {
  let collector = await Collector.findOne({ phone: phoneNumber });
  if (!collector) {
    collector = await Collector.create({ name: `WhatsApp Collector ${phoneNumber.slice(-4)}`, phone: phoneNumber, channel: "whatsapp", preferredLanguage: language || "hi" });
  } else if (language && collector.preferredLanguage !== language) {
    collector.preferredLanguage = language;
    await collector.save();
  }
  return collector;
};

const downloadMedia = async (url) => {
  const headers = {};
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    headers.Authorization = `Basic ${Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64")}`;
  }
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`Twilio media download failed with ${response.status}`);
  if (Number(response.headers.get("content-length") || 0) > MAX_MEDIA_BYTES) throw new Error("Media is too large");
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > MAX_MEDIA_BYTES) throw new Error("Media is too large");
  return buffer;
};

// Gemini helpers take a file path; the file is removed immediately afterwards.
const withTempFile = async (buffer, extension, work) => {
  const filePath = path.join(uploadsDir, `whatsapp-${crypto.randomUUID()}${extension}`);
  await fs.mkdir(uploadsDir, { recursive: true });
  await fs.writeFile(filePath, buffer);
  try { return await work(filePath); } finally { await fs.unlink(filePath).catch(() => {}); }
};

// Groq Whisper first (same model as the web recorder), Gemini as fallback.
const transcribe = async ({ buffer, mimetype, language }) => {
  if (isGroqTranscriptionConfigured()) {
    try {
      return (await transcribeVoiceNote({ buffer, mimetype, language })).text;
    } catch (error) {
      if (error?.code === "AUDIO_DURATION_INVALID" || error?.code === "AUDIO_TOO_LONG" || error?.code === "AUDIO_TOO_LARGE") throw error;
      if (!isGeminiConfigured()) throw error;
      console.warn("Groq voice-note transcription failed; trying Gemini:", error?.code || error?.message);
    }
  }
  const result = await withTempFile(buffer, ".ogg", (filePath) => transcribeAudio(filePath));
  return (result?.transcript || result?.text || "").trim();
};

const classifyPhoto = async ({ buffer, mimetype }) =>
  withTempFile(buffer, String(mimetype).includes("png") ? ".png" : ".jpg", (filePath) => classifyImage(filePath));

const priceText = async (lang, category) => {
  const price = await latestPrice(category);
  const label = categoryLabel(lang, category);
  if (!price) return priceNotFoundLine(lang, label);
  const low = price.marketRangeMin ?? price.buyingPrice;
  const high = price.marketRangeMax ?? price.quotedPrice;
  const date = price.priceDate ? new Date(price.priceDate).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" }) : null;
  return priceOnlyLine(lang, label, `${formatMoney(low)}–${formatMoney(high)}/kg`, date);
};

export const defaultDeps = {
  getSession,
  saveSession,
  getOrCreateCollector,
  runTurn: handleConversationTurn,
  primeMaterial: primeMaterialFromPhoto,
  downloadMedia,
  transcribe,
  canTranscribe: () => isGroqTranscriptionConfigured() || isGeminiConfigured(),
  classifyPhoto,
  canClassify: isGeminiConfigured,
  priceText,
  newRequestId: () => crypto.randomUUID()
};

// ----- adapter -----

const engineReply = (result, lang) => (lang === "en" ? result.reply : formatAssistantResult(result, lang)) || result.reply || "";

export const createWhatsAppHandler = (deps = defaultDeps) => async function handle({ from, body = "", mediaUrl, mediaType = "", messageSid, identityVerified = false }) {
  const phoneNumber = normalizePhone(from);
  if (!phoneNumber) throw new Error("A sender phone number is required");
  const session = await deps.getSession(phoneNumber);
  const lang = session.language || "hi";
  let text = String(body || "").trim();

  // Language switching works from anywhere, regardless of conversation state.
  const requestedLanguage = detectLanguageSwitch(text);
  if (requestedLanguage) {
    session.language = requestedLanguage;
    await deps.saveSession(session);
    await deps.getOrCreateCollector(phoneNumber, requestedLanguage);
    return languageSwitchedLine(requestedLanguage);
  }

  const collector = await deps.getOrCreateCollector(phoneNumber, lang);
  await deps.saveSession(session);
  let heard = null;

  if (mediaUrl) {
    const mime = String(mediaType).toLowerCase();
    if (mime.startsWith("audio/")) {
      if (!deps.canTranscribe()) return voiceNotConfiguredLine(lang);
      try {
        text = await deps.transcribe({ buffer: await deps.downloadMedia(mediaUrl), mimetype: mime, language: lang });
      } catch (error) {
        if (["AUDIO_DURATION_INVALID", "AUDIO_TOO_LONG", "AUDIO_TOO_LARGE"].includes(error?.code) || /too large/i.test(error?.message || "")) return audioTooLongLine(lang);
        console.warn("WhatsApp voice note failed:", error?.code || error?.message);
        return audioTranscribeFailedLine(lang);
      }
      if (!text) return audioUnclearLine(lang);
      heard = text;
    } else if (mime.startsWith("image/")) {
      if (!deps.canClassify()) return geminiNotConfiguredLine(lang);
      const result = await deps.classifyPhoto({ buffer: await deps.downloadMedia(mediaUrl), mimetype: mime });
      if (!result) return materialNotIdentifiedLine(lang);
      if (result.invalidImage || result.validImage === false) return invalidPhotoLine(lang, result);
      const material = materialFromClassification(result);
      // A real item with no price-board entry (wood, glass, an unusual appliance)
      // is named honestly; it is never priced as an unrelated material.
      if (!material.category) return materialUnpricedLine(lang, material.name, material.custom);
      const reply = materialIdentifiedLine(lang, material.name, material.confidence, await deps.priceText(lang, material.category), material.uncertain);
      await deps.primeMaterial({ collectorId: collector._id, channel: "whatsapp", language: lang, material: material.category, replyText: reply });
      return reply;
    }
  }

  if (!text || isHelp(text.toLowerCase())) return defaultHelpLine(lang);
  if (text.length > 500) return messageTooLongLine(lang);

  // Twilio's MessageSid makes webhook retries idempotent inside the engine.
  const result = await deps.runTurn({
    collectorId: collector._id,
    text,
    requestId: String(messageSid || deps.newRequestId()).slice(0, 100),
    language: lang,
    channel: "whatsapp",
    sessionKey: "primary",
    // A collector created by this adapter belongs only to the verified
    // WhatsApp sender. Existing app accounts require an explicit trusted
    // association; the authenticated in-app simulator supplies that flag.
    identityVerified: identityVerified || collector.channel === "whatsapp"
  });
  const reply = engineReply(result, lang);
  return heard ? `${heardLine(lang, heard)}\n\n${reply}` : reply;
};

export const processWhatsAppMessage = createWhatsAppHandler(defaultDeps);
export const whatsappPhone = normalizePhone;
