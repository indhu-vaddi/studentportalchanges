import mongoose from "mongoose";
const issueSchema = new mongoose.Schema({
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  reporterRole: { type: String, enum: ["student", "teacher"], required: true },
  subject: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  category: { type: String, enum: ["technical", "academic", "complaint", "other"], default: "other" },
  status: { type: String, enum: ["open", "in_progress", "resolved"], default: "open" },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
}, { timestamps: true });
issueSchema.path("status").default("open");
export default mongoose.models.Issue || mongoose.model("Issue", issueSchema);
