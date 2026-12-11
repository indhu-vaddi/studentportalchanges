import mongoose from "mongoose";

const courseMaterialSchema = new mongoose.Schema({
  course: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true, index: true },
  originalName: { type: String, required: true, maxlength: 180 },
  storedName: { type: String, required: true, unique: true },
  size: { type: Number, required: true, min: 1 },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true });

export default mongoose.model("CourseMaterial", courseMaterialSchema);
