export const ROLES = Object.freeze({
  SUPERADMIN: "superadmin",
  ADMIN: "admin",
  TEACHER: "teacher",
  COORDINATOR: "coordinator",
  STUDENT: "student",
});

export const ROLE_LABELS = Object.freeze({
  [ROLES.SUPERADMIN]: "Super Admin",
  [ROLES.ADMIN]: "Admin",
  [ROLES.TEACHER]: "Teacher",
  [ROLES.COORDINATOR]: "Coordinator",
  [ROLES.STUDENT]: "Student",
});

export const ROLE_ROUTES = Object.freeze({
  [ROLES.SUPERADMIN]: "/dashboard/superadmin",
  [ROLES.ADMIN]: "/dashboard/admin",
  [ROLES.TEACHER]: "/dashboard/teacher",
  [ROLES.COORDINATOR]: "/dashboard/coordinator",
  [ROLES.STUDENT]: "/dashboard/student",
});

export const CREATABLE_ROLES_BY_USER = Object.freeze({
  [ROLES.SUPERADMIN]: [ROLES.ADMIN, ROLES.COORDINATOR],
  [ROLES.ADMIN]: [ROLES.COORDINATOR],
  [ROLES.TEACHER]: [],
  [ROLES.COORDINATOR]: [ROLES.TEACHER, ROLES.STUDENT],
  [ROLES.STUDENT]: [],
});

export const ROLE_RANK = Object.freeze({
  [ROLES.SUPERADMIN]: 5,
  [ROLES.ADMIN]: 4,
  [ROLES.COORDINATOR]: 3,
  [ROLES.TEACHER]: 2,
  [ROLES.STUDENT]: 1,
});

export function canManageUsers(role) {
  return role === ROLES.SUPERADMIN || role === ROLES.ADMIN;
}

export function canModifyTargetUser(actor, targetUser) {
  if (!actor || !targetUser) return false;
  const actorId = actor.id || actor._id;
  const targetId = targetUser._id || targetUser.id;
  if (String(actorId) === String(targetId)) return true;
  return (ROLE_RANK[actor.role] || 0) > (ROLE_RANK[targetUser.role] || 0);
}

export function canDeleteTargetUser(actor, targetUser) {
  if (!actor || !targetUser) return false;
  const actorId = actor.id || actor._id;
  const targetId = targetUser._id || targetUser.id;
  if (String(actorId) === String(targetId)) return false;
  return (ROLE_RANK[actor.role] || 0) > (ROLE_RANK[targetUser.role] || 0);
}
