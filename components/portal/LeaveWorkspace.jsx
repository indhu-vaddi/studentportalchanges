"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Send } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { leavesApi } from "@/lib/api";
import { useLiveUpdates } from "@/lib/useLiveUpdates";
import { ROLES } from "@/lib/roles";

export default function LeaveWorkspace() {
  const { token, user } = useAuth();
  const [requests, setRequests] = useState([]); const [form, setForm] = useState({ fromDate: "", toDate: "", reason: "" }); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const canReview = [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COORDINATOR].includes(user?.role);
  const load = useCallback(async () => { try { const result = await leavesApi.list(token); setRequests(result.requests || []); } catch (err) { setError(err.message || "Could not load leave requests"); } }, [token]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Load the authenticated user's requests on mount.
  useEffect(() => { load(); }, [load]);
  useLiveUpdates(token, load);
  const submit = async (event) => { event.preventDefault(); try { await leavesApi.create(token, form); setNotice("Leave request submitted."); setForm({ fromDate: "", toDate: "", reason: "" }); await load(); } catch (err) { setError(err.message || "Could not submit leave request"); } };
  const review = async (request, status) => { try { await leavesApi.review(token, request._id, { status }); setNotice(`Request ${status}.`); await load(); } catch (err) { setError(err.message || "Could not review request"); } };
  return <div className="space-y-5"><div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><span className="rounded-xl bg-amber-50 p-2.5 text-amber-700"><CalendarDays className="h-5 w-5" /></span><div><h2 className="font-semibold text-slate-900">Leave requests</h2><p className="text-xs text-slate-500">Submit a request or review requests from your assigned scope.</p></div></div>
    {notice && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}{error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    {user?.role === ROLES.STUDENT && <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2"><label className="text-xs font-medium">From date<input required type="date" value={form.fromDate} onChange={(e) => setForm({ ...form, fromDate: e.target.value })} className="mt-1 block w-full rounded-lg border p-2.5 text-sm" /></label><label className="text-xs font-medium">To date<input required type="date" value={form.toDate} onChange={(e) => setForm({ ...form, toDate: e.target.value })} className="mt-1 block w-full rounded-lg border p-2.5 text-sm" /></label><label className="text-xs font-medium sm:col-span-2">Reason<textarea required maxLength={1500} rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="mt-1 block w-full rounded-lg border p-2.5 text-sm" /></label><div className="sm:col-span-2"><button className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white"><Send className="h-4 w-4" />Submit request</button></div></form>}
    <div className="space-y-3">{requests.map((request) => <article key={request._id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><div className="min-w-0"><p className="font-semibold text-slate-900">{request.student?.name || "Your request"} <span className="ml-2 rounded-full bg-slate-100 px-2 py-1 text-[10px] uppercase text-slate-600">{request.status}</span></p><p className="mt-1 text-xs text-slate-500">{request.student?.rollNumber || request.student?.batchOrSection || ""} · {new Date(request.fromDate).toLocaleDateString()} – {new Date(request.toDate).toLocaleDateString()}</p><p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{request.reason}</p>{request.reviewerComment && <p className="mt-2 text-xs text-slate-500">Review: {request.reviewerComment}</p>}</div>{canReview && request.status === "pending" && <div className="flex gap-2"><button onClick={() => review(request, "approved")} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white">Approve</button><button onClick={() => review(request, "rejected")} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold">Reject</button></div>}</article>)}{!requests.length && <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">No leave requests found.</p>}</div>
  </div>;
}
