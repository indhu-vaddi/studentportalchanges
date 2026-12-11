"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen, CalendarClock, CheckCircle2, ClipboardList, Megaphone } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import ProfileSettings from "@/components/users/ProfileSettings";
import IssueReporter from "@/components/portal/IssueReporter";
import RoleMetrics from "@/components/portal/RoleMetrics";
import { useAuth } from "@/context/AuthContext";
import { announcementsApi, assignmentsApi, calendarApi, coursesApi } from "@/lib/api";
import { ROLES } from "@/lib/roles";

const dateLabel = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

export default function StudentDashboard() {
  const { token, user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const from = new Date(); const to = new Date(Date.now() + 30 * 86400000);
      const [c, a, n, e] = await Promise.all([coursesApi.list(token), assignmentsApi.list(token), announcementsApi.list(token), calendarApi.list(token, from.toISOString(), to.toISOString())]);
      setCourses(c.courses || []); setAssignments(a.assignments || []); setAnnouncements(n.announcements || []); setEvents(e.events || []);
      setCurrentTime(Date.now());
    } catch (err) { setError(err.message || "Could not load your dashboard"); }
    finally { setLoading(false); }
  }, [token]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial authenticated dashboard fetch.
  useEffect(() => { load(); }, [load]);

  const enrolled = courses.filter((course) => course.isEnrolled);
  const todo = assignments.filter((assignment) => !assignment.mySubmission);
  const dueSoon = currentTime ? assignments.filter((assignment) => !assignment.mySubmission && new Date(assignment.dueAt).getTime() > currentTime && new Date(assignment.dueAt).getTime() < currentTime + 7 * 86400000) : [];

  return <DashboardShell allowedRole={ROLES.STUDENT} title="Student dashboard" subtitle="Your courses, upcoming work, and latest updates">
    <div className="mb-6 rounded-2xl bg-gradient-to-r from-[#172f69] via-[#3456a8] to-[#4c66cf] p-6 text-white shadow-sm sm:p-8"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-200">Your learning space</p><h2 className="mt-2 text-2xl font-bold sm:text-3xl">Welcome back, {user?.name?.split(" ")[0] || "Student"}</h2><p className="mt-2 text-sm text-blue-100">Pick up where you left off, see what is due, and stay connected with your teachers.</p></div>
    {error && <div role="alert" className="mb-5 flex items-center justify-between rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}<button onClick={load} className="font-semibold underline">Retry</button></div>}
    <RoleMetrics role="student" />
    <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[{ label: "Enrolled courses", value: enrolled.length, icon: BookOpen, className: "bg-blue-50 text-blue-700" }, { label: "To-do", value: todo.length, icon: ClipboardList, className: "bg-amber-50 text-amber-700" }, { label: "Due this week", value: dueSoon.length, icon: CalendarClock, className: "bg-rose-50 text-rose-700" }, { label: "Submitted", value: assignments.length - todo.length, icon: CheckCircle2, className: "bg-emerald-50 text-emerald-700" }].map(({ label, value, icon: Icon, className }) => <article key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><span className={`inline-flex rounded-lg p-2 ${className}`}><Icon className="h-4 w-4" /></span><p className="mt-3 text-xs font-medium text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold text-slate-900">{loading ? "—" : value}</p></article>)}</div>
    <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
      <section><div className="mb-3 flex items-center justify-between"><h3 className="text-lg font-semibold text-slate-900">My courses</h3><Link href="/courses" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-800">Browse courses<ArrowUpRight className="h-3.5 w-3.5" /></Link></div>{loading ? <div className="rounded-xl bg-white p-6 text-sm text-slate-500">Loading courses...</div> : enrolled.length ? <div className="grid gap-3 sm:grid-cols-2">{enrolled.map((course) => <article key={course._id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-xs font-bold uppercase tracking-widest text-blue-700">{course.code}</p><h4 className="mt-1 font-bold text-slate-900">{course.title}</h4><p className="mt-1 text-xs text-slate-500">Teacher: {course.teacher?.name || "TBA"}</p><p className="mt-3 line-clamp-2 text-sm text-slate-600">{course.description || "Open your course to view current work."}</p></article>)}</div> : <div className="rounded-xl border border-dashed border-slate-300 bg-white p-7 text-sm text-slate-500">You are not enrolled in a course yet. Browse the catalog to find courses open for enrollment.</div>}</section>
      <div className="space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-3 flex items-center justify-between"><h3 className="font-semibold text-slate-900">Upcoming work</h3><Link href="/assignments" className="text-xs font-semibold text-blue-800">View all</Link></div>{todo.slice(0, 4).map((assignment) => <div key={assignment._id} className="border-t border-slate-100 py-3 first:border-0"><p className="font-medium text-slate-800">{assignment.title}</p><p className="mt-1 text-xs text-slate-500">{assignment.course?.code} · Due {dateLabel(assignment.dueAt)}</p></div>)}{!loading && todo.length === 0 && <p className="text-sm text-slate-500">You are all caught up.</p>}</section>
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="mb-3 flex items-center gap-2 font-semibold text-slate-900"><CalendarClock className="h-4 w-4 text-blue-700" />Next on your calendar</h3>{events.slice(0, 3).map((event) => <p key={event._id} className="border-t border-slate-100 py-2.5 text-sm"><span className="font-medium text-slate-800">{event.title}</span><span className="mt-0.5 block text-xs text-slate-500">{dateLabel(event.startsAt)}</span></p>)}{!loading && !events.length && <p className="text-sm text-slate-500">No upcoming class events.</p>}</section>
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><h3 className="mb-3 flex items-center gap-2 font-semibold text-slate-900"><Megaphone className="h-4 w-4 text-amber-700" />Latest announcement</h3>{announcements[0] ? <><p className="font-medium text-slate-800">{announcements[0].title}</p><p className="mt-1 line-clamp-3 text-sm text-slate-600">{announcements[0].body}</p><Link href="/announcements" className="mt-3 inline-block text-xs font-semibold text-blue-800">Read announcements</Link></> : <p className="text-sm text-slate-500">No new announcements.</p>}</section>
      </div>
    </div>
    <div className="mt-8"><IssueReporter />
      <ProfileSettings /></div>
  </DashboardShell>;
}
