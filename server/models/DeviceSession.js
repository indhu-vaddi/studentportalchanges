import mongoose from "mongoose";
const deviceSessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  deviceId: { type: String, required: true },
  deviceLabel: { type: String, default: "Unknown device" },
  lastSeenAt: { type: Date, default: Date.now },
  active: { type: Boolean, default: true },
}, { timestamps: true });
deviceSessionSchema.index({ user: 1, deviceId: 1 }, { unique: true });
export default mongoose.models.DeviceSession || mongoose.model("DeviceSession", deviceSessionSchema);
