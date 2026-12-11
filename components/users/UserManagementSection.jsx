"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, UserPlus } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { usersApi } from "@/lib/api";
import { CREATABLE_ROLES_BY_USER, ROLE_LABELS } from "@/lib/roles";
import UserTable from "./UserTable";
import CreateUserModal from "./CreateUserModal";
import EditUserModal from "./EditUserModal";
import PermissionsModal from "./PermissionsModal";
import { ROLES } from "@/lib/roles";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

export default function UserManagementSection() {
  const { token, user: actor } = useAuth();

  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [permissionsUser, setPermissionsUser] = useState(null);

  const loadUsers = useCallback(async () => {
    if (!token) return;
    setError("");
    try {
      const data = await usersApi.list(token);
      setUsers(data.users || []);
    } catch (err) {
      setError(err.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      loadUsers();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadUsers]);

  const handleCreate = async (payload) => {
    setNotice("");
    const result = await usersApi.create(token, payload);
    setNotice(`${result.message || "User account created."} (${ROLE_LABELS[payload.role] || payload.role}: ${payload.email})`);
    await loadUsers();
  };

  const handleUpdate = async (id, payload) => {
    setNotice("");
    const result = await usersApi.update(token, id, payload);
    setNotice(result.message || "User details updated.");
    await loadUsers();
  };

  const handlePermissions = async (target, permissions) => {
    const result = await usersApi.permissions(token, target._id || target.id, permissions);
    setNotice(result.message || "Access permissions updated.");
    await loadUsers();
  };

  const handleDelete = async (targetUser) => {
    const id = targetUser._id || targetUser.id;
    const confirmed = window.confirm(
      `Delete ${targetUser.name} (${targetUser.email})? This action cannot be undone.`,
    );
    if (!confirmed) return;

    setError("");
    setNotice("");
    try {
      await usersApi.remove(token, id);
      setNotice(`Deleted user ${targetUser.email}.`);
      await loadUsers();
    } catch (err) {
      setError(err.message || "Failed to delete user");
    }
  };

  const allowedCreateRoles = (CREATABLE_ROLES_BY_USER[actor?.role] || []).filter((role) => actor?.role !== ROLES.COORDINATOR || hasPermission(actor, role === ROLES.TEACHER ? PERMISSIONS.MANAGE_TEACHERS : PERMISSIONS.MANAGE_STUDENTS));
  const visibleRoles = actor?.role === ROLES.COORDINATOR
    ? allowedCreateRoles
    : [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COORDINATOR, ROLES.TEACHER, ROLES.STUDENT];
  const scopedUsers = users.filter((u) => visibleRoles.includes(u.role));
  const filteredUsers = scopedUsers.filter((u) => {
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    const matchesStatus = statusFilter === "all" || (statusFilter === "active" ? Boolean(u.isActive) : !u.isActive);
    const searchText = `${u.name || ""} ${u.email || ""}`.toLowerCase();
    return matchesRole && matchesStatus && searchText.includes(search.trim().toLowerCase());
  });
  const activeCount = scopedUsers.filter((u) => u.isActive).length;
  const inactiveCount = scopedUsers.length - activeCount;

  return (
    <section id="user-management" className="scroll-mt-24 space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs font-medium text-slate-500">Accounts in scope</p><p className="mt-1 text-2xl font-bold text-slate-900">{loading ? "—" : scopedUsers.length}</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs font-medium text-slate-500">Active accounts</p><p className="mt-1 text-2xl font-bold text-emerald-700">{loading ? "—" : activeCount}</p></div>
        <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs font-medium text-slate-500">Inactive accounts</p><p className="mt-1 text-2xl font-bold text-amber-700">{loading ? "—" : inactiveCount}</p></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{actor?.role === "admin" ? "Staff Directory" : "User Management"}</h2>
          <p className="text-xs text-slate-500">{allowedCreateRoles.map((r) => ROLE_LABELS[r]).join(" and ") || "No accounts in this management scope"}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Search staff by name or email"
            placeholder="Search staff..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 outline-none placeholder:text-slate-400 focus:border-blue-700"
          />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-slate-900"
          >
            <option value="all">All Roles ({scopedUsers.length})</option>
            {allowedCreateRoles.filter((r) => scopedUsers.some((u) => u.role === r)).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r] || r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by account status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-700"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setLoading(true);
              loadUsers();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>

          {allowedCreateRoles.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add User
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading users...
        </div>
      ) : (
        <UserTable
          actor={actor}
          users={filteredUsers}
          onEdit={(target) => setEditingUser(target)}
          onDelete={handleDelete}
          onPermissions={(target) => setPermissionsUser(target)}
        />
      )}

      {showCreateModal && (
        <CreateUserModal
          actorRole={actor.role}
          onClose={() => setShowCreateModal(false)}
          onSubmit={handleCreate}
        />
      )}

      {editingUser && (
        <EditUserModal
          actor={actor}
          targetUser={editingUser}
          onClose={() => setEditingUser(null)}
          onSubmit={handleUpdate}
        />
      )}
      {permissionsUser && <PermissionsModal actor={actor} target={permissionsUser} onClose={() => setPermissionsUser(null)} onSave={handlePermissions} />}
    </section>
  );
}
