"use client";

import { Pencil, Trash2 } from "lucide-react";
import {
  ROLE_LABELS,
  ROLES,
} from "@/lib/roles";

export default function UserTable({ actor, users, onEdit, onDelete, onPermissions }) {
  if (!users.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
        No users found for your access scope.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            <th className="px-4 py-3">Name</th>
            <th className="px-4 py-3">Email</th>
            <th className="px-4 py-3">Role</th>
            <th className="px-4 py-3">Profile / scope</th>
            <th className="px-4 py-3">Email verification</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {users.map((u) => {
            const id = u._id || u.id;
            const isSelf = String(actor?.id || actor?._id) === String(id);
            const editable = isSelf || (actor?.role === ROLES.SUPERADMIN && [ROLES.ADMIN, ROLES.COORDINATOR].includes(u.role)) || (actor?.role === ROLES.ADMIN && u.role === ROLES.COORDINATOR) || (actor?.role === ROLES.COORDINATOR && [ROLES.TEACHER, ROLES.STUDENT].includes(u.role));
            const deletable = !isSelf && ((actor?.role === ROLES.SUPERADMIN && [ROLES.ADMIN, ROLES.COORDINATOR].includes(u.role)) || (actor?.role === ROLES.ADMIN && u.role === ROLES.COORDINATOR) || (actor?.role === ROLES.COORDINATOR && [ROLES.TEACHER, ROLES.STUDENT].includes(u.role)));
            const canAssignAccess = typeof onPermissions === "function" && ((actor?.role === ROLES.SUPERADMIN && [ROLES.ADMIN, ROLES.COORDINATOR, ROLES.TEACHER].includes(u.role)) || (actor?.role === ROLES.ADMIN && [ROLES.COORDINATOR, ROLES.TEACHER].includes(u.role)));

            return (
              <tr key={id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-medium text-slate-900">
                  {u.name}
                </td>
                <td className="px-4 py-3 text-slate-600">{u.email}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {ROLE_LABELS[u.role] || u.role}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">{u.role === ROLES.COORDINATOR ? [...(u.assignedDepartments || []), ...(u.assignedBatches || [])].join(", ") || "Scope not set" : [u.department, u.batchOrSection || u.designation].filter(Boolean).join(" · ") || "—"}<span className="block text-slate-400">{u.role === ROLES.TEACHER ? (u.subjectsTaught || []).join(", ") : u.role === ROLES.STUDENT ? (u.rollNumber || u.employeeOrRollId || "") : ""}</span></td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${u.emailVerified === false ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>
                    {u.emailVerified === false ? "Unverified" : "Verified"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      u.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {u.isActive ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!editable}
                      onClick={() => onEdit(u)}
                      title={
                        editable ? "Edit user" : "Insufficient role permission"
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    {canAssignAccess && <button type="button" onClick={() => onPermissions(u)} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2.5 py-1.5 text-xs font-medium text-blue-700 transition hover:bg-blue-50">Access</button>}
                    <button
                      type="button"
                      disabled={!deletable}
                      onClick={() => onDelete(u)}
                      title={
                        deletable ? "Delete user" : "Cannot delete this user"
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
