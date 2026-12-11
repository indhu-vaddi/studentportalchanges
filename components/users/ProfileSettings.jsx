"use client";

import { useEffect, useState } from "react";
import { Save, UserRound } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { usersApi } from "@/lib/api";

export default function ProfileSettings() {
  const { user, token, refreshProfile } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [emergencyContact, setEmergencyContact] = useState(user?.emergencyContact || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // eslint-disable-next-line react-hooks/set-state-in-effect -- Rehydrate the editable form when the authenticated profile loads or changes.
  useEffect(() => { setName(user?.name || ""); setEmail(user?.email || ""); setEmergencyContact(user?.emergencyContact || ""); }, [user?.name, user?.email, user?.emergencyContact]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    if (password && password !== confirmation) {
      setError("The new passwords do not match.");
      return;
    }
    if (password && !currentPassword) {
      setError("Enter your current password to set a new password.");
      return;
    }
    const id = user?._id || user?.id;
    if (!id) {
      setError("This account cannot be updated because its ID is unavailable.");
      return;
    }
    const payload = { name, email, emergencyContact };
    if (password) {
      payload.password = password;
      payload.currentPassword = currentPassword;
    }

    setSaving(true);
    try {
      const result = await usersApi.update(token, id, payload);
      if (result.user?.emailVerified === false) {
        setMessage(`${result.message} Sign in again after verifying the new address.`);
        await refreshProfile(token);
        return;
      }
      await refreshProfile(token);
      setPassword("");
      setConfirmation("");
      setCurrentPassword("");
      setMessage("Your profile was updated.");
    } catch (err) {
      setError(err.message || "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex items-center gap-3"><span className="rounded-xl bg-blue-50 p-2.5 text-blue-700"><UserRound className="h-5 w-5" /></span><div><h2 className="font-semibold text-slate-900">Personal account</h2><p className="text-xs text-slate-500">Update your profile and change your password</p></div></div>
      {message && <p role="status" className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p>}
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        <label className="text-xs font-medium text-slate-700">Full name<input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700" /></label>
        <label className="text-xs font-medium text-slate-700">Email address<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700" /></label>
        <label className="text-xs font-medium text-slate-700">Emergency contact<input value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700" /></label>
        <label className="text-xs font-medium text-slate-700">Current password<input type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Required to change password" className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700" /></label>
        <label className="text-xs font-medium text-slate-700">New password<input type="password" minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Leave blank to keep current" className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700" /></label>
        <label className="text-xs font-medium text-slate-700">Confirm new password<input type="password" minLength={8} autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} placeholder="Re-enter new password" className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700" /></label>
        <div className="sm:col-span-2"><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#123c7a] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0c2d5e] disabled:opacity-60"><Save className="h-4 w-4" />{saving ? "Saving..." : "Save profile"}</button></div>
      </form>
    </section>
  );
}
