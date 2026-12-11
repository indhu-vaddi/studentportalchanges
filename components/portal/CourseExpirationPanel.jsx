"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CalendarClock, CheckCircle2 } from "lucide-react";
import { coursesApi } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const dateLabel = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));

export default function CourseExpirationPanel() {
  const { token } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    let active = true;
    coursesApi.list(token).then((result) => {
      if (active) setCourses(result.courses || []);
    }).catch((err) => {
      if (active) setError(err.message || "Unable to load course expiry information");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  const notices = useMemo(() => courses
    .filter((course) => course.expirationStatus === "expired" || course.expirationStatus === "expiring-soon")
    .sort((a, b) => new Date(a.expiresAt) - new Date(b.expiresAt)), [courses]);

  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><div className="flex items-center gap-2"><CalendarClock className="h-5 w-5 text-blue-700"/><h2 className="text-lg font-bold text-slate-900">Automatic course expiration</h2></div><p className="mt-1 text-sm text-slate-500">Courses expire automatically 180 days after creation.</p></div>
      <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">180-day policy</span>
    </div>
    <div className="mt-4 grid gap-3 sm:grid-cols-3">
      {[{label:"Total courses",value:courses.length},{label:"Expiring within 30 days",value:courses.filter(c=>c.expirationStatus==="expiring-soon").length},{label:"Expired courses",value:courses.filter(c=>c.expirationStatus==="expired").length}].map(item=><div key={item.label} className="rounded-xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{item.label}</p><p className="mt-1 text-2xl font-bold text-slate-900">{loading?"—":item.value}</p></div>)}
    </div>
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div className="mt-4 space-y-2">
      {loading ? <p className="py-4 text-sm text-slate-500">Loading expiration notifications…</p> : notices.length ? notices.map(course=><article key={course._id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{course.title} <span className="font-normal text-slate-500">({course.code})</span></p><p className="mt-1 text-xs text-slate-500">Expires {dateLabel(course.expiresAt)}</p></div><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${course.expirationStatus==="expired"?"bg-red-50 text-red-700":"bg-amber-50 text-amber-700"}`}>{course.expirationStatus==="expired"?<AlertTriangle className="h-3.5 w-3.5"/>:<CalendarClock className="h-3.5 w-3.5"/>}{course.expirationStatus==="expired"?"Expired":"Expiring soon"}</span></article>) : <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4"/>No courses are expiring in the next 30 days.</div>}
    </div>
  </section>;
}
