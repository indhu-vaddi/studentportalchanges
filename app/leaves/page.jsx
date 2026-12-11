import DashboardShell from "@/components/layout/DashboardShell";
import LeaveWorkspace from "@/components/portal/LeaveWorkspace";

export default function LeavesPage() {
  return <DashboardShell title="Leave requests" subtitle="Request and coordinate academic leave"><LeaveWorkspace /></DashboardShell>;
}
