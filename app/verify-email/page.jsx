"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { authApi } from "@/lib/api";

export default function VerifyEmailPage() {
  const [message, setMessage] = useState("Verifying your email…");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      queueMicrotask(() => {
        setFailed(true);
        setMessage("This verification link is missing or invalid. Request a new one from the sign-in page.");
      });
      return;
    }
    authApi.verifyEmail(token)
      .then((result) => setMessage(result.message))
      .catch((error) => { setFailed(true); setMessage(error.message || "This link is invalid or expired. Request a new one."); });
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Email verification</h1>
        <p role={failed ? "alert" : "status"} className={`mt-4 rounded-lg p-4 text-sm ${failed ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800"}`}>{message}</p>
        <Link href="/login" className="mt-6 inline-flex rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">Go to sign in</Link>
      </section>
    </main>
  );
}
