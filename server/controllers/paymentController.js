import mongoose from "mongoose";
import Payment from "../models/Payment.js";
import User, { ROLES } from "../models/User.js";
import { recordAudit } from "../services/audit.js";
import { emitPortalEvent } from "../services/liveEvents.js";
import Course from "../models/Course.js";
import { hasPermission, PERMISSIONS } from "../middleware/permissions.js";

const managers = [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COORDINATOR];

export async function listPayments(req, res) {
  try {
    let filter = req.user.role === ROLES.STUDENT ? { paidByStudentId: req.user._id } : {};
    if (req.user.role === ROLES.COORDINATOR) {
      const courses = await Course.find({ coordinator: req.user._id }).select("students").lean();
      const studentIds = new Set(courses.flatMap((course) => course.students.map(String)));
      const criteria = [];
      if ((req.user.assignedBatches || []).length) criteria.push({ batchOrSection: { $in: req.user.assignedBatches } });
      if ((req.user.assignedDepartments || []).length) criteria.push({ department: { $in: req.user.assignedDepartments } });
      const scopedStudents = await User.find({ role: ROLES.STUDENT, isActive: true, ...(criteria.length ? { $or: criteria } : { _id: { $in: [...studentIds] } }) }).select("_id").lean();
      filter = { paidByStudentId: { $in: [...new Set([...studentIds, ...scopedStudents.map((student) => String(student._id))])] } };
    }
    const payments = await Payment.find(filter).populate("paidByStudentId", "name email rollNumber").populate("createdBy", "name role").sort({ createdAt: -1 }).limit(500).lean();
    return res.json({ payments });
  } catch (error) {
    return res.status(500).json({ message: "Could not load payments", error: error.message });
  }
}

export async function recordPayment(req, res) {
  try {
    if (!hasPermission(req.user, PERMISSIONS.MANAGE_FEES)) return res.status(403).json({ message: "You do not have permission to record fees" });
    const amount = Number(req.body.amount);
    const studentId = req.body.paidByStudentId;
    const status = req.body.status || "paid";
    if (!mongoose.isValidObjectId(studentId) || !Number.isFinite(amount) || amount <= 0 || !["paid", "pending"].includes(status)) {
      return res.status(400).json({ message: "Choose a student and enter a positive amount with paid or pending status" });
    }
    const student = await User.findOne({ _id: studentId, role: ROLES.STUDENT, isActive: true });
    if (!student) return res.status(404).json({ message: "Active student account not found" });
    if (req.user.role === ROLES.COORDINATOR) {
      const courses = await Course.find({ coordinator: req.user._id, students: student._id }).select("_id").limit(1);
      const inBatch = (req.user.assignedBatches || []).includes(student.batchOrSection);
      const inDepartment = (req.user.assignedDepartments || []).includes(student.department);
      if (!courses.length && !inBatch && !inDepartment) return res.status(403).json({ message: "Student is outside your assigned fee-collection scope" });
    }
    const payment = await Payment.create({
      amount, currency: String(req.body.currency || "INR").toUpperCase(), status,
      paymentMethod: req.body.paymentMethod || "other", paidByStudentId: student._id,
      referenceId: req.body.referenceId || "", description: req.body.description || "",
      paidAt: status === "paid" ? new Date() : null, createdBy: req.user._id,
    });
    await recordAudit({ actor: req.user, action: "payment.recorded", targetEntity: "Payment", targetId: payment._id, afterValue: { amount, currency: payment.currency, status, studentId } });
    emitPortalEvent("payment:recorded", { paymentId: String(payment._id), studentId: String(student._id) });
    return res.status(201).json({ payment: await payment.populate("paidByStudentId", "name email rollNumber") });
  } catch (error) {
    return res.status(400).json({ message: "Could not record payment", error: error.message });
  }
}

export async function refundPayment(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid payment ID" });
    const payment = await Payment.findById(req.params.id);
    if (!payment) return res.status(404).json({ message: "Payment not found" });
    if (payment.status !== "paid") return res.status(409).json({ message: "Only paid transactions can be refunded" });
    const beforeValue = { status: payment.status, amount: payment.amount };
    payment.status = "refunded";
    payment.refundedAt = new Date();
    await payment.save();
    await recordAudit({ actor: req.user, action: "payment.refunded", targetEntity: "Payment", targetId: payment._id, beforeValue, afterValue: { status: payment.status, amount: payment.amount } });
    emitPortalEvent("payment:recorded", { paymentId: String(payment._id), studentId: String(payment.paidByStudentId) });
    return res.json({ payment });
  } catch (error) {
    return res.status(400).json({ message: "Could not refund payment", error: error.message });
  }
}

export { managers as paymentManagers };
