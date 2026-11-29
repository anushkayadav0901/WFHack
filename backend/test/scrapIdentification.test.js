import test from "node:test";
import assert from "node:assert/strict";
import { normalizeIdentification, invalidImageMessage, MATERIAL_CATEGORIES } from "../services/geminiService.js";

// These cover how the app interprets Gemini's structured answer. They do not
// call Gemini: the inputs are the kind of JSON the model returns.
const scrap = (fields) => normalizeIdentification({ imageType: "scrap_item", validScrapImage: true, confidence: 0.9, uncertain: false, reasoning: "visible", ...fields });

test("photos that are not scrap are rejected with a specific reason and no category", () => {
  for (const [imageType, pattern] of [["person", /contains a person/], ["animal", /animal/], ["food", /food/], ["scenery", /scene/], ["document_or_screen", /document or a screen/], ["blurry_or_unclear", /blurry/]]) {
    const result = normalizeIdentification({ imageType, validScrapImage: false, confidence: 0.95, matchingCatalogId: "generator_scrap", customCategory: "Generator Scrap" });
    assert.equal(result.validScrapImage, false, imageType);
    assert.equal(result.invalidImage, true, imageType);
    assert.equal(result.matchingCatalogId, null, `${imageType}: a proposed category is dropped`);
    assert.equal(result.customCategory, null, imageType);
    assert.match(result.message, pattern, imageType);
  }
  assert.equal(invalidImageMessage("person"), "The uploaded image contains a person rather than a scrap item. Please upload an image of a recyclable or scrap material.");
});

test("a model that says 'valid' while describing a person is still rejected", () => {
  const result = normalizeIdentification({ imageType: "person", validScrapImage: true, matchingCatalogId: "generator_scrap", confidence: 0.7 });
  assert.equal(result.validScrapImage, false);
  assert.equal(result.matchingCatalogId, null);
});

test("an unrelated clear object names what it is", () => {
  const result = normalizeIdentification({ imageType: "other_object", validScrapImage: false, detectedObject: "a soft toy", confidence: 0.9 });
  assert.match(result.message, /shows a soft toy, which does not look like a recyclable or scrap material/);
});

test("items in the catalogue are matched to their existing category", () => {
  const cases = [
    [{ detectedObject: "dented aluminium container", detectedMaterial: "Aluminium", matchingCatalogId: "aluminium_scrap" }, "aluminium_scrap"],
    [{ detectedObject: "rusty iron rod", detectedMaterial: "Iron", matchingCatalogId: "iron_scrap" }, "iron_scrap"],
    [{ detectedObject: "bundle of copper wire", detectedMaterial: "Copper", matchingCatalogId: "copper_wire_scrap" }, "copper_wire_scrap"],
    [{ detectedObject: "plastic chair", detectedMaterial: "Polypropylene", matchingCatalogId: "hard_plastic" }, "hard_plastic"],
    [{ detectedObject: "cardboard box", detectedMaterial: "Cardboard", matchingCatalogId: "cardboard" }, "cardboard"],
    [{ detectedObject: "damaged microwave", detectedMaterial: "Mixed metal and plastic", matchingCatalogId: "microwave_oven" }, "microwave_oven"]
  ];
  for (const [fields, id] of cases) {
    const result = scrap(fields);
    assert.equal(result.validScrapImage, true, fields.detectedObject);
    assert.equal(result.matchingCatalogId, id, fields.detectedObject);
    assert.equal(result.category, id, "kept for older callers");
    assert.equal(result.customCategory, null);
    assert.match(result.message, /matches the "/);
  }
});

test("items outside the catalogue become a custom category instead of a wrong match", () => {
  const bed = scrap({ detectedObject: "broken wooden bed", detectedMaterial: "Wood", recommendedCategory: "Wood / Furniture Scrap", customCategory: "Wood / Furniture Scrap" });
  assert.equal(bed.matchingCatalogId, null);
  assert.equal(bed.customCategory, "Wood / Furniture Scrap");
  assert.match(bed.message, /custom category: Wood \/ Furniture Scrap/);

  const invented = scrap({ detectedObject: "glass bottle", detectedMaterial: "Glass", matchingCatalogId: "glass_scrap", recommendedCategory: "Glass Scrap" });
  assert.equal(invented.matchingCatalogId, null, "an ID that is not in the catalogue is never accepted");
  assert.equal(invented.customCategory, "Glass Scrap");

  const unnamed = scrap({ detectedObject: "rubber tyre", detectedMaterial: "rubber" });
  assert.equal(unnamed.customCategory, "Rubber Scrap", "a category name is derived when the model gives none");
});

test("low confidence or an uncertain answer asks the user to confirm", () => {
  const unsure = scrap({ detectedObject: "painted metal sheet", detectedMaterial: "Steel or aluminium", matchingCatalogId: "mixed_metal", confidence: 0.45 });
  assert.equal(unsure.uncertain, true);
  assert.match(unsure.message, /please confirm or correct it/);
  assert.equal(scrap({ matchingCatalogId: "mixed_metal", uncertain: true }).uncertain, true);
  assert.equal(scrap({ matchingCatalogId: "mixed_metal" }).uncertain, false);
});

test("mixed-material items keep their composition", () => {
  const fan = scrap({ detectedObject: "table fan", detectedMaterial: "Mixed", materials: [{ name: "Plastic", share: 55 }, { name: "Copper", share: 25 }, { name: "Steel", share: 20 }, { name: "Rubber", share: 2 }, { name: "Glass", share: 1 }], matchingCatalogId: "copper_fan" });
  assert.equal(fan.materials.length, 4, "at most four materials");
  assert.deepEqual(fan.materials[0], { name: "Plastic", share: 55 });
});

test("malformed answers are handled safely", () => {
  assert.equal(normalizeIdentification(null), null);
  const odd = normalizeIdentification({ imageType: "something_new", validScrapImage: true, confidence: 7, matchingCatalogId: "iron_scrap" });
  assert.equal(odd.imageType, "scrap_item");
  assert.equal(odd.confidence, 1, "confidence is clamped");
  assert.ok(MATERIAL_CATEGORIES.includes("generator_scrap"), "the catalogue itself is unchanged");
});
