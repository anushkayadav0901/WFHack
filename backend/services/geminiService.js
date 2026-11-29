// Optional Gemini Vision fallback for material classification.
// Falls back gracefully when GEMINI_API_KEY is not set.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

// Resolve the backend .env from this file, rather than from whichever folder
// was used to start Node (for example, `node backend/server.js` from the repo
// root). This must happen before the configuration constants below are read.
dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.env") });
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
// Gemini 2.5 Flash is no longer available to new projects. Allow an override
// for future migrations while using Google's lower-latency Flash Lite model.
// It supports image input and is sufficient for the seven material groups.
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=`;

// Public Kabadiwala-style material catalogue used by manual and online AI
// selection. Gemini may propose one of these IDs only when an item truly belongs
// to it; any other scrap item is returned as a custom category, and photos that
// are not scrap carry no category at all.
export const MATERIAL_CATEGORIES = [
  "newspaper", "books", "cardboard", "magazine", "hard_plastic", "soft_plastic_film", "iron_scrap", "stainless_steel", "copper_scrap", "aluminium_scrap", "brass_scrap", "nickel_scrap", "electrical_panel", "oil_tin_empty", "almirah_iron_steel", "mixed_metal", "copper_wire_scrap", "ac_copper_2t_window", "ac_copper_15t_window", "ac_copper_1t_window", "ac_aluminium_2t_window", "ac_aluminium_15t_window", "ac_aluminium_1t_window", "split_ac_1t_copper", "split_ac_15t_copper", "split_ac_2t_copper", "split_ac_1t_aluminium", "split_ac_15t_aluminium", "split_ac_2t_aluminium", "inverter_ac_1t_copper", "inverter_ac_15t_copper", "inverter_ac_2t_copper", "refrigerator_single_door", "refrigerator_double_door", "washing_machine_single_drum", "washing_machine_semi_auto", "washing_machine_front_load", "washing_machine_top_load", "dishwasher", "microwave_oven", "geyser_steel_iron", "geyser_copper", "copper_fan", "electric_motor_copper", "copper_inverter", "black_battery_lead", "white_battery_inverter", "generator_scrap", "air_cooler_aluminium", "air_cooler_copper", "lithium_battery", "lithium_car_bike_battery", "inverter_with_battery", "treadmill", "ev_charging_station", "laptop_screen", "desktop_cpu", "crt_monitor", "lcd_led_monitor", "crt_television", "printer_scan", "laser_printer", "ups_e_waste", "mixed_e_waste", "car_scrap_full", "scooter_scrap", "bike_motorcycle_scrap", "bicycle_scrap", "electric_bike", "electric_car", "smartphone_scrap", "basic_mobile_phone", "tablet_scrap", "old_cooking_oil", "hard_drive_scrap", "transformer_scrap", "solar_scrap", "server_scrap", "speaker_scrap"
];

const mimeFor = (filePath) => {
  const ext = path.extname(filePath).toLowerCase();
  return { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif", ".ogg": "audio/ogg", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".mp4": "audio/mp4" }[ext] || "image/jpeg";
};

export const isGeminiConfigured = () => Boolean(GEMINI_API_KEY);

// What a photo can show. Anything other than "scrap_item" is rejected.
export const IMAGE_TYPES = ["scrap_item", "person", "animal", "food", "scenery", "document_or_screen", "blurry_or_unclear", "other_object"];
const CONDITIONS = ["good", "fair", "poor", "damaged", "hazardous", "unknown"];
const CONFIDENCE_FLOOR = 0.6;

const IDENTIFICATION_SCHEMA = {
  type: "OBJECT",
  properties: {
    imageType: { type: "STRING", enum: IMAGE_TYPES },
    validScrapImage: { type: "BOOLEAN" },
    detectedObject: { type: "STRING", nullable: true },
    detectedMaterial: { type: "STRING", nullable: true },
    materials: { type: "ARRAY", items: { type: "OBJECT", properties: { name: { type: "STRING" }, share: { type: "NUMBER" } }, required: ["name", "share"] } },
    recommendedCategory: { type: "STRING", nullable: true },
    matchingCatalogId: { type: "STRING", nullable: true },
    customCategory: { type: "STRING", nullable: true },
    condition: { type: "STRING", enum: CONDITIONS },
    confidence: { type: "NUMBER" },
    uncertain: { type: "BOOLEAN" },
    reasoning: { type: "STRING" }
  },
  required: ["imageType", "validScrapImage", "confidence", "uncertain", "reasoning"]
};

const IDENTIFICATION_PROMPT = `You identify items for an Indian kabadiwala (scrap dealer) platform. Look at the photo and answer in the JSON schema.

1. imageType: what the photo mainly shows.
   - scrap_item: any physical object or material a kabadiwala could buy by material or weight: metal, plastic, paper or cardboard, wood or furniture, glass, rubber, textile, batteries, appliances, electronics, vehicles, cables, machinery. Broken, old or intact items all count.
     Devices are scrap_item as physical objects, intact or not and switched on or off: laptops, phones, monitors, TVs, batteries, chargers, appliances. Furniture is scrap_item by its material, intact or broken: beds, chairs, tables, cupboards.
   - person (a human, selfie, face or body), animal, food, scenery (landscape, building exterior, whole room, sky), document_or_screen (a paper document, ID card, receipt, or a screenshot; only when the content is the subject, never for a device itself), blurry_or_unclear (cannot tell what it is), other_object (only a clear object with no material resale value, such as a live plant).
   When unsure between scrap_item and other_object, choose scrap_item and set uncertain true.
   If a person is the main subject, imageType is "person" even if scrap is visible behind them.
2. validScrapImage is true only when imageType is scrap_item.
3. For a scrap_item, identify it independently. Do not limit yourself to the catalogue below:
   detectedObject (short, for example "broken wooden bed"), detectedMaterial (main material, for example "Aluminium", "Hardwood", "ABS plastic"), materials (up to 4 materials with approximate share 0 to 100), recommendedCategory (a plain scrap category name such as "Aluminium Scrap", "Wood / Furniture Scrap", "Plastic Scrap", "Paper / Cardboard Scrap", "Electronic Waste").
4. matchingCatalogId: set one ID from this catalogue ONLY when the item genuinely belongs to that entry. Otherwise null. Never pick a loosely related ID just because a value is required. A wooden bed, a glass bottle or a rubber tyre has no entry, so use null.
   Catalogue IDs: __CATALOGUE__
   For a plain aluminium object use aluminium_scrap, plain iron or steel use iron_scrap, plain copper wire use copper_wire_scrap, a mix of metals use mixed_metal, cardboard boxes use cardboard, hard plastic items such as chairs, buckets and crates use hard_plastic, a damaged electronic appliance of unclear type use mixed_e_waste.
5. customCategory: when matchingCatalogId is null for a scrap_item, give the category name to show (same style as recommendedCategory).
6. confidence from 0 to 1 for your identification. Set uncertain true when the photo is ambiguous, the object is partly hidden, or the material is hard to tell (for example painted or coated). Be honest: a low confidence is better than a wrong answer.
7. reasoning: one short sentence of visual evidence.
8. detectedObject: always describe the main subject in a few words, even when it is not scrap (for example "a person", "a dog").
For anything that is not a scrap_item, leave detectedMaterial, recommendedCategory, matchingCatalogId and customCategory null.`;

const toTitleCase = (value) => value.replace(/\b([a-z])([a-z]*)/g, (_, first, rest) => `${first.toUpperCase()}${rest}`);
const clean = (value, max = 80) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
const labelForCatalogId = (id) => toTitleCase(id.replace(/_/g, " "));

const INVALID_MESSAGES = {
  person: "The uploaded image contains a person rather than a scrap item. Please upload an image of a recyclable or scrap material.",
  animal: "The uploaded image shows an animal rather than a scrap item. Please upload an image of a recyclable or scrap material.",
  food: "The uploaded image shows food rather than a scrap item. Please upload an image of a recyclable or scrap material.",
  scenery: "The uploaded image shows a scene rather than a single scrap item. Please move closer and photograph the scrap material itself.",
  document_or_screen: "The uploaded image shows a document or a screen rather than a scrap item. Please upload an image of a recyclable or scrap material.",
  blurry_or_unclear: "The image is too blurry or unclear to identify. Please retake the photo closer to the item and in good light.",
  other_object: "This does not look like a recyclable or scrap material. Please upload an image of a recyclable or scrap material."
};

export const invalidImageMessage = (imageType, detectedObject = "") => {
  if (imageType === "other_object" && detectedObject) {
    return `The uploaded image shows ${detectedObject}, which does not look like a recyclable or scrap material. Please upload an image of a recyclable or scrap material.`;
  }
  return INVALID_MESSAGES[imageType] || INVALID_MESSAGES.other_object;
};

// Turns the model's JSON into a result the app can trust. The model may only
// propose a catalogue ID; anything else becomes a custom category, and an image
// that is not a scrap item never carries a category.
export const normalizeIdentification = (raw) => {
  if (!raw || typeof raw !== "object") return null;
  const claimedValid = raw.validScrapImage === true;
  const imageType = IMAGE_TYPES.includes(raw.imageType) ? raw.imageType : (claimedValid ? "scrap_item" : "other_object");
  const validScrapImage = claimedValid && imageType === "scrap_item";
  const detectedObject = clean(raw.detectedObject, 60) || null;
  const confidence = Math.min(1, Math.max(0, Number(raw.confidence) || 0));
  const reasoning = clean(raw.reasoning, 240);
  const base = { imageType, validScrapImage, validImage: validScrapImage, invalidImage: !validScrapImage, detectedObject, detectedItem: detectedObject, confidence, reasoning };

  if (!validScrapImage) {
    return { ...base, imageType: imageType === "scrap_item" ? "other_object" : imageType, detectedMaterial: null, materials: [], recommendedCategory: null, matchingCatalogId: null, category: null, customCategory: null, condition: "unknown", uncertain: false, message: invalidImageMessage(imageType === "scrap_item" ? "other_object" : imageType, detectedObject || "") };
  }

  const detectedMaterial = clean(raw.detectedMaterial, 60) || null;
  const materials = (Array.isArray(raw.materials) ? raw.materials : [])
    .map((item) => ({ name: clean(item?.name, 40), share: Math.min(100, Math.max(0, Math.round(Number(item?.share) || 0))) }))
    .filter((item) => item.name).slice(0, 4);
  const matchingCatalogId = MATERIAL_CATEGORIES.includes(raw.matchingCatalogId) ? raw.matchingCatalogId : null;
  const named = clean(raw.customCategory, 60) || clean(raw.recommendedCategory, 60) || (detectedMaterial ? `${toTitleCase(detectedMaterial)} Scrap` : "") || (detectedObject ? `${toTitleCase(detectedObject)} Scrap` : "");
  const customCategory = matchingCatalogId ? null : (named || null);
  const recommendedCategory = clean(raw.recommendedCategory, 60) || (matchingCatalogId ? labelForCatalogId(matchingCatalogId) : customCategory);
  const uncertain = raw.uncertain === true || confidence < CONFIDENCE_FLOOR || (!matchingCatalogId && !customCategory);
  const condition = CONDITIONS.includes(raw.condition) ? raw.condition : "unknown";

  const what = [detectedObject, detectedMaterial && !(detectedObject || "").toLowerCase().includes(detectedMaterial.toLowerCase()) ? `(${detectedMaterial})` : ""].filter(Boolean).join(" ") || "this item";
  const where = matchingCatalogId
    ? `It matches the "${labelForCatalogId(matchingCatalogId)}" category.`
    : customCategory ? `It is not in the standard price list, so it is shown as a custom category: ${customCategory}.` : "I could not name a category for it.";
  const message = `Identified ${what}. ${where}${uncertain ? " I am not fully sure, so please confirm or correct it." : ""}`;

  return { ...base, detectedMaterial, materials, recommendedCategory, matchingCatalogId, category: matchingCatalogId, customCategory, condition, uncertain, message };
};

const requestOnce = async (body) => {
  const response = await fetch(`${GEMINI_URL}${GEMINI_API_KEY}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    const error = new Error(`Gemini API request failed (${response.status})${detail ? `: ${detail.slice(0, 300)}` : ""}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
};

// Gemini occasionally answers "busy" (429/5xx) or drops a connection; one
// short retry turns most of those into a normal result.
const isTransient = (error) => !error.status || error.status === 429 || error.status >= 500;
const requestIdentification = async (body) => {
  try {
    return await requestOnce(body);
  } catch (error) {
    if (!isTransient(error)) throw error;
    console.warn("[gemini] identification retry after:", error.status || error.name, String(error.message).slice(0, 160));
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return requestOnce(body);
  }
};

export const classifyImage = async (filePath) => {
  if (!GEMINI_API_KEY) return null;
  const imageData = fs.readFileSync(filePath).toString("base64");
  const contents = [{ parts: [{ text: IDENTIFICATION_PROMPT.replace("__CATALOGUE__", MATERIAL_CATEGORIES.join(", ")) }, { inline_data: { mime_type: mimeFor(filePath), data: imageData } }] }];
  const generationConfig = { temperature: 0, maxOutputTokens: 900, responseMimeType: "application/json" };
  let result;
  try {
    result = await requestIdentification({ contents, generationConfig: { ...generationConfig, responseSchema: IDENTIFICATION_SCHEMA } });
  } catch (error) {
    // If the schema itself is rejected, retry once with the prompt alone.
    if (error.status !== 400) throw error;
    result = await requestIdentification({ contents, generationConfig });
  }
  const text = result.candidates?.[0]?.content?.parts?.[0]?.text || "";
  try {
    const match = text.match(/\{[\s\S]*\}/);
    return match ? normalizeIdentification(JSON.parse(match[0])) : null;
  } catch { return null; }
};

export const estimatePrice = async (filePath, weight, category, condition) => {
  if (!GEMINI_API_KEY) return null;
  const imageData = fs.readFileSync(filePath).toString("base64");
  const response = await fetch(`${GEMINI_URL}${GEMINI_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{
        parts: [
          { text: `You are a scrap pricing expert for Indian markets. Given this ${category} scrap image (${weight} kg, condition: ${condition}), estimate a fair price range in INR. Consider current Indian scrap market rates. Respond in JSON: {"estMin":number,"estMax":number,"reasoning":"..."}` },
          { inline_data: { mime_type: mimeFor(filePath), data: imageData } }
        ]
      }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 512 }
    })
  });
  if (!response.ok) return null;
  const result = await response.json();
  const text = result.candidates?.[0]?.content?.parts?.[0]?.text || "";
  try {
    const match = text.match(/\{[\s\S]*\}/);
    return match ? JSON.parse(match[0]) : null;
  } catch { return null; }
};

export const transcribeAudio = async (filePath) => {
  if (!GEMINI_API_KEY) return null;
  const imageData = fs.readFileSync(filePath).toString("base64");
  const response = await fetch(`${GEMINI_URL}${GEMINI_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: "Transcribe this WhatsApp voice note exactly. Return JSON only: {\"transcript\":\"...\"}." }, { inline_data: { mime_type: mimeFor(filePath), data: imageData } }] }],
      generationConfig: { temperature: 0, maxOutputTokens: 256 }
    })
  });
  if (!response.ok) return null;
  const result = await response.json();
  const text = result.candidates?.[0]?.content?.parts?.[0]?.text || "";
  try {
    const match = text.match(/\{[\s\S]*\}/);
    return match ? JSON.parse(match[0]) : { transcript: text.trim() };
  } catch { return { transcript: text.trim() }; }
};

export const compareHandoverImages = async (originalPath, handoverPath, category) => {
  if (!GEMINI_API_KEY) return null;
  const parts = [
    { text: `You are a scrap verification expert. Compare these two images of ${category || "scrap"} material. The first is the original listing photo, the second is the handover verification photo. Determine if they show the same material. Respond in JSON: {"isMatch":boolean,"matchScore":0-100,"verificationStatus":"verified|warning|mismatch","reasoning":"..."}` }
  ];
  if (originalPath && fs.existsSync(originalPath)) {
    parts.push({ inline_data: { mime_type: mimeFor(originalPath), data: fs.readFileSync(originalPath).toString("base64") } });
  }
  if (handoverPath && fs.existsSync(handoverPath)) {
    parts.push({ inline_data: { mime_type: mimeFor(handoverPath), data: fs.readFileSync(handoverPath).toString("base64") } });
  }
  if (parts.length < 3) return null;
  const response = await fetch(`${GEMINI_URL}${GEMINI_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0.1, maxOutputTokens: 512 } })
  });
  if (!response.ok) return null;
  const result = await response.json();
  const text = result.candidates?.[0]?.content?.parts?.[0]?.text || "";
  try {
    const match = text.match(/\{[\s\S]*\}/);
    return match ? JSON.parse(match[0]) : null;
  } catch { return null; }
};
