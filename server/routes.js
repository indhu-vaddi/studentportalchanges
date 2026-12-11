import * as announcements from "./controllers/announcementController.js";
import * as assignments from "./controllers/assignmentController.js";
import * as attendance from "./controllers/attendanceController.js";
import * as auth from "./controllers/authController.js";
import * as broadcasts from "./controllers/broadcastController.js";
import * as calendar from "./controllers/calendarController.js";
import * as courses from "./controllers/courseController.js";
import * as coordinator from "./controllers/coordinatorController.js";
import * as materials from "./controllers/courseMaterialController.js";
import * as leaves from "./controllers/leaveController.js";
import * as payments from "./controllers/paymentController.js";
import * as platform from "./controllers/platformController.js";
import * as users from "./controllers/userController.js";
import { protect } from "./middleware/authMiddleware.js";
import { authorizeRoles } from "./middleware/roleMiddleware.js";
import { requirePermission, PERMISSIONS } from "./middleware/permissions.js";
import { platformAccess } from "./middleware/platformAccess.js";
import { ROLES } from "./models/User.js";

const staffManagers = [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COORDINATOR];
const assignmentManagers = [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COORDINATOR, ROLES.TEACHER];
const teachingStaff = [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COORDINATOR, ROLES.TEACHER];
const signedIn = [protect, platformAccess()];
const feature = (name) => [protect, platformAccess(name)];
const route = (method, path, handler, middleware = [], options = {}) => ({ method, path, handler, middleware, ...options });

export const routes = [
  route("GET", "/api/health", null, [], { health: true }),
  route("POST", "/api/auth/login", auth.login),
  route("POST", "/api/auth/verify-email", auth.verifyEmail),
  route("POST", "/api/auth/resend-verification", auth.resendVerification),
  route("GET", "/api/auth/me", auth.getMe, [protect, platformAccess()]),
  route("POST", "/api/auth/logout", auth.logout, [protect]),

  route("GET", "/api/users", users.getUsers, [...signedIn, authorizeRoles(...staffManagers)]),
  route("POST", "/api/users", users.createUser, [...signedIn, authorizeRoles(...staffManagers)]),
  route("PUT", "/api/users/:id/permissions", users.updateUserPermissions, [...signedIn, authorizeRoles(ROLES.SUPERADMIN, ROLES.ADMIN), requirePermission(PERMISSIONS.MANAGE_PERMISSIONS)]),
  route("PUT", "/api/users/:id", users.updateUser, signedIn),
  route("DELETE", "/api/users/:id", users.deleteUser, [...signedIn, authorizeRoles(...staffManagers)]),

  route("GET", "/api/courses", courses.listCourses, signedIn),
  route("GET", "/api/coordinator/issues", coordinator.listIssues, [...signedIn, authorizeRoles(ROLES.COORDINATOR, ROLES.ADMIN, ROLES.SUPERADMIN)]),
  route("POST", "/api/issues", coordinator.createIssue, [...signedIn, authorizeRoles(ROLES.STUDENT, ROLES.TEACHER)]),
  route("PUT", "/api/coordinator/issues/:id", coordinator.updateIssue, [...signedIn, authorizeRoles(ROLES.COORDINATOR, ROLES.ADMIN, ROLES.SUPERADMIN)]),
  route("GET", "/api/coordinator/teacher-attendance", coordinator.listTeacherAttendance, [...signedIn, authorizeRoles(ROLES.COORDINATOR, ROLES.ADMIN, ROLES.SUPERADMIN)]),
  route("POST", "/api/coordinator/teacher-attendance", coordinator.markTeacherAttendance, [...signedIn, authorizeRoles(ROLES.COORDINATOR, ROLES.ADMIN, ROLES.SUPERADMIN)]),
  route("GET", "/api/coordinator/student-alerts", coordinator.listStudentAlerts, [...signedIn, authorizeRoles(ROLES.COORDINATOR, ROLES.ADMIN, ROLES.SUPERADMIN)]),
  route("GET", "/api/coordinator/device-sessions", coordinator.listDeviceSessions, [...signedIn, authorizeRoles(ROLES.COORDINATOR, ROLES.ADMIN, ROLES.SUPERADMIN)]),
  route("DELETE", "/api/coordinator/device-sessions/:id", coordinator.revokeDeviceSession, [...signedIn, authorizeRoles(ROLES.COORDINATOR, ROLES.ADMIN, ROLES.SUPERADMIN)]),
  route("POST", "/api/courses", courses.createCourse, [...signedIn, authorizeRoles(...staffManagers), requirePermission(PERMISSIONS.MANAGE_COURSES)]),
  route("POST", "/api/courses/:id/enroll", courses.enrollInCourse, [...signedIn, authorizeRoles(ROLES.STUDENT)]),
  route("PUT", "/api/courses/:id", courses.updateCourse, [...signedIn, authorizeRoles(...staffManagers), requirePermission(PERMISSIONS.MANAGE_COURSES)]),
  route("DELETE", "/api/courses/:id", courses.deleteCourse, [...signedIn, authorizeRoles(ROLES.SUPERADMIN, ROLES.ADMIN)]),
  route("GET", "/api/courses/:id/materials", materials.listCourseMaterials, signedIn),
  route("POST", "/api/courses/:id/materials", materials.uploadCourseMaterial, [...signedIn, authorizeRoles(ROLES.COORDINATOR, ROLES.SUPERADMIN, ROLES.ADMIN), requirePermission(PERMISSIONS.UPLOAD_MATERIALS)], { upload: true }),
  route("GET", "/api/courses/:id/materials/:materialId/download", materials.downloadCourseMaterial, signedIn, { download: true }),
  route("DELETE", "/api/courses/:id/materials/:materialId", materials.deleteCourseMaterial, [...signedIn, authorizeRoles(ROLES.COORDINATOR, ROLES.SUPERADMIN), requirePermission(PERMISSIONS.UPLOAD_MATERIALS)]),

  route("GET", "/api/assignments", assignments.listAssignments, feature("assignments")),
  route("POST", "/api/assignments", assignments.createAssignment, [...feature("assignments"), authorizeRoles(...assignmentManagers), requirePermission(PERMISSIONS.MANAGE_ASSIGNMENTS)]),
  route("PUT", "/api/assignments/:id", assignments.updateAssignment, [...feature("assignments"), authorizeRoles(...assignmentManagers), requirePermission(PERMISSIONS.MANAGE_ASSIGNMENTS)]),
  route("DELETE", "/api/assignments/:id", assignments.deleteAssignment, [...feature("assignments"), authorizeRoles(...assignmentManagers), requirePermission(PERMISSIONS.MANAGE_ASSIGNMENTS)]),
  route("GET", "/api/assignments/submissions", assignments.listSubmissions, feature("assignments")),
  route("POST", "/api/assignments/submissions", assignments.submitAssignment, [...feature("assignments"), authorizeRoles(ROLES.STUDENT)]),
  route("PUT", "/api/assignments/submissions/:id/grade", assignments.gradeSubmission, [...feature("assignments"), authorizeRoles(...assignmentManagers), requirePermission(PERMISSIONS.GRADE_ASSIGNMENTS)]),

  route("GET", "/api/announcements", announcements.listAnnouncements, feature("announcements")),
  route("POST", "/api/announcements", announcements.createAnnouncement, [...feature("announcements"), authorizeRoles(...teachingStaff)]),
  route("DELETE", "/api/announcements/:id", announcements.deleteAnnouncement, [...feature("announcements"), authorizeRoles(...teachingStaff)]),
  route("GET", "/api/attendance", attendance.listAttendance, feature("attendance")),
  route("PUT", "/api/attendance", attendance.saveAttendance, [...feature("attendance"), authorizeRoles(...teachingStaff), requirePermission(PERMISSIONS.MANAGE_ATTENDANCE)]),

  route("GET", "/api/calendar", calendar.listCalendarEvents, feature("calendar")),
  route("POST", "/api/calendar", calendar.createCalendarEvent, [...feature("calendar"), authorizeRoles(...teachingStaff)]),
  route("PUT", "/api/calendar/:id", calendar.rescheduleCalendarEvent, [...feature("calendar"), authorizeRoles(...teachingStaff)]),
  route("DELETE", "/api/calendar/:id", calendar.deleteCalendarEvent, [...feature("calendar"), authorizeRoles(...teachingStaff)]),
  route("GET", "/api/leaves", leaves.listLeaveRequests, signedIn),
  route("POST", "/api/leaves", leaves.createLeaveRequest, [...signedIn, authorizeRoles(ROLES.STUDENT)]),
  route("PUT", "/api/leaves/:id/review", leaves.reviewLeaveRequest, [...signedIn, authorizeRoles(ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COORDINATOR)]),

  route("GET", "/api/payments", payments.listPayments, [...feature("payments"), authorizeRoles(ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COORDINATOR, ROLES.STUDENT)]),
  route("POST", "/api/payments", payments.recordPayment, [...feature("payments"), authorizeRoles(...staffManagers), requirePermission(PERMISSIONS.MANAGE_FEES)]),
  route("POST", "/api/payments/:id/refund", payments.refundPayment, [...feature("payments"), authorizeRoles(ROLES.SUPERADMIN)]),
  route("GET", "/api/platform/dashboard", platform.getDashboardStats, signedIn),
  route("GET", "/api/platform/settings", platform.getPlatformSettings, [...signedIn, authorizeRoles(ROLES.SUPERADMIN)]),
  route("PUT", "/api/platform/settings", platform.updatePlatformSettings, [...signedIn, authorizeRoles(ROLES.SUPERADMIN)]),
  route("GET", "/api/platform/audit", platform.listAuditLogs, [...signedIn, authorizeRoles(ROLES.SUPERADMIN, ROLES.ADMIN)]),

  route("GET", "/api/broadcasts/status", broadcasts.getBroadcastStatus, [...feature("communications"), authorizeRoles(ROLES.SUPERADMIN, ROLES.ADMIN)]),
  route("GET", "/api/broadcasts/preview", broadcasts.previewBroadcast, [...feature("communications"), authorizeRoles(ROLES.SUPERADMIN, ROLES.ADMIN)]),
  route("GET", "/api/broadcasts", broadcasts.listBroadcasts, [...feature("communications"), authorizeRoles(ROLES.SUPERADMIN, ROLES.ADMIN)]),
  route("POST", "/api/broadcasts", broadcasts.sendBroadcast, [...feature("communications"), authorizeRoles(ROLES.SUPERADMIN, ROLES.ADMIN)]),
];

export function matchRoute(method, pathname) {
  for (const candidate of routes) {
    if (candidate.method !== method) continue;
    const keys = [];
    const pattern = candidate.path.split("/").map((part) => {
      if (part.startsWith(":")) { keys.push(part.slice(1)); return "([^/]+)"; }
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }).join("/");
    const match = pathname.match(new RegExp(`^${pattern}/?$`));
    if (match) return { route: candidate, params: Object.fromEntries(keys.map((key, index) => [key, decodeURIComponent(match[index + 1])])) };
  }
  return null;
}
