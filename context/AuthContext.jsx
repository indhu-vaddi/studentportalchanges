"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { authApi } from "@/lib/api";

const TOKEN_STORAGE_KEY = "auth_token";
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() =>
    typeof window !== "undefined"
      ? localStorage.getItem(TOKEN_STORAGE_KEY)
      : null,
  );
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(token));

  const clearSession = useCallback(() => {
    setToken(null);
    setUser(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  }, []);

  const refreshProfile = useCallback(
    async (activeToken) => {
      const authToken = activeToken || token;
      if (!authToken) {
        setLoading(false);
        return null;
      }
      try {
        const res = await authApi.me(authToken);
        setUser(res.user);
        setToken(authToken);
        return res.user;
      } catch {
        clearSession();
        return null;
      } finally {
        setLoading(false);
      }
    },
    [token, clearSession],
  );

  useEffect(() => {
    if (!token) return;

    let active = true;
    authApi
      .me(token)
      .then((res) => {
        if (active) setUser(res.user);
      })
      .catch(() => {
        if (active) clearSession();
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, clearSession]);

  const login = async ({ email, password }) => {
    let deviceId = localStorage.getItem("student-portal-device-id");
    if (!deviceId) { deviceId = crypto.randomUUID(); localStorage.setItem("student-portal-device-id", deviceId); }
    const deviceLabel = `${navigator.platform || "Device"} · ${navigator.userAgent.includes("Edg/") ? "Edge" : navigator.userAgent.includes("Chrome/") ? "Chrome" : navigator.userAgent.includes("Firefox/") ? "Firefox" : "Browser"}`;
    const data = await authApi.login({ email, password, deviceId, deviceLabel });
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    setToken(data.token);
    const profile = await authApi.me(data.token);
    setUser(profile.user || data.user);
    return profile.user || data.user;
  };

  const logout = async () => {
    try { if (token) await authApi.logout(token); } catch { /* Local sign-out must still complete if the network is unavailable. */ }
    clearSession();
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        loading,
        isAuthenticated: Boolean(token && user),
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
