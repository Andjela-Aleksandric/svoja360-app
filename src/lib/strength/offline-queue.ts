import type { WorkoutPayload } from "@/app/actions/workouts";

export const WORKOUT_QUEUE_CHANGED = "svoja360:queue";
const queuePrefix = (owner: string) => `svoja360:workout-queue:v2:${owner}:`;
const queueKey = (owner: string, id: string) => queuePrefix(owner) + id;
const draftKey = (owner: string, dayId: string) => `svoja360:workout-draft:v2:${owner}:${dayId}`;

export function queued(owner: string): WorkoutPayload[] {
  const prefix = queuePrefix(owner);
  return Object.keys(localStorage).filter((key) => key.startsWith(prefix)).flatMap((key) => {
    const value = localStorage.getItem(key);
    return value ? [JSON.parse(value) as WorkoutPayload] : [];
  });
}

export function enqueue(owner: string, payload: WorkoutPayload) {
  localStorage.setItem(queueKey(owner, payload.id), JSON.stringify(payload));
}

export function notifyWorkoutQueue() {
  window.dispatchEvent(new Event(WORKOUT_QUEUE_CHANGED));
}

export function acknowledge(owner: string, payload: WorkoutPayload) {
  const key = queueKey(owner, payload.id);
  if (localStorage.getItem(key) === JSON.stringify(payload)) localStorage.removeItem(key);
}

export function loadDraft<T>(owner: string, dayId: string): T | null {
  const raw = localStorage.getItem(draftKey(owner, dayId));
  return raw ? JSON.parse(raw) as T : null;
}

export function saveDraft(owner: string, dayId: string, draft: unknown) {
  localStorage.setItem(draftKey(owner, dayId), JSON.stringify(draft));
}

export function clearDraft(owner: string, dayId: string) {
  localStorage.removeItem(draftKey(owner, dayId));
}

export async function sendWorkout(owner: string, payload: WorkoutPayload): Promise<boolean> {
  const response = await fetch("/klijent/treninzi/sinhronizacija", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ owner, workout: payload }),
  });
  return response.ok && response.headers.get("Content-Type")?.startsWith("application/json") === true;
}

export async function syncWorkouts(owner: string, workoutId?: string) {
  const sync = async () => {
    if (!navigator.onLine) return false;

    let sent = false;
    for (const workout of queued(owner)) {
      if (workoutId && workout.id !== workoutId) continue;
      try {
        if (!await sendWorkout(owner, workout)) continue;
        acknowledge(owner, workout);
        sent = true;
      } catch {
        break;
      }
    }
    return sent;
  };

  if (!navigator.locks) return sync();
  return navigator.locks.request(`svoja360:sync:${owner}`, sync);
}
