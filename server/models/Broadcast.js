import mongoose from "mongoose";

const broadcastSchema = new mongoose.Schema({
  subject: { type: String, required: true, trim: true, maxlength: 160 },
  body: { type: String, required: true, trim: true, maxlength: 5000 },
  audience: { type: String, enum: ["all", "students", "teachers", "coordinators", "admins", "staff"], required: true },
  status: { type: String, enum: ["sending", "sent", "partial", "failed"], default: "sending", index: true },
  recipientCount: { type: Number, min: 0, default: 0 },
  acceptedCount: { type: Number, min: 0, default: 0 },
  rejectedCount: { type: Number, min: 0, default: 0 },
  roleCounts: { type: mongoose.Schema.Types.Mixed, default: {} },
  sentBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  sentAt: { type: Date, default: null },
}, { timestamps: true });

broadcastSchema.index({ createdAt: -1 });
export default mongoose.model("Broadcast", broadcastSchema);
