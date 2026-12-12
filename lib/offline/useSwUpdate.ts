"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SW_UPDATE_THROTTLE_MS = 15 * 60 * 1000;
const SW_UPDATE_LAST_CHECK_KEY = "creditsetu_sw_last_update_check_v1";
let memoryLastCheckMs = 0;

function shouldCheckForSwUpdate(nowMs: number): boolean {
  if (nowMs - memoryLastCheckMs < SW_UPDATE_THROTTLE_MS && memoryLastCheckMs > 0) {
    return false;
  }
  try {
    const raw = window.sessionStorage.getItem(SW_UPDATE_LAST_CHECK_KEY);
    const prev = raw ? Number(raw) : 0;
    if (Number.isFinite(prev) && prev > 0 && nowMs - prev < SW_UPDATE_THROTTLE_MS) {
      memoryLastCheckMs = prev;
      return false;
    }
    window.sessionStorage.setItem(SW_UPDATE_LAST_CHECK_KEY, String(nowMs));
  } catch {
    // Ignore storage errors in restricted environments
  }
  memoryLastCheckMs = nowMs;
  return true;
}

export interface SwUpdateState {
  updateAvailable: boolean;
  applyUpdate: () => void;
}

export function useSwUpdate(): SwUpdateState {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);
  const reloadingRef = useRef(false);
  const userRequestedUpdateRef = useRef(false);

  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      typeof window === "undefined" ||
      typeof navigator === "undefined" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    let cancelled = false;
    let registrationRef: ServiceWorkerRegistration | null = null;
    const hadController = Boolean(navigator.serviceWorker.controller);

    const markWaiting = (worker: ServiceWorker | null) => {
      if (!worker || cancelled) return;
      waitingWorkerRef.current = worker;
      setUpdateAvailable(true);
    };

    const handleUpdateFound = () => {
      const reg = registrationRef;
      if (!reg || !reg.installing) return;
      const installing = reg.installing;
      installing.addEventListener("statechange", () => {
        if (
          installing.state === "installed" &&
          navigator.serviceWorker.controller
        ) {
          markWaiting(reg.waiting ?? installing);
        }
      });
    };

    const handleControllerChange = () => {
      if (!hadController || !userRequestedUpdateRef.current || reloadingRef.current) {
        return;
      }
      reloadingRef.current = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      handleControllerChange
    );

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        if (cancelled) return;
        registrationRef = reg;
        if (reg.waiting) {
          markWaiting(reg.waiting);
        }
        reg.addEventListener("updatefound", handleUpdateFound);
        if (shouldCheckForSwUpdate(Date.now())) {
          reg.update().catch(() => {
            // Ignore transient update check failures
          });
        }
      })
      .catch(() => {
        // Ignore SW registration failures in unsupported/restricted environments
      });

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange
      );
      if (registrationRef) {
        registrationRef.removeEventListener("updatefound", handleUpdateFound);
      }
    };
  }, []);

  const applyUpdate = useCallback(() => {
    userRequestedUpdateRef.current = true;
    const waiting = waitingWorkerRef.current;
    if (waiting) {
      waiting.postMessage({ type: "SKIP_WAITING" });
      return;
    }
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  }, []);

  return { updateAvailable, applyUpdate };
}
