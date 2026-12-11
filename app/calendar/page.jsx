import DashboardShell from "@/components/layout/DashboardShell";
import CalendarWorkspace from "@/components/portal/CalendarWorkspace";
import { ROLES } from "@/lib/roles";

const allowed = [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.COORDINATOR, ROLES.STUDENT];

export default function CalendarPage() {
  return <DashboardShell allowedRole={allowed} title="Academic calendar" subtitle="Upcoming classes, events, exams, and assignment deadlines"><CalendarWorkspace /></DashboardShell>;
}
