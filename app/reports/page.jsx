import DashboardShell from "@/components/layout/DashboardShell";
import ReportsWorkspace from "@/components/portal/ReportsWorkspace";
import { ROLES } from "@/lib/roles";

const allowed = [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.COORDINATOR];

export default function ReportsPage() {
  return <DashboardShell allowedRole={allowed} title="Reports" subtitle="Learning activity and attendance insights"><ReportsWorkspace /></DashboardShell>;
}
