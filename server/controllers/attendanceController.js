import mongoose from "mongoose";
import Attendance from "../models/Attendance.js";
import Course from "../models/Course.js";
import { ROLES } from "../models/User.js";
import { recordAudit } from "../services/audit.js";
import { emitPortalEvent } from "../services/liveEvents.js";
import { hasPermission, PERMISSIONS } from "../middleware/permissions.js";

const idOf = (user) => String(user._id);

export const listAttendance = async (req, res) => {
  try {
    const filter = {};
    if (req.query.courseId) {
      if (!mongoose.isValidObjectId(req.query.courseId)) return res.status(400).json({ message: "Invalid course ID" });
      filter.course = req.query.courseId;
    }
    if (req.query.date) {
      const day = new Date(req.query.date);
      if (Number.isNaN(day.getTime())) return res.status(400).json({ message: "Invalid attendance date" });
      day.setUTCHours(0, 0, 0, 0);
      const end = new Date(day); end.setUTCDate(end.getUTCDate() + 1);
      filter.sessionDate = { $gte: day, $lt: end };
    }
    if (req.user.role === ROLES.STUDENT) filter.student = req.user._id;
    else if (req.user.role === ROLES.TEACHER) {
      const courses = await Course.find({ teacher: req.user._id }).select("_id");
      filter.course = filter.course ? filter.course : { $in: courses.map((course) => course._id) };
      if (filter.course && typeof filter.course === "string") {
        const course = await Course.findOne({ _id: filter.course, teacher: req.user._id });
        if (!course) return res.status(403).json({ message: "You cannot view this course's attendance" });
      }
    } else if (req.user.role === ROLES.COORDINATOR) {
      const courses = await Course.find({ coordinator: req.user._id }).select("_id");
      if (filter.course) {
        const course = await Course.findOne({ _id: filter.course, coordinator: req.user._id });
        if (!course) return res.status(403).json({ message: "You cannot view this course's attendance" });
      } else filter.course = { $in: courses.map((course) => course._id) };
    }
    const records = await Attendance.find(filter).populate("course", "title code").populate("student", "name email").populate("recordedBy", "name").sort({ sessionDate: -1, "student.name": 1 });
    return res.json({ records });
  } catch (error) {
    return res.status(500).json({ message: "Could not load attendance", error: error.message });
  }
};

export const saveAttendance = async (req, res) => {
  try {
    const { courseId, sessionDate, records, sessionType = "lecture", lockSession = false } = req.body;
    if (!mongoose.isValidObjectId(courseId) || !Array.isArray(records) || records.length === 0) return res.status(400).json({ message: "Course and attendance records are required" });
    const course = await Course.findById(courseId);
    if (!course) return res.status(404).json({ message: "Course not found" });
    const permitted = req.user.role === ROLES.SUPERADMIN ||
      (req.user.role === ROLES.ADMIN && hasPermission(req.user, PERMISSIONS.MANAGE_ATTENDANCE)) ||
      (req.user.role === ROLES.COORDINATOR && hasPermission(req.user, PERMISSIONS.MANAGE_ATTENDANCE) && String(course.coordinator) === idOf(req.user)) ||
      (req.user.role === ROLES.TEACHER && hasPermission(req.user, PERMISSIONS.MANAGE_ATTENDANCE) && String(course.teacher) === idOf(req.user));
    if (!permitted) return res.status(403).json({ message: "Only the course teacher or an administrator can record attendance" });
    const date = new Date(sessionDate);
    if (Number.isNaN(date.getTime())) return res.status(400).json({ message: "Valid attendance date is required" });
    date.setUTCHours(0, 0, 0, 0);
    const allowedStatuses = ["present", "absent", "late", "excused"];
    if (!["lecture", "lab", "tutorial"].includes(sessionType)) return res.status(400).json({ message: "Choose a valid session type" });
    const studentIds = records.map((record) => String(record.studentId));
    if (new Set(studentIds).size !== studentIds.length || records.some((record) => !mongoose.isValidObjectId(record.studentId) || !allowedStatuses.includes(record.status))) return res.status(400).json({ message: "Each student must have one valid attendance status" });
    if (studentIds.some((studentId) => !course.students.some((id) => String(id) === studentId))) return res.status(400).json({ message: "All students must be enrolled in this course" });
    const existingRecords = await Attendance.find({ course: course._id, sessionDate: date, student: { $in: studentIds } }).lean();
    const manager = req.user.role === ROLES.SUPERADMIN || (req.user.role === ROLES.ADMIN && hasPermission(req.user, PERMISSIONS.MANAGE_ATTENDANCE));
    if (!manager && existingRecords.some((record) => record.attendanceLockedAt)) return res.status(423).json({ message: "Attendance for this session is locked. Ask an administrator to make a correction." });
    const beforeValue = existingRecords.map(({ student, status, sessionType }) => ({ student: String(student), status, sessionType }));
    const lockAt = lockSession ? new Date() : null;
    const operations = records.map((record) => ({
      updateOne: {
        filter: { course: course._id, student: record.studentId, sessionDate: date },
        update: { $set: { status: record.status, note: String(record.note || "").trim(), recordedBy: req.user._id, sessionType, ...(lockSession ? { attendanceLockedAt: lockAt } : manager ? { attendanceLockedAt: null } : {}) } },
        upsert: true,
      },
    }));
    await Attendance.bulkWrite(operations);
    await recordAudit({ actor: req.user, action: "attendance.updated", targetEntity: "AttendanceSession", targetId: `${course._id}:${date.toISOString()}`, beforeValue, afterValue: records.map((record) => ({ student: String(record.studentId), status: record.status, sessionType, locked: Boolean(lockAt) })) });
    emitPortalEvent("attendance:updated", { courseId: String(course._id), sessionDate: date.toISOString() });
    return res.json({ message: "Attendance saved", count: records.length });
  } catch (error) {
    return res.status(400).json({ message: "Could not save attendance", error: error.message });
  }
};
