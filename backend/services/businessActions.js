import crypto from "node:crypto";
import Collector from "../models/Collector.js";
import Lot from "../models/Lot.js";
import Price from "../models/Price.js";
import Recycler from "../models/Recycler.js";
import Transaction from "../models/Transaction.js";
import { acceptBid, openAuction, placeBid } from "./auctionService.js";
import { passportFor } from "./passportService.js";
import { demoMode } from "../config/runtime.js";

export const materialGroup = (category = "") => {
  const value = category.toLowerCase();
  if (["pcb", "lcd", "crt", "e_waste"].includes(value)) return "e_waste";
  if (["batteries", "motors"].includes(value)) return "hazardous";
  if (["copper", "cables", "aluminum", "brass", "steel", "metal"].includes(value)) return "metal";
  return value;
};

export const latestPrice = (category) => Price.findOne({ materialCategory: category, source: demoMode ? /simulated demonstration/i : { $not: /simulated demonstration/i } }).sort({ priceDate: -1 });

export const findMatchingRecyclers = async ({ category, pickup = false, weight = 0 }) => {
  const candidates = await Recycler.find({ authorized: true, materialsAccepted: materialGroup(category) }).sort({ rating: -1 });
  return candidates.filter((r) => !pickup || (r.pickupAvailable && weight >= r.minPickupWeightKg));
};

export const createCollectorLot = async ({ collector, category, quantityKg, price, requestId, location }) => {
  if (!collector?._id || !Number.isFinite(quantityKg) || quantityKg <= 0 || quantityKg > 500) throw new Error("Invalid collector or quantity");
  if (!price || !Number.isFinite(price.marketRangeMin) || !Number.isFinite(price.marketRangeMax)) throw new Error("Price data unavailable");
  const estimate = Math.round(((price.marketRangeMin + price.marketRangeMax) / 2) * quantityKg);
  const reference = `VOICE-${crypto.randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;
  const lot = await Lot.findOneAndUpdate(
    { collector: collector._id, clientRequestId: requestId },
    { $setOnInsert: { collector: collector._id, clientRequestId: requestId, materials: [{ name: category === "copper" ? "Copper wire" : category, category, weightKg: quantityKg, pricePerKg: estimate / quantityKg, marketRangeMin: price.marketRangeMin, marketRangeMax: price.marketRangeMax }], totalWeight: quantityKg, estimatedValue: estimate, handoverReference: reference, status: "created", demoData: demoMode, collectionLocation: location || collector.operatingLocation || "Location not specified", gpsLat: collector.locationLat, gpsLng: collector.locationLng } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  if (!lot.handoverSignature) {
    const { signature } = passportFor(lot, collector);
    lot.handoverSignature = signature;
    await lot.save();
  }
  await openAuction(lot._id.toString(), collector._id.toString());
  if (demoMode && !lot.auction?.bids?.length) {
    const recyclers = (await findMatchingRecyclers({ category, pickup: true, weight: quantityKg })).slice(0, 2);
    const base = Math.max(1, Math.round(price.marketRangeMin * quantityKg));
    for (const [index, recycler] of recyclers.entries()) {
      await placeBid(lot._id.toString(), recycler._id.toString(), base + 150 + index * 150);
    }
  }
  return Lot.findById(lot._id);
};

export const acceptAuctionOffer = async (lotId, collectorId, recyclerId) => {
  const recycler = await Recycler.findOne({ _id: recyclerId, authorized: true });
  if (!recycler) throw new Error("That recycler is not eligible for this lot");
  let lot = await Lot.findById(lotId);
  if (!lot || lot.collector.toString() !== collectorId) throw new Error("Lot not found for this collector");
  const alreadyAwarded = lot.auction?.status === "awarded" && lot.auction.winner?.recycler?.toString() === recyclerId;
  const result = alreadyAwarded ? { lot, amount: lot.auction.winner.amount } : await acceptBid(lotId, collectorId, recyclerId);
  lot = result.lot;
  lot.matchedRecycler = recycler._id;
  lot.status = "matched";
  const collector = await Collector.findById(lot.collector).select("name");
  const { signature } = passportFor(lot, collector, recycler);
  lot.handoverSignature = signature;
  await lot.save();
  await Transaction.findOneAndUpdate(
    { lot: lot._id },
    { $setOnInsert: { lot: lot._id, collector: lot.collector, recycler: recycler._id, quotedPrice: result.amount, status: "matched", handoverReference: lot.handoverReference, materialCategory: lot.materials[0]?.category, collectionLocation: lot.collectionLocation, collectionGps: { lat: lot.gpsLat, lng: lot.gpsLng }, signature } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  return { lot, recycler, amount: result.amount };
};
