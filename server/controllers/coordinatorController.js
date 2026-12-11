import mongoose from "mongoose";
import Issue from "../models/Issue.js";
import DeviceSession from "../models/DeviceSession.js";
import TeacherAttendance from "../models/TeacherAttendance.js";
import User, { ROLES } from "../models/User.js";
import Course from "../models/Course.js";
import Attendance from "../models/Attendance.js";
import Assignment from "../models/Assignment.js";
import Submission from "../models/Submission.js";
import { emitPortalEvent } from "../services/liveEvents.js";

const scopeUsers = async (req, role) => {
  const query = { role, isActive: true };
  if (req.user.role === ROLES.COORDINATOR) {
    const departments = req.user.assignedDepartments || [];
    if (departments.length) query.department = { $in: departments };
  }
  return User.find(query).select("name email department batchOrSection role").lean();
};

export const listIssues = async (req, res) => {
  const filter = {};
  if (req.user.role === ROLES.COORDINATOR) {
    const students = await scopeUsers(req, ROLES.STUDENT);
    const teachers = await scopeUsers(req, ROLES.TEACHER);
    filter.reporter = { $in: [...students, ...teachers].map(x => x._id) };
  }
  const issues = await Issue.find(filter).populate("reporter", "name email role").sort({ createdAt: -1 }).lean();
  res.json({ issues });
};

export const createIssue = async (req, res) => {
  const { subject, description, category = "other" } = req.body;
  if (![ROLES.STUDENT, ROLES.TEACHER].includes(req.user.role)) return res.status(403).json({ message: "Only students and teachers can submit issues" });
  if (!subject?.trim() || !description?.trim()) return res.status(400).json({ message: "Subject and description are required" });
  const issue = await Issue.create({ reporter: req.user._id, reporterRole: req.user.role, subject: subject.trim(), description: description.trim(), category });
  emitPortalEvent("issue:created", { issueId: String(issue._id) });
  res.status(201).json({ issue });
};

export const updateIssue = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid issue ID" });
  const issue = await Issue.findById(req.params.id);
  if (!issue) return res.status(404).json({ message: "Issue not found" });
  if (![ROLES.COORDINATOR, ROLES.ADMIN, ROLES.SUPERADMIN].includes(req.user.role)) return res.status(403).json({ message: "Not allowed" });
  if (!["open", "in_progress", "resolved"].includes(req.body.status)) return res.status(400).json({ message: "Choose a valid issue status" });
  issue.status = req.body.status;
  await issue.save();
  emitPortalEvent("issue:updated", { issueId: String(issue._id), status: issue.status });
  res.json({ issue });
};

export const listTeacherAttendance = async (req, res) => {
  const teachers = await scopeUsers(req, ROLES.TEACHER);
  const ids = teachers.map(x => x._id);
  const records = await TeacherAttendance.find({ teacher: { $in: ids } }).populate("teacher", "name email department").populate("markedBy", "name").sort({ attendanceDate: -1 }).limit(500).lean();
  res.json({ teachers, records });
};

export const markTeacherAttendance = async (req, res) => {
  const { teacherId, attendanceDate, status, note = "" } = req.body;
  if (!mongoose.isValidObjectId(teacherId) || !["present", "absent", "late", "leave"].includes(status)) return res.status(400).json({ message: "Teacher and valid attendance status are required" });
  const teacher = await User.findOne({ _id: teacherId, role: ROLES.TEACHER, isActive: true });
  if (!teacher) return res.status(404).json({ message: "Teacher not found" });
  if (req.user.role === ROLES.COORDINATOR && (req.user.assignedDepartments || []).length && !req.user.assignedDepartments.includes(teacher.department)) return res.status(403).json({ message: "Teacher is outside your assigned department" });
  const date = new Date(attendanceDate || Date.now());
  if (Number.isNaN(date.getTime())) return res.status(400).json({ message: "Invalid attendance date" });
  date.setHours(0, 0, 0, 0);
  const record = await TeacherAttendance.findOneAndUpdate({ teacher: teacherId, attendanceDate: date }, { $set: { status, note: String(note).slice(0, 500), markedBy: req.user._id } }, { upsert: true, new: true, runValidators: true }).populate("teacher", "name email department");
  emitPortalEvent("teacher-attendance:updated", { teacherId: String(teacherId), date: date.toISOString() });
  res.json({ record });
};

export const listStudentAlerts = async (req, res) => {
  const students = await scopeUsers(req, ROLES.STUDENT);
  const studentIds = students.map(s => s._id);
  const courses = await Course.find({ students: { $in: studentIds }, status: "published" }).select("_id title code students").lean();
  const courseIds = courses.map(c => c._id);
  const [attendance, assignments, submissions] = await Promise.all([
    Attendance.find({ student: { $in: studentIds }, course: { $in: courseIds } }).lean(),
    Assignment.find({ course: { $in: courseIds }, status: "published" }).lean(),
    Submission.find({ student: { $in: studentIds } }).lean(),
  ]);
  const studentById = new Map(students.map(s => [String(s._id), s]));
  const courseById = new Map(courses.map(c => [String(c._id), c]));
  const alerts = [];
  for (const student of students) {
    const enrolled = courses.filter(c => c.students.some(id => String(id) === String(student._id)));
    for (const course of enrolled) {
      const rows = attendance.filter(a => String(a.student) === String(student._id) && String(a.course) === String(course._id));
      if (rows.length >= 3) {
        const rate = Math.round(rows.filter(a => ["present", "late"].includes(a.status)).length / rows.length * 100);
        if (rate < (student.lowAttendanceThreshold || 75)) alerts.push({ id: `attendance-${student._id}-${course._id}`, type: "low_attendance", student, course, message: `Attendance is ${rate}%`, value: rate });
      }
    }
  }
  const submissionMap = new Map(submissions.map(s => [`${s.assignment}:${s.student}`, s]));
  for (const assignment of assignments) {
    const course = courseById.get(String(assignment.course));
    if (!course) continue;
    for (const studentId of course.students) {
      const student = studentById.get(String(studentId));
      if (!student) continue;
      const submission = submissionMap.get(`${assignment._id}:${studentId}`);
      if (!submission && new Date(assignment.dueAt) < new Date()) alerts.push({ id: `missing-${assignment._id}-${studentId}`, type: "incomplete_assignment", student, course, message: `Missing: ${assignment.title}`, value: assignment.title });
      else if (submission && submission.grade !== null && assignment.points > 0 && submission.grade / assignment.points < 0.4) alerts.push({ id: `score-${assignment._id}-${studentId}`, type: "poor_assignment_score", student, course, message: `Low score: ${submission.grade}/${assignment.points}`, value: submission.grade });
    }
  }
  res.json({ alerts });
};

export const listDeviceSessions = async (req, res) => {
  const students = await scopeUsers(req, ROLES.STUDENT);
  const sessions = await DeviceSession.find({ user: { $in: students.map(s => s._id) }, active: true }).populate("user", "name email department batchOrSection").sort({ lastSeenAt: -1 }).lean();
  res.json({ sessions, students });
};

export const revokeDeviceSession = async (req, res) => {
  const session = await DeviceSession.findById(req.params.id).populate("user", "department");
  if (!session) return res.status(404).json({ message: "Device session not found" });
  if (req.user.role === ROLES.COORDINATOR && (req.user.assignedDepartments || []).length && !req.user.assignedDepartments.includes(session.user?.department)) return res.status(403).json({ message: "Outside your assigned scope" });
  session.active = false;
  await session.save();
  emitPortalEvent("device-session:updated", { sessionId: String(session._id) });
  res.json({ message: "Device disconnected" });
};
