import mongoose from "mongoose";
import User, { ROLES } from "../models/User.js";
import Payment from "../models/Payment.js";
import AuditLog from "../models/AuditLog.js";
import PlatformSettings from "../models/PlatformSettings.js";
import Attendance from "../models/Attendance.js";
import Assignment from "../models/Assignment.js";
import Submission from "../models/Submission.js";
import Course from "../models/Course.js";
import LeaveRequest from "../models/LeaveRequest.js";
import CalendarEvent from "../models/CalendarEvent.js";
import { getConnectedCount, emitPortalEvent } from "../services/liveEvents.js";
import { recordAudit } from "../services/audit.js";

const utcStart = (date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

export async function getDashboardStats(req, res) {
  try {
    const role = req.user.role;
    const today = utcStart(new Date());
    const tomorrow = new Date(today); tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    if (role === ROLES.SUPERADMIN) {
      const month = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
      const [totalGross, monthlyGross, todayGross, pending, refunded, userCount, auditLogCount, lastAction, settings] = await Promise.all([
        Payment.aggregate([{ $match: { status: { $in: ["paid", "refunded"] }, paidAt: { $ne: null } } }, { $group: { _id: "$currency", total: { $sum: "$amount" } } }]),
        Payment.aggregate([{ $match: { status: { $in: ["paid", "refunded"] }, paidAt: { $gte: month } } }, { $group: { _id: "$currency", total: { $sum: "$amount" } } }]),
        Payment.aggregate([{ $match: { status: { $in: ["paid", "refunded"] }, paidAt: { $gte: today, $lt: tomorrow } } }, { $group: { _id: "$currency", total: { $sum: "$amount" } } }]),
        Payment.aggregate([{ $match: { status: "pending" } }, { $group: { _id: "$currency", total: { $sum: "$amount" } } }]),
        Payment.aggregate([{ $match: { status: "refunded" } }, { $group: { _id: "$currency", total: { $sum: "$amount" } } }]),
        User.countDocuments({}), AuditLog.countDocuments({}), AuditLog.findOne({}).sort({ createdAt: -1 }).populate("actorId", "name email role").lean(),
        PlatformSettings.findOneAndUpdate({ key: "platform" }, { $setOnInsert: { key: "platform" } }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean(),
      ]);
      return res.json({ stats: {
        totalGrossRevenue: totalGross, monthlyGrossRevenue: monthlyGross, todayGrossCollection: todayGross,
        pendingDuesAmount: pending, refundedAmount: refunded, userCount, auditLogCount,
        lastAction: lastAction ? { action: lastAction.action, targetEntity: lastAction.targetEntity, targetId: lastAction.targetId, actor: lastAction.actorId, at: lastAction.createdAt } : null,
        lastActionBy: lastAction?.actorId || null, lastActionAt: lastAction?.createdAt || null, targetEntity: lastAction?.targetEntity || null,
        systemStatus: { api: "healthy", database: mongoose.connection.readyState === 1 ? "connected" : "disconnected", activeConnectedUsers: getConnectedCount() },
        activePlanTier: settings.activePlanTier, billingCycle: settings.billingCycle,
        maintenanceMode: settings.maintenanceMode, featureFlags: settings.featureFlags,
      } });
    }
    if (role === ROLES.ADMIN) {
      const [totalStudents, totalTeachers, totalCoordinators, attendance] = await Promise.all([
        User.countDocuments({ role: ROLES.STUDENT, isActive: true }), User.countDocuments({ role: ROLES.TEACHER, isActive: true }), User.countDocuments({ role: ROLES.COORDINATOR, isActive: true }),
        Attendance.aggregate([
          { $match: { sessionDate: { $gte: today, $lt: tomorrow } } },
          { $group: { _id: null, count: { $sum: 1 }, present: { $sum: { $cond: [{ $in: ["$status", ["present", "late"]] }, 1, 0] } } } },
        ]),
      ]);
      const attendanceRollup = attendance[0] || { count: 0, present: 0 };
      const openEscalationsCount = await Submission.countDocuments({ grade: null });
      return res.json({ stats: { totalStudents, totalTeachers, totalCoordinators, todayAttendancePercent: attendanceRollup.count ? Math.round((attendanceRollup.present / attendanceRollup.count) * 100) : 0, openEscalationsCount } });
    }
    if (role === ROLES.TEACHER) {
      const courses = await Course.find({ teacher: req.user._id }).select("_id weeklyPeriodsCount").lean();
      const assignmentIds = await Assignment.find({ course: { $in: courses.map((course) => course._id) } }).distinct("_id");
      const [graded, pendingGrading] = await Promise.all([
        Submission.aggregate([{ $match: { assignment: { $in: assignmentIds }, grade: { $ne: null } } }, { $group: { _id: null, average: { $avg: "$grade" } } }]),
        Submission.countDocuments({ assignment: { $in: assignmentIds }, grade: null }),
      ]);
      return res.json({ stats: { weeklyPeriodsCount: courses.reduce((n, course) => n + (course.weeklyPeriodsCount || 0), 0), classAverageScore: Math.round(graded[0]?.average || 0), pendingGrading, atRiskStudentCount: 0 } });
    }
    if (role === ROLES.COORDINATOR) {
      const courses = await Course.find({ coordinator: req.user._id }).select("_id weeklyPeriodsCount students").lean();
      const assignmentIds = await Assignment.find({ course: { $in: courses.map((course) => course._id) }, status: "published" }).distinct("_id");
      const studentScope = { role: ROLES.STUDENT, isActive: true };
      const scopeOptions = [];
      if (req.user.assignedBatches?.length) scopeOptions.push({ batchOrSection: { $in: req.user.assignedBatches } });
      if (req.user.assignedDepartments?.length) scopeOptions.push({ department: { $in: req.user.assignedDepartments } });
      if (scopeOptions.length) studentScope.$or = scopeOptions;
      else studentScope._id = { $in: [...new Set(courses.flatMap((course) => course.students.map(String)))] };
      const scopedStudents = await User.find(studentScope).select("_id lowAttendanceThreshold").lean();
      const scopedIds = scopedStudents.map((student) => student._id);
      const [missingMarksCount, attendanceByStudent, pendingLeaveApprovalsCount, lastSchedule] = await Promise.all([
        Submission.countDocuments({ assignment: { $in: assignmentIds }, grade: null }),
        Attendance.aggregate([{ $match: { course: { $in: courses.map((course) => course._id) }, student: { $in: scopedIds } } }, { $group: { _id: "$student", total: { $sum: 1 }, attended: { $sum: { $cond: [{ $in: ["$status", ["present", "late"]] }, 1, 0] } } } }]),
        LeaveRequest.countDocuments({ status: "pending", student: { $in: scopedIds } }),
        CalendarEvent.findOne({ course: { $in: courses.map((course) => course._id) } }).sort({ scheduleVersion: -1 }).select("scheduleVersion lastSchedulePushAt roomNumber").lean(),
      ]);
      const lowAttendanceThreshold = req.user.lowAttendanceThreshold ?? 75;
      const atRiskStudentCount = attendanceByStudent.filter((row) => row.total && (row.attended / row.total) * 100 < lowAttendanceThreshold).length;
      return res.json({ stats: { assignedCourses: courses.length, atRiskStudentCount, pendingLeaveApprovalsCount, missingMarksCount, studentsInAssignedBatches: scopedIds.length, scheduleVersion: lastSchedule?.scheduleVersion || 0, lastSchedulePushAt: lastSchedule?.lastSchedulePushAt || null, roomNumber: lastSchedule?.roomNumber || "" } });
    }
    const [records, total, settings] = await Promise.all([
      Attendance.countDocuments({ student: req.user._id, status: { $in: ["present", "late"] } }),
      Attendance.countDocuments({ student: req.user._id }),
      PlatformSettings.findOne({ key: "platform" }).lean(),
    ]);
    return res.json({ stats: { overallAttendancePercent: total ? Math.round((records / total) * 100) : 0, feeStatus: req.user.feeStatus || "paid", cgpaOrPercentage: req.user.cgpaOrPercentage, academicYear: req.user.academicYear, semester: req.user.semester, maintenanceMode: Boolean(settings?.maintenanceMode), rollNumber: req.user.rollNumber, batchOrSection: req.user.batchOrSection } });
  } catch (error) {
    return res.status(500).json({ message: "Could not load dashboard metrics", error: error.message });
  }
}

export async function getPlatformSettings(req, res) {
  try {
    const settings = await PlatformSettings.findOneAndUpdate({ key: "platform" }, { $setOnInsert: { key: "platform" } }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean();
    return res.json({ settings });
  } catch (error) { return res.status(500).json({ message: "Could not load platform settings", error: error.message }); }
}

export async function updatePlatformSettings(req, res) {
  try {
    const current = await PlatformSettings.findOneAndUpdate({ key: "platform" }, { $setOnInsert: { key: "platform" } }, { upsert: true, new: true, setDefaultsOnInsert: true });
    const beforeValue = { maintenanceMode: current.maintenanceMode, featureFlags: current.featureFlags.toObject?.() || current.featureFlags, activePlanTier: current.activePlanTier, billingCycle: current.billingCycle };
    if (typeof req.body.maintenanceMode === "boolean") current.maintenanceMode = req.body.maintenanceMode;
    if (req.body.featureFlags && typeof req.body.featureFlags === "object") {
      for (const key of Object.keys(current.featureFlags.toObject?.() || current.featureFlags)) {
        if (typeof req.body.featureFlags[key] === "boolean") current.featureFlags[key] = req.body.featureFlags[key];
      }
    }
    if (typeof req.body.activePlanTier === "string") current.activePlanTier = req.body.activePlanTier.trim().slice(0, 80);
    if (["monthly", "quarterly", "yearly", "one_time"].includes(req.body.billingCycle)) current.billingCycle = req.body.billingCycle;
    current.updatedBy = req.user._id;
    await current.save();
    const afterValue = { maintenanceMode: current.maintenanceMode, featureFlags: current.featureFlags.toObject?.() || current.featureFlags, activePlanTier: current.activePlanTier, billingCycle: current.billingCycle };
    await recordAudit({ actor: req.user, action: "platform.settings.updated", targetEntity: "PlatformSettings", targetId: current._id, beforeValue, afterValue });
    emitPortalEvent("platform:settings", { maintenanceMode: current.maintenanceMode, featureFlags: afterValue.featureFlags });
    return res.json({ settings: current });
  } catch (error) { return res.status(400).json({ message: "Could not update platform settings", error: error.message }); }
}

export async function listAuditLogs(req, res) {
  try {
    const logs = await AuditLog.find({}).populate("actorId", "name email role").sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ logs, count: await AuditLog.countDocuments({}) });
  } catch (error) { return res.status(500).json({ message: "Could not load audit log", error: error.message }); }
}
