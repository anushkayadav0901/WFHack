// Turns identification results (online Gemini or the offline model) into the
// state the scan screen shows. Kept free of browser APIs so it can be tested.
import { materialCatalog } from "../data/materialCatalog.js";

// The offline model has no "not scrap" class, so it always names its closest
// label. Only a clear, well-separated top prediction is used; anything else is
// treated as "not sure" rather than forced into a category.
export const OFFLINE_MIN_CONFIDENCE = 75;
export const OFFLINE_MIN_MARGIN = 15;

export const PERSON_MESSAGE = "The uploaded image contains a person rather than a scrap item. Please upload an image of a recyclable or scrap material.";

export const assessOfflinePredictions = (predictions = []) => {
  const [top, second] = predictions;
  if (!top) return { confident: false, top: null, margin: 0 };
  const margin = top.confidence - (second?.confidence || 0);
  return { confident: top.confidence >= OFFLINE_MIN_CONFIDENCE && margin >= OFFLINE_MIN_MARGIN, top, margin };
};

export const offlineUncertainMessage = (online) => online
  ? "The offline model is not sure what this is. Tap Identify online for a closer look, or choose the category yourself."
  : "The offline model is not sure what this is. Connect to the internet and tap Identify online, or choose the category yourself.";

const slug = (value) => String(value).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "item";

// A material the price list does not have (wood, glass, rubber, ...). It keeps
// the AI's name as its category so lots record what the item really is.
export const customMaterial = (name, details = {}) => ({
  id: `custom_${slug(name)}`,
  label: name,
  name,
  group: "AI detected",
  category: "custom",
  dbCategory: name,
  custom: true,
  pricePerKg: 0,
  marketRangeMin: 0,
  marketRangeMax: 0,
  unit: "kg",
  source: "AI-detected category without a reference rate",
  shortDescription: details.detectedObject ? `${details.detectedObject} identified by online AI.` : "Identified by online AI.",
  safetyWarning: "Sort materials cleanly and avoid unsafe burning or dismantling."
});

const percent = (value) => Math.round(Math.min(1, Math.max(0, Number(value) || 0)) * 100);

// kind: "invalid" (not scrap), "matched" (a price-list item), "custom" (real
// scrap outside the list) or "unavailable" (online AI could not answer).
export const interpretIdentification = (result, catalog = materialCatalog) => {
  if (!result || result.source !== "gemini") {
    return { kind: "unavailable", message: result?.message || "Online identification is not available right now. Choose the category yourself." };
  }
  const valid = result.validScrapImage === true || (result.validScrapImage === undefined && result.validImage === true);
  if (!valid) {
    return { kind: "invalid", imageType: result.imageType || "other_object", message: result.message || "This does not look like a recyclable or scrap material. Please upload an image of a recyclable or scrap material." };
  }
  const details = {
    detectedObject: result.detectedObject || result.detectedItem || null,
    detectedMaterial: result.detectedMaterial || null,
    materials: Array.isArray(result.materials) ? result.materials : [],
    condition: result.condition || "unknown"
  };
  const base = { confidence: percent(result.confidence), uncertain: Boolean(result.uncertain), message: result.message || "", details };
  const match = catalog.find((item) => item.id === (result.matchingCatalogId || result.category));
  if (match) return { ...base, kind: "matched", material: match, label: match.label };
  const name = result.customCategory || result.recommendedCategory || (details.detectedMaterial ? `${details.detectedMaterial} Scrap` : null);
  if (!name) return { ...base, kind: "custom", uncertain: true, material: customMaterial("Unidentified material", details), label: "custom:Unidentified material" };
  return { ...base, kind: "custom", material: customMaterial(name, details), label: `custom:${name}` };
};
