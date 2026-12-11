import DashboardShell from "@/components/layout/DashboardShell";
import AssignmentsWorkspace from "@/components/portal/AssignmentsWorkspace";
import { ROLES } from "@/lib/roles";

const allowed = [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COORDINATOR, ROLES.TEACHER, ROLES.STUDENT];

export default function AssignmentsPage() {
  return <DashboardShell allowedRole={allowed} title="Assignments" subtitle="Deadlines, submissions, grading, and feedback"><AssignmentsWorkspace /></DashboardShell>;
}
