import DashboardShell from "@/components/layout/DashboardShell";
import CoursesWorkspace from "@/components/portal/CoursesWorkspace";
import { ROLES } from "@/lib/roles";

const allowed = [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.COORDINATOR, ROLES.STUDENT];

export default function CoursesPage() {
  return <DashboardShell allowedRole={allowed} title="Courses" subtitle="Browse, teach, coordinate, and enroll in courses"><CoursesWorkspace /></DashboardShell>;
}
