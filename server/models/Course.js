import mongoose from "mongoose";

const courseSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  code: { type: String, required: true, trim: true, uppercase: true, maxlength: 24, unique: true },
  subject: { type: String, trim: true, maxlength: 80, default: "" },
  description: { type: String, trim: true, maxlength: 4000, default: "" },
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  coordinator: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  students: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  term: { type: String, trim: true, maxlength: 60, default: "" },
  academicYear: { type: String, trim: true, maxlength: 40, default: "" },
  department: { type: String, trim: true, maxlength: 120, default: "" },
  batchOrSection: { type: String, trim: true, maxlength: 80, default: "" },
  weeklyPeriodsCount: { type: Number, min: 0, max: 100, default: 0 },
  status: { type: String, enum: ["draft", "published", "archived"], default: "draft" },
  // Fixed 180-day course access period, calculated when the course is created.
  expiresAt: { type: Date, default: () => new Date(Date.now() + 180 * 24 * 60 * 60 * 1000), index: true },
  allowSelfEnrollment: { type: Boolean, default: false },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

courseSchema.index({ teacher: 1, status: 1 });
courseSchema.index({ students: 1, status: 1 });

export default mongoose.model("Course", courseSchema);
