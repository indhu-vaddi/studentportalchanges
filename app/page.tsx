"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ROLE_ROUTES } from "@/lib/roles";

export default function HomePage() {
  const router = useRouter();
  const { user, loading, isAuthenticated } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) {
      router.replace("/login");
      return;
    }
    const role = (user as unknown as { role?: keyof typeof ROLE_ROUTES } | null)?.role;
    router.replace(role ? ROLE_ROUTES[role] : "/login");
  }, [loading, isAuthenticated, user, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
      Loading application...
    </div>
  );
}
