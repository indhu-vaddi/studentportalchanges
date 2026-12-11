"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, BookOpen, ClipboardCheck, GraduationCap, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { platformApi } from "@/lib/api";
import { useLiveUpdates } from "@/lib/useLiveUpdates";

const specs = {
  admin: [["Total students", "totalStudents", GraduationCap], ["Teachers", "totalTeachers", Users], ["Coordinators", "totalCoordinators", Users], ["Today attendance", "todayAttendancePercent", Activity, "%"], ["Open escalations", "openEscalationsCount", ClipboardCheck]],
  coordinator: [["Assigned courses", "assignedCourses", BookOpen], ["At-risk learners", "atRiskStudentCount", Activity], ["Pending leave approvals", "pendingLeaveApprovalsCount", ClipboardCheck], ["Missing marks", "missingMarksCount", ClipboardCheck]],
  teacher: [["Weekly periods", "weeklyPeriodsCount", BookOpen], ["Class average", "classAverageScore", Activity], ["Pending grading", "pendingGrading", ClipboardCheck]],
  student: [["Attendance", "overallAttendancePercent", Activity, "%"], ["Fee status", "feeStatus", ClipboardCheck], ["CGPA / percentage", "cgpaOrPercentage", GraduationCap], ["Roll number", "rollNumber", Users], ["Batch / section", "batchOrSection", BookOpen]],
};

export default function RoleMetrics({ role }) {
  const { token } = useAuth();
  const [stats, setStats] = useState(null);
  const load = useCallback(async () => { try { const result = await platformApi.dashboard(token); setStats(result.stats); } catch { setStats(null); } }, [token]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Initial fetch synchronizes dashboard state with the API.
  useEffect(() => { load(); }, [load]);
  useLiveUpdates(token, load);
  return <div className="mb-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{(specs[role] || []).map(([label, key, Icon, suffix]) => <article key={key} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><Icon className="h-4 w-4 text-blue-700" /><p className="mt-3 text-xs font-medium text-slate-500">{label}</p><p className="mt-1 text-xl font-bold capitalize text-slate-900">{stats?.[key] ?? "—"}{suffix && stats?.[key] !== undefined ? suffix : ""}</p></article>)}</div>;
}
