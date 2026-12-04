import { describe, expect, it } from 'vitest';

import { BUILT_IN_EXERCISES, MUSCLES } from '@/data/exercises';
import type { SyncMeta, Template, Workout } from '@/lib/types';
import {
  buildWorkout,
  convertWeight,
  estimateOneRepMax,
  exerciseStats,
  finalizeWorkout,
  formatDuration,
  formatRest,
  lastPerformance,
  mergeRemote,
  parseNumber,
  templateFromWorkout,
  workoutVolume,
} from '@/lib/workout';

let counter = 0;
const newId = () => `id-${++counter}`;

function finished(partial: Partial<Workout> & { id: string }): Workout {
  return {
    gymId: 'gym-a',
    templateId: null,
    name: 'W',
    unit: 'lb',
    startedAt: 1000,
    finishedAt: 2000,
    updatedAt: 2000,
    exercises: [],
    ...partial,
  };
}

const bench = (sets: [number | null, number][]) => ({
  id: newId(),
  exerciseId: 'barbell-bench-press',
  restSeconds: 90,
  sets: sets.map(([weight, reps]) => ({ id: newId(), weight, reps, done: true })),
});

describe('exercise library', () => {
  it('is extensive and covers every muscle group', () => {
    expect(BUILT_IN_EXERCISES.length).toBeGreaterThan(300);
    for (const m of MUSCLES) {
      expect(BUILT_IN_EXERCISES.some((e) => e.muscle === m)).toBe(true);
    }
  });

  it('has unique ids and names', () => {
    const ids = BUILT_IN_EXERCISES.map((e) => e.id);
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(dupes).toEqual([]);
    const names = BUILT_IN_EXERCISES.map((e) => e.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('numbers', () => {
  it('parses user input', () => {
    expect(parseNumber('135')).toBe(135);
    expect(parseNumber('62,5')).toBe(62.5);
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('abc')).toBeNull();
    expect(parseNumber('-5')).toBeNull();
    expect(parseNumber('8.6', { integer: true })).toBe(9);
    expect(parseNumber('99999999')).toBe(9999);
  });

  it('converts units and estimates 1RM', () => {
    expect(convertWeight(100, 'kg', 'lb')).toBe(220.5);
    expect(convertWeight(225, 'lb', 'kg')).toBe(102);
    expect(convertWeight(50, 'kg', 'kg')).toBe(50);
    expect(estimateOneRepMax(135, 10)).toBe(180);
    expect(estimateOneRepMax(300, 1)).toBe(300);
    expect(estimateOneRepMax(0, 5)).toBe(0);
  });

  it('formats time', () => {
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(formatRest(null)).toBe('Off');
    expect(formatRest(45)).toBe('45s');
    expect(formatRest(90)).toBe('1:30');
    expect(formatRest(120)).toBe('2 min');
  });
});

describe('workouts', () => {
  const template: Template = {
    id: 'tpl',
    gymId: 'gym-a',
    name: 'Push Day',
    createdAt: 0,
    updatedAt: 0,
    exercises: [
      { id: 't1', exerciseId: 'barbell-bench-press', sets: 3, reps: 8, restSeconds: 120 },
      { id: 't2', exerciseId: 'overhead-press', sets: 2, reps: 10, restSeconds: null },
    ],
  };

  it('builds a workout from a template', () => {
    const w = buildWorkout({ newId, now: 5000, gymId: 'gym-a', unit: 'lb', template, history: [] });
    expect(w.name).toBe('Push Day');
    expect(w.templateId).toBe('tpl');
    expect(w.exercises.map((e) => e.sets.length)).toEqual([3, 2]);
    expect(w.exercises[0].sets[0]).toMatchObject({ weight: null, reps: 8, done: false });
    expect(w.exercises[0].restSeconds).toBe(120);
    expect(w.exercises[1].restSeconds).toBeNull();
    expect(w.finishedAt).toBeNull();
  });

  it('pre-fills weights from the last session, converting units', () => {
    const history = [finished({ id: 'h1', unit: 'kg', exercises: [bench([[100, 8], [105, 6]])] })];
    const w = buildWorkout({ newId, now: 5000, gymId: 'gym-a', unit: 'lb', template, history });
    expect(w.exercises[0].sets.map((s) => s.weight)).toEqual([220.5, 231.5, 231.5]);
    expect(w.exercises[1].sets[0].weight).toBeNull();
  });

  it('prefers history from the same gym over newer history elsewhere', () => {
    const history = [
      finished({ id: 'here', gymId: 'gym-a', startedAt: 100, exercises: [bench([[200, 5]])] }),
      finished({ id: 'there', gymId: 'gym-b', startedAt: 900, exercises: [bench([[150, 5]])] }),
    ];
    expect(lastPerformance(history, 'barbell-bench-press', 'gym-a')?.workout.id).toBe('here');
    expect(lastPerformance(history, 'barbell-bench-press', 'gym-c')?.workout.id).toBe('there');
    expect(lastPerformance(history, 'back-squat', 'gym-a')).toBeNull();
  });

  it('ignores deleted workouts', () => {
    const history = [finished({ id: 'gone', deleted: true, exercises: [bench([[200, 5]])] })];
    expect(lastPerformance(history, 'barbell-bench-press', 'gym-a')).toBeNull();
    expect(exerciseStats(history, 'barbell-bench-press', 'lb').sessions).toBe(0);
  });

  it('finalizing drops unfinished sets and empty exercises', () => {
    const w = buildWorkout({ newId, now: 5000, gymId: 'gym-a', unit: 'lb', template, history: [] });
    w.exercises[0].sets[0] = { ...w.exercises[0].sets[0], weight: 135, done: true };
    const done = finalizeWorkout(w, 9000);
    expect(done.finishedAt).toBe(9000);
    expect(done.exercises).toHaveLength(1);
    expect(done.exercises[0].sets).toHaveLength(1);
    expect(done.dirty).toBe(true);
    expect(workoutVolume(done)).toBe(135 * 8);
  });

  it('computes stats and saves a workout as a template', () => {
    const w = finished({ id: 'h', exercises: [bench([[135, 10], [185, 3], [null, 12]])] });
    const stats = exerciseStats([w], 'barbell-bench-press', 'lb');
    expect(stats.sessions).toBe(1);
    expect(stats.bestWeight).toMatchObject({ weight: 185, reps: 3 });
    expect(stats.bestOneRepMax?.value).toBe(203.5);
    const tpl = templateFromWorkout(w, newId, 1, 'Saved');
    expect(tpl.gymId).toBe('gym-a');
    expect(tpl.exercises[0]).toMatchObject({ sets: 3, reps: 10, restSeconds: 90 });
  });
});

describe('sync merge', () => {
  const rec = (id: string, updatedAt: number, extra: Partial<SyncMeta> = {}): SyncMeta => ({
    id,
    updatedAt,
    ...extra,
  });

  it('takes remote records that are new or newer', () => {
    const merged = mergeRemote({ a: rec('a', 1) }, [rec('a', 2), rec('b', 5)]);
    expect(merged.a.updatedAt).toBe(2);
    expect(merged.b.dirty).toBe(false);
  });

  it('keeps unpushed local edits that are newer than the server copy', () => {
    const merged = mergeRemote({ a: rec('a', 10, { dirty: true }) }, [rec('a', 5)]);
    expect(merged.a.updatedAt).toBe(10);
    expect(merged.a.dirty).toBe(true);
  });

  it('lets a newer remote edit win over an older local edit', () => {
    const merged = mergeRemote({ a: rec('a', 3, { dirty: true }) }, [rec('a', 8, { deleted: true })]);
    expect(merged.a).toMatchObject({ updatedAt: 8, deleted: true, dirty: false });
  });
});
