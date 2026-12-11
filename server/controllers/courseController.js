import mongoose from "mongoose";
import Course from "../models/Course.js";
import Assignment from "../models/Assignment.js";
import Submission from "../models/Submission.js";
import CalendarEvent from "../models/CalendarEvent.js";
import Announcement from "../models/Announcement.js";
import Attendance from "../models/Attendance.js";
import User, { ROLES } from "../models/User.js";
import { emitPortalEvent } from "../services/liveEvents.js";
import { hasPermission, PERMISSIONS } from "../middleware/permissions.js";
import { recordAudit } from "../services/audit.js";

const idOf = (user) => String(user._id || user.id);
const isAdministrator = (role) => [ROLES.SUPERADMIN, ROLES.ADMIN].includes(role);
const isCourseStaff = (course, user) =>
  ([ROLES.SUPERADMIN, ROLES.ADMIN].includes(user.role) && hasPermission(user, PERMISSIONS.MANAGE_COURSES)) ||
  (user.role === ROLES.COORDINATOR && String(course.coordinator) === idOf(user)) ||
  (user.role === ROLES.TEACHER && String(course.teacher) === idOf(user));

export const listCourses = async (req, res) => {
  const actor = req.user;
  const filter = actor.role === ROLES.TEACHER
    ? { teacher: actor._id, status: { $ne: "archived" } }
    : actor.role === ROLES.COORDINATOR
      ? { coordinator: actor._id, status: { $ne: "archived" } }
      : actor.role === ROLES.STUDENT
        ? { status: "published", $and: [{ $or: [{ expiresAt: { $gt: new Date() } }, { expiresAt: null }, { expiresAt: { $exists: false } }] }], $or: [{ students: actor._id }, { allowSelfEnrollment: true }] }
        : {};

  try {
    let query = Course.find(filter).populate("teacher", "name email").populate("coordinator", "name").sort({ updatedAt: -1 });
    if (actor.role !== ROLES.STUDENT) query = query.populate("students", "name email isActive");
    const courses = await query.lean();
    const result = courses.map((course) => {
      const { students = [], ...courseData } = course;
      return {
        ...courseData,
        ...(actor.role === ROLES.STUDENT ? {} : { students }),
        studentCount: students.length,
        expiresAt: course.expiresAt || new Date(new Date(course.createdAt).getTime() + 180 * 24 * 60 * 60 * 1000),
        expirationStatus: new Date(course.expiresAt || new Date(new Date(course.createdAt).getTime() + 180 * 24 * 60 * 60 * 1000)) <= new Date() ? "expired" : (new Date(course.expiresAt || new Date(new Date(course.createdAt).getTime() + 180 * 24 * 60 * 60 * 1000)) <= new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) ? "expiring-soon" : "active"),
        isEnrolled: actor.role === ROLES.STUDENT && students.some((student) => String(student?._id || student) === idOf(actor)),
      };
    });
    return res.json({ courses: result });
  } catch (error) {
    return res.status(500).json({ message: "Could not load courses", error: error.message });
  }
};

export const createCourse = async (req, res) => {
  try {
    const { title, code, subject, description, teacherId, coordinatorId, studentIds = [], term, academicYear, department, batchOrSection, weeklyPeriodsCount, status, allowSelfEnrollment } = req.body;
    if (!title?.trim() || !code?.trim()) return res.status(400).json({ message: "Course title and code are required" });
    const teacher = req.user.role === ROLES.TEACHER
      ? req.user
      : mongoose.isValidObjectId(teacherId)
        ? await User.findOne({ _id: teacherId, role: ROLES.TEACHER, isActive: true })
        : null;
    if (!teacher) return res.status(400).json({ message: "Choose an active teacher for this course" });
    const students = await validateStudentIds(studentIds);
    const coordinator = coordinatorId ? await User.findOne({ _id: coordinatorId, role: ROLES.COORDINATOR, isActive: true }) : null;
    if (coordinatorId && !coordinator) return res.status(400).json({ message: "Coordinator account was not found" });
    if (req.user.role === ROLES.COORDINATOR) {
      const departments = req.user.assignedDepartments || []; const batches = req.user.assignedBatches || [];
      const departmentAllowed = !departments.length || (department && departments.includes(department));
      const batchAllowed = !batches.length || (batchOrSection && batches.includes(batchOrSection));
      if ((!departments.length && !batches.length) || !departmentAllowed || !batchAllowed) return res.status(403).json({ message: "Course department and batch must be within your assigned coordination scope" });
      if (teacher.department && departments.length && !departments.includes(teacher.department)) return res.status(403).json({ message: "The selected teacher is outside your department scope" });
      if (teacher.assignedSections?.length && batchOrSection && !teacher.assignedSections.includes(batchOrSection)) return res.status(403).json({ message: "The selected teacher is not assigned to this batch or section" });
      if (students.some((student) => (student.department && departments.length && !departments.includes(student.department)) || (student.batchOrSection && batches.length && !batches.includes(student.batchOrSection)))) return res.status(403).json({ message: "The selected students are outside your assigned scope" });
    }
    const course = await Course.create({
      title, code, subject, description, teacher: teacher._id,
      coordinator: req.user.role === ROLES.COORDINATOR ? req.user._id : coordinator?._id || null,
      students: students.map((student) => student._id), term, academicYear, department, batchOrSection, weeklyPeriodsCount,
      status: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COORDINATOR, ROLES.TEACHER].includes(req.user.role) && status === "published" ? "published" : "draft",
      allowSelfEnrollment: Boolean(allowSelfEnrollment), createdBy: req.user._id,
    });
    const populated = await course.populate("teacher", "name email");
    await recordAudit({ actor: req.user, action: "course.created", targetEntity: "Course", targetId: course._id, afterValue: { title, code, teacherId: String(teacher._id), coordinatorId: String(course.coordinator || ""), studentIds: students.map((student) => String(student._id)), department, batchOrSection } });
    emitPortalEvent("course:updated", { courseId: String(course._id) });
    return res.status(201).json({ course: populated });
  } catch (error) {
    const status = error.code === 11000 ? 409 : 400;
    return res.status(status).json({ message: error.code === 11000 ? "That course code is already in use" : "Could not create course", error: error.message });
  }
};

export const updateCourse = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid course ID" });
    const course = await Course.findById(req.params.id);
    if (!course) return res.status(404).json({ message: "Course not found" });
    if (!isCourseStaff(course, req.user)) return res.status(403).json({ message: "You cannot manage this course" });

    const beforeValue = { title: course.title, teacherId: String(course.teacher), coordinatorId: String(course.coordinator || ""), studentIds: course.students.map(String), department: course.department, batchOrSection: course.batchOrSection, status: course.status };

    const { title, code, subject, description, teacherId, coordinatorId, studentIds, term, academicYear, department, batchOrSection, weeklyPeriodsCount, status, allowSelfEnrollment } = req.body;
    for (const key of ["title", "code", "subject", "description", "term", "academicYear", "department", "batchOrSection", "weeklyPeriodsCount"]) {
      if (req.body[key] !== undefined) course[key] = req.body[key];
    }
    if (teacherId && hasPermission(req.user, PERMISSIONS.MANAGE_COURSES)) {
      const teacher = await User.findOne({ _id: teacherId, role: ROLES.TEACHER, isActive: true });
      if (!teacher) return res.status(400).json({ message: "Choose an active teacher" });
      if (req.user.role === ROLES.COORDINATOR && teacher.department && (req.user.assignedDepartments || []).length && !req.user.assignedDepartments.includes(teacher.department)) return res.status(403).json({ message: "The selected teacher is outside your department scope" });
      if (req.user.role === ROLES.COORDINATOR && teacher.assignedSections?.length && course.batchOrSection && !teacher.assignedSections.includes(course.batchOrSection)) return res.status(403).json({ message: "The selected teacher is not assigned to this batch or section" });
      course.teacher = teacher._id;
    }
    if (coordinatorId !== undefined && isAdministrator(req.user.role)) {
      const coordinator = coordinatorId ? await User.findOne({ _id: coordinatorId, role: ROLES.COORDINATOR, isActive: true }) : null;
      if (coordinatorId && !coordinator) return res.status(400).json({ message: "Coordinator account was not found" });
      course.coordinator = coordinator?._id || null;
    }
    if (studentIds !== undefined && hasPermission(req.user, PERMISSIONS.MANAGE_COURSES)) {
      const students = await validateStudentIds(studentIds);
      if (req.user.role === ROLES.COORDINATOR && students.some((student) => (student.department && (req.user.assignedDepartments || []).length && !req.user.assignedDepartments.includes(student.department)) || (student.batchOrSection && (req.user.assignedBatches || []).length && !req.user.assignedBatches.includes(student.batchOrSection)))) return res.status(403).json({ message: "The selected students are outside your assigned scope" });
      course.students = students.map((student) => student._id);
    }
    if (req.user.role === ROLES.COORDINATOR) {
      if ((course.department && !(req.user.assignedDepartments || []).includes(course.department)) || (course.batchOrSection && !(req.user.assignedBatches || []).includes(course.batchOrSection))) return res.status(403).json({ message: "This course is outside your assigned coordination scope" });
      const nextDepartment = department ?? course.department;
      const nextBatch = batchOrSection ?? course.batchOrSection;
      if ((nextDepartment && !(req.user.assignedDepartments || []).includes(nextDepartment)) || (nextBatch && !(req.user.assignedBatches || []).includes(nextBatch))) return res.status(403).json({ message: "You cannot move this course outside your assigned scope" });
    }
    if (status && hasPermission(req.user, PERMISSIONS.MANAGE_COURSES)) course.status = ["draft", "published", "archived"].includes(status) ? status : course.status;
    if (allowSelfEnrollment !== undefined && hasPermission(req.user, PERMISSIONS.MANAGE_COURSES)) course.allowSelfEnrollment = Boolean(allowSelfEnrollment);
    await course.save();
    await recordAudit({ actor: req.user, action: "course.updated", targetEntity: "Course", targetId: course._id, beforeValue, afterValue: { title: course.title, teacherId: String(course.teacher), coordinatorId: String(course.coordinator || ""), studentIds: course.students.map(String), department: course.department, batchOrSection: course.batchOrSection, status: course.status } });
    emitPortalEvent("course:updated", { courseId: String(course._id) });
    return res.json({ course: await course.populate("teacher", "name email") });
  } catch (error) {
    const status = error.code === 11000 ? 409 : 400;
    return res.status(status).json({ message: error.code === 11000 ? "That course code is already in use" : "Could not update course", error: error.message });
  }
};

export const enrollInCourse = async (req, res) => {
  try {
  if (req.user.role !== ROLES.STUDENT) return res.status(403).json({ message: "Only students can enroll themselves" });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid course ID" });
  const course = await Course.findById(req.params.id);
  if (!course || course.status !== "published" || !course.allowSelfEnrollment || (course.expiresAt && course.expiresAt <= new Date())) return res.status(404).json({ message: "This course is not open for self-enrollment" });
  if (!course.students.some((id) => String(id) === idOf(req.user))) course.students.push(req.user._id);
  await course.save();
  emitPortalEvent("course:updated", { courseId: String(course._id) });
  return res.json({ message: "You are enrolled in this course", courseId: course._id });
  } catch (error) {
    return res.status(500).json({ message: "Could not enroll in course", error: error.message });
  }
};

export const deleteCourse = async (req, res) => {
  try {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid course ID" });
  const course = await Course.findById(req.params.id);
  if (!course) return res.status(404).json({ message: "Course not found" });
  const assignments = await Assignment.find({ course: course._id }).select("_id");
  await Submission.deleteMany({ assignment: { $in: assignments.map((assignment) => assignment._id) } });
  await Assignment.deleteMany({ course: course._id });
  await CalendarEvent.deleteMany({ course: course._id });
  await Announcement.deleteMany({ course: course._id });
  await Attendance.deleteMany({ course: course._id });
  await course.deleteOne();
  emitPortalEvent("course:updated", { courseId: String(course._id), deleted: true });
  return res.json({ message: "Course deleted" });
  } catch (error) {
    return res.status(500).json({ message: "Could not delete course", error: error.message });
  }
};

async function validateStudentIds(studentIds) {
  if (!Array.isArray(studentIds)) throw new Error("Student roster must be a list");
  if (!studentIds.every((id) => mongoose.isValidObjectId(id))) throw new Error("One or more student IDs are invalid");
  const students = await User.find({ _id: { $in: studentIds }, role: ROLES.STUDENT, isActive: true }).select("_id department batchOrSection");
  if (students.length !== new Set(studentIds.map(String)).size) throw new Error("Only active student accounts can be enrolled");
  return students;
}
