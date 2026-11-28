import crypto from "node:crypto";
import ActionReceipt from "../models/ActionReceipt.js";
import Collector from "../models/Collector.js";
import ConversationSession from "../models/ConversationSession.js";
import Lot from "../models/Lot.js";
import Recycler from "../models/Recycler.js";
import Transaction from "../models/Transaction.js";
import { auctionState } from "./auctionService.js";
import { acceptAuctionOffer, createCollectorLot, findMatchingRecyclers, latestPrice } from "./businessActions.js";
import { parseVoiceIntent, isCancellation, isConfirmation } from "./voiceIntent.js";
import { parseWithCloud } from "./voiceNlu.js";
import { demoMode } from "../config/runtime.js";

const CONFIRM_MS = 2 * 60_000;

// A phone call is identified only by caller ID, which can be spoofed. Calls may
// read public information and open a lot in the caller's own name, but cannot
// accept a bid or hear account earnings/payments.
const RESTRICTED_INTENTS = {
  telephone: new Set(["ACCEPT_BID", "CHECK_EARNINGS", "CHECK_PAYMENT"])
};
const WHATSAPP_LINK_REQUIRED = new Set(["CREATE_LOT", "VIEW_BIDS", "ACCEPT_BID", "CHECK_EARNINGS", "CHECK_PAYMENT"]);
const MATERIAL_LABELS = { mixed_plastic: "plastic", e_waste: "e-waste", cables: "cable", batteries: "battery", motors: "motor" };
const materialLabel = (material) => MATERIAL_LABELS[material] || material;
const capitalize = (text) => (/^[a-z]/.test(text) ? text[0].toUpperCase() + text.slice(1) : text);
const money = (value) => `₹${Math.round(value).toLocaleString("en-IN")}`;
const recordedDate = (value, language = "en") => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(language === "hi" ? "hi-IN" : language === "mr" ? "mr-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" });
};

const safety = {
  batteries: "Keep batteries dry and separate. Do not puncture, crush or burn them. Isolate damaged cells and contact a trained recycler.",
  CRT: "Do not break a CRT tube. Keep it upright and ask a trained recycler to handle it.",
  cables: "Do not burn cable insulation. Keep wires sorted and use gloves around sharp ends.",
  default: "Wear gloves, avoid burning or breaking electronics, and keep hazardous parts away from children."
};

const response = (intent, status, reply, data = {}, cards = []) => ({ intent, status, reply, spokenText: reply, data, cards, demonstration: demoMode });

const recentBids = async (lot) => {
  const bids = [...(lot.auction?.bids || [])].sort((a, b) => b.amount - a.amount || a.createdAt - b.createdAt);
  const recyclers = await Recycler.find({ _id: { $in: bids.map((bid) => bid.recycler) } });
  const byId = new Map(recyclers.map((recycler) => [recycler._id.toString(), recycler]));
  return bids.map((bid, index) => {
    const recycler = byId.get(bid.recycler.toString());
    return { index: index + 1, recyclerId: bid.recycler.toString(), recyclerName: recycler?.name || "Recycler", amount: bid.amount, pickupAvailable: Boolean(recycler?.pickupAvailable), simulated: demoMode || lot.demoData || recycler?.authorizationSource?.includes("Simulated") };
  });
};

const finish = async (session, requestId, userText, result) => {
  session.history = [...(session.history || []), { role: "user", text: userText, at: new Date() }, { role: "assistant", text: result.reply, intent: result.intent, status: result.status, data: result.data, cards: result.cards, demonstration: result.demonstration, at: new Date() }].slice(-24);
  session.processedTurns = [...(session.processedTurns || []), { requestId, result }].slice(-20);
  await session.save();
  return { ...result, sessionKey: session.sessionKey, history: session.history };
};

const executeConfirmation = async (session, collector) => {
  const pending = session.pendingAction;
  if (!pending || new Date(pending.expiresAt) <= new Date()) {
    session.pendingAction = null;
    return response(null, "expired", "That confirmation expired. Please ask me to prepare the action again.");
  }
  const receipt = await ActionReceipt.findOneAndUpdate(
    { collector: collector._id, actionId: pending.actionId, status: "pending", expiresAt: { $gt: new Date() } },
    { $set: { status: "processing" } }, { new: true }
  );
  if (!receipt) {
    const existing = await ActionReceipt.findOne({ collector: collector._id, actionId: pending.actionId });
    if (existing?.status === "completed") {
      session.pendingAction = null;
      return existing.result;
    }
    return response(pending.kind, "processing", "This request is already being processed. Please wait a moment.");
  }
  try {
    let result;
    if (pending.kind === "CREATE_LOT") {
      const price = await latestPrice(pending.category);
      if (!price || price._id.toString() !== pending.priceId) throw new Error("Price changed. Ask for a fresh quote before creating the lot.");
      const lot = await createCollectorLot({ collector, category: pending.category, quantityKg: pending.quantityKg, price, requestId: pending.actionId, location: pending.location });
      session.slots = { ...session.slots, lotId: lot._id.toString(), material: pending.category, quantityKg: pending.quantityKg };
      const bids = await recentBids(lot);
      result = response("CREATE_LOT", "completed", `Lot ${lot.handoverReference} created. Bidding is open for 15 minutes. Ask 'Kaun kitna de raha hai?' to hear offers.`, { lotId: lot._id.toString(), reference: lot.handoverReference, auctionClosesAt: lot.auction.closesAt, bids }, [{ type: "lot", lotId: lot._id.toString(), reference: lot.handoverReference }]);
    } else if (pending.kind === "ACCEPT_BID") {
      const lot = await Lot.findById(pending.lotId);
      const bid = lot?.auction?.bids?.find((item) => item.recycler.toString() === pending.recyclerId);
      if (!lot || lot.collector.toString() !== collector._id.toString() || !bid || bid.amount !== pending.amount) throw new Error("That offer changed. Ask to hear current offers again.");
      const accepted = await acceptAuctionOffer(pending.lotId, collector._id.toString(), pending.recyclerId);
      result = response("ACCEPT_BID", "completed", `Done. ${accepted.recycler.name}'s offer of ${money(accepted.amount)} is accepted. Payment is pending.`, { lotId: accepted.lot._id.toString(), recyclerId: accepted.recycler._id.toString(), amount: accepted.amount, transactionStatus: "matched", paymentStatus: "pending" }, [{ type: "accepted_bid", amount: accepted.amount, recyclerName: accepted.recycler.name }]);
    } else throw new Error("Unsupported action");
    receipt.status = "completed";
    receipt.result = result;
    await receipt.save();
    session.pendingAction = null;
    return result;
  } catch (error) {
    receipt.status = "failed";
    await receipt.save();
    session.pendingAction = null;
    return response(pending.kind, "error", error.message || "That action could not be completed. Please check the current status.");
  }
};

const prepare = async (session, collector, kind, details, reply, cards = []) => {
  const actionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + CONFIRM_MS);
  await ActionReceipt.create({ collector: collector._id, actionId, kind, expiresAt });
  session.pendingAction = { actionId, kind, expiresAt, ...details };
  return response(kind, "confirmation_required", `${reply} Say 'haan, confirm karo' to continue, or 'cancel' to stop.`, { actionId, expiresAt }, cards);
};

export const handleConversationTurn = async ({ collectorId, text, requestId, language = "hi", channel = "web", sessionKey = "primary", identityVerified = false }) => {
  if (!text || text.length > 500 || !requestId || requestId.length > 100) throw new Error("A short command and request ID are required");
  if (!["hi", "mr", "en"].includes(language) || !["web", "whatsapp", "telephone"].includes(channel)) throw new Error("Unsupported language or channel");
  const collector = await Collector.findById(collectorId);
  if (!collector) throw new Error("Collector account not found");
  const session = await ConversationSession.findOneAndUpdate(
    { collector: collector._id, channel, sessionKey },
    { $setOnInsert: { collector: collector._id, channel, sessionKey, language, slots: {} } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  const repeated = session.processedTurns?.find((turn) => turn.requestId === requestId);
  if (repeated) return { ...repeated.result, sessionKey, history: session.history };
  session.language = language;
  const input = text.trim();
  const whatsappNeedsLink = channel === "whatsapp" && collector.channel !== "whatsapp" && !identityVerified;
  if (session.pendingAction) {
    if (whatsappNeedsLink && WHATSAPP_LINK_REQUIRED.has(session.pendingAction.kind)) {
      const pendingKind = session.pendingAction.kind;
      session.pendingAction = null;
      return finish(session, requestId, input, response(pendingKind, "restricted", "For your security, this WhatsApp number is not linked to the existing Kabadi Mitra account. Use the signed-in app for lots, bids, earnings and payments.", { channel: "whatsapp", reason: "account_link_required" }));
    }
    if (new Date(session.pendingAction.expiresAt) <= new Date()) {
      session.pendingAction = null;
      return finish(session, requestId, input, response(null, "expired", "That confirmation expired. Please ask me to prepare the action again."));
    }
    if (isCancellation(input)) {
      session.pendingAction = null;
      return finish(session, requestId, input, response(null, "cancelled", "Okay, no transaction was changed."));
    }
    if (isConfirmation(input)) return finish(session, requestId, input, await executeConfirmation(session, collector));
    return finish(session, requestId, input, response(session.pendingAction.kind, "confirmation_required", "Please confirm the prepared action or say cancel before a new request."));
  }

  let parsed = parseVoiceIntent(input);
  if (!parsed.intent) parsed = (await parseWithCloud(input)) || parsed;
  const intent = parsed.intent || session.awaitingIntent;
  const entities = { ...(parsed.entities || {}) };
  // Answering "How many kilograms?" with a bare "5" (common on WhatsApp and
  // keypads) is accepted only while that exact question is outstanding.
  const lastAsked = session.history?.at(-1)?.data?.missingField;
  if (!parsed.intent && !entities.quantityKg && lastAsked === "quantity" && /^\s*\d{1,5}(?:\.\d+)?\s*$/.test(input)) {
    const value = Number(input);
    if (value > 0 && value <= 10000) entities.quantityKg = value;
  }
  session.slots = { ...session.slots,
    ...(entities.material ? { material: entities.material } : {}),
    ...(entities.quantityKg ? { quantityKg: entities.quantityKg } : {}),
    ...(entities.pincode ? { pincode: entities.pincode } : {})
  };
  const material = entities.material || session.slots.material;
  const quantityKg = entities.quantityKg || session.slots.quantityKg;
  let result;

  if (RESTRICTED_INTENTS[channel]?.has(intent)) {
    result = response(intent, "restricted", "For your security, accepting offers, earnings and payment details are not available on a phone call, because caller ID can be faked. Please use the Kabadi Mitra app or verified WhatsApp.", { channel: "telephone", reason: "caller_identity_unverified" });
  } else if (whatsappNeedsLink && WHATSAPP_LINK_REQUIRED.has(intent)) {
    result = response(intent, "restricted", "For your security, this WhatsApp number is not linked to the existing Kabadi Mitra account. Use the signed-in app for lots, bids, earnings and payments.", { channel: "whatsapp", reason: "account_link_required" });
  } else if (intent === "CHECK_PRICE") {
    if (!material) result = response(intent, "clarification", "Which material should I check? For example, say five kilos of copper wire.", { missingField: "material" });
    else {
      const price = await latestPrice(material);
      if (!price) result = response(intent, "unavailable", `I do not have a recorded price for ${material}.`);
      else {
        const low = Number(price.marketRangeMin ?? price.buyingPrice);
        const high = Number(price.marketRangeMax ?? price.quotedPrice);
        const total = quantityKg ? Math.round(((low + high) / 2) * quantityKg) : null;
        const sourceDate = recordedDate(price.priceDate, language);
        result = response(intent, "answered", `${capitalize(materialLabel(material))} recorded range is ${money(low)} to ${money(high)} per kilo${sourceDate ? `, dated ${sourceDate}` : ""}.${quantityKg ? ` ${quantityKg} kilos is about ${money(total)}.` : ""}`, { material, quantityKg, minPerKg: low, maxPerKg: high, indicativeTotal: total, source: price.source, sourceDate: price.priceDate, simulated: demoMode || /demo|simulat/i.test(price.source) }, [{ type: "price", material, minPerKg: low, maxPerKg: high, indicativeTotal: total, sourceDate: price.priceDate }]);
      }
    }
  } else if (intent === "CREATE_LOT") {
    if (!material) result = response(intent, "clarification", "What material do you want to sell?", { missingField: "material" });
    else if (!quantityKg) result = response(intent, "clarification", `How many kilograms of ${material} do you want to sell?`, { missingField: "quantity", material });
    else if (!collector.locationLat && !session.slots.pincode) result = response(intent, "clarification", "Please tell me your six-digit PIN code for recycler matching.", { missingField: "pincode" });
    else {
      const price = await latestPrice(material);
      if (!price) result = response(intent, "unavailable", `I cannot create this lot because ${material} has no recorded price.`);
      else {
        const estimate = Math.round(((Number(price.marketRangeMin) + Number(price.marketRangeMax)) / 2) * quantityKg);
        result = await prepare(session, collector, intent, { category: material, quantityKg, priceId: price._id.toString(), location: session.slots.pincode || collector.operatingLocation || "Saved collector location" }, `Sell ${quantityKg} kg ${materialLabel(material)}, worth about ${money(estimate)}? Bidding will be open for 15 minutes.`, [{ type: "lot_preview", material, quantityKg, indicativeTotal: estimate, simulated: demoMode }]);
      }
    }
  } else if (intent === "FIND_RECYCLERS") {
    if (!material) result = response(intent, "clarification", "Which material should the recycler accept?", { missingField: "material" });
    else {
      const matches = (await findMatchingRecyclers({ category: material, pickup: Boolean(entities.pickup), weight: quantityKg || 0 })).slice(0, 3);
      result = response(intent, matches.length ? "answered" : "unavailable", matches.length ? `Recyclers for ${materialLabel(material)}: ${matches.map((r, index) => `${index + 1}, ${r.name}${r.pickupAvailable ? ", pickup available" : ""}`).join("; ")}.` : `No matching ${entities.pickup ? "pickup " : ""}recycler is recorded for ${material}.`, { recyclers: matches.map((r) => ({ id: r._id.toString(), name: r.name, pickupAvailable: r.pickupAvailable, authorizationSource: r.authorizationSource })), simulated: demoMode });
    }
  } else if (intent === "VIEW_BIDS" || intent === "ACCEPT_BID") {
    const lot = session.slots.lotId ? await Lot.findById(session.slots.lotId) : await Lot.findOne({ collector: collector._id, "auction.status": "open" }).sort({ createdAt: -1 });
    if (!lot || lot.collector.toString() !== collector._id.toString()) result = response(intent, "clarification", "I cannot find your active auction. Create a lot or choose an auction first.", { missingField: "lot" });
    else {
      session.slots = { ...session.slots, lotId: lot._id.toString() };
      const bids = await recentBids(lot);
      if (intent === "VIEW_BIDS") result = response(intent, bids.length ? "answered" : "waiting", bids.length ? `Offers: ${bids.map((bid) => `${bid.index}, ${bid.recyclerName}, ${money(bid.amount)}, ${bid.pickupAvailable ? "pickup available" : "no pickup"}`).join("; ")}.` : "No bids have been recorded yet.", { lotId: lot._id.toString(), auctionStatus: auctionState(lot), bids }, bids.map((bid) => ({ type: "bid", ...bid })));
      else if (entities.offerIndex == null) result = response(intent, "clarification", "Which offer should I prepare to accept? Say first offer or second offer.", { missingField: "offer" });
      else if (!bids[entities.offerIndex]) result = response(intent, "clarification", "That offer number is not in the current bid list. Ask me to read the offers again.", { missingField: "offer" });
      else if (lot.auction.status === "awarded") result = response(intent, "unavailable", "This auction already has an accepted offer.");
      else {
        const bid = bids[entities.offerIndex];
        result = await prepare(session, collector, intent, { lotId: lot._id.toString(), recyclerId: bid.recyclerId, amount: bid.amount }, `Accept offer ${bid.index} from ${bid.recyclerName} for ${money(bid.amount)}? ${bid.pickupAvailable ? "Pickup is available." : "No pickup."}`, [{ type: "bid", ...bid }]);
      }
    }
  } else if (intent === "CHECK_EARNINGS" || intent === "CHECK_PAYMENT") {
    const transactions = await Transaction.find({ collector: collector._id }).sort({ createdAt: -1 }).limit(100);
    const paid = transactions.filter((tx) => tx.paymentStatus === "paid");
    const pending = transactions.filter((tx) => tx.paymentStatus !== "paid");
    if (intent === "CHECK_EARNINGS") {
      const total = paid.reduce((sum, tx) => sum + Number(tx.finalPrice || 0), 0);
      const today = paid.filter((tx) => tx.completedAt && new Date(tx.completedAt).toDateString() === new Date().toDateString()).reduce((sum, tx) => sum + Number(tx.finalPrice || 0), 0);
      result = response(intent, "answered", `You have earned ${money(total)} in total, ${money(today)} today. ${pending.length} payment${pending.length === 1 ? " is" : "s are"} pending.`, { totalEarnings: total, todayEarnings: today, pendingCount: pending.length, simulated: demoMode });
    } else {
      const latest = transactions[0];
      result = response(intent, latest ? "answered" : "unavailable", latest ? `Payment for ${latest.handoverReference} is ${latest.paymentStatus === "paid" ? "received" : "pending"}.` : "No payment records are available yet.", latest ? { reference: latest.handoverReference, paymentStatus: latest.paymentStatus, transactionStatus: latest.status, simulated: demoMode } : {});
    }
  } else if (intent === "SAFETY_GUIDANCE") {
    result = response(intent, "answered", safety[material] || safety.default, { material: material || null });
  } else {
    result = response(null, "clarification", "I can check prices, create a lot, find recyclers, read bids, accept an offer after confirmation, check earnings or payment, and give safety guidance. What would you like to do?");
  }
  session.awaitingIntent = result.status === "clarification" && intent ? intent : null;
  return finish(session, requestId, input, result);
};

// Channels that identify material outside the text engine (a WhatsApp photo)
// record it as conversation context, so a following "5" or "5 kilo" continues
// the normal lot flow with its confirmation, auction and duplicate protection.
// Keypad menus collect material, weight and PIN code as digits; they are stored
// the same way so the engine's normal lot flow (and its rules) takes over.
export const primeConversationSlots = async ({ collectorId, channel, sessionKey = "primary", language = "hi", slots = {}, awaitingIntent = null, assistantNote = null }) => {
  if (!["web", "whatsapp", "telephone"].includes(channel)) throw new Error("A supported channel is required");
  const session = await ConversationSession.findOneAndUpdate(
    { collector: collectorId, channel, sessionKey },
    { $setOnInsert: { collector: collectorId, channel, sessionKey, language, slots: {} } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  session.slots = { ...session.slots, ...slots };
  session.awaitingIntent = awaitingIntent;
  if (assistantNote) session.history = [...(session.history || []), { role: "assistant", at: new Date(), ...assistantNote }].slice(-24);
  await session.save();
  return session;
};

export const primeMaterialFromPhoto = async ({ collectorId, channel, sessionKey = "primary", language = "hi", material, replyText }) => {
  if (!material) throw new Error("A material is required");
  return primeConversationSlots({
    collectorId, channel, sessionKey, language,
    slots: { material, quantityKg: null, lotId: null },
    awaitingIntent: "CREATE_LOT",
    assistantNote: { text: replyText || "", intent: "CREATE_LOT", status: "clarification", data: { missingField: "quantity", material, source: "photo" } }
  });
};
