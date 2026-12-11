"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ArrowUpRight, CalendarDays, Megaphone, Users } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import ProfileSettings from "@/components/users/ProfileSettings";
import RoleMetrics from "@/components/portal/RoleMetrics";
import UserManagementSection from "@/components/users/UserManagementSection";
import CoordinatorOperations from "@/components/portal/CoordinatorOperations";
import { useAuth } from "@/context/AuthContext";
import { announcementsApi, calendarApi, coursesApi } from "@/lib/api";
import { ROLES } from "@/lib/roles";

const dateLabel = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

export default function CoordinatorDashboard() {
  const { token } = useAuth();
  const [courses, setCourses] = useState([]);
  const [events, setEvents] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const from = new Date(); const to = new Date(Date.now() + 45 * 86400000); const [c, e, a] = await Promise.all([coursesApi.list(token), calendarApi.list(token, from.toISOString(), to.toISOString()), announcementsApi.list(token)]); setCourses(c.courses || []); setEvents(e.events || []); setAnnouncements(a.announcements || []); }
    catch (err) { setError(err.message || "Could not load coordination overview"); }
    finally { setLoading(false); }
  }, [token]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial authenticated dashboard fetch.
  useEffect(() => { load(); }, [load]);

  return <DashboardShell allowedRole={ROLES.COORDINATOR} title="Coordination dashboard" subtitle="Assigned courses, schedules, and operational updates">
    <div className="mb-6 rounded-2xl bg-gradient-to-r from-[#0c4351] to-[#138a8c] p-6 text-white shadow-sm sm:p-8"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-100">Coordinator workspace</p><h2 className="mt-2 text-2xl font-bold sm:text-3xl">Welcome to your coordination desk</h2><p className="mt-2 max-w-2xl text-sm text-teal-50">Follow assigned schedules, track upcoming activities, and keep teams informed.</p></div>
    {error && <p role="alert" className="mb-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    <RoleMetrics role="coordinator" />
    <div className="mb-7 grid gap-4 sm:grid-cols-3">{[{ label: "Assigned courses", value: courses.length, icon: Users, className: "bg-teal-50 text-teal-700" }, { label: "Upcoming events", value: events.length, icon: CalendarDays, className: "bg-blue-50 text-blue-700" }, { label: "Announcements", value: announcements.length, icon: Megaphone, className: "bg-amber-50 text-amber-700" }].map(({ label, value, icon: Icon, className }) => <article key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><span className={`inline-flex rounded-lg p-2 ${className}`}><Icon className="h-4 w-4" /></span><p className="mt-3 text-xs font-medium text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold text-slate-900">{loading ? "—" : value}</p></article>)}</div>
    <div className="grid gap-6 xl:grid-cols-2"><section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-3 flex items-center justify-between"><h3 className="font-semibold text-slate-900">Coordination schedule</h3><Link href="/calendar" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-800">Open calendar<ArrowUpRight className="h-3.5 w-3.5" /></Link></div>{events.slice(0, 6).map((event) => <div key={event._id} className="border-t border-slate-100 py-3 first:border-0"><p className="font-medium text-slate-800">{event.title}</p><p className="mt-1 text-xs text-slate-500">{event.course?.code ? `${event.course.code} · ` : ""}{dateLabel(event.startsAt)}{event.location ? ` · ${event.location}` : ""}</p></div>)}{!loading && events.length === 0 && <p className="text-sm text-slate-500">No upcoming events. Add one in the calendar.</p>}</section>
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-3 flex items-center justify-between"><h3 className="flex items-center gap-2 font-semibold text-slate-900"><Activity className="h-4 w-4 text-teal-700" />Assigned courses</h3><Link href="/courses" className="text-xs font-semibold text-blue-800">View courses</Link></div>{courses.slice(0, 6).map((course) => <div key={course._id} className="border-t border-slate-100 py-3 first:border-0"><p className="font-medium text-slate-800">{course.code} · {course.title}</p><p className="mt-1 text-xs text-slate-500">Teacher: {course.teacher?.name || "Unassigned"} · {course.studentCount || 0} students</p></div>)}{!loading && courses.length === 0 && <p className="text-sm text-slate-500">No courses are assigned to your coordination scope yet.</p>}</section></div>
    <CoordinatorOperations />
    <div className="mt-8"><ProfileSettings /></div>
    <div className="mt-8"><UserManagementSection /></div>
  </DashboardShell>;
}
