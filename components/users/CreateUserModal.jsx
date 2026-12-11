"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { CREATABLE_ROLES_BY_USER, ROLE_LABELS } from "@/lib/roles";

export default function CreateUserModal({ actorRole, onClose, onSubmit }) {
  const allowedRoles = CREATABLE_ROLES_BY_USER[actorRole] || [];

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState(allowedRoles[0] || "");
  const [profile, setProfile] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const optional = Object.fromEntries(Object.entries(profile).filter(([, value]) => value !== "" && value !== undefined));
      for (const key of ["maxWeeklyLoadHours", "lowAttendanceThreshold", "weeklyPeriodsCount", "cgpaOrPercentage"]) if (optional[key] !== undefined) optional[key] = Number(optional[key]);
      await onSubmit({ name, email, password, role, ...optional });
      onClose();
    } catch (err) {
      setError(err.message || "Failed to create user");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-lg">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Create New User
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Doe"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
            />
          </div>

          {role && <div className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 sm:col-span-2">Role profile fields (optional)</p>
            {role === "student" ? <>
              <label className="text-xs font-medium">Roll number<input value={profile.rollNumber || ""} onChange={(e) => setProfile({ ...profile, rollNumber: e.target.value, employeeOrRollId: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label>
              <label className="text-xs font-medium">Batch / section<input value={profile.batchOrSection || ""} onChange={(e) => setProfile({ ...profile, batchOrSection: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label>
              <label className="text-xs font-medium">Department<input value={profile.department || ""} onChange={(e) => setProfile({ ...profile, department: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label>
              <label className="text-xs font-medium">Academic year<input value={profile.academicYear || ""} onChange={(e) => setProfile({ ...profile, academicYear: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label>
              <label className="text-xs font-medium">Semester<input value={profile.semester || ""} onChange={(e) => setProfile({ ...profile, semester: e.target.value, semesterOrTerm: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label>
              <label className="text-xs font-medium">CGPA / percentage<input type="number" min="0" max="100" value={profile.cgpaOrPercentage || ""} onChange={(e) => setProfile({ ...profile, cgpaOrPercentage: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label>
              <label className="text-xs font-medium">Admission status<select value={profile.admissionStatus || "pending"} onChange={(e) => setProfile({ ...profile, admissionStatus: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm"><option value="pending">Pending</option><option value="admitted">Admitted</option><option value="waitlisted">Waitlisted</option></select></label>
              <label className="text-xs font-medium">Fee status<select value={profile.feeStatus || "paid"} onChange={(e) => setProfile({ ...profile, feeStatus: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm"><option value="paid">Paid</option><option value="partial">Partial</option><option value="overdue">Overdue</option></select></label>
              <label className="text-xs font-medium">Fee structure ID<input value={profile.feeStructureId || ""} onChange={(e) => setProfile({ ...profile, feeStructureId: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label>
              <label className="text-xs font-medium">Emergency contact<input value={profile.emergencyContact || ""} onChange={(e) => setProfile({ ...profile, emergencyContact: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label>
            </> : <>
              <label className="text-xs font-medium">Employee ID<input value={profile.employeeOrRollId || ""} onChange={(e) => setProfile({ ...profile, employeeOrRollId: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label>
              <label className="text-xs font-medium">Department<input value={profile.department || ""} onChange={(e) => setProfile({ ...profile, department: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label>
              <label className="text-xs font-medium">Designation<input value={profile.designation || ""} onChange={(e) => setProfile({ ...profile, designation: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label>
              <label className="text-xs font-medium">Joining date<input type="date" value={profile.joiningDate || ""} onChange={(e) => setProfile({ ...profile, joiningDate: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label>
              <label className="text-xs font-medium">Emergency contact<input value={profile.emergencyContact || ""} onChange={(e) => setProfile({ ...profile, emergencyContact: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label>
              {role === "teacher" && <><label className="text-xs font-medium">Subjects taught<input value={profile.subjectsTaught || ""} onChange={(e) => setProfile({ ...profile, subjectsTaught: e.target.value.split(",").map((v) => v.trim()).filter(Boolean) })} placeholder="Math, Physics" className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label><label className="text-xs font-medium">Assigned sections<input value={profile.assignedSections || ""} onChange={(e) => setProfile({ ...profile, assignedSections: e.target.value.split(",").map((v) => v.trim()).filter(Boolean) })} placeholder="CS-A, CS-B" className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label><label className="text-xs font-medium">Weekly periods<input type="number" min="0" max="100" value={profile.weeklyPeriodsCount || ""} onChange={(e) => setProfile({ ...profile, weeklyPeriodsCount: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label><label className="text-xs font-medium">Office hours<input value={profile.officeHours || ""} onChange={(e) => setProfile({ ...profile, officeHours: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label></>}
              {role === "coordinator" && <><label className="text-xs font-medium">Assigned departments<input value={profile.assignedDepartments || ""} onChange={(e) => setProfile({ ...profile, assignedDepartments: e.target.value.split(",").map((v) => v.trim()).filter(Boolean) })} placeholder="Science, Arts" className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label><label className="text-xs font-medium">Assigned batches / sections<input value={profile.assignedBatches || ""} onChange={(e) => setProfile({ ...profile, assignedBatches: e.target.value.split(",").map((v) => v.trim()).filter(Boolean) })} placeholder="2026-A, 2026-B" className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label><label className="text-xs font-medium">Max weekly load (hours)<input type="number" min="0" max="80" value={profile.maxWeeklyLoadHours || ""} onChange={(e) => setProfile({ ...profile, maxWeeklyLoadHours: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label><label className="text-xs font-medium">Low attendance threshold (%)<input type="number" min="0" max="100" value={profile.lowAttendanceThreshold || 75} onChange={(e) => setProfile({ ...profile, lowAttendanceThreshold: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" /></label></>}
            </>}
          </div>}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jane@institution.edu"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Role
            </label>
            <select
              value={role}
              onChange={(e) => { setRole(e.target.value); setProfile({}); }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
            >
              {allowedRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r] || r}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? "Creating..." : "Create User"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
