"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Clock3, MapPin, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { assignmentsApi, calendarApi, coursesApi } from "@/lib/api";
import { ROLES } from "@/lib/roles";
import { useLiveUpdates } from "@/lib/useLiveUpdates";

const formatDate = (value) => new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(value));

export default function CalendarWorkspace() {
  const { token, user } = useAuth();
  const [events, setEvents] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ title: "", description: "", courseId: "", startsAt: "", endsAt: "", kind: "class", location: "", roomNumber: "", substituteTeacherId: "", rescheduleReason: "" });
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [scheduleDraft, setScheduleDraft] = useState({ startsAt: "", endsAt: "", location: "", roomNumber: "", rescheduleReason: "" });

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const from = new Date();
    const to = new Date(Date.now() + 90 * 86400000);
    try {
      const [calendarData, assignmentData, courseData] = await Promise.all([
        calendarApi.list(token, from.toISOString(), to.toISOString()), assignmentsApi.list(token), coursesApi.list(token),
      ]);
      setEvents(calendarData.events || []); setAssignments(assignmentData.assignments || []); setCourses(courseData.courses || []);
    } catch (err) { setError(err.message || "Could not load calendar"); }
    finally { setLoading(false); }
  }, [token]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial data fetch for this workspace.
  useEffect(() => { load(); }, [load]);
  useLiveUpdates(token, load);

  const create = async (event) => {
    event.preventDefault(); setSaving(true); setError("");
    try {
      await calendarApi.create(token, { ...form, courseId: form.courseId || null, startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString() });
      setForm({ title: "", description: "", courseId: "", startsAt: "", endsAt: "", kind: "class", location: "", roomNumber: "", substituteTeacherId: "", rescheduleReason: "" }); setFormOpen(false); setNotice("Calendar event created."); await load();
    } catch (err) { setError(err.message || "Could not create event"); }
    finally { setSaving(false); }
  };

  const deleteEvent = async (event) => {
    if (!window.confirm(`Delete “${event.title}”?`)) return;
    try { await calendarApi.remove(token, event._id); setNotice("Calendar event deleted."); await load(); }
    catch (err) { setError(err.message || "Could not delete event"); }
  };

  const openReschedule = (event) => {
    const localInput = (value) => {
      const date = new Date(value);
      return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    };
    setRescheduleTarget(event);
    setScheduleDraft({ startsAt: localInput(event.startsAt), endsAt: localInput(event.endsAt), location: event.location || "", roomNumber: event.roomNumber || "", substituteTeacherId: String(event.substituteTeacherId?._id || event.substituteTeacherId || ""), rescheduleReason: "" });
  };

  const saveReschedule = async (event) => {
    event.preventDefault(); setSaving(true); setError("");
    try {
      await calendarApi.update(token, rescheduleTarget._id, { ...scheduleDraft, startsAt: new Date(scheduleDraft.startsAt).toISOString(), endsAt: new Date(scheduleDraft.endsAt).toISOString() });
      setNotice("Schedule updated and shared with the course."); setRescheduleTarget(null); await load();
    } catch (err) { setError(err.message || "Could not update this schedule"); }
    finally { setSaving(false); }
  };

  const timeline = useMemo(() => [
    ...events.map((event) => ({ ...event, entryType: "event", when: event.startsAt })),
    ...assignments.map((assignment) => ({ ...assignment, entryType: "assignment", when: assignment.dueAt })),
  ].sort((a, b) => new Date(a.when) - new Date(b.when)), [events, assignments]);
  const substituteTeachers = [...new Map(courses.map((course) => course.teacher).filter(Boolean).map((teacher) => [String(teacher._id || teacher), teacher])).values()];

  const canCreate = [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COORDINATOR, ROLES.TEACHER].includes(user?.role);
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-3"><span className="rounded-xl bg-cyan-50 p-2.5 text-cyan-700"><CalendarDays className="h-5 w-5" /></span><div><h2 className="font-semibold text-slate-900">Academic calendar</h2><p className="text-xs text-slate-500">Upcoming class events and assignment deadlines</p></div></div>{canCreate && <button onClick={() => setFormOpen((open) => !open)} className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-3.5 py-2 text-sm font-semibold text-white"><Plus className="h-4 w-4" />Add event</button>}</div>
    {notice && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}{error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    {formOpen && <form onSubmit={create} className="grid gap-4 rounded-2xl border border-cyan-100 bg-white p-5 shadow-sm md:grid-cols-2"><h3 className="font-semibold md:col-span-2">Create calendar event</h3><label className="text-xs font-medium text-slate-700 md:col-span-2">Event title<input required maxLength={160} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700">Course{user?.role === ROLES.TEACHER ? " (required)" : " (optional)"}<select required={[ROLES.TEACHER, ROLES.COORDINATOR].includes(user?.role)} value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">{![ROLES.TEACHER, ROLES.COORDINATOR].includes(user?.role) && <option value="">Portal-wide (admins only)</option>}{[ROLES.TEACHER, ROLES.COORDINATOR].includes(user?.role) && <option value="">Select one of your courses</option>}{courses.map((course) => <option key={course._id} value={course._id}>{course.code} · {course.title}</option>)}</select></label><label className="text-xs font-medium text-slate-700">Event type<select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="class">Class</option><option value="exam">Exam</option><option value="meeting">Meeting</option><option value="event">Event</option></select></label><label className="text-xs font-medium text-slate-700">Starts<input required type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700">Ends<input required type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700">Location<input maxLength={200} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700">Room number<input value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700">Substitute teacher<select value={form.substituteTeacherId} onChange={(e) => setForm({ ...form, substituteTeacherId: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="">No substitute</option>{substituteTeachers.map((teacher) => <option key={teacher._id || teacher} value={teacher._id || teacher}>{teacher.name || "Course teacher"}</option>)}</select></label><label className="text-xs font-medium text-slate-700">Details<textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><div className="flex justify-end gap-2 md:col-span-2"><button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button><button disabled={saving} className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white">{saving ? "Saving..." : "Save event"}</button></div></form>}
    {loading ? <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading your calendar...</p> : timeline.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">Your upcoming classes, events, and deadlines will appear here.</p> : <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-100 px-5 py-4"><h3 className="font-semibold text-slate-900">Next 90 days</h3><p className="mt-1 text-xs text-slate-500">Times shown in your browser’s local timezone.</p></div><div className="divide-y divide-slate-100">{timeline.map((item) => <article key={`${item.entryType}-${item._id}`} className="flex flex-wrap items-start gap-4 px-5 py-4"><div className={`mt-1 flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl text-xs font-bold ${item.entryType === "assignment" ? "bg-indigo-50 text-indigo-700" : "bg-cyan-50 text-cyan-700"}`}><span>{new Intl.DateTimeFormat(undefined, { month: "short" }).format(new Date(item.when))}</span><span className="text-base">{new Date(item.when).getDate()}</span></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${item.entryType === "assignment" ? "bg-indigo-50 text-indigo-700" : "bg-cyan-50 text-cyan-700"}`}>{item.entryType === "assignment" ? "Due" : item.kind}</span>{item.course && <span className="text-xs text-slate-500">{item.course.code} · {item.course.title}</span>}</div><h4 className="mt-1 font-semibold text-slate-900">{item.title}</h4>{item.description && <p className="mt-1 text-sm text-slate-500">{item.description}</p>}<p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500"><span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{formatDate(item.when)}{item.entryType === "event" && item.endsAt ? ` – ${formatDate(item.endsAt)}` : ""}</span>{item.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{item.location}</span>}{item.roomNumber && <span>Room {item.roomNumber}</span>}{item.substituteTeacherId?.name && <span>Substitute: {item.substituteTeacherId.name}</span>}</p></div>{item.entryType === "event" && (user.role === ROLES.SUPERADMIN || user.role === ROLES.ADMIN || String(item.createdBy?._id) === String(user._id || user.id) || (user.role === ROLES.COORDINATOR && String(item.course?.coordinator) === String(user._id || user.id)) || (user.role === ROLES.TEACHER && String(item.course?.teacher) === String(user._id || user.id))) && <div className="flex gap-1"><button onClick={() => openReschedule(item)} className="rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-blue-800">Reschedule</button><button onClick={() => deleteEvent(item)} aria-label={`Delete ${item.title}`} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></button></div>}</article>)}</div></div>}
    {rescheduleTarget && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"><form onSubmit={saveReschedule} className="grid max-h-[90vh] w-full max-w-xl gap-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl sm:grid-cols-2"><div className="sm:col-span-2"><h2 className="text-lg font-bold text-slate-900">Reschedule {rescheduleTarget.title}</h2><p className="mt-1 text-xs text-slate-500">The new schedule will be sent to connected course workspaces.</p></div><label className="text-xs font-medium text-slate-700">New start<input required type="datetime-local" value={scheduleDraft.startsAt} onChange={(e) => setScheduleDraft({ ...scheduleDraft, startsAt: e.target.value })} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700">New end<input required type="datetime-local" value={scheduleDraft.endsAt} onChange={(e) => setScheduleDraft({ ...scheduleDraft, endsAt: e.target.value })} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700">Location<input value={scheduleDraft.location} onChange={(e) => setScheduleDraft({ ...scheduleDraft, location: e.target.value })} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700">Room number<input value={scheduleDraft.roomNumber} onChange={(e) => setScheduleDraft({ ...scheduleDraft, roomNumber: e.target.value })} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700">Substitute teacher<select value={scheduleDraft.substituteTeacherId || ""} onChange={(e) => setScheduleDraft({ ...scheduleDraft, substituteTeacherId: e.target.value })} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="">No substitute</option>{substituteTeachers.map((teacher) => <option key={teacher._id || teacher} value={teacher._id || teacher}>{teacher.name || "Course teacher"}</option>)}</select></label><label className="text-xs font-medium text-slate-700 sm:col-span-2">Reason for rescheduling<input required maxLength={1000} value={scheduleDraft.rescheduleReason} onChange={(e) => setScheduleDraft({ ...scheduleDraft, rescheduleReason: e.target.value })} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setRescheduleTarget(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button><button disabled={saving} className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white">{saving ? "Saving..." : "Save new schedule"}</button></div></form></div>}
  </div>;
}
