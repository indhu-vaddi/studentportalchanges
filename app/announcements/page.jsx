import DashboardShell from "@/components/layout/DashboardShell";
import AnnouncementsWorkspace from "@/components/portal/AnnouncementsWorkspace";
import { ROLES } from "@/lib/roles";

const allowed = [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.COORDINATOR, ROLES.STUDENT];

export default function AnnouncementsPage() {
  return <DashboardShell allowedRole={allowed} title="Announcements" subtitle="Portal notices and course updates"><AnnouncementsWorkspace /></DashboardShell>;
}
