"use client";

import { useCallback, useEffect, useState } from "react";
import { ClipboardCheck, FileText, RefreshCw, Send } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { assignmentsApi, coursesApi } from "@/lib/api";
import { ROLES } from "@/lib/roles";
import { useLiveUpdates } from "@/lib/useLiveUpdates";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

const managerRoles = [ROLES.SUPERADMIN, ROLES.ADMIN];
const formatDate = (value) => value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "No due date";

export default function AssignmentsWorkspace() {
  const { token, user } = useAuth();
  const [assignments, setAssignments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [submissionText, setSubmissionText] = useState({});
  const [grades, setGrades] = useState({});
  const [form, setForm] = useState({ courseId: "", title: "", description: "", dueAt: "", points: 100, gradingStatus: "draft" });

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [assignmentData, courseData, submissionData] = await Promise.all([assignmentsApi.list(token), coursesApi.list(token), assignmentsApi.submissions(token)]);
      setAssignments(assignmentData.assignments || []);
      setCourses(courseData.courses || []);
      setSubmissions(submissionData.submissions || []);
    } catch (err) { setError(err.message || "Could not load assignments"); }
    finally { setLoading(false); }
  }, [token]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial data fetch for this workspace.
  useEffect(() => { load(); }, [load]);
  useLiveUpdates(token, load);

  const create = async (event) => {
    event.preventDefault(); setSaving(true); setError("");
    try {
      await assignmentsApi.create(token, { ...form, dueAt: new Date(form.dueAt).toISOString(), points: Number(form.points) });
      setForm({ courseId: "", title: "", description: "", dueAt: "", points: 100, gradingStatus: "draft" }); setShowForm(false); setNotice("Assignment published."); await load();
    } catch (err) { setError(err.message || "Could not create assignment"); }
    finally { setSaving(false); }
  };

  const submitWork = async (assignment) => {
    const content = submissionText[assignment._id] || "";
    if (!content.trim()) return setError("Write your submission before sending it.");
    setSaving(true); setError("");
    try { await assignmentsApi.submit(token, { assignmentId: assignment._id, content }); setNotice("Your work was submitted."); await load(); }
    catch (err) { setError(err.message || "Could not submit your work"); }
    finally { setSaving(false); }
  };

  const saveGrade = async (submission) => {
    const formValue = grades[submission._id] || { grade: submission.grade ?? "", feedback: submission.feedback || "" };
    setSaving(true); setError("");
    try { await assignmentsApi.grade(token, submission._id, { grade: Number(formValue.grade), feedback: formValue.feedback }); setNotice("Grade and feedback saved."); await load(); }
    catch (err) { setError(err.message || "Could not save grade"); }
    finally { setSaving(false); }
  };

  const remove = async (assignment) => {
    if (!window.confirm(`Delete “${assignment.title}” and all its submissions?`)) return;
    try { await assignmentsApi.remove(token, assignment._id); setNotice("Assignment deleted."); await load(); }
    catch (err) { setError(err.message || "Could not delete assignment"); }
  };

  const canCreate = [...managerRoles, ROLES.COORDINATOR, ROLES.TEACHER].includes(user?.role) && hasPermission(user, PERMISSIONS.MANAGE_ASSIGNMENTS);
  const canGrade = [...managerRoles, ROLES.COORDINATOR, ROLES.TEACHER].includes(user?.role) && hasPermission(user, PERMISSIONS.GRADE_ASSIGNMENTS);

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><span className="rounded-xl bg-indigo-50 p-2.5 text-indigo-700"><ClipboardCheck className="h-5 w-5" /></span><div><h2 className="font-semibold text-slate-900">Assignments</h2><p className="text-xs text-slate-500">Deadlines, submissions, grading, and feedback</p></div></div><div className="flex gap-2"><button type="button" onClick={load} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"><RefreshCw className="h-4 w-4" />Refresh</button>{canCreate && <button onClick={() => setShowForm((open) => !open)} className="rounded-lg bg-blue-800 px-3.5 py-2 text-sm font-semibold text-white">New assignment</button>}</div></div>
    {notice && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}{error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    {showForm && <form onSubmit={create} className="grid gap-4 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm md:grid-cols-2"><h3 className="font-semibold md:col-span-2">Create assignment</h3><label className="text-xs font-medium text-slate-700">Course<select required value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="">Choose a course</option>{courses.map((course) => <option key={course._id} value={course._id}>{course.code} · {course.title}</option>)}</select></label><label className="text-xs font-medium text-slate-700">Due date and time<input required type="datetime-local" value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700 md:col-span-2">Title<input required maxLength={160} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700 md:col-span-2">Instructions<textarea required rows={4} maxLength={12000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700">Points<input type="number" min="0" max="10000" value={form.points} onChange={(e) => setForm({ ...form, points: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700">Grading visibility<select value={form.gradingStatus} onChange={(e) => setForm({ ...form, gradingStatus: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"><option value="draft">Keep grades in draft</option><option value="published">Publish grades</option></select></label><div className="flex justify-end gap-2 self-end"><button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button><button disabled={saving} className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white">{saving ? "Saving..." : "Publish"}</button></div></form>}
    {loading ? <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading assignments...</p> : assignments.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No assignments yet. Assignments added to your courses will appear here.</p> : <div className="space-y-4">{assignments.map((assignment) => {
      const mine = assignment.mySubmission;
      const matchingSubmissions = submissions.filter((submission) => String(submission.assignment?._id || submission.assignment) === String(assignment._id));
      const late = new Date(assignment.dueAt) < new Date() && !mine;
      return <article key={assignment._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div className="flex gap-3"><span className="rounded-xl bg-indigo-50 p-2.5 text-indigo-700"><FileText className="h-5 w-5" /></span><div><p className="text-xs font-bold uppercase tracking-wide text-indigo-700">{assignment.course?.code} · {assignment.course?.title}</p><h3 className="mt-1 text-lg font-bold text-slate-900">{assignment.title}</h3><p className="mt-1 text-xs text-slate-500">Due {formatDate(assignment.dueAt)} · {assignment.points} points</p></div></div>{user?.role === ROLES.STUDENT ? <span className={`rounded-full px-3 py-1 text-xs font-bold ${mine ? "bg-emerald-50 text-emerald-700" : late ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>{mine ? "Submitted" : late ? "Late" : "To do"}</span> : <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{matchingSubmissions.length} submissions</span>}</div><p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-600">{assignment.description}</p>
        {user?.role === ROLES.STUDENT && <div className="mt-4 border-t border-slate-100 pt-4">{mine?.grade !== null && mine?.grade !== undefined && <p className="mb-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">Grade: <strong>{mine.grade}/{assignment.points}</strong>{mine.feedback && <span className="block pt-1">Feedback: {mine.feedback}</span>}</p>}<label className="block text-xs font-semibold text-slate-700">{mine ? "Update your submission" : "Your submission"}<textarea rows={4} maxLength={20000} value={submissionText[assignment._id] ?? mine?.content ?? ""} onChange={(e) => setSubmissionText({ ...submissionText, [assignment._id]: e.target.value })} placeholder="Write your response here..." className="mt-1.5 block w-full rounded-lg border border-slate-300 p-3 text-sm font-normal" /></label><button disabled={saving} onClick={() => submitWork(assignment)} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white"><Send className="h-4 w-4" />{mine ? "Resubmit work" : "Submit work"}</button></div>}
        {!canGrade && matchingSubmissions.length > 0 && <details className="mt-5 border-t border-slate-100 pt-4"><summary className="cursor-pointer text-sm font-semibold text-slate-800">Review {matchingSubmissions.length} student submissions</summary><div className="mt-3 space-y-3">{matchingSubmissions.map((submission) => <article key={submission._id} className="rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-semibold text-slate-800">{submission.student?.name || "Student"} · {submission.student?.email}</p><p className="mt-1 text-xs text-slate-500">Submitted {formatDate(submission.submittedAt)} · Grade {submission.grade ?? "not graded"}</p><p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{submission.content}</p>{submission.feedback && <p className="mt-2 text-xs text-slate-500">Feedback: {submission.feedback}</p>}</article>)}</div></details>}
        {canGrade && matchingSubmissions.length > 0 && <div className="mt-5 space-y-3 border-t border-slate-100 pt-4"><h4 className="text-sm font-semibold text-slate-900">Student submissions</h4>{matchingSubmissions.map((submission) => { const values = grades[submission._id] || { grade: submission.grade ?? "", feedback: submission.feedback || "" }; return <div key={submission._id} className="rounded-xl border border-slate-200 bg-slate-50 p-4"><div className="flex flex-wrap justify-between gap-2 text-xs"><span className="font-semibold text-slate-800">{submission.student?.name || "Student"} · {submission.student?.email}</span><span className="text-slate-500">Submitted {formatDate(submission.submittedAt)}</span></div><p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{submission.content}</p><div className="mt-3 grid gap-2 sm:grid-cols-[140px_1fr_auto]"><label className="text-xs text-slate-600">Grade / {assignment.points}<input type="number" min="0" max={assignment.points} value={values.grade} onChange={(e) => setGrades({ ...grades, [submission._id]: { ...values, grade: e.target.value } })} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" /></label><label className="text-xs text-slate-600">Feedback<input value={values.feedback} onChange={(e) => setGrades({ ...grades, [submission._id]: { ...values, feedback: e.target.value } })} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" /></label><button onClick={() => saveGrade(submission)} className="self-end rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">Save grade</button></div></div>; })}</div>}
        {canCreate && <div className="mt-4 flex justify-end"><button onClick={() => remove(assignment)} className="text-xs font-medium text-red-700 hover:underline">Delete assignment</button></div>}
      </article>;
    })}</div>}
  </div>;
}
