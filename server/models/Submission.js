import mongoose from "mongoose";

const submissionSchema = new mongoose.Schema({
  assignment: { type: mongoose.Schema.Types.ObjectId, ref: "Assignment", required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  content: { type: String, required: true, trim: true, maxlength: 20000 },
  submittedAt: { type: Date, default: Date.now },
  grade: { type: Number, min: 0, default: null },
  feedback: { type: String, trim: true, maxlength: 8000, default: "" },
  gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  gradedAt: { type: Date, default: null },
}, { timestamps: true });

submissionSchema.index({ assignment: 1, student: 1 }, { unique: true });

export default mongoose.model("Submission", submissionSchema);
