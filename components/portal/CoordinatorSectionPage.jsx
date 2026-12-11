"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity, AlertTriangle, ArrowLeft, Bell, CheckCircle2,
  Clock3, Laptop, MessageSquare, RefreshCw, Search, ShieldAlert,
  UserCheck, Users, X,
} from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import { useAuth } from "@/context/AuthContext";
import { coordinatorApi } from "@/lib/api";
import { ROLES } from "@/lib/roles";
import { useLiveUpdates } from "@/lib/useLiveUpdates";

const sections = [
  { key: "devices", label: "Device Connections", href: "/dashboard/coordinator/devices", icon: Laptop, description: "Review active student devices and disconnect sessions when needed." },
  { key: "teacher-attendance", label: "Teacher Attendance", href: "/dashboard/coordinator/teacher-attendance", icon: UserCheck, description: "Record daily teacher attendance and review recent attendance history." },
  { key: "issues", label: "Issue Management", href: "/dashboard/coordinator/issues", icon: MessageSquare, description: "Review student and teacher concerns and track their resolution." },
  { key: "alerts", label: "Student Alerts", href: "/dashboard/coordinator/alerts", icon: AlertTriangle, description: "Identify students who may need academic support." },
];

const dateLabel = (value) => value ? new Date(value).toLocaleString() : "—";
const categoryLabel = (type) => ({
  low_attendance: "Low Attendance",
  incomplete_assignment: "Incomplete Assignments",
  poor_assignment_score: "Poor Assessment Scores",
  unsubmitted_assessment: "Unsubmitted Assessments",
  declining_performance: "Declining Performance",
}[type] || String(type || "Student alert").replaceAll("_", " "));
const severityFor = (alert) => alert.type === "low_attendance" && Number(alert.value) < 60 ? "Critical" :
  ["low_attendance", "incomplete_assignment", "poor_assignment_score"].includes(alert.type) ? "Warning" : "Info";
const severityClass = (severity) => severity === "Critical" ? "bg-rose-50 text-rose-700 ring-rose-200" :
  severity === "Warning" ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-sky-50 text-sky-700 ring-sky-200";



function Metric({ icon: Icon, label, value, tone = "teal" }) {
  const tones = { teal: "bg-teal-50 text-teal-700", rose: "bg-rose-50 text-rose-700", amber: "bg-amber-50 text-amber-700", blue: "bg-blue-50 text-blue-700" };
  return <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
    <span className={`inline-flex rounded-lg p-2 ${tones[tone]}`}><Icon className="h-4 w-4" /></span>
    <p className="mt-3 text-xs font-medium text-slate-500">{label}</p>
    <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{value}</p>
  </div>;
}

function AlertsPanel({ alerts, loading, onRefresh }) {
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState("All");
  const [category, setCategory] = useState("All");
  const [selected, setSelected] = useState(null);
  const enriched = useMemo(() => alerts.map((a) => ({ ...a, severity: severityFor(a), categoryName: categoryLabel(a.type) })), [alerts]);
  const filtered = enriched.filter((a) => {
    const haystack = `${a.student?.name || ""} ${a.student?.email || ""} ${a.course?.code || ""} ${a.course?.title || ""} ${a.message || ""} ${a.categoryName}`.toLowerCase();
    return (!query || haystack.includes(query.toLowerCase())) &&
      (severity === "All" || a.severity === severity) &&
      (category === "All" || a.categoryName === category);
  });
  const counts = { All: enriched.length, Critical: enriched.filter(a => a.severity === "Critical").length, Warning: enriched.filter(a => a.severity === "Warning").length, Info: enriched.filter(a => a.severity === "Info").length };
  const categories = [...new Set(enriched.map(a => a.categoryName))];

  return <div className="space-y-5">
    <div className="rounded-2xl bg-gradient-to-r from-[#0B4F4A] to-[#188278] p-6 text-white shadow-sm sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-100">Coordinator workspace</p><h2 className="mt-2 text-2xl font-bold sm:text-3xl">Student Alerts Center</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-teal-50">Monitor attendance drops, unsubmitted work and low assessment scores. Review each case and follow up with students who may need support.</p></div>
        <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold"><span className="h-2 w-2 rounded-full bg-emerald-300" /> Live academic indicators</span>
      </div>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric icon={Bell} label="Total active alerts" value={loading ? "—" : enriched.length} tone="blue" />
      <Metric icon={ShieldAlert} label="Critical alerts" value={loading ? "—" : counts.Critical} tone="rose" />
      <Metric icon={Users} label="Students needing attention" value={loading ? "—" : new Set(enriched.map(a => String(a.student?._id || a.student?.id || a.student?.email))).size} tone="amber" />
      <Metric icon={CheckCircle2} label="Alert categories" value={loading ? "—" : categories.length} tone="teal" />
    </div>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <div><h3 className="text-lg font-bold text-slate-900">Student Alerts</h3><p className="mt-1 text-xs text-slate-500">Automatically calculated from attendance, assignments and graded submissions.</p></div>
        <button onClick={onRefresh} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"><RefreshCw className="h-3.5 w-3.5" /> Refresh data</button>
      </div>
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-col gap-3 lg:flex-row">
          <label className="relative flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search student, course or alert..." className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></label>
          <select value={severity} onChange={e => setSeverity(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700"><option>All</option><option>Critical</option><option>Warning</option><option>Info</option></select>
          <select value={category} onChange={e => setCategory(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700"><option>All</option>{categories.map(c => <option key={c}>{c}</option>)}</select>
          <button onClick={() => { setQuery(""); setSeverity("All"); setCategory("All"); }} className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Reset filters</button>
        </div>
        <div className="flex flex-wrap gap-2">{Object.entries(counts).map(([label, count]) => <button key={label} onClick={() => setSeverity(label)} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${severity === label ? "border-[#0D2346] bg-[#0D2346] text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>{label} ({count})</button>)}</div>
        {loading ? <div className="py-12 text-center text-sm text-slate-500">Loading student alerts…</div> :
          filtered.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 px-5 py-12 text-center"><Bell className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 font-semibold text-slate-700">No matching student alerts</p><p className="mt-1 text-sm text-slate-500">Try changing the search text or filters. Alerts appear when academic records meet the configured conditions.</p></div> :
          <div className="space-y-3">{filtered.map((a) => <button key={a.id} onClick={() => setSelected(a)} className="w-full rounded-xl border border-slate-200 p-4 text-left transition hover:border-teal-300 hover:bg-teal-50/30">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ring-1 ring-inset ${severityClass(a.severity)}`}>{a.severity}</span><span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{a.categoryName}</span></div>
                <h4 className="mt-2 font-semibold text-slate-900">{a.student?.name || "Student"}</h4><p className="mt-1 text-xs text-slate-500">{a.student?.email || "No email"} · {a.course?.code || "Course"} {a.course?.title ? `· ${a.course.title}` : ""}</p><p className="mt-2 text-sm text-slate-700">{a.message}</p>
              </div><span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600">View details <span aria-hidden="true">→</span></span>
            </div>
          </button>)}</div>}
      </div>
    </section>
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-label="Student alert details" onMouseDown={e => { if (e.target === e.currentTarget) setSelected(null); }}>
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 p-5"><div><p className="text-xs font-bold uppercase tracking-wider text-teal-700">Alert details</p><h3 className="mt-1 text-xl font-bold text-slate-900">{selected.student?.name || "Student record"}</h3><p className="mt-1 text-xs text-slate-500">{selected.student?.email || "No email available"}</p></div><button onClick={() => setSelected(null)} aria-label="Close details" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button></div>
        <div className="space-y-4 p-5"><div className="flex flex-wrap gap-2"><span className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${severityClass(selected.severity)}`}>{selected.severity}</span><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{selected.categoryName}</span></div>
          <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Alert summary</p><p className="mt-2 text-sm leading-6 text-slate-800">{selected.message}</p></div>
          <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-slate-200 p-3"><p className="text-xs text-slate-500">Course</p><p className="mt-1 text-sm font-semibold text-slate-900">{selected.course?.code || "—"} · {selected.course?.title || "—"}</p></div><div className="rounded-xl border border-slate-200 p-3"><p className="text-xs text-slate-500">Metric / value</p><p className="mt-1 text-sm font-semibold text-slate-900">{String(selected.value ?? "—")}</p></div></div>
          <p className="text-xs text-slate-500">This alert is generated from current academic records. Correcting the underlying attendance or assignment data may cause it to disappear on refresh.</p>
        </div>
        <div className="flex justify-end border-t border-slate-100 p-4"><button onClick={() => setSelected(null)} className="rounded-lg bg-[#0D2346] px-4 py-2 text-sm font-semibold text-white hover:bg-[#153260]">Close</button></div>
      </div>
    </div>}
  </div>;
}

function DevicesPanel({ sessions, loading, busy, onRevoke }) {
  return <div className="space-y-4"><div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900"><b>Device policy:</b> A student account can have a maximum of two active device connections. Review the last activity and disconnect sessions when required.</div>
    <div className="grid gap-3 sm:grid-cols-2"><Metric icon={Laptop} label="Active device sessions" value={loading ? "—" : sessions.length} tone="blue" /><Metric icon={Users} label="Students connected" value={loading ? "—" : new Set(sessions.map(s => String(s.user?._id))).size} /></div>
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="border-b border-slate-100 px-4 py-3 font-semibold text-slate-800">Active student devices</div>{loading ? <p className="p-8 text-center text-sm text-slate-500">Loading devices…</p> : sessions.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No active student device sessions.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-3">Student</th><th className="p-3">Department / batch</th><th className="p-3">Device</th><th className="p-3">Last active</th><th className="p-3">Action</th></tr></thead><tbody>{sessions.map(s => <tr key={s._id} className="border-t border-slate-100"><td className="p-3 font-semibold text-slate-800">{s.user?.name || "Student"}<p className="font-normal text-xs text-slate-500">{s.user?.email}</p></td><td className="p-3 text-slate-600">{s.user?.department || "—"} / {s.user?.batchOrSection || "—"}</td><td className="p-3 text-slate-700">{s.deviceLabel || "Unknown device"}</td><td className="p-3 text-slate-600">{dateLabel(s.lastSeenAt)}</td><td className="p-3"><button disabled={busy} onClick={() => onRevoke(s._id)} className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">Disconnect</button></td></tr>)}</tbody></table></div>}</div>
  </div>;
}

function TeacherAttendancePanel({ teachers, records, loading, busy, attendance, setAttendance, onMark }) {
  const today = new Date().toISOString().slice(0, 10);
  return <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-3"><Metric icon={Users} label="Active teachers" value={loading ? "—" : teachers.length} /><Metric icon={CheckCircle2} label="Present today" value={loading ? "—" : records.filter(r => new Date(r.attendanceDate).toISOString().slice(0,10) === today && r.status === "present").length} tone="teal" /><Metric icon={Clock3} label="Late today" value={loading ? "—" : records.filter(r => new Date(r.attendanceDate).toISOString().slice(0,10) === today && r.status === "late").length} tone="amber" /></div>
    <div className="rounded-xl border border-slate-200 bg-white p-4"><h3 className="font-semibold text-slate-900">Mark teacher attendance</h3><p className="mt-1 text-xs text-slate-500">Select a status for each teacher and save today's record.</p>{loading ? <p className="py-8 text-center text-sm text-slate-500">Loading teachers…</p> : teachers.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">No active teachers found in your assigned scope.</p> : <div className="mt-3 divide-y divide-slate-100">{teachers.map(t => <div key={t._id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-semibold text-slate-800">{t.name}</p><p className="text-xs text-slate-500">{t.email} · {t.department || "No department"}</p></div><div className="flex items-center gap-2"><select value={attendance[t._id] || "present"} onChange={e => setAttendance(v => ({ ...v, [t._id]: e.target.value }))} className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"><option value="present">Present</option><option value="absent">Absent</option><option value="late">Late</option><option value="leave">Leave</option></select><button disabled={busy} onClick={() => onMark(t._id)} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50">Save today</button></div></div>)}</div>}</div>
    <div className="rounded-xl border border-slate-200 bg-white p-4"><h3 className="font-semibold text-slate-900">Recent attendance history</h3>{records.length === 0 ? <p className="py-6 text-sm text-slate-500">No teacher attendance records yet.</p> : <div className="mt-2 divide-y divide-slate-100">{records.slice(0, 12).map(r => <div key={r._id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><div><p className="font-semibold text-slate-800">{r.teacher?.name || "Teacher"}</p><p className="text-xs text-slate-500">{dateLabel(r.attendanceDate)} · Marked by {r.markedBy?.name || "Coordinator"}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${r.status === "present" ? "bg-emerald-50 text-emerald-700" : r.status === "absent" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"}`}>{r.status}</span></div>)}</div>}</div>
  </div>;
}

function IssuesPanel({ issues, loading, busy, onStatus }) {
  const [query, setQuery] = useState("");
  const filtered = issues.filter(i => `${i.subject} ${i.description} ${i.reporter?.name || ""} ${i.category}`.toLowerCase().includes(query.toLowerCase()));
  const open = issues.filter(i => i.status === "open").length;
  const progress = issues.filter(i => i.status === "in_progress").length;
  const resolved = issues.filter(i => i.status === "resolved").length;
  return <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-3"><Metric icon={AlertTriangle} label="Open issues" value={loading ? "—" : open} tone="rose" /><Metric icon={Activity} label="In progress" value={loading ? "—" : progress} tone="amber" /><Metric icon={CheckCircle2} label="Resolved" value={loading ? "—" : resolved} tone="teal" /></div>
    <div className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold text-slate-900">Student & teacher issues</h3><p className="mt-1 text-xs text-slate-500">Review reports submitted by students and teachers, then update their status.</p></div><label className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search issues…" className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm sm:w-64" /></label></div>
      {loading ? <p className="py-8 text-center text-sm text-slate-500">Loading issues…</p> : filtered.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">No issues match your search.</p> : <div className="mt-3 space-y-3">{filtered.map(i => <article key={i._id} className="rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><div className="flex flex-wrap gap-2"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase text-slate-600">{i.reporterRole} · {i.category}</span><span className="text-[10px] text-slate-400">{dateLabel(i.createdAt)}</span></div><h4 className="mt-2 font-semibold text-slate-900">{i.subject}</h4><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600">{i.description}</p><p className="mt-2 text-xs text-slate-500">Reported by {i.reporter?.name || "Portal user"}</p></div><select aria-label={`Status for ${i.subject}`} disabled={busy} value={i.status} onChange={e => onStatus(i._id, e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select></div></article>)}</div>}
    </div>
  </div>;
}

export default function CoordinatorSectionPage({ active }) {
  const { token } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [records, setRecords] = useState([]);
  const [issues, setIssues] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [attendance, setAttendance] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const section = sections.find(s => s.key === active) || sections[0];

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true); setError("");
    try {
      if (active === "devices") { const d = await coordinatorApi.deviceSessions(token); setSessions(d.sessions || []); }
      if (active === "teacher-attendance") { const d = await coordinatorApi.teacherAttendance(token); setTeachers(d.teachers || []); setRecords(d.records || []); }
      if (active === "issues") { const d = await coordinatorApi.issues(token); setIssues(d.issues || []); }
      if (active === "alerts") { const d = await coordinatorApi.studentAlerts(token); setAlerts(d.alerts || []); }
    } catch (e) { setError(e.message || "Unable to load this coordinator section."); }
    finally { setLoading(false); }
  }, [token, active]);

  useEffect(() => { load(); }, [load]);
  useLiveUpdates(token, load);

  const withBusy = async (action) => { setBusy(true); setError(""); try { await action(); await load(); } catch (e) { setError(e.message || "Action failed."); } finally { setBusy(false); } };
  const markTeacher = (teacherId) => withBusy(() => coordinatorApi.markTeacherAttendance(token, { teacherId, attendanceDate: new Date().toISOString(), status: attendance[teacherId] || "present" }));
  const revoke = (id) => { if (window.confirm("Disconnect this student's device session?")) withBusy(() => coordinatorApi.revokeDevice(token, id)); };
  const updateIssue = (id, status) => withBusy(() => coordinatorApi.updateIssue(token, id, status));

  return <DashboardShell allowedRole={ROLES.COORDINATOR} title={section.label} subtitle={section.description}>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><Link href="/dashboard/coordinator" className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:text-teal-950"><ArrowLeft className="h-3.5 w-3.5" /> Back to coordinator dashboard</Link><h2 className="mt-2 text-2xl font-bold text-slate-900">{section.label}</h2><p className="mt-1 text-sm text-slate-500">{section.description}</p></div><button onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh</button></div>
    
    {error && <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <div className="mt-5">
      {active === "devices" && <DevicesPanel sessions={sessions} loading={loading} busy={busy} onRevoke={revoke} />}
      {active === "teacher-attendance" && <TeacherAttendancePanel teachers={teachers} records={records} loading={loading} busy={busy} attendance={attendance} setAttendance={setAttendance} onMark={markTeacher} />}
      {active === "issues" && <IssuesPanel issues={issues} loading={loading} busy={busy} onStatus={updateIssue} />}
      {active === "alerts" && <AlertsPanel alerts={alerts} loading={loading} onRefresh={load} />}
    </div>
  </DashboardShell>;
}
