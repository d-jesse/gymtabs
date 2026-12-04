import type {
  Exercise,
  SyncMeta,
  Template,
  WeightUnit,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from './types';

const LB_PER_KG = 2.2046226218;

export function convertWeight(value: number, from: WeightUnit, to: WeightUnit): number {
  if (from === to) return value;
  const raw = from === 'kg' ? value * LB_PER_KG : value / LB_PER_KG;
  // Round to the nearest half so converted numbers look like real plates.
  return Math.round(raw * 2) / 2;
}

export function formatWeight(value: number | null): string {
  if (value === null) return '';
  return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100);
}

/** Parse user-typed numbers; accepts a comma decimal separator. */
export function parseNumber(text: string, opts: { integer?: boolean } = {}): number | null {
  const cleaned = text.replace(',', '.').trim();
  if (cleaned === '') return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return null;
  const capped = Math.min(n, 9999);
  return opts.integer ? Math.round(capped) : capped;
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

export function formatRest(seconds: number | null): string {
  if (seconds === null) return 'Off';
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s === 0 ? `${m} min` : `${m}:${String(s).padStart(2, '0')}`;
}

/** Epley estimate. Returns the lifted weight itself for singles. */
export function estimateOneRepMax(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export function completedSets(workout: Workout): number {
  return workout.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
}

export function workoutVolume(workout: Workout): number {
  let total = 0;
  for (const ex of workout.exercises) {
    for (const set of ex.sets) {
      if (set.done && set.weight !== null && set.reps !== null) total += set.weight * set.reps;
    }
  }
  return Math.round(total);
}

export function newSet(newId: () => string, from?: WorkoutSet): WorkoutSet {
  return { id: newId(), weight: from?.weight ?? null, reps: from?.reps ?? null, done: false };
}

/**
 * The most recent finished workout containing this exercise, preferring
 * sessions logged at the same gym (machines differ between gyms, so numbers
 * from another gym are a weaker hint).
 */
export function lastPerformance(
  workouts: Workout[],
  exerciseId: string,
  gymId: string
): { workout: Workout; exercise: WorkoutExercise } | null {
  let best: { workout: Workout; exercise: WorkoutExercise } | null = null;
  let bestSameGym = false;
  for (const w of workouts) {
    if (w.deleted || w.finishedAt === null) continue;
    const ex = w.exercises.find((e) => e.exerciseId === exerciseId && e.sets.some((s) => s.done));
    if (!ex) continue;
    const sameGym = w.gymId === gymId;
    if (
      !best ||
      (sameGym && !bestSameGym) ||
      (sameGym === bestSameGym && w.startedAt > best.workout.startedAt)
    ) {
      best = { workout: w, exercise: ex };
      bestSameGym = sameGym;
    }
  }
  return best;
}

export function buildWorkout(args: {
  newId: () => string;
  now: number;
  gymId: string;
  unit: WeightUnit;
  template: Template | null;
  history: Workout[];
}): Workout {
  const { newId, now, gymId, unit, template, history } = args;
  const exercises: WorkoutExercise[] = (template?.exercises ?? []).map((te) => {
    const prev = lastPerformance(history, te.exerciseId, gymId);
    const prevSets = prev?.exercise.sets.filter((s) => s.done) ?? [];
    const sets: WorkoutSet[] = Array.from({ length: Math.max(1, te.sets) }, (_, i) => {
      // Pre-fill from last time so logging a repeat session is one tap per set.
      const p = prevSets[i] ?? prevSets[prevSets.length - 1];
      const weight =
        p && p.weight !== null && prev ? convertWeight(p.weight, prev.workout.unit, unit) : null;
      return { id: newId(), weight, reps: te.reps, done: false };
    });
    return { id: newId(), exerciseId: te.exerciseId, restSeconds: te.restSeconds, sets };
  });
  return {
    id: newId(),
    gymId,
    templateId: template?.id ?? null,
    name: template?.name ?? 'Workout',
    unit,
    startedAt: now,
    finishedAt: null,
    exercises,
    updatedAt: now,
    dirty: true,
  };
}

/** Drop sets that were never completed and exercises left with nothing logged. */
export function finalizeWorkout(workout: Workout, now: number): Workout {
  const exercises = workout.exercises
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
    .filter((e) => e.sets.length > 0);
  return { ...workout, exercises, finishedAt: now, updatedAt: now, dirty: true };
}

export function templateFromWorkout(
  workout: Workout,
  newId: () => string,
  now: number,
  name: string
): Template {
  return {
    id: newId(),
    gymId: workout.gymId,
    name,
    createdAt: now,
    updatedAt: now,
    dirty: true,
    exercises: workout.exercises.map((e) => ({
      id: newId(),
      exerciseId: e.exerciseId,
      sets: Math.max(1, e.sets.length),
      reps: e.sets.find((s) => s.reps !== null)?.reps ?? 10,
      restSeconds: e.restSeconds,
    })),
  };
}

export interface ExerciseStats {
  sessions: number;
  bestWeight: { weight: number; reps: number; unit: WeightUnit; at: number } | null;
  bestOneRepMax: { value: number; unit: WeightUnit; at: number } | null;
}

export function exerciseStats(
  workouts: Workout[],
  exerciseId: string,
  unit: WeightUnit
): ExerciseStats {
  const stats: ExerciseStats = { sessions: 0, bestWeight: null, bestOneRepMax: null };
  for (const w of workouts) {
    if (w.deleted || w.finishedAt === null) continue;
    let seen = false;
    for (const ex of w.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      for (const s of ex.sets) {
        if (!s.done || s.reps === null || s.reps <= 0) continue;
        seen = true;
        if (s.weight === null || s.weight <= 0) continue;
        const weight = convertWeight(s.weight, w.unit, unit);
        if (!stats.bestWeight || weight > stats.bestWeight.weight) {
          stats.bestWeight = { weight, reps: s.reps, unit, at: w.startedAt };
        }
        const orm = estimateOneRepMax(weight, s.reps);
        if (!stats.bestOneRepMax || orm > stats.bestOneRepMax.value) {
          stats.bestOneRepMax = { value: orm, unit, at: w.startedAt };
        }
      }
    }
    if (seen) stats.sessions += 1;
  }
  return stats;
}

/**
 * Last-write-wins merge of records pulled from the server into local state.
 * A local record survives only when it has unpushed changes that are newer
 * than the server copy.
 */
export function mergeRemote<T extends SyncMeta>(
  local: Record<string, T>,
  remote: T[]
): Record<string, T> {
  if (remote.length === 0) return local;
  const next = { ...local };
  for (const r of remote) {
    const mine = next[r.id];
    if (mine && mine.dirty && mine.updatedAt > r.updatedAt) continue;
    next[r.id] = { ...r, dirty: false };
  }
  return next;
}

export function live<T extends SyncMeta>(records: Record<string, T>): T[] {
  return Object.values(records).filter((r) => !r.deleted);
}

export function exerciseName(map: Map<string, Exercise>, id: string): string {
  return map.get(id)?.name ?? 'Deleted exercise';
}
