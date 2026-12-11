"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { CREATABLE_ROLES_BY_USER, ROLE_LABELS, ROLES } from "@/lib/roles";

export default function EditUserModal({
  actor,
  targetUser,
  onClose,
  onSubmit,
}) {
  const actorId = actor.id || actor._id;
  const targetId = targetUser._id || targetUser.id;
  const isSelf = String(actorId) === String(targetId);

  const allowedRoles = CREATABLE_ROLES_BY_USER[actor.role] || [];
  const selectableRoles = isSelf
    ? [targetUser.role]
    : actor.role === ROLES.SUPERADMIN
      ? Array.from(new Set([targetUser.role, ...allowedRoles]))
      : [targetUser.role];

  const [name, setName] = useState(targetUser.name || "");
  const [email, setEmail] = useState(targetUser.email || "");
  const [role, setRole] = useState(targetUser.role);
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [isActive, setIsActive] = useState(Boolean(targetUser.isActive));
  const profileKeys = ["employeeOrRollId", "department", "designation", "joiningDate", "employmentStatus", "emergencyContact", "academicYear", "semesterOrTerm", "feeStructureId", "admissionStatus", "assignedDepartments", "assignedBatches", "subjectsTaught", "assignedSections", "rollNumber", "batchOrSection", "semester", "cgpaOrPercentage", "feeStatus", "officeHours", "maxWeeklyLoadHours", "lowAttendanceThreshold", "weeklyPeriodsCount"];
  const arrayProfileKeys = ["assignedDepartments", "assignedBatches", "subjectsTaught", "assignedSections"];
  const [profile, setProfile] = useState(Object.fromEntries(profileKeys.map((key) => [key, Array.isArray(targetUser[key]) ? targetUser[key].join(", ") : targetUser[key] instanceof Date ? targetUser[key].toISOString().slice(0, 10) : targetUser[key] ?? ""])));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);

    const payload = { name, email, role, isActive };
    if ([ROLES.SUPERADMIN, ROLES.ADMIN].includes(actor.role) || (actor.role === ROLES.COORDINATOR && !isSelf)) {
      for (const key of profileKeys) if (profile[key] !== "") payload[key] = arrayProfileKeys.includes(key) ? profile[key].split(",").map((value) => value.trim()).filter(Boolean) : profile[key];
      if (profile.cgpaOrPercentage !== "") payload.cgpaOrPercentage = Number(profile.cgpaOrPercentage);
      for (const key of ["maxWeeklyLoadHours", "lowAttendanceThreshold", "weeklyPeriodsCount"]) if (profile[key] !== "") payload[key] = Number(profile[key]);
    } else if (isSelf && profile.emergencyContact !== targetUser.emergencyContact) payload.emergencyContact = profile.emergencyContact;
    if (password.trim()) {
      payload.password = password;
      if (isSelf) payload.currentPassword = currentPassword;
    }

    try {
      await onSubmit(targetId, payload);
      onClose();
    } catch (err) {
      setError(err.message || "Failed to update user");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-lg">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Edit User</h2>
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
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
            />
          </div>

          {([ROLES.SUPERADMIN, ROLES.ADMIN].includes(actor.role) || (actor.role === ROLES.COORDINATOR && !isSelf) || isSelf) && <div className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500 sm:col-span-2">Profile details</p>{profileKeys.filter((key) => [ROLES.SUPERADMIN, ROLES.ADMIN].includes(actor.role) || (actor.role === ROLES.COORDINATOR && !isSelf) || key === "emergencyContact").map((key) => <label key={key} className="text-xs font-medium capitalize text-slate-700">{key.replace(/([A-Z])/g, " $1")} {key === "employmentStatus" || key === "admissionStatus" || key === "feeStatus" ? <select value={profile[key]} onChange={(e) => setProfile({ ...profile, [key]: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm">{(key === "employmentStatus" ? [["active","Active"],["on_leave","On leave"],["suspended","Suspended"]] : key === "admissionStatus" ? [["pending","Pending"],["admitted","Admitted"],["waitlisted","Waitlisted"],["rejected","Rejected"]] : [["paid","Paid"],["partial","Partial"],["overdue","Overdue"]]).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select> : <input type={key === "joiningDate" ? "date" : ["cgpaOrPercentage","maxWeeklyLoadHours","lowAttendanceThreshold","weeklyPeriodsCount"].includes(key) ? "number" : "text"} value={profile[key]} onChange={(e) => setProfile({ ...profile, [key]: e.target.value })} className="mt-1 block w-full rounded-lg border bg-white px-3 py-2 text-sm" />}</label>)}</div>}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Role
            </label>
            <select
              disabled={isSelf || actor.role !== ROLES.SUPERADMIN || targetUser.role === ROLES.SUPERADMIN}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900 disabled:bg-slate-100"
            >
              {selectableRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r] || r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isSelf ? "Current Password (required to change yours)" : ""}
            </label>
            {isSelf && <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
            />}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              New Password (leave blank to keep current)
            </label>
            <input
              type="password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Optional new password"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
            />
          </div>

          {!isSelf && (
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Account Active
            </label>
          )}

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
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
