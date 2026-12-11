import mongoose from "mongoose";
const teacherAttendanceSchema = new mongoose.Schema({
  teacher: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  attendanceDate: { type: Date, required: true },
  status: { type: String, enum: ["present", "absent", "late", "leave"], required: true },
  note: { type: String, trim: true, maxlength: 500, default: "" },
  markedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });
teacherAttendanceSchema.index({ teacher: 1, attendanceDate: 1 }, { unique: true });
export default mongoose.models.TeacherAttendance || mongoose.model("TeacherAttendance", teacherAttendanceSchema);
