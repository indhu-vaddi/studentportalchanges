import DashboardShell from "@/components/layout/DashboardShell";
import StudentDirectory from "@/components/portal/StudentDirectory";
import { ROLES } from "@/lib/roles";

const allowed = [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COORDINATOR];

export default function StudentsPage() {
  return <DashboardShell allowedRole={allowed} title="Students" subtitle="Student accounts and course enrollment"><StudentDirectory /></DashboardShell>;
}
