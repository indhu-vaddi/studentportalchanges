import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink } from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import Course from "../models/Course.js";
import CourseMaterial from "../models/CourseMaterial.js";
import { ROLES } from "../models/User.js";
import { hasPermission, PERMISSIONS } from "../middleware/permissions.js";
import { recordAudit } from "../services/audit.js";
import { emitPortalEvent } from "../services/liveEvents.js";

export const materialDirectory = path.resolve("uploads", "class-materials");

export async function canViewCourse(course, user) {
  if ([ROLES.SUPERADMIN, ROLES.ADMIN].includes(user.role)) return true;
  if (user.role === ROLES.COORDINATOR) return String(course.coordinator) === String(user._id);
  if (user.role === ROLES.TEACHER) return String(course.teacher) === String(user._id);
  return user.role === ROLES.STUDENT && course.students.some((id) => String(id) === String(user._id));
}

async function loadCourse(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) { res.status(400).json({ message: "Invalid course ID" }); return null; }
  const course = await Course.findById(req.params.id);
  if (!course) { res.status(404).json({ message: "Course not found" }); return null; }
  if (!await canViewCourse(course, req.user)) { res.status(403).json({ message: "You cannot access this class" }); return null; }
  return course;
}

export async function listCourseMaterials(req, res) {
  try {
    const course = await loadCourse(req, res);
    if (!course) return;
    const materials = await CourseMaterial.find({ course: course._id }).populate("uploadedBy", "name role").sort({ createdAt: -1 }).lean();
    return res.json({ materials });
  } catch (error) { return res.status(500).json({ message: "Could not load class files", error: error.message }); }
}

export async function uploadCourseMaterial(req, res) {
  try {
    const course = await loadCourse(req, res);
    if (!course) { if (req.file) await unlink(req.file.path).catch(() => {}); return; }
    if (!hasPermission(req.user, PERMISSIONS.UPLOAD_MATERIALS) || (req.user.role === ROLES.COORDINATOR && String(course.coordinator) !== String(req.user._id))) {
      if (req.file) await unlink(req.file.path).catch(() => {});
      return res.status(403).json({ message: "Only an authorized coordinator can upload to this class" });
    }
    if (!req.file) return res.status(400).json({ message: "Select a PDF file" });
    const header = await readFile(req.file.path).then((data) => data.subarray(0, 5).toString("ascii"));
    if (header !== "%PDF-") { await unlink(req.file.path).catch(() => {}); return res.status(400).json({ message: "The selected file is not a valid PDF" }); }
    const material = await CourseMaterial.create({ course: course._id, originalName: path.basename(req.file.originalname).slice(0, 180), storedName: path.basename(req.file.filename), size: req.file.size, uploadedBy: req.user._id });
    await recordAudit({ actor: req.user, action: "course.material.uploaded", targetEntity: "CourseMaterial", targetId: material._id, afterValue: { courseId: String(course._id), originalName: material.originalName, size: material.size } });
    emitPortalEvent("course:updated", { courseId: String(course._id) });
    return res.status(201).json({ material: await material.populate("uploadedBy", "name role") });
  } catch (error) {
    if (req.file) await unlink(req.file.path).catch(() => {});
    return res.status(400).json({ message: "Could not upload this PDF", error: error.message });
  }
}

export async function downloadCourseMaterial(req, res) {
  try {
    const course = await loadCourse(req, res);
    if (!course) return;
    if (!mongoose.isValidObjectId(req.params.materialId)) return res.status(400).json({ message: "Invalid file ID" });
    const material = await CourseMaterial.findOne({ _id: req.params.materialId, course: course._id });
    if (!material) return res.status(404).json({ message: "Class file not found" });
    const safePath = path.resolve(materialDirectory, material.storedName);
    if (!safePath.startsWith(`${materialDirectory}${path.sep}`)) return res.status(400).json({ message: "Invalid file path" });
    return res.download(safePath, material.originalName);
  } catch (error) { return res.status(404).json({ message: "Could not download this PDF", error: error.message }); }
}

export async function deleteCourseMaterial(req, res) {
  try {
    const course = await loadCourse(req, res);
    if (!course) return;
    if (![ROLES.COORDINATOR, ROLES.SUPERADMIN].includes(req.user.role) || !hasPermission(req.user, PERMISSIONS.UPLOAD_MATERIALS) || (req.user.role === ROLES.COORDINATOR && String(course.coordinator) !== String(req.user._id))) return res.status(403).json({ message: "You cannot remove files from this class" });
    const material = await CourseMaterial.findOneAndDelete({ _id: req.params.materialId, course: course._id });
    if (!material) return res.status(404).json({ message: "Class file not found" });
    await unlink(path.join(materialDirectory, material.storedName)).catch(() => {});
    await recordAudit({ actor: req.user, action: "course.material.deleted", targetEntity: "CourseMaterial", targetId: material._id, beforeValue: { originalName: material.originalName, courseId: String(course._id) } });
    emitPortalEvent("course:updated", { courseId: String(course._id) });
    return res.json({ message: "Class PDF removed" });
  } catch (error) { return res.status(400).json({ message: "Could not remove this PDF", error: error.message }); }
}

export async function saveUploadedFile(req, res, next) {
  try { await mkdir(materialDirectory, { recursive: true }); return next(); }
  catch (error) { return res.status(500).json({ message: "Could not prepare class file storage", error: error.message }); }
}

export function uniqueStoredName() { return `${randomUUID()}.pdf`; }
