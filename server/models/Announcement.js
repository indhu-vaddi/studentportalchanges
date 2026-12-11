import mongoose from "mongoose";

const announcementSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 160 },
  body: { type: String, required: true, trim: true, maxlength: 12000 },
  course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", default: null },
  audience: [{ type: String, enum: ["superadmin", "admin", "teacher", "coordinator", "student"] }],
  published: { type: Boolean, default: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

announcementSchema.index({ published: 1, audience: 1, createdAt: -1 });

export default mongoose.model("Announcement", announcementSchema);
