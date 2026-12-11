import mongoose from "mongoose";
import Announcement from "../models/Announcement.js";
import Course from "../models/Course.js";
import { ROLES } from "../models/User.js";
import { emitPortalEvent } from "../services/liveEvents.js";

const idOf = (user) => String(user._id);

export const listAnnouncements = async (req, res) => {
  try {
    let courseIds = null;
    if ([ROLES.TEACHER, ROLES.COORDINATOR, ROLES.STUDENT].includes(req.user.role)) {
      const filter = req.user.role === ROLES.TEACHER ? { teacher: req.user._id }
        : req.user.role === ROLES.COORDINATOR ? { coordinator: req.user._id }
          : { students: req.user._id };
      courseIds = (await Course.find(filter).select("_id").lean()).map((course) => course._id);
    }
    const query = { published: true, audience: req.user.role };
    if (courseIds) query.$or = [{ course: null }, { course: { $in: courseIds } }];
    const announcements = await Announcement.find(query).populate("createdBy", "name role").populate("course", "title code").sort({ createdAt: -1 }).lean();
    return res.json({ announcements });
  } catch (error) {
    return res.status(500).json({ message: "Could not load announcements", error: error.message });
  }
};

export const createAnnouncement = async (req, res) => {
  try {
    const { title, body, courseId = null, audience = Object.values(ROLES), published = true } = req.body;
    if (!title?.trim() || !body?.trim()) return res.status(400).json({ message: "Title and message are required" });
    if (!Array.isArray(audience) || !audience.length || audience.some((role) => !Object.values(ROLES).includes(role))) return res.status(400).json({ message: "Choose at least one valid audience role" });
    let course = null;
    if (courseId) {
      if (!mongoose.isValidObjectId(courseId)) return res.status(400).json({ message: "Invalid course ID" });
      course = await Course.findById(courseId);
      if (!course) return res.status(404).json({ message: "Course not found" });
      const allowed = [ROLES.SUPERADMIN, ROLES.ADMIN].includes(req.user.role) ||
        (req.user.role === ROLES.COORDINATOR && String(course.coordinator) === idOf(req.user)) ||
        (req.user.role === ROLES.TEACHER && String(course.teacher) === idOf(req.user));
      if (!allowed) return res.status(403).json({ message: "You cannot post to this course" });
    } else if (![ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COORDINATOR].includes(req.user.role)) {
      return res.status(403).json({ message: "Only administrators and coordinators can post portal-wide announcements" });
    }
    const announcement = await Announcement.create({ title, body, course: course?._id || null, audience, published: Boolean(published), createdBy: req.user._id });
    if (announcement.published) emitPortalEvent("announcement:published", { announcementId: String(announcement._id), courseId: course?._id ? String(course._id) : null, audience });
    return res.status(201).json({ announcement: await announcement.populate("createdBy", "name role") });
  } catch (error) {
    return res.status(400).json({ message: "Could not publish announcement", error: error.message });
  }
};

export const deleteAnnouncement = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid announcement ID" });
    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) return res.status(404).json({ message: "Announcement not found" });
    if (![ROLES.SUPERADMIN, ROLES.ADMIN].includes(req.user.role) && String(announcement.createdBy) !== idOf(req.user)) return res.status(403).json({ message: "You cannot delete this announcement" });
    await announcement.deleteOne();
    return res.json({ message: "Announcement deleted" });
  } catch (error) {
    return res.status(500).json({ message: "Could not delete announcement", error: error.message });
  }
};
