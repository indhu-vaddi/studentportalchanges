"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, Megaphone, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { announcementsApi, coursesApi } from "@/lib/api";
import { ROLE_LABELS, ROLES } from "@/lib/roles";
import { useLiveUpdates } from "@/lib/useLiveUpdates";

const roles = [ROLES.ADMIN, ROLES.TEACHER, ROLES.COORDINATOR, ROLES.STUDENT];
const dateLabel = (date) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(date));

export default function AnnouncementsWorkspace() {
  const { token, user } = useAuth();
  const [announcements, setAnnouncements] = useState([]);
  const [courses, setCourses] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ title: "", body: "", courseId: "", audience: [ROLES.ADMIN, ROLES.TEACHER, ROLES.COORDINATOR, ROLES.STUDENT] });

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const [a, c] = await Promise.all([announcementsApi.list(token), coursesApi.list(token)]); setAnnouncements(a.announcements || []); setCourses(c.courses || []); }
    catch (err) { setError(err.message || "Could not load announcements"); }
    finally { setLoading(false); }
  }, [token]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial data fetch for this workspace.
  useEffect(() => { load(); }, [load]);
  useLiveUpdates(token, load);

  const create = async (event) => {
    event.preventDefault(); setSaving(true); setError("");
    try { await announcementsApi.create(token, form); setForm({ title: "", body: "", courseId: "", audience: [ROLES.ADMIN, ROLES.TEACHER, ROLES.COORDINATOR, ROLES.STUDENT] }); setFormOpen(false); setNotice("Announcement published."); await load(); }
    catch (err) { setError(err.message || "Could not publish announcement"); }
    finally { setSaving(false); }
  };

  const remove = async (announcement) => {
    if (!window.confirm(`Delete announcement “${announcement.title}”?`)) return;
    try { await announcementsApi.remove(token, announcement._id); setNotice("Announcement deleted."); await load(); }
    catch (err) { setError(err.message || "Could not delete announcement"); }
  };

  const canPost = [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COORDINATOR, ROLES.TEACHER].includes(user?.role);
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-3"><span className="rounded-xl bg-amber-50 p-2.5 text-amber-700"><Megaphone className="h-5 w-5" /></span><div><h2 className="font-semibold text-slate-900">Announcements</h2><p className="text-xs text-slate-500">Portal notices and course-specific updates</p></div></div>{canPost && <button onClick={() => setFormOpen((open) => !open)} className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-3.5 py-2 text-sm font-semibold text-white"><Plus className="h-4 w-4" />New announcement</button>}</div>
    {notice && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}{error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    {formOpen && <form onSubmit={create} className="grid gap-4 rounded-2xl border border-amber-100 bg-white p-5 shadow-sm md:grid-cols-2"><h3 className="font-semibold md:col-span-2">Publish announcement</h3><label className="text-xs font-medium text-slate-700 md:col-span-2">Title<input required maxLength={160} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700">Course{user?.role === ROLES.TEACHER ? " (required)" : " (optional)"}<select required={user?.role === ROLES.TEACHER} value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm">{user?.role !== ROLES.TEACHER && <option value="">Portal-wide (admin/coordinator only)</option>}{user?.role === ROLES.TEACHER && <option value="">Select one of your courses</option>}{courses.map((course) => <option key={course._id} value={course._id}>{course.code} · {course.title}</option>)}</select></label><fieldset className="text-xs font-medium text-slate-700"><legend>Audience</legend><div className="mt-2 flex flex-wrap gap-3">{roles.map((role) => <label key={role} className="flex items-center gap-1.5 font-normal"><input type="checkbox" checked={form.audience.includes(role)} onChange={(e) => setForm({ ...form, audience: e.target.checked ? [...form.audience, role] : form.audience.filter((item) => item !== role) })} />{ROLE_LABELS[role]}</label>)}</div></fieldset><label className="text-xs font-medium text-slate-700 md:col-span-2">Message<textarea required rows={5} maxLength={12000} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><div className="flex justify-end gap-2 md:col-span-2"><button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button><button disabled={saving || form.audience.length === 0} className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Publishing..." : "Publish"}</button></div></form>}
    {loading ? <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading announcements...</p> : announcements.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No announcements are posted for your role yet.</p> : <div className="space-y-3">{announcements.map((item) => <article key={item._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start gap-3"><span className="mt-0.5 rounded-lg bg-amber-50 p-2 text-amber-700"><Bell className="h-4 w-4" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold text-slate-900">{item.title}</h3><p className="mt-1 text-xs text-slate-500">{item.course ? `${item.course.code} · ${item.course.title} · ` : "Portal-wide · "}{item.createdBy?.name || "Portal team"} · {dateLabel(item.createdAt)}</p></div>{(user.role === ROLES.SUPERADMIN || user.role === ROLES.ADMIN || String(item.createdBy?._id) === String(user._id || user.id)) && <button onClick={() => remove(item)} aria-label={`Delete ${item.title}`} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></button>}</div><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{item.body}</p></div></div></article>)}</div>}
  </div>;
}
