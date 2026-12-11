"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ClipboardList, RefreshCw, Save } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { attendanceApi, coursesApi } from "@/lib/api";
import { ROLES } from "@/lib/roles";
import { useLiveUpdates } from "@/lib/useLiveUpdates";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

const localToday = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const formatDate = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
const idOf = (user) => String(user?._id || user?.id || "");

export default function AttendanceWorkspace() {
  const { token, user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [date, setDate] = useState(() => user?.role === ROLES.STUDENT ? "" : localToday());
  const [records, setRecords] = useState([]);
  const [marks, setMarks] = useState({});
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sessionType, setSessionType] = useState("lecture");
  const [lockSession, setLockSession] = useState(false);

  const loadCourses = useCallback(async () => {
    setLoadingCourses(true);
    try {
      const data = await coursesApi.list(token);
      const nextCourses = data.courses || [];
      setCourses(nextCourses);
      setCourseId((current) => current || nextCourses[0]?._id || "");
    } catch (err) { setError(err.message || "Could not load courses"); }
    finally { setLoadingCourses(false); }
  }, [token]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Load the user's available courses on mount.
  useEffect(() => { loadCourses(); }, [loadCourses]);

  const loadRecords = useCallback(async () => {
    if (user?.role !== ROLES.STUDENT && !courseId) return;
    setLoadingRecords(true); setError("");
    try {
      const data = await attendanceApi.list(token, user?.role === ROLES.STUDENT ? undefined : courseId, date);
      const list = data.records || [];
      setRecords(list);
      setLockSession(list.some((record) => Boolean(record.attendanceLockedAt)));
      setMarks(Object.fromEntries(list.map((record) => [idOf(record.student), { status: record.status, note: record.note || "" }])));
    } catch (err) { setError(err.message || "Could not load attendance"); }
    finally { setLoadingRecords(false); }
  }, [token, user, courseId, date]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Refresh the attendance table for the selected course and date.
  useEffect(() => { loadRecords(); }, [loadRecords]);
  useLiveUpdates(token, loadRecords);

  const course = courses.find((item) => String(item._id) === String(courseId));
  const roster = useMemo(() => (course?.students || []).filter((student) => student.isActive !== false), [course]);
  const canRecord = [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COORDINATOR, ROLES.TEACHER].includes(user?.role) && hasPermission(user, PERMISSIONS.MANAGE_ATTENDANCE);
  const canOverrideLock = user?.role === ROLES.SUPERADMIN || (user?.role === ROLES.ADMIN && hasPermission(user, PERMISSIONS.MANAGE_ATTENDANCE));
  const sessionLocked = records.some((record) => Boolean(record.attendanceLockedAt));

  const save = async () => {
    setSaving(true); setError(""); setNotice("");
    try {
      const payload = roster.map((student) => ({ studentId: idOf(student), status: marks[idOf(student)]?.status || "present", note: marks[idOf(student)]?.note || "" }));
      await attendanceApi.save(token, { courseId, sessionDate: date, records: payload, sessionType, lockSession });
      setNotice("Attendance saved for this class session.");
      await loadRecords();
    } catch (err) { setError(err.message || "Could not save attendance"); }
    finally { setSaving(false); }
  };


  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-3"><span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700"><ClipboardList className="h-5 w-5" /></span><div><h2 className="font-semibold text-slate-900">Attendance</h2><p className="text-xs text-slate-500">Record and review class attendance</p></div></div><button onClick={() => { loadCourses(); loadRecords(); }} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700"><RefreshCw className="h-4 w-4" />Refresh</button></div>
    {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}{notice && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
    {user?.role !== ROLES.STUDENT && <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2"><label className="text-xs font-medium text-slate-700">Course<select value={courseId} onChange={(e) => setCourseId(e.target.value)} disabled={loadingCourses} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="">Choose course</option>{courses.map((item) => <option key={item._id} value={item._id}>{item.code} · {item.title}</option>)}</select></label><label className="text-xs font-medium text-slate-700">Class date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label>{canRecord && <><label className="text-xs font-medium text-slate-700">Session type<select value={sessionType} disabled={sessionLocked && !canOverrideLock} onChange={(e) => setSessionType(e.target.value)} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="lecture">Lecture</option><option value="lab">Lab</option><option value="tutorial">Tutorial</option></select></label><label className="flex items-center gap-2 pt-5 text-xs font-medium text-slate-700"><input type="checkbox" checked={lockSession} disabled={sessionLocked && !canOverrideLock} onChange={(e) => setLockSession(e.target.checked)} className="h-4 w-4" />Lock this session after saving</label></>}</div>}
    {user?.role === ROLES.STUDENT && <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3"><p className="text-sm text-slate-600">Your attendance history{date ? ` · ${formatDate(date)}` : " · All dates"}</p><label className="text-xs font-medium text-slate-700">Filter date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label></div>}
    {sessionLocked && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">This session is locked. Only an administrator can make corrections.</p>}
    {canRecord && course && <div className="flex flex-wrap gap-2">{["present", "absent", "late", "excused"].map((status) => <span key={status} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium capitalize text-slate-700">{status}: {roster.filter((student) => (marks[idOf(student)]?.status || "present") === status).length}</span>)}</div>}
    {loadingRecords || loadingCourses ? <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading attendance...</p> : user?.role === ROLES.STUDENT ? records.length ? <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Course</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Note</th></tr></thead><tbody className="divide-y divide-slate-100">{records.map((record) => <tr key={record._id}><td className="px-4 py-3">{formatDate(record.sessionDate)}</td><td className="px-4 py-3">{record.course?.code} · {record.course?.title}</td><td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize">{record.status}</span></td><td className="px-4 py-3 text-slate-500">{record.note || "—"}</td></tr>)}</tbody></table></div> : <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No attendance records have been posted for your account.</p> : course && canRecord ? roster.length ? <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Student</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Note (optional)</th></tr></thead><tbody className="divide-y divide-slate-100">{roster.map((student) => { const id = idOf(student); const mark = marks[id] || { status: "present", note: "" }; return <tr key={id}><td className="px-4 py-3 font-medium text-slate-900">{student.name}<span className="mt-0.5 block text-xs font-normal text-slate-500">{student.email}</span></td><td className="px-4 py-3"><select disabled={sessionLocked && !canOverrideLock} value={mark.status} onChange={(e) => setMarks({ ...marks, [id]: { ...mark, status: e.target.value } })} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm capitalize disabled:bg-slate-100"><option value="present">Present</option><option value="absent">Absent</option><option value="late">Late</option><option value="excused">Excused</option></select></td><td className="px-4 py-3"><input disabled={sessionLocked && !canOverrideLock} value={mark.note} onChange={(e) => setMarks({ ...marks, [id]: { ...mark, note: e.target.value } })} maxLength={1000} placeholder="Add a note" className="w-full min-w-40 rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100" /></td></tr>; })}</tbody></table><div className="flex justify-end border-t border-slate-100 p-4"><button disabled={saving || (sessionLocked && !canOverrideLock)} onClick={save} className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Save className="h-4 w-4" />{saving ? "Saving..." : sessionLocked ? "Unlock and save attendance" : "Save attendance"}</button></div></div> : <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">This course has no enrolled students yet.</p> : !canRecord && records.length ? <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Student</th><th className="px-4 py-3">Course</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{records.map((record) => <tr key={record._id}><td className="px-4 py-3">{record.student?.name}</td><td className="px-4 py-3">{record.course?.code} · {record.course?.title}</td><td className="px-4 py-3">{formatDate(record.sessionDate)}</td><td className="px-4 py-3 capitalize">{record.status}</td></tr>)}</tbody></table></div> : <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">Choose a course to record attendance.</p>}
  </div>;
}
