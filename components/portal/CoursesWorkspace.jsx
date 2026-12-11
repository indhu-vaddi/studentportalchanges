"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpen, Plus, RefreshCw, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { coursesApi, usersApi } from "@/lib/api";
import { ROLES } from "@/lib/roles";
import { useLiveUpdates } from "@/lib/useLiveUpdates";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import ClassMaterials from "@/components/portal/ClassMaterials";

const idOf = (user) => String(user?._id || user?.id || "");

export default function CoursesWorkspace() {
  const { token, user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [staff, setStaff] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [rosterCourseId, setRosterCourseId] = useState("");
  const [rosterIds, setRosterIds] = useState([]);
  const [teacherAssignments, setTeacherAssignments] = useState({});
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({ title: "", code: "", subject: "", description: "", teacherId: "", studentIds: [], term: "", academicYear: "", department: "", batchOrSection: "", weeklyPeriodsCount: 0, status: "draft", allowSelfEnrollment: false });
  const canManageClasses = [ROLES.SUPERADMIN, ROLES.COORDINATOR].includes(user?.role) || (user?.role === ROLES.ADMIN && hasPermission(user, PERMISSIONS.MANAGE_COURSES));
  const canManageRoster = canManageClasses && [ROLES.SUPERADMIN, ROLES.COORDINATOR].includes(user?.role);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await coursesApi.list(token);
      setCourses(result.courses || []);
      if (canManageClasses) {
        const userResult = await usersApi.list(token);
        const allUsers = userResult.users || [];
        setStaff(allUsers.filter((u) => u.role === ROLES.TEACHER && u.isActive));
        setStudents(allUsers.filter((u) => u.role === ROLES.STUDENT && u.isActive));
      }
    } catch (err) {
      setError(err.message || "Could not load courses");
    } finally {
      setLoading(false);
    }
  }, [token, user, canManageClasses]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial data fetch for this workspace.
  useEffect(() => { load(); }, [load]);
  useLiveUpdates(token, load);

  const createCourse = async (event) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await coursesApi.create(token, { ...form, teacherId: user.role === ROLES.TEACHER ? idOf(user) : form.teacherId, status: user.role === ROLES.TEACHER ? "published" : form.status });
      setForm({ title: "", code: "", subject: "", description: "", teacherId: "", studentIds: [], term: "", academicYear: "", department: "", batchOrSection: "", weeklyPeriodsCount: 0, status: "draft", allowSelfEnrollment: false });
      setShowForm(false);
      setNotice("Course created.");
      await load();
    } catch (err) {
      setError(err.message || "Could not create course");
    } finally {
      setSaving(false);
    }
  };

  const enroll = async (course) => {
    try {
      await coursesApi.enroll(token, course._id);
      setNotice(`You are enrolled in ${course.title}.`);
      await load();
    } catch (err) { setError(err.message || "Could not enroll"); }
  };

  const changeStatus = async (course, status) => {
    try {
      await coursesApi.update(token, course._id, { status });
      setNotice(`Course ${status === "published" ? "published" : "archived"}.`);
      await load();
    } catch (err) { setError(err.message || "Could not update course"); }
  };

  const toggleSelfEnrollment = async (course) => {
    try {
      await coursesApi.update(token, course._id, { allowSelfEnrollment: !course.allowSelfEnrollment });
      setNotice(course.allowSelfEnrollment ? "Self-enrollment closed." : "Self-enrollment enabled.");
      await load();
    } catch (err) { setError(err.message || "Could not update enrollment settings"); }
  };

  const openRoster = (course) => {
    setRosterCourseId(String(course._id));
    setRosterIds((course.students || []).map(idOf));
  };

  const saveRoster = async (event) => {
    event.preventDefault();
    try {
      await coursesApi.update(token, rosterCourseId, { studentIds: rosterIds });
      setRosterCourseId("");
      setNotice("Course roster updated.");
      await load();
    } catch (err) { setError(err.message || "Could not update the course roster"); }
  };

  const assignTeacher = async (course) => {
    const teacherId = teacherAssignments[course._id] || idOf(course.teacher);
    if (!teacherId) return setError("Choose a teacher first.");
    try { await coursesApi.update(token, course._id, { teacherId }); setNotice("Teacher assignment updated."); await load(); }
    catch (err) { setError(err.message || "Could not assign this teacher"); }
  };

  const remove = async (course) => {
    if (!window.confirm(`Permanently delete ${course.title}, its assignments, submissions, calendar events, and announcements?`)) return;
    try { await coursesApi.remove(token, course._id); setNotice("Course deleted."); await load(); }
    catch (err) { setError(err.message || "Could not delete course"); }
  };

  const filtered = courses.filter((course) => `${course.title} ${course.code} ${course.subject} ${course.teacher?.name}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3"><span className="rounded-xl bg-blue-50 p-2.5 text-blue-700"><BookOpen className="h-5 w-5" /></span><div><h2 className="font-semibold text-slate-900">Course catalog</h2><p className="text-xs text-slate-500">{courses.length} {courses.length === 1 ? "course" : "courses"} in your access scope</p></div></div>
        <div className="flex flex-wrap items-center gap-2"><input aria-label="Search courses" placeholder="Search courses..." value={search} onChange={(event) => setSearch(event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-700" /><button type="button" onClick={load} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw className="h-4 w-4" />Refresh</button>{canManageClasses && <button onClick={() => setShowForm((value) => !value)} className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-900"><Plus className="h-4 w-4" />New class</button>}</div>
      </div>
      {user?.role === ROLES.ADMIN && (() => {
        const expiring = courses.filter(c => c.expirationStatus === "expiring-soon");
        const expired = courses.filter(c => c.expirationStatus === "expired");
        const active = courses.filter(c => c.expirationStatus === "active");
        const date = value => value ? new Date(value).toLocaleDateString() : "—";
        return <section className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-bold text-slate-900">Course expiring</h3><p className="mt-1 text-sm text-slate-500">Track the 180-day course access policy and upcoming expiration dates.</p></div><span className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800">180-day policy</span></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3"><div className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">Active courses</p><p className="mt-1 text-2xl font-bold text-slate-900">{active.length}</p></div><div className="rounded-xl bg-amber-50 p-4"><p className="text-xs text-amber-800">Expiring within 30 days</p><p className="mt-1 text-2xl font-bold text-amber-900">{expiring.length}</p></div><div className="rounded-xl bg-red-50 p-4"><p className="text-xs text-red-700">Expired courses</p><p className="mt-1 text-2xl font-bold text-red-900">{expired.length}</p></div></div>
          {expiring.length + expired.length === 0 ? <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">No courses are expiring in the next 30 days.</p> : <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead className="text-xs text-slate-500"><tr><th className="p-3">Course</th><th className="p-3">Expiration date</th><th className="p-3">Remaining</th><th className="p-3">Status</th></tr></thead><tbody>{[...expiring,...expired].sort((a,b)=>new Date(a.expiresAt)-new Date(b.expiresAt)).map(c=><tr key={c._id} className="border-t border-slate-100"><td className="p-3"><b>{c.title}</b><p className="text-xs text-slate-500">{c.code}</p></td><td className="p-3">{date(c.expiresAt)}</td><td className="p-3">{c.expirationStatus === "expired" ? `${Math.max(0,Math.ceil((Date.now()-new Date(c.expiresAt))/86400000))} days overdue` : `${Math.max(0,Math.ceil((new Date(c.expiresAt)-Date.now())/86400000))} days`}</td><td className="p-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${c.expirationStatus === "expired" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>{c.expirationStatus === "expired" ? "Expired" : "Expiring soon"}</span></td></tr>)}</tbody></table></div>}
        </section>;
      })()}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {showForm && <form onSubmit={createCourse} className="grid gap-4 rounded-2xl border border-blue-100 bg-white p-5 shadow-sm md:grid-cols-2">
        <h3 className="text-base font-semibold md:col-span-2">Create course</h3>
        <label className="text-xs font-medium text-slate-700">Course name<input required maxLength={120} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium text-slate-700">Course code<input required maxLength={24} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="BIO-101" className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium text-slate-700">Subject<input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium text-slate-700">Term / year<input value={form.term} onChange={(e) => setForm({ ...form, term: e.target.value })} placeholder="Semester 1 · 2026" className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium text-slate-700">Academic year<input value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} placeholder="2026–2027" className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium text-slate-700">Department<input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium text-slate-700">Batch / section<input value={form.batchOrSection} onChange={(e) => setForm({ ...form, batchOrSection: e.target.value })} placeholder="CS-2026-A" className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium text-slate-700">Weekly periods<input type="number" min="0" max="100" value={form.weeklyPeriodsCount} onChange={(e) => setForm({ ...form, weeklyPeriodsCount: Number(e.target.value) })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label>
        {canManageClasses && <label className="text-xs font-medium text-slate-700">Assign teacher<select required value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="">Select a teacher</option>{staff.map((teacher) => <option key={idOf(teacher)} value={idOf(teacher)}>{teacher.name} · {teacher.email}</option>)}</select></label>}
        {canManageRoster && <label className="text-xs font-medium text-slate-700">Enroll students<select multiple value={form.studentIds} onChange={(e) => setForm({ ...form, studentIds: Array.from(e.target.selectedOptions, (option) => option.value) })} className="mt-1.5 block min-h-24 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">{students.map((student) => <option key={idOf(student)} value={idOf(student)}>{student.name} · {student.email}</option>)}</select><span className="mt-1 block text-[11px] text-slate-500">Use Ctrl/Command to select multiple students.</span></label>}
        <label className="text-xs font-medium text-slate-700 md:col-span-2">Course description<textarea rows={3} maxLength={4000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label>
        <div className="flex flex-wrap gap-5 md:col-span-2">{canManageClasses && <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.status === "published"} onChange={(e) => setForm({ ...form, status: e.target.checked ? "published" : "draft" })} />Publish immediately</label>}<label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={form.allowSelfEnrollment} onChange={(e) => setForm({ ...form, allowSelfEnrollment: e.target.checked })} />Allow students to self-enroll</label></div>
        <div className="flex justify-end gap-2 md:col-span-2"><button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button><button disabled={saving} className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? "Saving..." : "Save course"}</button></div>
      </form>}

      {loading ? <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading courses...</p> : filtered.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No courses found. Create a course or check back after one is assigned to you.</p> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map((course) => {
        const enrolled = course.isEnrolled || course.students?.some((student) => idOf(student) === idOf(user));
        return <article key={course._id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><div className="flex items-start justify-between gap-3"><span className="rounded-lg bg-blue-50 p-2 text-blue-800"><BookOpen className="h-5 w-5" /></span><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${course.status === "published" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{course.status}</span></div><p className="mt-4 text-xs font-bold uppercase tracking-widest text-blue-700">{course.code}{course.subject ? ` · ${course.subject}` : ""}</p><h3 className="mt-1 text-lg font-bold text-slate-900">{course.title}</h3><p className="mt-2 line-clamp-3 min-h-12 text-sm leading-6 text-slate-500">{course.description || "Course description has not been added."}</p><div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500"><span>{course.teacher?.name || "Teacher to be assigned"}{course.term && ` · ${course.term}`}</span><span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{course.studentCount || course.students?.length || 0}</span></div>{canManageClasses && <div className="mt-3 flex gap-2"><select aria-label={`Assign teacher for ${course.title}`} value={teacherAssignments[course._id] ?? idOf(course.teacher)} onChange={(e) => setTeacherAssignments({ ...teacherAssignments, [course._id]: e.target.value })} className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"><option value="">Choose teacher</option>{staff.map((teacher) => <option key={idOf(teacher)} value={idOf(teacher)}>{teacher.name}</option>)}</select><button type="button" onClick={() => assignTeacher(course)} className="rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-800">Assign</button></div>}<div className="mt-auto flex flex-wrap gap-2 pt-4">{user?.role === ROLES.STUDENT && !enrolled && course.allowSelfEnrollment && <button type="button" onClick={() => enroll(course)} className="rounded-lg bg-blue-800 px-3 py-2 text-xs font-semibold text-white">Enroll</button>}{canManageRoster && <button type="button" onClick={() => openRoster(course)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Manage roster</button>}{canManageClasses && course.status === "draft" && <button type="button" onClick={() => changeStatus(course, "published")} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white">Publish</button>}{canManageClasses && course.status === "published" && <button type="button" onClick={() => changeStatus(course, "archived")} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Archive</button>}{course.allowSelfEnrollment && !enrolled && user?.role === ROLES.STUDENT && <span className="self-center text-xs text-slate-500">Open for enrollment</span>}</div><ClassMaterials course={course} token={token} user={user} /></article>;
      })}</div>}
      {rosterCourseId && <form onSubmit={saveRoster} className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm"><h3 className="font-semibold text-slate-900">Manage enrolled students · {courses.find((item) => String(item._id) === rosterCourseId)?.title}</h3><label className="mt-3 block text-xs font-medium text-slate-700">Select students<select multiple value={rosterIds} onChange={(e) => setRosterIds(Array.from(e.target.selectedOptions, (option) => option.value))} className="mt-1.5 block min-h-40 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">{students.map((student) => <option key={idOf(student)} value={idOf(student)}>{student.name} · {student.email}</option>)}</select><span className="mt-1 block text-[11px] text-slate-500">Use Ctrl/Command to select multiple students.</span></label><div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setRosterCourseId("")} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button><button className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white">Save roster</button></div></form>}
    </div>
  );
}
