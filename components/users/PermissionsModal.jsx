"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { ROLES } from "@/lib/roles";
import { ASSIGNABLE_PERMISSIONS, DEFAULT_PERMISSIONS, PERMISSION_OPTIONS } from "@/lib/permissions";

export default function PermissionsModal({ actor, target, onClose, onSave }) {
  const allowedPermissions = new Set(ASSIGNABLE_PERMISSIONS[target.role] || []);
  const allowed = PERMISSION_OPTIONS.filter(([permission]) => allowedPermissions.has(permission) && (actor.role === ROLES.SUPERADMIN || !["view_all", "manage_permissions"].includes(permission)));
  const [selected, setSelected] = useState(() => new Set(target.permissions ?? DEFAULT_PERMISSIONS[target.role] ?? []));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setSaving(true); setError("");
    try { await onSave(target, [...selected]); onClose(); }
    catch (err) { setError(err.message || "Could not update permissions."); }
    finally { setSaving(false); }
  }

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"><section role="dialog" aria-modal="true" aria-labelledby="permission-title" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"><div className="flex items-start justify-between gap-3"><div><h2 id="permission-title" className="text-lg font-bold text-slate-900">Access for {target.name}</h2><p className="mt-1 text-sm text-slate-500">{target.email} · {target.role}</p></div><button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button></div><p className="mt-4 rounded-lg bg-blue-50 p-3 text-xs leading-5 text-blue-900">Selected access is enforced by the backend. Super Admin can configure Admin access; Admin can delegate operational access to Coordinators and Teachers.</p>{error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}<form onSubmit={submit} className="mt-4 space-y-2">{allowed.map(([permission, label]) => <label key={permission} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-700"><input type="checkbox" checked={selected.has(permission)} onChange={(event) => setSelected((current) => { const next = new Set(current); if (event.target.checked) next.add(permission); else next.delete(permission); return next; })} className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-500" /><span>{label}</span></label>)}<div className="flex justify-end gap-2 pt-4"><button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button><button type="submit" disabled={saving} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? "Saving…" : "Save access"}</button></div></form></section></div>;
}
