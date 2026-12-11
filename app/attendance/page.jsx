import DashboardShell from "@/components/layout/DashboardShell";
import AttendanceWorkspace from "@/components/portal/AttendanceWorkspace";
import { ROLES } from "@/lib/roles";

const allowed = [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.COORDINATOR, ROLES.STUDENT];

export default function AttendancePage() {
  return <DashboardShell allowedRole={allowed} title="Attendance" subtitle="Class registers and personal attendance history"><AttendanceWorkspace /></DashboardShell>;
}
