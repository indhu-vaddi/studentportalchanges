"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, CreditCard, Settings2, ShieldAlert } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { platformApi } from "@/lib/api";
import { useLiveUpdates } from "@/lib/useLiveUpdates";

const money = (groups) => (groups || []).map((entry) => `${new Intl.NumberFormat(undefined, { style: "currency", currency: entry._id || "INR", maximumFractionDigits: 0 }).format(entry.total || 0)}`).join(" · ") || "₹0";

export default function PlatformCommandCenter() {
  const { token } = useAuth();
  const [stats, setStats] = useState(null);
  const [logs, setLogs] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const [dashboard, audit] = await Promise.all([platformApi.dashboard(token), platformApi.audit(token)]);
      setStats(dashboard.stats); setLogs(audit.logs || []); setError("");
    } catch (err) { setError(err.message || "Could not load platform controls"); }
  }, [token]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial fetch synchronizes dashboard state with the API.
  useEffect(() => { load(); }, [load]);
  useLiveUpdates(token, load);

  const update = async (payload) => {
    setBusy(true); setError("");
    try { await platformApi.updateSettings(token, payload); await load(); }
    catch (err) { setError(err.message || "Could not save platform settings"); }
    finally { setBusy(false); }
  };
  const toggleFeature = (feature) => update({ featureFlags: { [feature]: !stats?.featureFlags?.[feature] } });

  const metrics = [
    ["Total gross", money(stats?.totalGrossRevenue), CreditCard],
    ["This month", money(stats?.monthlyGrossRevenue), CreditCard],
    ["Today", money(stats?.todayGrossCollection), Activity],
    ["Pending dues", money(stats?.pendingDuesAmount), CreditCard],
    ["Refunded", money(stats?.refundedAmount), CreditCard],
    ["Connected now", stats?.systemStatus?.activeConnectedUsers ?? 0, Activity],
  ];

  return <section className="space-y-5">
    {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{metrics.map(([label, value, Icon]) => <article key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><Icon className="h-4 w-4 text-blue-700" /><p className="mt-3 text-xs font-medium text-slate-500">{label}</p><p className="mt-1 text-lg font-bold text-slate-900">{value}</p></article>)}</div>
    <div className="grid gap-5 xl:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-4 flex items-center gap-2"><Settings2 className="h-4 w-4 text-blue-700" /><h3 className="font-semibold text-slate-900">System health & controls</h3></div>
        <div className="grid gap-2 sm:grid-cols-3"><p className="rounded-lg bg-slate-50 p-3 text-xs">API <b className="ml-2 text-emerald-700">{stats?.systemStatus?.api || "…"}</b></p><p className="rounded-lg bg-slate-50 p-3 text-xs">Database <b className="ml-2 text-emerald-700">{stats?.systemStatus?.database || "…"}</b></p><p className="rounded-lg bg-slate-50 p-3 text-xs">Plan <b className="ml-2">{stats?.activePlanTier || "Campus"} / {stats?.billingCycle || "yearly"}</b></p></div>
        <label className="mt-4 flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm"><span className="inline-flex items-center gap-2 font-medium text-amber-900"><ShieldAlert className="h-4 w-4" />Maintenance mode</span><input type="checkbox" checked={Boolean(stats?.maintenanceMode)} disabled={busy || !stats} onChange={(e) => update({ maintenanceMode: e.target.checked })} className="h-4 w-4" /></label>
        <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Feature modules</p><div className="grid gap-2 sm:grid-cols-2">{Object.entries(stats?.featureFlags || {}).map(([feature, enabled]) => <label key={feature} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm capitalize"><span>{feature}</span><input type="checkbox" checked={enabled} disabled={busy} onChange={() => toggleFeature(feature)} className="h-4 w-4" /></label>)}</div>
        <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2"><label className="text-xs font-medium text-slate-600">Active plan tier<input value={stats?.activePlanTier || ""} onChange={(e) => setStats({ ...stats, activePlanTier: e.target.value })} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label><label className="text-xs font-medium text-slate-600">Billing cycle<select value={stats?.billingCycle || "yearly"} onChange={(e) => setStats({ ...stats, billingCycle: e.target.value })} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option><option value="one_time">One time</option></select></label><button disabled={busy} onClick={() => update({ activePlanTier: stats?.activePlanTier, billingCycle: stats?.billingCycle })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold sm:col-span-2">Save plan settings</button></div>
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="mb-3 flex items-center justify-between"><h3 className="font-semibold text-slate-900">Critical action history</h3><span className="text-xs text-slate-500">{stats?.auditLogCount || 0} total records</span></div>{logs.slice(0, 6).map((log) => <article key={log._id} className="border-t border-slate-100 py-3 first:border-0"><p className="text-sm font-medium text-slate-800">{log.action} · {log.targetEntity}</p><p className="mt-1 text-xs text-slate-500">{log.actorId?.name || "Account"} · {new Date(log.createdAt).toLocaleString()}</p></article>)}{!logs.length && <p className="text-sm text-slate-500">No audit activity recorded yet.</p>}</section>
    </div>
  </section>;
}
