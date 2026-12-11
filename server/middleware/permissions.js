import { ROLES } from "../models/User.js";

export const PERMISSIONS = Object.freeze({
  VIEW_ALL: "view_all",
  MANAGE_PERMISSIONS: "manage_permissions",
  MANAGE_STUDENTS: "manage_students",
  MANAGE_TEACHERS: "manage_teachers",
  MANAGE_COURSES: "manage_courses",
  UPLOAD_MATERIALS: "upload_materials",
  MANAGE_FEES: "manage_fees",
  MANAGE_ATTENDANCE: "manage_attendance",
  MANAGE_ASSIGNMENTS: "manage_assignments",
  GRADE_ASSIGNMENTS: "grade_assignments",
  VIEW_REPORTS: "view_reports",
});

export const PERMISSION_VALUES = Object.freeze(Object.values(PERMISSIONS));

export const DEFAULT_PERMISSIONS = Object.freeze({
  [ROLES.SUPERADMIN]: PERMISSION_VALUES,
  [ROLES.ADMIN]: [PERMISSIONS.VIEW_ALL, PERMISSIONS.MANAGE_PERMISSIONS],
  [ROLES.COORDINATOR]: [PERMISSIONS.MANAGE_STUDENTS, PERMISSIONS.MANAGE_TEACHERS, PERMISSIONS.MANAGE_COURSES, PERMISSIONS.UPLOAD_MATERIALS, PERMISSIONS.MANAGE_FEES, PERMISSIONS.VIEW_REPORTS],
  [ROLES.TEACHER]: [PERMISSIONS.MANAGE_ATTENDANCE, PERMISSIONS.MANAGE_ASSIGNMENTS, PERMISSIONS.GRADE_ASSIGNMENTS, PERMISSIONS.VIEW_REPORTS],
  [ROLES.STUDENT]: [],
});

export const DELEGABLE_PERMISSIONS = Object.freeze([
  PERMISSIONS.MANAGE_STUDENTS,
  PERMISSIONS.MANAGE_TEACHERS,
  PERMISSIONS.MANAGE_COURSES,
  PERMISSIONS.UPLOAD_MATERIALS,
  PERMISSIONS.MANAGE_FEES,
  PERMISSIONS.MANAGE_ATTENDANCE,
  PERMISSIONS.MANAGE_ASSIGNMENTS,
  PERMISSIONS.GRADE_ASSIGNMENTS,
  PERMISSIONS.VIEW_REPORTS,
]);

export function effectivePermissions(user) {
  if (!user) return [];
  if (user.role === ROLES.SUPERADMIN) return [...PERMISSION_VALUES];
  return Array.isArray(user.permissions)
    ? user.permissions
    : [...(DEFAULT_PERMISSIONS[user.role] || [])];
}

export function hasPermission(user, permission) {
  return user?.role === ROLES.SUPERADMIN || effectivePermissions(user).includes(permission);
}

export function requirePermission(permission) {
  return (req, res, next) => {
    if (!hasPermission(req.user, permission)) {
      return res.status(403).json({ message: `Permission required: ${permission}` });
    }
    return next();
  };
}
