import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema({
  amount: { type: Number, required: true, min: 0.01 },
  currency: { type: String, required: true, enum: ["INR", "USD", "EUR", "GBP"], uppercase: true, trim: true, default: "INR" },
  status: { type: String, enum: ["paid", "pending", "refunded"], required: true, default: "pending", index: true },
  paymentMethod: { type: String, enum: ["cash", "bank_transfer", "card", "upi", "online", "other"], default: "other" },
  paidByStudentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  referenceId: { type: String, trim: true, maxlength: 160, default: "" },
  description: { type: String, trim: true, maxlength: 300, default: "" },
  paidAt: { type: Date, default: null },
  refundedAt: { type: Date, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

paymentSchema.index({ status: 1, paidAt: 1 });
export default mongoose.model("Payment", paymentSchema);
