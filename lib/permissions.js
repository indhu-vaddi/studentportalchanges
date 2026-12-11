import { ROLES } from "@/lib/roles";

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

export const PERMISSION_OPTIONS = Object.freeze([
  [PERMISSIONS.MANAGE_STUDENTS, "Add and manage students"],
  [PERMISSIONS.MANAGE_TEACHERS, "Add and manage teachers"],
  [PERMISSIONS.MANAGE_COURSES, "Create and manage classes"],
  [PERMISSIONS.UPLOAD_MATERIALS, "Upload class PDF materials"],
  [PERMISSIONS.MANAGE_FEES, "Record and manage fee payments"],
  [PERMISSIONS.MANAGE_ATTENDANCE, "Record class attendance"],
  [PERMISSIONS.MANAGE_ASSIGNMENTS, "Create and manage assignments"],
  [PERMISSIONS.GRADE_ASSIGNMENTS, "Grade assignment submissions"],
  [PERMISSIONS.VIEW_REPORTS, "View reports"],
  [PERMISSIONS.VIEW_ALL, "View all portal records"],
  [PERMISSIONS.MANAGE_PERMISSIONS, "Grant access to other roles"],
]);

export const DEFAULT_PERMISSIONS = Object.freeze({
  [ROLES.SUPERADMIN]: PERMISSION_OPTIONS.map(([permission]) => permission),
  [ROLES.ADMIN]: [PERMISSIONS.VIEW_ALL, PERMISSIONS.MANAGE_PERMISSIONS],
  [ROLES.COORDINATOR]: [PERMISSIONS.MANAGE_STUDENTS, PERMISSIONS.MANAGE_TEACHERS, PERMISSIONS.MANAGE_COURSES, PERMISSIONS.UPLOAD_MATERIALS, PERMISSIONS.MANAGE_FEES, PERMISSIONS.VIEW_REPORTS],
  [ROLES.TEACHER]: [PERMISSIONS.MANAGE_ATTENDANCE, PERMISSIONS.MANAGE_ASSIGNMENTS, PERMISSIONS.GRADE_ASSIGNMENTS, PERMISSIONS.VIEW_REPORTS],
  [ROLES.STUDENT]: [],
});

export const ASSIGNABLE_PERMISSIONS = Object.freeze({
  [ROLES.ADMIN]: PERMISSION_OPTIONS.map(([permission]) => permission),
  [ROLES.COORDINATOR]: PERMISSION_OPTIONS.map(([permission]) => permission).filter((permission) => ![PERMISSIONS.VIEW_ALL, PERMISSIONS.MANAGE_PERMISSIONS].includes(permission)),
  [ROLES.TEACHER]: [PERMISSIONS.MANAGE_ATTENDANCE, PERMISSIONS.MANAGE_ASSIGNMENTS, PERMISSIONS.GRADE_ASSIGNMENTS, PERMISSIONS.VIEW_REPORTS],
});

export function effectivePermissions(user) {
  if (!user) return [];
  if (user.role === ROLES.SUPERADMIN) return DEFAULT_PERMISSIONS[ROLES.SUPERADMIN];
  return Array.isArray(user.permissions) ? user.permissions : (DEFAULT_PERMISSIONS[user.role] || []);
}

export function hasPermission(user, permission) {
  return user?.role === ROLES.SUPERADMIN || effectivePermissions(user).includes(permission);
}
