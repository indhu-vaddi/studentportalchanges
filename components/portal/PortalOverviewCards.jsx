"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpen, CalendarClock, GraduationCap, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { assignmentsApi, coursesApi, usersApi } from "@/lib/api";
import { ROLES } from "@/lib/roles";

export default function PortalOverviewCards() {
  const { token } = useAuth();
  const [data, setData] = useState({ courses: [], users: [], assignments: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    try { const [c, u, a] = await Promise.all([coursesApi.list(token), usersApi.list(token), assignmentsApi.list(token)]); setData({ courses: c.courses || [], users: u.users || [], assignments: a.assignments || [] }); setError(""); }
    catch (err) { setError(err.message || "Some dashboard metrics could not be loaded"); }
    finally { setLoading(false); }
  }, [token]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial data fetch for dashboard overview cards.
  useEffect(() => { load(); }, [load]);

  const students = data.users.filter((user) => user.role === ROLES.STUDENT);
  const staff = data.users.filter((user) => [ROLES.TEACHER, ROLES.COORDINATOR].includes(user.role));
  const upcoming = data.assignments.filter((assignment) => new Date(assignment.dueAt) >= new Date()).length;
  const cards = [
    { label: "Courses", value: data.courses.length, icon: BookOpen, className: "bg-blue-50 text-blue-700" },
    { label: "Student accounts", value: students.length, icon: GraduationCap, className: "bg-violet-50 text-violet-700" },
    { label: "Teaching and coordination staff", value: staff.length, icon: Users, className: "bg-emerald-50 text-emerald-700" },
    { label: "Upcoming assignments", value: upcoming, icon: CalendarClock, className: "bg-amber-50 text-amber-700" },
  ];

  return <section aria-label="Live portal metrics" className="mb-7"><div className="mb-3 flex items-center justify-between"><div><h2 className="text-sm font-semibold text-slate-800">Live portal overview</h2><p className="text-xs text-slate-500">Counts from the portal database</p></div>{error && <button onClick={load} className="text-xs font-semibold text-blue-800">Retry</button>}</div>{error && <p role="status" className="mb-3 text-xs text-amber-800">{error}</p>}<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(({ label, value, icon: Icon, className }) => <article key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><span className={`inline-flex rounded-lg p-2 ${className}`}><Icon className="h-4 w-4" /></span><p className="mt-3 text-xs font-medium text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold text-slate-900">{loading ? "—" : value}</p></article>)}</div></section>;
}
