"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, FileText, Plus, Trash2 } from "lucide-react";
import { materialsApi } from "@/lib/api";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { ROLES } from "@/lib/roles";

export default function ClassMaterials({ course, token, user }) {
  const [materials, setMaterials] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const canUpload = hasPermission(user, PERMISSIONS.UPLOAD_MATERIALS) && [ROLES.COORDINATOR, ROLES.SUPERADMIN, ROLES.ADMIN].includes(user?.role);
  const canRemove = canUpload && [ROLES.COORDINATOR, ROLES.SUPERADMIN].includes(user?.role);
  const load = useCallback(async () => {
    try { const result = await materialsApi.list(token, course._id); setMaterials(result.materials || []); }
    catch (err) { setError(err.message || "Could not load class files"); }
  }, [course._id, token]);
  useEffect(() => { queueMicrotask(() => { void load(); }); }, [load]);

  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(""); setBusy(true);
    try { await materialsApi.upload(token, course._id, file); await load(); }
    catch (err) { setError(err.message || "Could not upload PDF"); }
    finally { setBusy(false); event.target.value = ""; }
  };
  const download = async (material) => {
    setError("");
    try {
      const blob = await materialsApi.download(token, course._id, material._id);
      const href = URL.createObjectURL(blob); const anchor = document.createElement("a");
      anchor.href = href; anchor.download = material.originalName; document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (err) { setError(err.message || "Could not download PDF"); }
  };
  const remove = async (material) => {
    if (!window.confirm(`Remove ${material.originalName} from this class?`)) return;
    try { await materialsApi.remove(token, course._id, material._id); await load(); }
    catch (err) { setError(err.message || "Could not remove PDF"); }
  };

  return <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="flex items-center gap-2 text-xs font-semibold text-slate-700"><FileText className="h-4 w-4 text-blue-700" />Class PDFs</p>
      {canUpload && <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50"><Plus className="h-3.5 w-3.5" />{busy ? "Uploading..." : "Upload PDF"}<input type="file" accept="application/pdf,.pdf" disabled={busy} onChange={upload} className="sr-only" /></label>}
    </div>
    {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    {materials.length ? <ul className="mt-2 divide-y divide-slate-200">{materials.map((item) => <li key={item._id} className="flex items-center justify-between gap-2 py-2"><span className="min-w-0 truncate text-xs text-slate-600">{item.originalName}<span className="ml-2 text-slate-400">{Math.max(1, Math.round(item.size / 1024))} KB</span></span><span className="flex shrink-0 gap-2"><button type="button" onClick={() => download(item)} aria-label={`Download ${item.originalName}`} className="rounded p-1 text-blue-800 hover:bg-blue-100"><Download className="h-4 w-4" /></button>{canRemove && <button type="button" onClick={() => remove(item)} aria-label={`Remove ${item.originalName}`} className="rounded p-1 text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>}</span></li>)}</ul> : <p className="mt-2 text-xs text-slate-500">No class PDFs added yet.</p>}
  </div>;
}
