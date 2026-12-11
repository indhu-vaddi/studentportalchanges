"use client";

import { useEffect, useRef } from "react";
import { subscribeToLiveUpdates } from "@/lib/api";

export function useLiveUpdates(token, onUpdate) {
  const callback = useRef(onUpdate);
  useEffect(() => { callback.current = onUpdate; }, [onUpdate]);
  useEffect(() => {
    if (!token) return undefined;
    let active = true;
    let controller;
    const connect = async () => {
      while (active) {
        controller = new AbortController();
        try { await subscribeToLiveUpdates(token, (event) => callback.current?.(event), controller.signal); }
        catch (error) { if (error.name === "AbortError" || !active) return; }
        if (active) await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    };
    connect();
    return () => { active = false; controller?.abort(); };
  }, [token]);
}
