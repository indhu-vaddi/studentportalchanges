"use client";

import { useCallback, useEffect, useState } from "react";
import { Mail, Megaphone, RefreshCw, Send, Users } from "lucide-react";
import { broadcastsApi } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLiveUpdates } from "@/lib/useLiveUpdates";

const audiences = [
  ["all", "Everyone (all active accounts)"],
  ["students", "Students"],
  ["teachers", "Teachers"],
  ["coordinators", "Coordinators"],
  ["admins", "Admins and Super Admins"],
  ["staff", "All staff"],
];
const roleNames = { superadmin: "Super Admins", admin: "Admins", teacher: "Teachers", coordinator: "Coordinators", student: "Students" };

export default function BroadcastBoard() {
  const { token } = useAuth();
  const [audience, setAudience] = useState("all");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [preview, setPreview] = useState(null);
  const [emailStatus, setEmailStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    if (!token) return;
    setBusy(true);
    try {
      const [status, result] = await Promise.all([broadcastsApi.status(token), broadcastsApi.list(token)]);
      setEmailStatus(status.email);
      setHistory(result.broadcasts || []);
      setError("");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }, [token]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial authenticated status and history fetch.
  useEffect(() => { refresh(); }, [refresh]);
  useLiveUpdates(token, (event) => { if (event.type === "broadcast:sent") refresh(); });

  async function loadPreview() {
    setError(""); setNotice(""); setPreview(null);
    try { setPreview(await broadcastsApi.preview(token, audience)); }
    catch (e) { setError(e.message); }
  }

  async function send() {
    setSending(true); setError(""); setNotice("");
    try {
      const result = await broadcastsApi.send(token, { audience, subject, body, expectedRecipientCount: preview.recipientCount });
      setNotice(result.message); setConfirming(false); setSubject(""); setBody(""); setPreview(null);
      await refresh();
    } catch (e) { setError(e.message); setConfirming(false); if (e.status === 409) setPreview(null); }
    finally { setSending(false); }
  }

  const canSend = Boolean(emailStatus?.configured && preview?.recipientCount > 0 && subject.trim() && body.trim() && !sending);
  const label = (key) => audiences.find(([value]) => value === key)?.[1] || key;

  return (
    <section id="broadcast-board" className="mb-8 scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3"><span className="rounded-xl bg-blue-50 p-3 text-blue-700"><Megaphone className="h-5 w-5" /></span><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Communication</p><h2 className="mt-1 text-xl font-bold text-slate-900">Campus broadcast</h2><p className="mt-1 text-sm text-slate-600">Send one email to a group of registered portal accounts.</p></div></div>
        <button type="button" onClick={refresh} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />Refresh</button>
      </div>

      {!emailStatus?.configured && <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><p className="font-semibold">Email sending needs SMTP setup</p><p className="mt-1">Add {emailStatus?.missing?.join(", ") || "MAIL_HOST, MAIL_PORT, MAIL_USER, MAIL_PASSWORD, MAIL_FROM"} to <code>.env.local</code>, then restart Next.js.</p></div>}
      {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
        <div className="space-y-4">
          <label className="block text-sm font-semibold text-slate-800">Recipients
            <select value={audience} onChange={(e) => { setAudience(e.target.value); setPreview(null); }} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100">{audiences.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>
          </label>
          <label className="block text-sm font-semibold text-slate-800">Subject<input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={160} placeholder="For example: New course launching soon" className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
          <label className="block text-sm font-semibold text-slate-800">Message<textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} rows={5} placeholder="Write the announcement you want to share…" className="mt-1.5 block w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /><span className="mt-1 block text-right text-xs font-normal text-slate-500">{body.length}/5000</span></label>
          <div className="flex flex-wrap gap-3"><button type="button" onClick={loadPreview} className="inline-flex items-center gap-2 rounded-lg border border-blue-200 px-4 py-2.5 text-sm font-semibold text-blue-800 hover:bg-blue-50"><Users className="h-4 w-4" />Preview recipients</button><button type="button" disabled={!canSend} onClick={() => setConfirming(true)} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"><Send className="h-4 w-4" />Review and send</button></div>
        </div>
        <aside className="rounded-xl bg-slate-50 p-4 sm:p-5">
          <h3 className="font-bold text-slate-900">Recipient preview</h3>
          <p className="mt-1 text-sm text-slate-600">Only active accounts with an email address are included. Recipient addresses stay hidden from other recipients.</p>
          {preview ? <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4"><p className="text-3xl font-bold text-slate-900">{preview.recipientCount}</p><p className="text-sm text-slate-600">active recipients · {label(preview.audience)}</p><ul className="mt-3 space-y-1 text-sm text-slate-700">{Object.entries(preview.roleCounts || {}).filter(([, count]) => count > 0).map(([role, count]) => <li key={role} className="flex justify-between gap-3"><span>{roleNames[role] || role}</span><span className="font-semibold">{count}</span></li>)}</ul></div> : <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-500">Choose an audience and preview the recipient count before sending.</div>}
        </aside>
      </div>

      <div className="mt-8 border-t border-slate-200 pt-5"><div className="flex items-center gap-2"><Mail className="h-4 w-4 text-slate-500" /><h3 className="font-bold text-slate-900">Recent broadcasts</h3></div>{history.length ? <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="text-xs uppercase tracking-wide text-slate-500"><tr><th className="py-2 pr-4">Subject</th><th className="py-2 pr-4">Audience</th><th className="py-2 pr-4">Delivery</th><th className="py-2 pr-4">Sent by</th><th className="py-2">Date</th></tr></thead><tbody className="divide-y divide-slate-100">{history.map((item) => <tr key={item._id}><td className="py-3 pr-4 font-medium text-slate-900">{item.subject}</td><td className="py-3 pr-4 text-slate-600">{label(item.audience)}</td><td className="py-3 pr-4 text-slate-600">{item.acceptedCount}/{item.recipientCount} · {item.status}</td><td className="py-3 pr-4 text-slate-600">{item.sentBy?.name || "—"}</td><td className="py-3 text-slate-600">{item.sentAt ? new Date(item.sentAt).toLocaleDateString() : "—"}</td></tr>)}</tbody></table></div> : <p className="mt-2 text-sm text-slate-500">No broadcasts sent yet.</p>}</div>

      {confirming && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation"><div role="dialog" aria-modal="true" aria-labelledby="broadcast-confirm-title" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"><h3 id="broadcast-confirm-title" className="text-xl font-bold text-slate-900">Confirm email broadcast</h3><p className="mt-2 text-sm text-slate-600">This will email <strong>{preview?.recipientCount}</strong> active account(s) in <strong>{label(audience)}</strong>.</p><div className="mt-4 rounded-lg bg-slate-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Subject</p><p className="mt-1 font-semibold text-slate-900">{subject}</p><p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{body}</p></div><div className="mt-5 flex justify-end gap-3"><button type="button" disabled={sending} onClick={() => setConfirming(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button><button type="button" disabled={sending} onClick={send} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{sending ? "Sending…" : "Confirm and send"}</button></div></div></div>}
    </section>
  );
}
