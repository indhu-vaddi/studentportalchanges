import mongoose from "mongoose";
import CalendarEvent from "../models/CalendarEvent.js";
import Course from "../models/Course.js";
import User, { ROLES } from "../models/User.js";
import { recordAudit } from "../services/audit.js";
import { emitPortalEvent } from "../services/liveEvents.js";

const idOf = (user) => String(user._id);

export const listCalendarEvents = async (req, res) => {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 30 * 86400000);
    const to = req.query.to ? new Date(req.query.to) : new Date(Date.now() + 90 * 86400000);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return res.status(400).json({ message: "Invalid calendar date range" });
    let courseIds = null;
    if (![ROLES.SUPERADMIN, ROLES.ADMIN].includes(req.user.role)) {
      const filter = req.user.role === ROLES.TEACHER ? { teacher: req.user._id }
        : req.user.role === ROLES.COORDINATOR ? { coordinator: req.user._id }
          : req.user.role === ROLES.STUDENT ? { students: req.user._id } : { _id: null };
      courseIds = (await Course.find(filter).select("_id").lean()).map((course) => course._id);
    }
    const query = { startsAt: { $gte: from, $lte: to } };
    if (courseIds) query.$or = [{ course: null }, { course: { $in: courseIds } }];
    const events = await CalendarEvent.find(query).populate("course", "title code teacher coordinator").populate("substituteTeacherId", "name").populate("createdBy", "name role").sort({ startsAt: 1 });
    return res.json({ events });
  } catch (error) {
    return res.status(500).json({ message: "Could not load calendar", error: error.message });
  }
};

export const createCalendarEvent = async (req, res) => {
  try {
    const { courseId = null, title, description, startsAt, endsAt, kind = "class", location = "", roomNumber = "", substituteTeacherId = null } = req.body;
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    if (!title?.trim() || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return res.status(400).json({ message: "Add a title and a valid start/end time" });
    let course = null;
    if (courseId) {
      if (!mongoose.isValidObjectId(courseId)) return res.status(400).json({ message: "Invalid course ID" });
      course = await Course.findById(courseId);
      if (!course) return res.status(404).json({ message: "Course not found" });
      const allowed = [ROLES.SUPERADMIN, ROLES.ADMIN].includes(req.user.role) ||
        (req.user.role === ROLES.COORDINATOR && String(course.coordinator) === idOf(req.user)) ||
        (req.user.role === ROLES.TEACHER && String(course.teacher) === idOf(req.user));
      if (!allowed) return res.status(403).json({ message: "You cannot schedule this course" });
    } else if (![ROLES.SUPERADMIN, ROLES.ADMIN].includes(req.user.role)) {
      return res.status(403).json({ message: "Choose a course within your assigned scope for this event" });
    }
    let substituteTeacher = null;
    if (substituteTeacherId) {
      if (!mongoose.isValidObjectId(substituteTeacherId)) return res.status(400).json({ message: "Invalid substitute teacher ID" });
      substituteTeacher = await User.findOne({ _id: substituteTeacherId, role: ROLES.TEACHER, isActive: true }).select("_id");
      if (!substituteTeacher) return res.status(400).json({ message: "Choose an active teacher as substitute" });
    }
    const event = await CalendarEvent.create({ course: course?._id || null, title, description, startsAt: start, endsAt: end, kind, location, roomNumber, substituteTeacherId: substituteTeacher?._id || null, scheduleVersion: 1, lastSchedulePushAt: new Date(), createdBy: req.user._id });
    await recordAudit({ actor: req.user, action: "schedule.created", targetEntity: "CalendarEvent", targetId: event._id, afterValue: { title, startsAt: start, endsAt: end, roomNumber } });
    emitPortalEvent("schedule:updated", { eventId: String(event._id), courseId: course?._id ? String(course._id) : null });
    return res.status(201).json({ event: await event.populate("course", "title code") });
  } catch (error) {
    return res.status(400).json({ message: "Could not create event", error: error.message });
  }
};

export const rescheduleCalendarEvent = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid event ID" });
    const event = await CalendarEvent.findById(req.params.id);
    if (!event) return res.status(404).json({ message: "Event not found" });
    let allowed = [ROLES.SUPERADMIN, ROLES.ADMIN].includes(req.user.role) || String(event.createdBy) === idOf(req.user);
    if (event.course && req.user.role === ROLES.COORDINATOR) {
      const course = await Course.findById(event.course).select("coordinator");
      allowed = allowed || String(course?.coordinator) === idOf(req.user);
    }
    if (event.course && req.user.role === ROLES.TEACHER) {
      const course = await Course.findById(event.course).select("teacher");
      allowed = allowed || String(course?.teacher) === idOf(req.user);
    }
    if (!allowed) return res.status(403).json({ message: "You cannot edit this schedule" });
    const beforeValue = { startsAt: event.startsAt, endsAt: event.endsAt, location: event.location, roomNumber: event.roomNumber };
    const start = req.body.startsAt !== undefined ? new Date(req.body.startsAt) : event.startsAt;
    const end = req.body.endsAt !== undefined ? new Date(req.body.endsAt) : event.endsAt;
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return res.status(400).json({ message: "Add a valid start and end time" });
    event.startsAt = start; event.endsAt = end;
    if (req.body.location !== undefined) event.location = req.body.location;
    if (req.body.roomNumber !== undefined) event.roomNumber = req.body.roomNumber;
    if (req.body.substituteTeacherId !== undefined) {
      if (req.body.substituteTeacherId && !mongoose.isValidObjectId(req.body.substituteTeacherId)) return res.status(400).json({ message: "Invalid substitute teacher ID" });
      const substitute = req.body.substituteTeacherId ? await User.findOne({ _id: req.body.substituteTeacherId, role: ROLES.TEACHER, isActive: true }).select("_id") : null;
      if (req.body.substituteTeacherId && !substitute) return res.status(400).json({ message: "Choose an active teacher as substitute" });
      event.substituteTeacherId = substitute?._id || null;
    }
    event.rescheduleReason = String(req.body.rescheduleReason || "").trim();
    event.scheduleVersion += 1;
    event.lastSchedulePushAt = new Date();
    await event.save();
    await recordAudit({ actor: req.user, action: "schedule.rescheduled", targetEntity: "CalendarEvent", targetId: event._id, beforeValue, afterValue: { startsAt: event.startsAt, endsAt: event.endsAt, location: event.location, roomNumber: event.roomNumber, rescheduleReason: event.rescheduleReason } });
    emitPortalEvent("schedule:updated", { eventId: String(event._id), courseId: event.course ? String(event.course) : null, scheduleVersion: event.scheduleVersion });
    return res.json({ event });
  } catch (error) { return res.status(400).json({ message: "Could not reschedule event", error: error.message }); }
};

export const deleteCalendarEvent = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid event ID" });
    const event = await CalendarEvent.findById(req.params.id);
    if (!event) return res.status(404).json({ message: "Event not found" });
    if (![ROLES.SUPERADMIN, ROLES.ADMIN].includes(req.user.role) && String(event.createdBy) !== idOf(req.user)) return res.status(403).json({ message: "You cannot delete this event" });
    await event.deleteOne();
    return res.json({ message: "Event deleted" });
  } catch (error) {
    return res.status(500).json({ message: "Could not delete event", error: error.message });
  }
};
