import test from "node:test";
import assert from "node:assert/strict";
import { assessOfflinePredictions, customMaterial, interpretIdentification, offlineUncertainMessage } from "../src/services/identification.js";

const gemini = (fields) => ({ source: "gemini", confidence: 0.9, uncertain: false, ...fields });

test("a person photo is rejected with its reason and selects no category", () => {
  const view = interpretIdentification(gemini({ validScrapImage: false, imageType: "person", matchingCatalogId: null, message: "The uploaded image contains a person rather than a scrap item. Please upload an image of a recyclable or scrap material." }));
  assert.equal(view.kind, "invalid");
  assert.equal(view.material, undefined, "nothing is selected");
  assert.match(view.message, /contains a person/);
});

test("a catalogue match selects the existing price-list item", () => {
  const view = interpretIdentification(gemini({ validScrapImage: true, matchingCatalogId: "aluminium_scrap", detectedObject: "aluminium container", detectedMaterial: "Aluminium" }));
  assert.equal(view.kind, "matched");
  assert.equal(view.material.id, "aluminium_scrap");
  assert.equal(view.label, "Aluminium Scrap");
  assert.equal(view.confidence, 90);
});

test("scrap outside the price list becomes a custom category, not a wrong match", () => {
  const view = interpretIdentification(gemini({ validScrapImage: true, matchingCatalogId: null, customCategory: "Wood / Furniture Scrap", detectedObject: "broken wooden bed", detectedMaterial: "Wood" }));
  assert.equal(view.kind, "custom");
  assert.equal(view.material.name, "Wood / Furniture Scrap");
  assert.equal(view.material.custom, true);
  assert.equal(view.material.dbCategory, "Wood / Furniture Scrap", "lots record the real category");
  assert.equal(view.material.pricePerKg, 0, "no invented price");
  assert.equal(view.label, "custom:Wood / Furniture Scrap");
});

test("uncertain answers are flagged for confirmation", () => {
  assert.equal(interpretIdentification(gemini({ validScrapImage: true, matchingCatalogId: "mixed_metal", uncertain: true, confidence: 0.4 })).uncertain, true);
  assert.equal(interpretIdentification(gemini({ validScrapImage: true, matchingCatalogId: null, customCategory: null })).uncertain, true);
});

test("online AI being unavailable is reported, not treated as a result", () => {
  assert.equal(interpretIdentification({ source: "none", message: "No AI classification backend configured." }).kind, "unavailable");
  assert.equal(interpretIdentification(null).kind, "unavailable");
});

test("the offline model only counts a clear, well-separated top prediction", () => {
  assert.equal(assessOfflinePredictions([{ label: "Copper Scrap", confidence: 88 }, { label: "Cables", confidence: 6 }]).confident, true);
  assert.equal(assessOfflinePredictions([{ label: "Generator", confidence: 70 }, { label: "Air Cooler", confidence: 20 }]).confident, false, "below 75%");
  assert.equal(assessOfflinePredictions([{ label: "Generator", confidence: 80 }, { label: "Electric Motor", confidence: 70 }]).confident, false, "too close to the runner-up");
  assert.equal(assessOfflinePredictions([]).confident, false);
  assert.match(offlineUncertainMessage(true), /Tap Identify online/);
  assert.match(offlineUncertainMessage(false), /Connect to the internet/);
});

test("custom material ids are stable and safe", () => {
  assert.equal(customMaterial("Wood / Furniture Scrap").id, "custom_wood_furniture_scrap");
  assert.equal(customMaterial("!!!").id, "custom_item");
});
