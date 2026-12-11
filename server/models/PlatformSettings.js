import mongoose from "mongoose";

const platformSettingsSchema = new mongoose.Schema({
  key: { type: String, default: "platform", unique: true },
  maintenanceMode: { type: Boolean, default: false },
  featureFlags: {
    assignments: { type: Boolean, default: true },
    calendar: { type: Boolean, default: true },
    attendance: { type: Boolean, default: true },
    payments: { type: Boolean, default: true },
    announcements: { type: Boolean, default: true },
    communications: { type: Boolean, default: true },
  },
  activePlanTier: { type: String, trim: true, maxlength: 80, default: "Campus" },
  billingCycle: { type: String, enum: ["monthly", "quarterly", "yearly", "one_time"], default: "yearly" },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
}, { timestamps: true });

export default mongoose.model("PlatformSettings", platformSettingsSchema);
