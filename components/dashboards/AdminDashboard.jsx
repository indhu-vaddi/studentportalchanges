"use client";

import { BookOpen, CalendarDays, GraduationCap, Users } from "lucide-react";
import DashboardShell from "@/components/layout/DashboardShell";
import ProfileSettings from "@/components/users/ProfileSettings";
import UserManagementSection from "@/components/users/UserManagementSection";
import PortalOverviewCards from "@/components/portal/PortalOverviewCards";
import RoleMetrics from "@/components/portal/RoleMetrics";
import BroadcastBoard from "@/components/portal/BroadcastBoard";
import CourseExpirationPanel from "@/components/portal/CourseExpirationPanel";
import { ROLES } from "@/lib/roles";

export default function AdminDashboard() {
  return (
    <DashboardShell allowedRole={ROLES.ADMIN} title="Staff operations" subtitle="Manage Teachers, Coordinators, and student accounts while supporting course operations">
      <div className="mb-6 overflow-hidden rounded-2xl bg-gradient-to-r from-[#102b5f] to-[#3573cc] p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-200">Staff administration</p><h2 className="mt-2 text-2xl font-bold sm:text-3xl">Welcome, Admin</h2><p className="mt-2 text-sm text-blue-100">Review staff accounts and keep operational details up to date. Admin account controls remain reserved for the Super Admin.</p></div>
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white/10"><Users className="h-10 w-10" /></div>
        </div>
      </div>
      <PortalOverviewCards />
      <RoleMetrics role="admin" />
      <BroadcastBoard />
      <div className="mb-8"><CourseExpirationPanel /></div>
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        {[{ label: "Managed roles", value: "Teachers, Coordinators & Students", icon: GraduationCap }, { label: "Directory tools", value: "Search and filter", icon: BookOpen }, { label: "Account status", value: "Review and update", icon: CalendarDays }].map(({ label, value, icon: Icon }) => <article key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><span className="inline-flex rounded-lg bg-blue-50 p-2 text-blue-700"><Icon className="h-4 w-4" /></span><p className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 text-base font-bold text-slate-900">{value}</p></article>)}
      </div>
      <div className="space-y-8"><UserManagementSection /><ProfileSettings /></div>
    </DashboardShell>
  );
}
