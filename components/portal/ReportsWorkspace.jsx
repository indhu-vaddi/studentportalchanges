"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, BookOpen, ClipboardCheck, GraduationCap, UserCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLiveUpdates } from "@/lib/useLiveUpdates";
import { assignmentsApi, attendanceApi, coursesApi } from "@/lib/api";

export default function ReportsWorkspace() {
  const { token } = useAuth();
  const [courses, setCourses] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const [c, s, a] = await Promise.all([coursesApi.list(token), assignmentsApi.submissions(token), attendanceApi.list(token)]); setCourses(c.courses || []); setSubmissions(s.submissions || []); setAttendance(a.records || []); }
    catch (err) { setError(err.message || "Could not load reports"); }
    finally { setLoading(false); }
  }, [token]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial data fetch for live reports.
  useEffect(() => { load(); }, [load]);
  useLiveUpdates(token, load);

  const presentRate = attendance.length ? Math.round((attendance.filter((record) => record.status === "present").length / attendance.length) * 100) : 0;
  const pending = submissions.filter((submission) => submission.grade === null || submission.grade === undefined).length;
  const metrics = [
    { label: "Courses in scope", value: courses.length, icon: BookOpen, className: "bg-blue-50 text-blue-700" },
    { label: "Course enrollments", value: courses.reduce((total, course) => total + (course.studentCount || 0), 0), icon: GraduationCap, className: "bg-violet-50 text-violet-700" },
    { label: "Submitted work", value: submissions.length, icon: ClipboardCheck, className: "bg-indigo-50 text-indigo-700" },
    { label: "Ungraded submissions", value: pending, icon: UserCheck, className: "bg-amber-50 text-amber-700" },
  ];

  const courseRows = useMemo(() => courses.map((course) => {
    const courseSubmissions = submissions.filter((submission) => String(submission.assignment?.course?._id || submission.assignment?.course) === String(course._id));
    const graded = courseSubmissions.filter((submission) => submission.grade !== null && submission.grade !== undefined).length;
    return { ...course, courseSubmissions, graded, rate: courseSubmissions.length ? Math.round((graded / courseSubmissions.length) * 100) : 0 };
  }), [courses, submissions]);

  return <div className="space-y-6">
    {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error} <button onClick={load} className="font-semibold underline">Retry</button></p>}
    <section><div className="mb-3 flex items-center gap-2"><BarChart3 className="h-4 w-4 text-blue-800" /><div><h2 className="text-sm font-semibold text-slate-800">Live learning reports</h2><p className="text-xs text-slate-500">Calculated from courses, submissions, and attendance currently in the portal.</p></div></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(({ label, value, icon: Icon, className }) => <article key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><span className={`inline-flex rounded-lg p-2 ${className}`}><Icon className="h-4 w-4" /></span><p className="mt-3 text-xs font-medium text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold text-slate-900">{loading ? "—" : value}</p></article>)}</div></section>
    <section className="grid gap-5 xl:grid-cols-[1.4fr_1fr]"><div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="font-semibold text-slate-900">Course activity</h3><p className="mt-1 text-xs text-slate-500">Submission grading progress by course</p>{loading ? <p className="py-8 text-sm text-slate-500">Loading report data...</p> : courseRows.length ? <div className="mt-4 space-y-4">{courseRows.map((course) => <div key={course._id}><div className="mb-1.5 flex flex-wrap justify-between gap-2 text-sm"><span className="font-medium text-slate-800">{course.code} · {course.title}</span><span className="text-xs text-slate-500">{course.graded}/{course.courseSubmissions.length} graded · {course.studentCount || 0} students</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-700 transition-all" style={{ width: `${course.rate}%` }} /></div></div>)}</div> : <p className="py-8 text-sm text-slate-500">No courses are in your access scope.</p>}</div>
      <div className="space-y-5"><article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="font-semibold text-slate-900">Attendance snapshot</h3><p className="mt-1 text-xs text-slate-500">Present marks as a share of recorded attendance entries</p><div className="mt-5 flex items-end gap-3"><p className="text-4xl font-bold text-slate-900">{loading ? "—" : attendance.length ? `${presentRate}%` : "—"}</p><p className="pb-1 text-xs text-slate-500">{attendance.length} records</p></div><div className="mt-4 flex flex-wrap gap-2">{["present", "late", "absent", "excused"].map((status) => <span key={status} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-600">{status}: {attendance.filter((record) => record.status === status).length}</span>)}</div></article><article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="font-semibold text-slate-900">Submission status</h3><div className="mt-3 grid grid-cols-2 gap-3"><div className="rounded-xl bg-emerald-50 p-3"><p className="text-xs text-emerald-800">Graded</p><p className="mt-1 text-xl font-bold text-emerald-900">{loading ? "—" : submissions.length - pending}</p></div><div className="rounded-xl bg-amber-50 p-3"><p className="text-xs text-amber-800">Waiting review</p><p className="mt-1 text-xl font-bold text-amber-900">{loading ? "—" : pending}</p></div></div></article></div>
    </section>
  </div>;
}
