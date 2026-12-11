import mongoose from "mongoose";
import bcrypt from "bcryptjs";

export const ROLES = Object.freeze({
  SUPERADMIN: "superadmin",
  ADMIN: "admin",
  TEACHER: "teacher",
  COORDINATOR: "coordinator",
  STUDENT: "student",
});

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    // Undefined on accounts created before email verification was introduced.
    // New accounts default to unverified; login only blocks an explicit false.
    emailVerified: { type: Boolean, default: true },
    emailVerificationTokenHash: { type: String, default: undefined, select: false },
    emailVerificationExpiresAt: { type: Date, default: undefined, select: false },
    emailVerificationSentAt: { type: Date, default: null, select: false },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [8, "Password must be at least 8 characters"],
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      required: true,
    },
    permissions: { type: [String], default: undefined },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    employeeOrRollId: { type: String, trim: true, maxlength: 80, default: "" },
    department: { type: String, trim: true, maxlength: 120, default: "" },
    designation: { type: String, trim: true, maxlength: 120, default: "" },
    joiningDate: { type: Date, default: null },
    employmentStatus: { type: String, enum: ["active", "on_leave", "suspended"], default: "active" },
    emergencyContact: { type: String, trim: true, maxlength: 40, default: "" },
    academicYear: { type: String, trim: true, maxlength: 40, default: "" },
    semesterOrTerm: { type: String, trim: true, maxlength: 40, default: "" },
    feeStructureId: { type: String, trim: true, maxlength: 120, default: "" },
    admissionStatus: { type: String, enum: ["pending", "admitted", "waitlisted", "rejected"], default: "pending" },
    assignedDepartments: [{ type: String, trim: true, maxlength: 120 }],
    assignedBatches: [{ type: String, trim: true, maxlength: 120 }],
    maxWeeklyLoadHours: { type: Number, min: 0, max: 80, default: 0 },
    lowAttendanceThreshold: { type: Number, min: 0, max: 100, default: 75 },
    subjectsTaught: [{ type: String, trim: true, maxlength: 120 }],
    assignedSections: [{ type: String, trim: true, maxlength: 120 }],
    weeklyPeriodsCount: { type: Number, min: 0, max: 100, default: 0 },
    officeHours: { type: String, trim: true, maxlength: 200, default: "" },
    rollNumber: { type: String, trim: true, maxlength: 80, default: "" },
    batchOrSection: { type: String, trim: true, maxlength: 80, default: "" },
    semester: { type: String, trim: true, maxlength: 40, default: "" },
    cgpaOrPercentage: { type: Number, min: 0, max: 100, default: null },
    mentorTeacherId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    feeStatus: { type: String, enum: ["paid", "partial", "overdue"], default: "paid" },
    lastSeenAt: { type: Date, default: null },
  },
  { timestamps: true },
);

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.models.User || mongoose.model("User", userSchema);
export default User;
