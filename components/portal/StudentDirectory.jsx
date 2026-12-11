"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { GraduationCap, Plus, Search, UserRound, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { usersApi } from "@/lib/api";
import { ROLES } from "@/lib/roles";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

export default function StudentDirectory() {
  const { token, user } = useAuth();
  const canManage = user?.role === ROLES.COORDINATOR && hasPermission(user, PERMISSIONS.MANAGE_STUDENTS);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", rollNumber: "", batchOrSection: "", department: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await usersApi.list(token);
      setStudents((data.users || []).filter((user) => user.role === ROLES.STUDENT));
      setError("");
    } catch (err) { setError(err.message || "Could not load students"); }
    finally { setLoading(false); }
  }, [token]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial student directory fetch.
  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => students.filter((student) => `${student.name} ${student.email}`.toLowerCase().includes(search.toLowerCase())), [students, search]);

  const createStudent = async (event) => {
    event.preventDefault();
    setError(""); setSaving(true);
    try {
      await usersApi.create(token, { ...form, role: ROLES.STUDENT });
      setForm({ name: "", email: "", password: "", rollNumber: "", batchOrSection: "", department: "" });
      setShowForm(false); setNotice("Student account created."); await load();
    } catch (err) { setError(err.message || "Could not create student account"); }
    finally { setSaving(false); }
  };

  const toggleStatus = async (student) => {
    try {
      await usersApi.update(token, student._id || student.id, { isActive: !student.isActive });
      setNotice(`${student.name} is now ${student.isActive ? "inactive" : "active"}.`);
      await load();
    } catch (err) { setError(err.message || "Could not update student status"); }
  };

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center gap-3"><span className="rounded-xl bg-violet-50 p-2.5 text-violet-700"><GraduationCap className="h-5 w-5" /></span><div><h2 className="font-semibold text-slate-900">Student directory</h2><p className="text-xs text-slate-500">{canManage ? "Manage students in your assigned classes and scope." : "Read-only view of student accounts and status."}</p></div></div>{canManage && <button onClick={() => setShowForm((open) => !open)} className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"><Plus className="h-4 w-4" />Add student</button>}</div>
    {notice && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
    {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    {canManage && showForm && <form onSubmit={createStudent} className="grid gap-4 rounded-2xl border border-violet-100 bg-white p-5 shadow-sm sm:grid-cols-2"><h3 className="font-semibold sm:col-span-2">Create student login</h3><label className="text-xs font-medium text-slate-700">Full name<input required maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700">Email<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700 sm:col-span-2">Initial password<input required type="password" minLength={8} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm sm:max-w-md" /></label><label className="text-xs font-medium text-slate-700">Roll number<input value={form.rollNumber || ""} onChange={(e) => setForm({ ...form, rollNumber: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><label className="text-xs font-medium text-slate-700">Batch / section<input required value={form.batchOrSection || ""} onChange={(e) => setForm({ ...form, batchOrSection: e.target.value })} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm" /></label><div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button><button disabled={saving} className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? "Creating..." : "Create account"}</button></div></form>}
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2 text-sm text-slate-600"><Users className="h-4 w-4" />{students.length} student accounts</div><label className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search students" className="rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-700" /></label></div>
    {loading ? <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading students...</p> : filtered.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">No student accounts found.</p> : <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Student</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Roll / batch / department</th><th className="px-4 py-3">Status</th>{canManage && <th className="px-4 py-3 text-right">Account access</th>}</tr></thead><tbody className="divide-y divide-slate-100">{filtered.map((student) => <tr key={student._id || student.id}><td className="px-4 py-3"><span className="inline-flex items-center gap-2 font-medium text-slate-900"><UserRound className="h-4 w-4 text-slate-400" />{student.name}</span></td><td className="px-4 py-3 text-slate-600">{student.email}</td><td className="px-4 py-3 text-slate-600">{student.rollNumber || student.employeeOrRollId || "—"}<span className="block text-xs text-slate-400">{[student.batchOrSection, student.department].filter(Boolean).join(" · ")}</span></td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${student.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{student.isActive ? "Active" : "Inactive"}</span></td>{canManage && <td className="px-4 py-3 text-right"><button onClick={() => toggleStatus(student)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">{student.isActive ? "Deactivate" : "Reactivate"}</button></td>}</tr>)}</tbody></table></div>}
  </div>;
}
