"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CloudOff, RefreshCw } from "lucide-react";
import { t } from "@/lib/i18n/sr";
import { queued, syncWorkouts, WORKOUT_QUEUE_CHANGED } from "@/lib/strength/offline-queue";

/** Sends workouts that were saved offline as soon as the device is back online. */
export function WorkoutSync({ owner }: { owner: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const running = useRef(false);
  const [storageError, setStorageError] = useState(false);
  const updatePending = useCallback(() => {
    try {
      const count = queued(owner).length;
      setPending(count);
      setStorageError(false);
      return count;
    } catch {
      setStorageError(true);
      return 0;
    }
  }, [owner]);

  const sync = useCallback(async () => {
    if (running.current || !updatePending() || !navigator.onLine) return;
    running.current = true;
    setSyncing(true);
    try {
      if (await syncWorkouts(owner)) router.refresh();
    } catch {
      setStorageError(true);
    } finally {
      running.current = false;
      setSyncing(false);
      updatePending();
    }
  }, [owner, router, updatePending]);

  useEffect(() => {
    setOnline(navigator.onLine);
    void sync();
    const on = () => { setOnline(true); void sync(); };
    const off = () => setOnline(false);
    const changed = () => { updatePending(); };
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    window.addEventListener("storage", changed);
    window.addEventListener(WORKOUT_QUEUE_CHANGED, changed);
    window.addEventListener("focus", sync);
    const interval = setInterval(sync, 15000);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      window.removeEventListener("storage", changed);
      window.removeEventListener(WORKOUT_QUEUE_CHANGED, changed);
      window.removeEventListener("focus", sync);
      clearInterval(interval);
    };
  }, [sync, updatePending]);

  if (online && !pending && !storageError) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-[calc(56px+env(safe-area-inset-top))] z-30 mx-auto flex w-fit items-center gap-2 rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-on-ink shadow-[var(--shadow-pop)] md:top-4">
      {!online ? <CloudOff className="size-4" /> : <RefreshCw className={syncing ? "size-4 animate-spin" : "size-4"} />}
      {storageError ? t.workout.storageError : !online ? t.workout.offline : syncing ? t.workout.syncing : t.workout.pendingSync(pending)}
      {!online && pending > 0 && <span className="text-on-ink/70">· {t.workout.pendingSync(pending)}</span>}
    </div>
  );
}
