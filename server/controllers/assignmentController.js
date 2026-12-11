import mongoose from "mongoose";
import Assignment from "../models/Assignment.js";
import Course from "../models/Course.js";
import Submission from "../models/Submission.js";
import { ROLES } from "../models/User.js";
import { recordAudit } from "../services/audit.js";
import { emitPortalEvent } from "../services/liveEvents.js";
import { hasPermission, PERMISSIONS } from "../middleware/permissions.js";

const ownId = (user) => String(user._id);
const canManageCourse = (course, user) =>
  (user.role === ROLES.SUPERADMIN && hasPermission(user, PERMISSIONS.MANAGE_ASSIGNMENTS)) ||
  (user.role === ROLES.ADMIN && hasPermission(user, PERMISSIONS.MANAGE_ASSIGNMENTS)) ||
  (user.role === ROLES.COORDINATOR && hasPermission(user, PERMISSIONS.MANAGE_ASSIGNMENTS) && String(course.coordinator) === ownId(user)) ||
  (user.role === ROLES.TEACHER && hasPermission(user, PERMISSIONS.MANAGE_ASSIGNMENTS) && String(course.teacher) === ownId(user));
const canGradeCourse = (course, user) =>
  user.role === ROLES.SUPERADMIN ||
  (user.role === ROLES.ADMIN && hasPermission(user, PERMISSIONS.GRADE_ASSIGNMENTS)) ||
  (user.role === ROLES.COORDINATOR && hasPermission(user, PERMISSIONS.GRADE_ASSIGNMENTS) && String(course.coordinator) === ownId(user)) ||
  (user.role === ROLES.TEACHER && hasPermission(user, PERMISSIONS.GRADE_ASSIGNMENTS) && String(course.teacher) === ownId(user));

export const listAssignments = async (req, res) => {
  try {
    let courseFilter = {};
    if (req.user.role === ROLES.TEACHER) courseFilter = { teacher: req.user._id };
    if (req.user.role === ROLES.COORDINATOR) courseFilter = { coordinator: req.user._id };
    if (req.user.role === ROLES.STUDENT) courseFilter = { students: req.user._id, status: { $ne: "archived" }, $or: [{ expiresAt: { $gt: new Date() } }, { expiresAt: null }, { expiresAt: { $exists: false } }] };
    const courses = await Course.find(courseFilter).select("_id").lean();
    let query = Assignment.find({ course: { $in: courses.map((course) => course._id) } })
      .populate("course", "title code teacher students")
      .sort({ dueAt: 1 });
    if (req.user.role === ROLES.STUDENT) query = query.find({ status: "published" });
    const assignments = await query.lean();
    if (req.user.role !== ROLES.STUDENT) return res.json({ assignments });
    const ownSubmissions = await Submission.find({ student: req.user._id, assignment: { $in: assignments.map((a) => a._id) } }).lean();
    const submissionByAssignment = new Map(ownSubmissions.map((submission) => [String(submission.assignment), submission]));
    return res.json({ assignments: assignments.map((assignment) => {
      const submission = submissionByAssignment.get(String(assignment._id)) || null;
      const visibleSubmission = submission && assignment.gradingStatus !== "published"
        ? { ...submission, grade: null, feedback: "", gradesPending: true }
        : submission;
      return { ...assignment, course: { _id: assignment.course._id, title: assignment.course.title, code: assignment.course.code }, mySubmission: visibleSubmission };
    }) });
  } catch (error) {
    return res.status(500).json({ message: "Could not load assignments", error: error.message });
  }
};

export const createAssignment = async (req, res) => {
  try {
    const { courseId, title, description, dueAt, points = 100, status = "published", gradingStatus = "draft" } = req.body;
    if (!mongoose.isValidObjectId(courseId)) return res.status(400).json({ message: "Select a valid course" });
    const course = await Course.findById(courseId);
    if (!course || !canManageCourse(course, req.user)) return res.status(403).json({ message: "You cannot add assignments to this course" });
    const date = new Date(dueAt);
    if (!title?.trim() || !description?.trim() || Number.isNaN(date.getTime())) return res.status(400).json({ message: "Title, instructions, and due date are required" });
    const assignment = await Assignment.create({ course: course._id, title, description, dueAt: date, points, status, gradingStatus, createdBy: req.user._id });
    await recordAudit({ actor: req.user, action: "assignment.created", targetEntity: "Assignment", targetId: assignment._id, afterValue: { title, courseId: String(course._id), dueAt: date } });
    emitPortalEvent("assignment:created", { assignmentId: String(assignment._id), courseId: String(course._id) });
    return res.status(201).json({ assignment: await assignment.populate("course", "title code") });
  } catch (error) {
    return res.status(400).json({ message: "Could not create assignment", error: error.message });
  }
};

export const updateAssignment = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid assignment ID" });
    const assignment = await Assignment.findById(req.params.id).populate("course");
    if (!assignment) return res.status(404).json({ message: "Assignment not found" });
    if (!canManageCourse(assignment.course, req.user)) return res.status(403).json({ message: "You cannot edit this assignment" });
    const beforeValue = { title: assignment.title, dueAt: assignment.dueAt, points: assignment.points, status: assignment.status, gradingStatus: assignment.gradingStatus };
    for (const key of ["title", "description", "dueAt", "points", "status", "gradingStatus"]) if (req.body[key] !== undefined) assignment[key] = req.body[key];
    await assignment.save();
    await recordAudit({ actor: req.user, action: "assignment.updated", targetEntity: "Assignment", targetId: assignment._id, beforeValue, afterValue: { title: assignment.title, dueAt: assignment.dueAt, points: assignment.points, status: assignment.status, gradingStatus: assignment.gradingStatus } });
    emitPortalEvent("assignment:updated", { assignmentId: String(assignment._id), courseId: String(assignment.course._id) });
    return res.json({ assignment: await assignment.populate("course", "title code") });
  } catch (error) {
    return res.status(400).json({ message: "Could not update assignment", error: error.message });
  }
};

export const deleteAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id).populate("course");
    if (!assignment) return res.status(404).json({ message: "Assignment not found" });
    if (!canManageCourse(assignment.course, req.user)) return res.status(403).json({ message: "You cannot delete this assignment" });
    await Submission.deleteMany({ assignment: assignment._id });
    await assignment.deleteOne();
    return res.json({ message: "Assignment deleted" });
  } catch (error) {
    return res.status(500).json({ message: "Could not delete assignment", error: error.message });
  }
};

export const listSubmissions = async (req, res) => {
  try {
    if (req.user.role === ROLES.STUDENT) {
      const submissions = await Submission.find({ student: req.user._id }).populate({ path: "assignment", select: "title dueAt points course gradingStatus", populate: { path: "course", select: "title code" } }).sort({ submittedAt: -1 }).lean();
      return res.json({ submissions: submissions.map((submission) => submission.assignment?.gradingStatus === "published" ? submission : { ...submission, grade: null, feedback: "", gradesPending: true }) });
    }
    const courseFilter = req.user.role === ROLES.SUPERADMIN || req.user.role === ROLES.ADMIN
      ? {} : req.user.role === ROLES.TEACHER ? { teacher: req.user._id } : { coordinator: req.user._id };
    const courses = await Course.find(courseFilter).select("_id");
    const assignments = await Assignment.find({ course: { $in: courses.map((course) => course._id) } }).select("_id");
    const submissions = await Submission.find({ assignment: { $in: assignments.map((assignment) => assignment._id) } })
      .populate("student", "name email")
      .populate({ path: "assignment", select: "title dueAt points course", populate: { path: "course", select: "title code teacher" } })
      .sort({ submittedAt: -1 });
    return res.json({ submissions });
  } catch (error) {
    return res.status(500).json({ message: "Could not load submissions", error: error.message });
  }
};

export const submitAssignment = async (req, res) => {
  try {
    const { assignmentId, content } = req.body;
    if (!mongoose.isValidObjectId(assignmentId) || !content?.trim()) return res.status(400).json({ message: "Assignment and submission text are required" });
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment || assignment.status !== "published") return res.status(404).json({ message: "Assignment is not available" });
    const course = await Course.findOne({ _id: assignment.course, students: req.user._id });
    if (!course) return res.status(403).json({ message: "You are not enrolled in this course" });
    const submission = await Submission.findOneAndUpdate(
      { assignment: assignment._id, student: req.user._id },
      { $set: { content: content.trim(), submittedAt: new Date(), grade: null, feedback: "", gradedBy: null, gradedAt: null } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
    emitPortalEvent("assignment:submitted", { assignmentId: String(assignment._id), studentId: String(req.user._id) });
    return res.status(200).json({ submission });
  } catch (error) {
    return res.status(400).json({ message: "Could not submit assignment", error: error.message });
  }
};

export const gradeSubmission = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid submission ID" });
    const submission = await Submission.findById(req.params.id).populate("assignment");
    if (!submission) return res.status(404).json({ message: "Submission not found" });
    const course = await Course.findById(submission.assignment.course);
    if (!course || !canGradeCourse(course, req.user)) return res.status(403).json({ message: "You cannot grade this submission" });
    const grade = Number(req.body.grade);
    if (!Number.isFinite(grade) || grade < 0 || grade > submission.assignment.points) return res.status(400).json({ message: `Grade must be between 0 and ${submission.assignment.points}` });
    const beforeValue = { grade: submission.grade, feedback: submission.feedback };
    submission.grade = grade;
    submission.feedback = String(req.body.feedback || "").trim();
    submission.gradedBy = req.user._id;
    submission.gradedAt = new Date();
    await submission.save();
    await recordAudit({ actor: req.user, action: "submission.graded", targetEntity: "Submission", targetId: submission._id, beforeValue, afterValue: { grade, feedback: submission.feedback } });
    emitPortalEvent("assignment:graded", { assignmentId: String(submission.assignment._id), submissionId: String(submission._id), studentId: String(submission.student) });
    return res.json({ submission });
  } catch (error) {
    return res.status(400).json({ message: "Could not grade submission", error: error.message });
  }
};
