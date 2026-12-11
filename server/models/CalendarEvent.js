import mongoose from "mongoose";

const calendarEventSchema = new mongoose.Schema({
  course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", default: null, index: true },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, trim: true, maxlength: 4000, default: "" },
  startsAt: { type: Date, required: true, index: true },
  endsAt: { type: Date, required: true },
  kind: { type: String, enum: ["class", "exam", "meeting", "event"], default: "class" },
  location: { type: String, trim: true, maxlength: 200, default: "" },
  roomNumber: { type: String, trim: true, maxlength: 40, default: "" },
  substituteTeacherId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  rescheduleReason: { type: String, trim: true, maxlength: 1000, default: "" },
  scheduleVersion: { type: Number, min: 1, default: 1 },
  lastSchedulePushAt: { type: Date, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

export default mongoose.model("CalendarEvent", calendarEventSchema);
