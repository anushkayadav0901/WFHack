import mongoose from "mongoose";

const conversationSessionSchema = new mongoose.Schema({
  collector: { type: mongoose.Schema.Types.ObjectId, ref: "Collector", required: true },
  channel: { type: String, enum: ["web", "whatsapp", "telephone"], required: true },
  sessionKey: { type: String, required: true },
  language: { type: String, enum: ["hi", "mr", "en"], default: "hi" },
  slots: { type: mongoose.Schema.Types.Mixed, default: {} },
  awaitingIntent: { type: String, default: null },
  pendingAction: { type: mongoose.Schema.Types.Mixed, default: null },
  history: { type: [mongoose.Schema.Types.Mixed], default: [] },
  processedTurns: { type: [mongoose.Schema.Types.Mixed], default: [] }
}, { timestamps: true });

conversationSessionSchema.index({ collector: 1, channel: 1, sessionKey: 1 }, { unique: true });
export default mongoose.model("ConversationSession", conversationSessionSchema);
