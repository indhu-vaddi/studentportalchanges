import mongoose from "mongoose";

const assignmentSchema = new mongoose.Schema({
  course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, required: true, trim: true, maxlength: 12000 },
  dueAt: { type: Date, required: true },
  points: { type: Number, min: 0, max: 10000, default: 100 },
  status: { type: String, enum: ["draft", "published"], default: "published" },
  gradingStatus: { type: String, enum: ["draft", "published"], default: "draft" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

assignmentSchema.index({ course: 1, dueAt: 1 });

export default mongoose.model("Assignment", assignmentSchema);
