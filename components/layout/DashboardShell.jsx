
"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import {
  Megaphone,
  BookOpen,
  CalendarDays,
  ClipboardList,
  BarChart3,
  ClipboardCheck,
  CreditCard,
  CalendarCheck,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Users,
  UserCircle2,
  Laptop,
  UserCheck,
  MessageSquareWarning,
  AlertTriangle,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { ROLE_LABELS, ROLE_ROUTES, ROLES } from "@/lib/roles";

const NAV_BY_ROLE = {
  [ROLES.SUPERADMIN]: [
    { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard/superadmin" },
    { label: "Courses", icon: BookOpen, href: "/courses" },
    { label: "Students", icon: GraduationCap, href: "/students" },
    { label: "Assignments", icon: ClipboardCheck, href: "/assignments" },
    { label: "Attendance", icon: ClipboardList, href: "/attendance" },
    { label: "Calendar", icon: CalendarDays, href: "/calendar" },
    { label: "Announcements", icon: Megaphone, href: "/announcements" },
    { label: "Reports", icon: BarChart3, href: "/reports" },
    { label: "Payments", icon: CreditCard, href: "/payments" },
    { label: "Leave requests", icon: CalendarCheck, href: "/leaves" },
    {
      label: "User Management",
      icon: Users,
      href: "/dashboard/superadmin#user-management",
    },
  ],

  [ROLES.ADMIN]: [
    { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard/admin" },
    { label: "Courses", icon: BookOpen, href: "/courses" },
    { label: "Students", icon: GraduationCap, href: "/students" },
    { label: "Assignments", icon: ClipboardCheck, href: "/assignments" },
    { label: "Attendance", icon: ClipboardList, href: "/attendance" },
    { label: "Calendar", icon: CalendarDays, href: "/calendar" },
    { label: "Announcements", icon: Megaphone, href: "/announcements" },
    { label: "Reports", icon: BarChart3, href: "/reports" },
    { label: "Payments", icon: CreditCard, href: "/payments" },
    { label: "Leave requests", icon: CalendarCheck, href: "/leaves" },
    {
      label: "Staff Directory",
      icon: Users,
      href: "/dashboard/admin#user-management",
    },
  ],

  [ROLES.TEACHER]: [
    { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard/teacher" },
    { label: "My Courses", icon: BookOpen, href: "/courses" },
    { label: "Assignments", icon: ClipboardCheck, href: "/assignments" },
    { label: "Attendance", icon: ClipboardList, href: "/attendance" },
    { label: "Calendar", icon: CalendarDays, href: "/calendar" },
    { label: "Announcements", icon: Megaphone, href: "/announcements" },
    { label: "Reports", icon: BarChart3, href: "/reports" },
  ],

  [ROLES.COORDINATOR]: [
    { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard/coordinator" },
    { label: "Courses", icon: BookOpen, href: "/courses" },
    { label: "Students", icon: GraduationCap, href: "/students" },
    { label: "Assignments", icon: ClipboardCheck, href: "/assignments" },
    { label: "Payments", icon: CreditCard, href: "/payments" },
    { label: "Calendar", icon: CalendarDays, href: "/calendar" },
    { label: "Attendance", icon: ClipboardList, href: "/attendance" },
    { label: "Announcements", icon: Megaphone, href: "/announcements" },

    // New Coordinator Sections

    {
      label: "Device Connections",
      icon: Laptop,
      href: "/dashboard/coordinator/devices",
    },
    {
      label: "Teacher Attendance",
      icon: UserCheck,
      href: "/dashboard/coordinator/teacher-attendance",
    },
    {
      label: "Issue Management",
      icon: MessageSquareWarning,
      href: "/dashboard/coordinator/issues",
    },
    {
      label: "Student Alerts",
      icon: AlertTriangle,
      href: "/dashboard/coordinator/alerts",
    },

    { label: "Reports", icon: BarChart3, href: "/reports" },
    { label: "Leave requests", icon: CalendarCheck, href: "/leaves" },
    {
      label: "Team management",
      icon: Users,
      href: "/dashboard/coordinator#user-management",
    },
  ],

  [ROLES.STUDENT]: [
    { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard/student" },
    { label: "My Courses", icon: BookOpen, href: "/courses" },
    { label: "Assignments", icon: ClipboardCheck, href: "/assignments" },
    { label: "Attendance", icon: ClipboardList, href: "/attendance" },
    { label: "Calendar", icon: CalendarDays, href: "/calendar" },
    { label: "Announcements", icon: Megaphone, href: "/announcements" },
    { label: "Fees", icon: CreditCard, href: "/payments" },
    { label: "Leave requests", icon: CalendarCheck, href: "/leaves" },
  ],
};

export default function DashboardShell({
  allowedRole,
  title,
  subtitle,
  children,
}) {
  const router = useRouter();
  const pathname = usePathname();

  const { user, loading, isAuthenticated, logout } = useAuth();

  useEffect(() => {
    if (loading) return;

    if (!isAuthenticated) {
      router.replace("/login");
      return;
    }

    const roleAllowed = Array.isArray(allowedRole)
      ? allowedRole.includes(user?.role)
      : !allowedRole || user?.role === allowedRole;

    if (!roleAllowed) {
      router.replace(ROLE_ROUTES[user.role] || "/login");
    }
  }, [loading, isAuthenticated, user, allowedRole, router]);

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f7fc] text-sm text-slate-600">
        Verifying session...
      </div>
    );
  }

  const role = user.role;
  const navigation = NAV_BY_ROLE[role] || [];

  return (
    <div className="min-h-screen bg-[#f4f7fc] text-slate-900 lg:flex">

      {/* SIDEBAR */}

      <aside className="flex w-full shrink-0 flex-col bg-[#0c2149] text-white lg:sticky lg:top-0 lg:h-screen lg:w-64">

        {/* LOGO */}

        <Link
          href={ROLE_ROUTES[role] || "/dashboard"}
          className="flex items-center gap-3 border-b border-white/10 px-5 py-5"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500 text-white">
            <GraduationCap className="h-6 w-6" />
          </span>

          <span>
            <span className="block text-sm font-bold tracking-wide">
              STUDENT
            </span>

            <span className="block text-[11px] font-medium tracking-[0.2em] text-blue-200">
              PORTAL
            </span>
          </span>
        </Link>

        {/* NAVIGATION */}

        <nav
          aria-label="Main navigation"
          className="flex gap-1 overflow-x-auto px-3 py-4 lg:flex-1 lg:flex-col lg:overflow-y-auto"
        >
          {navigation.map(({ label, icon: Icon, href }) => {

            const isHashLink = href.includes("#");

            const active =
              href === pathname ||
              (
                !isHashLink &&
                href !== ROLE_ROUTES[role] &&
                pathname.startsWith(`${href}/`)
              );

            const className = `
              flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5
              text-sm transition-colors duration-200
              ${
                active
                  ? "bg-blue-600 font-semibold text-white"
                  : "text-blue-100 hover:bg-white/10"
              }
            `;

            const content = (
              <>
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </>
            );

            return (
              <Link
                key={label}
                href={href}
                aria-current={active ? "page" : undefined}
                className={className}
              >
                {content}
              </Link>
            );
          })}
        </nav>

        {/* USER PROFILE */}

        <div className="hidden border-t border-white/10 p-4 lg:block">
          <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">

            <UserCircle2 className="h-9 w-9 shrink-0 text-blue-200" />

            <div className="min-w-0 flex-1">

              <p className="truncate text-sm font-medium">
                {user.name}
              </p>

              <p className="truncate text-xs text-blue-200">
                {ROLE_LABELS[role] || role}
              </p>

            </div>
          </div>
        </div>

      </aside>

      {/* MAIN CONTENT */}

      <div className="min-w-0 flex-1">

        {/* HEADER */}

        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">

          <div className="flex min-h-[72px] flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">

            <div className="flex items-center gap-2 text-xs text-slate-500">

              <ShieldCheck className="h-4 w-4 text-blue-700" />

              <span>Student Portal</span>

              <span>/</span>

              <span className="font-medium text-slate-700">
                {ROLE_LABELS[role] || role}
              </span>

            </div>

            <div className="flex items-center gap-3">

              <div className="hidden text-right sm:block">

                <p className="text-sm font-semibold text-slate-800">
                  {user.name}
                </p>

                <p className="text-xs text-slate-500">
                  {user.email}
                </p>

              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>

            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}

        <main className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8 sm:py-9">

          <div className="mb-7">

            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">
              {ROLE_LABELS[role]} workspace
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {title}
            </h1>

            {subtitle && (
              <p className="mt-1.5 max-w-3xl text-sm text-slate-500">
                {subtitle}
              </p>
            )}

          </div>

          {children}

        </main>
      </div>
    </div>
  );
}
