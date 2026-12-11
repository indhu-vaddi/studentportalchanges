import DashboardShell from "@/components/layout/DashboardShell";
import PaymentWorkspace from "@/components/portal/PaymentWorkspace";

export default function PaymentsPage() {
  return <DashboardShell title="Payments" subtitle="Review recorded fee transactions and payment status"><PaymentWorkspace /></DashboardShell>;
}
