"use client";

import { Activity, GraduationCap, ShieldCheck, Users } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import ProfileSettings from "@/components/users/ProfileSettings";
import UserManagementSection from "@/components/users/UserManagementSection";
import PortalOverviewCards from "@/components/portal/PortalOverviewCards";
import PlatformCommandCenter from "@/components/portal/PlatformCommandCenter";
import BroadcastBoard from "@/components/portal/BroadcastBoard";
import { ROLES } from "@/lib/roles";

const scopeCards = [
  { label: "Account oversight", value: "Platform-wide", detail: "Review account status and staff records", icon: Users },
  { label: "Role access", value: "5 role levels", detail: "Super Admin, Admin, Teacher, Coordinator, Student", icon: ShieldCheck },
  { label: "Learning operations", value: "Courses and deadlines", detail: "Review courses, submissions, attendance, and events", icon: Activity },
];

export default function SuperAdminDashboard() {
  return (
    <DashboardShell allowedRole={ROLES.SUPERADMIN} title="Platform overview" subtitle="Oversee portal accounts, learning operations, and platform access">
      <div className="mb-6 overflow-hidden rounded-2xl bg-gradient-to-r from-[#102b5f] via-[#174a91] to-[#2374c7] p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-200">Complete platform control</p><h2 className="mt-2 text-2xl font-bold sm:text-3xl">Welcome, Super Admin</h2><p className="mt-2 text-sm text-blue-100">Manage administrator and staff accounts, monitor their status, and review the portal’s access boundaries.</p></div>
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white/10"><GraduationCap className="h-11 w-11 text-white" /></div>
        </div>
      </div>
      <PortalOverviewCards />
      <BroadcastBoard />
      <div className="mb-8"><PlatformCommandCenter /></div>
      <div className="mb-8 grid gap-4 md:grid-cols-3">
        {scopeCards.map(({ label, value, detail, icon: Icon }) => <article key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><span className="rounded-lg bg-blue-50 p-2 text-blue-700"><Icon className="h-4 w-4" /></span></div><p className="mt-4 text-lg font-bold text-slate-900">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></article>)}
      </div>
      <div className="space-y-8"><UserManagementSection /><ProfileSettings /></div>
    </DashboardShell>
  );
}
