import mongoose from "mongoose";

const attendanceSchema = new mongoose.Schema({
  course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  sessionDate: { type: Date, required: true },
  sessionType: { type: String, enum: ["lecture", "lab", "tutorial"], default: "lecture" },
  attendanceLockedAt: { type: Date, default: null },
  status: { type: String, enum: ["present", "absent", "late", "excused"], required: true },
  note: { type: String, trim: true, maxlength: 1000, default: "" },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

attendanceSchema.index({ course: 1, sessionDate: 1, student: 1 }, { unique: true });

export default mongoose.model("Attendance", attendanceSchema);
