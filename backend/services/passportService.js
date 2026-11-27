import crypto from "node:crypto";
import { jwtSecret } from "../config/runtime.js";

export const passportFor = (lot, collector = null, recycler = null) => {
  const payload = {
    version: "kabadi-passport-v1",
    reference: lot.handoverReference,
    lotId: lot._id.toString(),
    collectorId: lot.collector?._id?.toString() || lot.collector?.toString(),
    collectorName: collector?.name,
    recyclerId: lot.matchedRecycler?._id?.toString() || lot.matchedRecycler?.toString(),
    recyclerName: recycler?.name,
    materialSummary: lot.materials.map((material) => ({ name: material.name, category: material.category, weightKg: material.weightKg })),
    totalWeight: lot.totalWeight,
    estimatedValue: lot.estimatedValue,
    criticalMineralBounty: lot.criticalMineralBounty,
    collectionGps: { lat: lot.gpsLat, lng: lot.gpsLng },
    createdAt: lot.createdAt,
    issuedAt: lot.createdAt
  };
  const signature = crypto.createHmac("sha256", jwtSecret).update(JSON.stringify(payload)).digest("hex");
  return { payload, signature };
};
