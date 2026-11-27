import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import Collector from "./models/Collector.js";
import Lot from "./models/Lot.js";
import Price from "./models/Price.js";
import Recycler from "./models/Recycler.js";
import Transaction from "./models/Transaction.js";
import { demoMode, mongoUri } from "./config/runtime.js";

const recyclers = [
  ["Delhi E-Waste Recovery Centre", "Amit Sharma", "delhi.ewaste@example.com", "Plot 18, Okhla Industrial Area, New Delhi", 28.5355, 77.2730, ["e_waste", "metal", "hazardous"], { copper: 735, PCB: 210, batteries: 112 }, true, "110020"],
  ["Gurugram Green Metals", "Neha Verma", "gurugram.green@example.com", "Udyog Vihar Phase IV, Gurugram", 28.4938, 77.0880, ["metal", "plastic"], { copper: 740, aluminum: 190, brass: 435, steel: 32 }, true, "122015"],
  ["Noida Circular Recyclers", "Rohit Singh", "noida.circular@example.com", "Sector 63, Noida", 28.6289, 77.3826, ["e_waste", "plastic", "metal"], { PCB: 215, LCD: 55, mixed_plastic: 22 }, false, "201301"],
  ["Faridabad Battery Solutions", "Pooja Mehta", "faridabad.battery@example.com", "Sector 24, Faridabad", 28.3852, 77.3150, ["hazardous", "e_waste"], { batteries: 118, PCB: 195 }, true, "121005"],
  ["Ghaziabad Scrap Works", "Imran Khan", "ghaziabad.scrap@example.com", "Sahibabad Industrial Area, Ghaziabad", 28.6767, 77.3740, ["metal", "plastic"], { copper: 725, aluminum: 185, steel: 30 }, true, "201005"],
  ["Rohini Responsible Recycling", "Sanjay Kapoor", "rohini.recycle@example.com", "Sector 11, Rohini, Delhi", 28.7242, 77.1025, ["e_waste", "hazardous"], { PCB: 205, batteries: 105, LCD: 50 }, false, "110085"],
  ["Dwarka Metal Mart", "Kavita Yadav", "dwarka.metal@example.com", "Sector 7, Dwarka, New Delhi", 28.5921, 77.0460, ["metal", "plastic"], { brass: 445, aluminum: 195, mixed_plastic: 20 }, true, "110075"],
  ["Greater Noida Eco Hub", "Manish Gupta", "gnoida.eco@example.com", "Surajpur Industrial Area, Greater Noida", 28.4744, 77.5030, ["e_waste", "metal", "plastic"], { PCB: 220, copper: 750, mixed_plastic: 25 }, true, "201306"],
  ["Narela Steel & Plastics", "Deepak Bansal", "narela.scrap@example.com", "Narela Industrial Area, Delhi", 28.8500, 77.0950, ["metal", "plastic"], { steel: 35, aluminum: 175, mixed_plastic: 18 }, true, "110040"],
  ["South Delhi Resource Recovery", "Anjali Rao", "southdelhi.rr@example.com", "Kalkaji Industrial Area, New Delhi", 28.5412, 77.2600, ["e_waste", "hazardous", "metal"], { PCB: 200, batteries: 110, copper: 730 }, true, "110019"]
];
const rates = [
  ["copper", 680, 750], ["PCB", 180, 220], ["PCB_Grade_B", 60, 100], ["batteries", 80, 120], ["LCD", 40, 60],
  ["mixed_plastic", 15, 25], ["aluminum", 170, 200], ["brass", 400, 450], ["steel", 25, 35], ["motors", 35, 55], ["cables", 130, 170], ["CRT", 3, 8], ["e_waste", 40, 80]
];

const run = async () => {
  if (!demoMode) throw new Error("Demo seeding requires DEMO_MODE=true");
  await mongoose.connect(mongoUri);
  const passwordHash = await bcrypt.hash("Recycler@123", 12);
  const collectorHash = await bcrypt.hash("demo1234", 12);
  const eprMap = [
    { eprPartners: ["samsung", "lg", "xiaomi"], proNetwork: "Karo Sambhav" },
    { eprPartners: [], proNetwork: null },
    { eprPartners: ["apple", "dell", "hp"], proNetwork: "Ecoreco" },
    { eprPartners: ["samsung", "xiaomi", "boat"], proNetwork: "Karo Sambhav" },
    { eprPartners: [], proNetwork: null },
    { eprPartners: ["hp", "dell", "apple"], proNetwork: "E-Waste Recyclers India" },
    { eprPartners: [], proNetwork: null },
    { eprPartners: ["samsung", "lg", "voltas", "xiaomi"], proNetwork: "Karo Sambhav" },
    { eprPartners: [], proNetwork: null },
    { eprPartners: ["apple", "samsung", "boat", "hp"], proNetwork: "Ecoreco" }
  ];
  const demoRecyclers = await Promise.all(recyclers.map(async ([name, ownerName, email, address, locationLat, locationLng, materialsAccepted, offeredRates, pickupAvailable, pincode], index) => Recycler.findOneAndUpdate(
    { email },
    { $setOnInsert: { name, ownerName, email, address, locationLat, locationLng, materialsAccepted, offeredRates, pickupAvailable, contact: `+91 98${String(10000000 + index).slice(-8)}`, authorized: true, criticalMineralCertified: [0, 2, 7].includes(index), criticalMineralsCertified: [0, 2, 7].includes(index) ? ["lithium", "cobalt", "neodymium", "tantalum", "gallium", "indium"] : [], criticalMineralCertificationAuthority: [0, 2, 7].includes(index) ? "Demonstration only" : undefined, cpcbRegistrationNumber: `DEMO-CPCB-${1040 + index}`, cpcbAuthorizationValidUntil: new Date("2028-12-31"), authorizationSource: "Simulated recycler profile — authorization not verified", serviceArea: [pincode, "Delhi NCR", address.split(",").at(-1)?.trim()].filter(Boolean), openHours: "09:00 AM - 07:00 PM", minPickupWeightKg: pickupAvailable ? 1 : 0, rating: 4.4 + (index % 5) / 10, reviewsCount: 26 + index * 9, eprPartners: eprMap[index].eprPartners, proNetwork: eprMap[index].proNetwork, passwordHash } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  )));
  const collector = await Collector.findOneAndUpdate(
    { phone: "9999888877" },
    { $setOnInsert: { name: "Demo Collector", phone: "9999888877", channel: "app", preferredLanguage: "hi", locationLat: 28.6139, locationLng: 77.2090, passwordHash: collectorHash } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  const priceRows = [];
  for (const [materialCategory, low, high] of rates) {
    for (let day = 29; day >= 0; day -= 1) {
      const midpoint = (low + high) / 2;
      const variation = ((day * 7 + materialCategory.length) % 9) - 4;
      priceRows.push({ materialCategory, location: "Delhi NCR", demoDay: day, priceDate: new Date(Date.now() - day * 86400000), buyingPrice: Math.max(low, midpoint + variation - 3), quotedPrice: Math.min(high, midpoint + variation), marketRangeMin: low, marketRangeMax: high, unit: "kg", source: "Simulated demonstration price — not a live market quote", confidence: "low" });
    }
  }
  // A stable key makes startup repeatable without deleting historical records.
  for (let index = 0; index < priceRows.length; index += 1) {
    const row = priceRows[index];
    await Price.updateOne(
      { materialCategory: row.materialCategory, location: row.location, source: row.source, demoDay: row.demoDay },
      { $setOnInsert: row },
      { upsert: true }
    );
  }

  // Preserve previous auctions and their bids. Make a fresh scenario only when
  // no live demonstration auction remains within its real 15-minute window.
  const activeDemoAuction = await Lot.exists({ collector: collector._id, demoData: true, status: "created", "auction.status": "open", "auction.closesAt": { $gt: new Date() } });
  if (!activeDemoAuction) {
    const now = new Date();
    await Lot.create({ collector: collector._id, materials: [{ name: "Copper wire", category: "copper", weightKg: 5, pricePerKg: 715, marketRangeMin: 680, marketRangeMax: 750 }], totalWeight: 5, estimatedValue: 3575, handoverReference: `DEMO-AUCTION-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, status: "created", demoData: true, collectionLocation: "Delhi NCR", gpsLat: 28.6139, gpsLng: 77.2090, auction: { status: "open", openedAt: now, closesAt: new Date(now.getTime() + 15 * 60_000), reservePrice: 3400, bestAmount: 3825, bids: [
      { recycler: demoRecyclers[0]._id, amount: 3675, createdAt: now, isDemo: true },
      { recycler: demoRecyclers[1]._id, amount: 3825, createdAt: now, isDemo: true }
    ] } });
  }

  for (const [reference, status, paymentStatus, amount, daysAgo] of [
    ["DEMO-PAID-COPPER", "completed", "paid", 1410, 1],
    ["DEMO-PENDING-BATTERY", "handover", "pending", 480, 0]
  ]) {
    const isPaid = paymentStatus === "paid";
    const category = isPaid ? "copper" : "batteries";
    const weight = isPaid ? 2 : 4;
    const lot = await Lot.findOneAndUpdate(
      { handoverReference: reference },
      { $setOnInsert: { collector: collector._id, matchedRecycler: demoRecyclers[0]._id, materials: [{ name: isPaid ? "Copper scrap" : "Battery scrap", category, weightKg: weight, pricePerKg: amount / weight }], totalWeight: weight, estimatedValue: amount, handoverReference: reference, status, demoData: true, collectionLocation: "Delhi NCR", recyclerConfirmedAt: isPaid ? new Date(Date.now() - daysAgo * 86400000) : null } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    await Transaction.updateOne(
      { handoverReference: reference },
      { $setOnInsert: { lot: lot._id, collector: collector._id, recycler: demoRecyclers[0]._id, quotedPrice: amount, finalPrice: isPaid ? amount : undefined, finalWeight: isPaid ? weight : undefined, handoverReference: reference, paymentMethod: isPaid ? "cash" : "pending", paymentStatus, status, materialCategory: category, completedAt: isPaid ? new Date(Date.now() - daysAgo * 86400000) : undefined } },
      { upsert: true }
    );
  }
  console.log("Demo seed ready: collector, 10 simulated recyclers, price history, auction and ledger records");
  await mongoose.disconnect();
};
run().catch((error) => { console.error(error); mongoose.disconnect(); process.exit(1); });
