import mongoose from "mongoose";
import LeaveRequest from "../models/LeaveRequest.js";
import User, { ROLES } from "../models/User.js";
import { recordAudit } from "../services/audit.js";
import { emitPortalEvent } from "../services/liveEvents.js";

export async function listLeaveRequests(req, res) {
  try {
    let filter = {};
    if (req.user.role === ROLES.STUDENT) filter.student = req.user._id;
    else if (req.user.role === ROLES.COORDINATOR) {
      const scope = [];
      if (req.user.assignedBatches?.length) scope.push({ batchOrSection: { $in: req.user.assignedBatches } });
      if (req.user.assignedDepartments?.length) scope.push({ department: { $in: req.user.assignedDepartments } });
      filter = { student: { $in: await User.find({ role: ROLES.STUDENT, ...(scope.length ? { $or: scope } : { _id: null }) }).distinct("_id") } };
    }
    else if (![ROLES.SUPERADMIN, ROLES.ADMIN].includes(req.user.role)) return res.status(403).json({ message: "You cannot review leave requests" });
    const requests = await LeaveRequest.find(filter).populate("student", "name email rollNumber batchOrSection department").populate("reviewedBy", "name").sort({ createdAt: -1 }).limit(200).lean();
    return res.json({ requests });
  } catch (error) { return res.status(500).json({ message: "Could not load leave requests", error: error.message }); }
}

export async function createLeaveRequest(req, res) {
  try {
    const fromDate = new Date(req.body.fromDate); const toDate = new Date(req.body.toDate);
    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime()) || toDate < fromDate || !req.body.reason?.trim()) return res.status(400).json({ message: "Enter valid dates and a reason" });
    const request = await LeaveRequest.create({ student: req.user._id, fromDate, toDate, reason: req.body.reason });
    await recordAudit({ actor: req.user, action: "leave.requested", targetEntity: "LeaveRequest", targetId: request._id, afterValue: { fromDate, toDate, reason: request.reason } });
    emitPortalEvent("leave:updated", { requestId: String(request._id), studentId: String(req.user._id) });
    return res.status(201).json({ request });
  } catch (error) { return res.status(400).json({ message: "Could not submit leave request", error: error.message }); }
}

export async function reviewLeaveRequest(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid leave request ID" });
    if (!["approved", "rejected"].includes(req.body.status)) return res.status(400).json({ message: "Choose approved or rejected" });
    const request = await LeaveRequest.findById(req.params.id).populate("student", "batchOrSection department");
    if (!request) return res.status(404).json({ message: "Leave request not found" });
    if (req.user.role === ROLES.COORDINATOR) {
      const hasBatch = (req.user.assignedBatches || []).includes(request.student.batchOrSection);
      const hasDepartment = (req.user.assignedDepartments || []).includes(request.student.department);
      if (!hasBatch && !hasDepartment) return res.status(403).json({ message: "This request is outside your assigned batch or department" });
    } else if (![ROLES.SUPERADMIN, ROLES.ADMIN].includes(req.user.role)) return res.status(403).json({ message: "You cannot review leave requests" });
    if (request.status !== "pending") return res.status(409).json({ message: "This leave request has already been reviewed" });
    const beforeValue = { status: request.status };
    request.status = req.body.status; request.reviewerComment = String(req.body.reviewerComment || "").trim(); request.reviewedBy = req.user._id; request.reviewedAt = new Date();
    await request.save();
    await recordAudit({ actor: req.user, action: "leave.reviewed", targetEntity: "LeaveRequest", targetId: request._id, beforeValue, afterValue: { status: request.status, reviewerComment: request.reviewerComment } });
    emitPortalEvent("leave:updated", { requestId: String(request._id), studentId: String(request.student._id), status: request.status });
    return res.json({ request });
  } catch (error) { return res.status(400).json({ message: "Could not review leave request", error: error.message }); }
}
