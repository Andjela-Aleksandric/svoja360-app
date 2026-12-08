"use client";

import { useEffect } from "react";

export function PrepareWorkouts({ owner }: { owner: string }) {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const worker = navigator.serviceWorker;
    const prepare = () => {
      if (navigator.onLine && document.visibilityState === "visible") {
        worker.controller?.postMessage({ type: "PREPARE_WORKOUTS", owner });
      }
    };

    prepare();
    worker.addEventListener("controllerchange", prepare);
    window.addEventListener("online", prepare);
    document.addEventListener("visibilitychange", prepare);
    const interval = window.setInterval(prepare, 15 * 60 * 1000);
    return () => {
      worker.removeEventListener("controllerchange", prepare);
      window.removeEventListener("online", prepare);
      document.removeEventListener("visibilitychange", prepare);
      window.clearInterval(interval);
    };
  }, [owner]);

  return null;
}
