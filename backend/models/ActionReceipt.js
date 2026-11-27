import mongoose from "mongoose";

const actionReceiptSchema = new mongoose.Schema({
  collector: { type: mongoose.Schema.Types.ObjectId, ref: "Collector", required: true },
  actionId: { type: String, required: true },
  kind: { type: String, enum: ["CREATE_LOT", "ACCEPT_BID"], required: true },
  status: { type: String, enum: ["pending", "processing", "completed", "failed"], default: "pending" },
  result: { type: mongoose.Schema.Types.Mixed, default: null },
  expiresAt: { type: Date, required: true }
}, { timestamps: true });

actionReceiptSchema.index({ collector: 1, actionId: 1 }, { unique: true });
actionReceiptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });
export default mongoose.model("ActionReceipt", actionReceiptSchema);
