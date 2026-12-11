import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema({
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  actorRole: { type: String, required: true },
  action: { type: String, required: true, trim: true, maxlength: 120, index: true },
  targetEntity: { type: String, required: true, trim: true, maxlength: 120 },
  targetId: { type: String, default: "" },
  beforeValue: { type: mongoose.Schema.Types.Mixed, default: null },
  afterValue: { type: mongoose.Schema.Types.Mixed, default: null },
}, { timestamps: true });

auditLogSchema.index({ createdAt: -1 });
export default mongoose.model("AuditLog", auditLogSchema);
