import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { BUILT_IN_EXERCISES } from '@/data/exercises';
import type {
  CustomExercise,
  Exercise,
  Gym,
  RecordKind,
  RestTimer,
  Settings,
  SyncMeta,
  Template,
  Workout,
} from '@/lib/types';
import { buildWorkout, finalizeWorkout, live, mergeRemote } from '@/lib/workout';

export const newId = () => Crypto.randomUUID();

const DEFAULT_SETTINGS: Settings = {
  unit: 'lb',
  defaultRestSeconds: 90,
  haptics: true,
  keepAwake: true,
  restNotifications: true,
};

interface Data {
  gyms: Record<string, Gym>;
  templates: Record<string, Template>;
  workouts: Record<string, Workout>;
  customExercises: Record<string, CustomExercise>;
  /** In-progress session. Lives only on this device until it is finished. */
  active: Workout | null;
  rest: RestTimer | null;
  selectedGymId: string | null;
  settings: Settings;
  /** Server-side cursor for incremental pulls. */
  lastPulledAt: string | null;
  /** Account the synced data belongs to; null while used as a guest. */
  ownerId: string | null;
  hasOnboarded: boolean;
}

interface Actions {
  saveGym: (gym: Omit<Gym, keyof SyncMeta | 'createdAt'> & { id?: string }) => string;
  deleteGym: (id: string) => void;
  selectGym: (id: string) => void;
  saveTemplate: (t: Omit<Template, keyof SyncMeta | 'createdAt'> & { id?: string }) => string;
  insertTemplate: (t: Template) => void;
  deleteTemplate: (id: string) => void;
  saveCustomExercise: (e: Omit<CustomExercise, keyof SyncMeta> & { id?: string }) => string;
  deleteCustomExercise: (id: string) => void;
  startWorkout: (gymId: string, templateId: string | null) => void;
  updateActive: (fn: (w: Workout) => Workout) => void;
  finishWorkout: () => string | null;
  discardWorkout: () => void;
  deleteWorkout: (id: string) => void;
  setRest: (rest: RestTimer | null) => void;
  setSettings: (patch: Partial<Settings>) => void;
  setOnboarded: () => void;
  // sync plumbing
  dirtyRecords: () => { kind: RecordKind; record: SyncMeta }[];
  markClean: (pushed: { kind: RecordKind; id: string; updatedAt: number }[]) => void;
  applyRemote: (rows: { kind: RecordKind; record: SyncMeta }[], cursor: string | null) => void;
  setOwner: (ownerId: string | null) => void;
  clearUserData: () => void;
}

export type Store = Data & Actions;

const EMPTY: Data = {
  gyms: {},
  templates: {},
  workouts: {},
  customExercises: {},
  active: null,
  rest: null,
  selectedGymId: null,
  settings: DEFAULT_SETTINGS,
  lastPulledAt: null,
  ownerId: null,
  hasOnboarded: false,
};

const KIND_KEY: Record<RecordKind, 'gyms' | 'templates' | 'workouts' | 'customExercises'> = {
  gym: 'gyms',
  template: 'templates',
  workout: 'workouts',
  exercise: 'customExercises',
};

function tombstone<T extends SyncMeta>(record: T): T {
  return { ...record, deleted: true, dirty: true, updatedAt: Date.now() };
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...EMPTY,

      saveGym: (input) => {
        const now = Date.now();
        const id = input.id ?? newId();
        const existing = get().gyms[id];
        const gym: Gym = {
          ...input,
          id,
          name: input.name.trim() || 'My Gym',
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
          dirty: true,
        };
        set((s) => ({
          gyms: { ...s.gyms, [id]: gym },
          selectedGymId: existing ? s.selectedGymId : id,
        }));
        return id;
      },

      deleteGym: (id) =>
        set((s) => {
          const gym = s.gyms[id];
          if (!gym) return s;
          const templates = { ...s.templates };
          for (const t of Object.values(templates)) {
            if (t.gymId === id && !t.deleted) templates[t.id] = tombstone(t);
          }
          const gyms = { ...s.gyms, [id]: tombstone(gym) };
          const remaining = live(gyms).sort((a, b) => a.createdAt - b.createdAt);
          return {
            gyms,
            templates,
            selectedGymId: s.selectedGymId === id ? (remaining[0]?.id ?? null) : s.selectedGymId,
          };
        }),

      selectGym: (id) => set({ selectedGymId: id }),

      saveTemplate: (input) => {
        const now = Date.now();
        const id = input.id ?? newId();
        const existing = get().templates[id];
        const template: Template = {
          ...input,
          id,
          name: input.name.trim() || 'Untitled template',
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
          dirty: true,
        };
        set((s) => ({ templates: { ...s.templates, [id]: template } }));
        return id;
      },

      insertTemplate: (t) => set((s) => ({ templates: { ...s.templates, [t.id]: t } })),

      deleteTemplate: (id) =>
        set((s) =>
          s.templates[id] ? { templates: { ...s.templates, [id]: tombstone(s.templates[id]) } } : s
        ),

      saveCustomExercise: (input) => {
        const id = input.id ?? `custom-${newId()}`;
        const exercise: CustomExercise = {
          ...input,
          id,
          name: input.name.trim(),
          updatedAt: Date.now(),
          dirty: true,
        };
        set((s) => ({ customExercises: { ...s.customExercises, [id]: exercise } }));
        return id;
      },

      deleteCustomExercise: (id) =>
        set((s) =>
          s.customExercises[id]
            ? { customExercises: { ...s.customExercises, [id]: tombstone(s.customExercises[id]) } }
            : s
        ),

      startWorkout: (gymId, templateId) => {
        const s = get();
        if (s.active) return;
        const template = templateId ? (s.templates[templateId] ?? null) : null;
        set({
          rest: null,
          active: buildWorkout({
            newId,
            now: Date.now(),
            gymId,
            unit: s.settings.unit,
            template,
            history: Object.values(s.workouts),
          }),
        });
      },

      updateActive: (fn) => set((s) => (s.active ? { active: fn(s.active) } : s)),

      finishWorkout: () => {
        const { active } = get();
        if (!active) return null;
        const done = finalizeWorkout(active, Date.now());
        if (done.exercises.length === 0) {
          set({ active: null, rest: null });
          return null;
        }
        set((s) => ({ active: null, rest: null, workouts: { ...s.workouts, [done.id]: done } }));
        return done.id;
      },

      discardWorkout: () => set({ active: null, rest: null }),

      deleteWorkout: (id) =>
        set((s) =>
          s.workouts[id] ? { workouts: { ...s.workouts, [id]: tombstone(s.workouts[id]) } } : s
        ),

      setRest: (rest) => set({ rest }),
      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      setOnboarded: () => set({ hasOnboarded: true }),

      dirtyRecords: () => {
        const s = get();
        const out: { kind: RecordKind; record: SyncMeta }[] = [];
        for (const kind of Object.keys(KIND_KEY) as RecordKind[]) {
          for (const record of Object.values(s[KIND_KEY[kind]])) {
            if (record.dirty) out.push({ kind, record });
          }
        }
        return out;
      },

      markClean: (pushed) =>
        set((s) => {
          const patch: Partial<Data> = {};
          for (const p of pushed) {
            const key = KIND_KEY[p.kind];
            const table = (patch[key] ?? { ...s[key] }) as Record<string, SyncMeta>;
            const current = table[p.id];
            // Leave it dirty if it changed again while the push was in flight.
            if (current && current.updatedAt === p.updatedAt) {
              table[p.id] = { ...current, dirty: false };
            }
            (patch as Record<string, unknown>)[key] = table;
          }
          return patch;
        }),

      applyRemote: (rows, cursor) =>
        set((s) => {
          const byKind: Record<RecordKind, SyncMeta[]> = {
            gym: [],
            template: [],
            workout: [],
            exercise: [],
          };
          for (const row of rows) byKind[row.kind]?.push(row.record);
          const gyms = mergeRemote(s.gyms, byKind.gym as Gym[]);
          const selectedStillValid = s.selectedGymId && gyms[s.selectedGymId]?.deleted !== true;
          return {
            gyms,
            templates: mergeRemote(s.templates, byKind.template as Template[]),
            workouts: mergeRemote(s.workouts, byKind.workout as Workout[]),
            customExercises: mergeRemote(s.customExercises, byKind.exercise as CustomExercise[]),
            lastPulledAt: cursor ?? s.lastPulledAt,
            selectedGymId: selectedStillValid
              ? s.selectedGymId
              : (live(gyms).sort((a, b) => a.createdAt - b.createdAt)[0]?.id ?? null),
          };
        }),

      setOwner: (ownerId) => set({ ownerId, lastPulledAt: null }),

      clearUserData: () =>
        set((s) => ({ ...EMPTY, settings: s.settings, hasOnboarded: s.hasOnboarded })),
    }),
    {
      name: 'gymtabs-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => {
        const data: Record<string, unknown> = {};
        for (const key of Object.keys(EMPTY) as (keyof Data)[]) data[key] = s[key];
        return data as unknown as Store;
      },
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<Data>;
        return {
          ...current,
          ...saved,
          settings: { ...DEFAULT_SETTINGS, ...saved.settings },
        };
      },
    }
  )
);

// ---- derived hooks ---------------------------------------------------------

export function useHydrated(): boolean {
  // zustand/persist exposes hydration state outside React; mirror it with a store read.
  return useHydrationStore((s) => s.hydrated);
}

const useHydrationStore = create<{ hydrated: boolean }>(() => ({
  hydrated: useStore.persist?.hasHydrated?.() ?? false,
}));
useStore.persist?.onFinishHydration?.(() => useHydrationStore.setState({ hydrated: true }));

export function useGyms(): Gym[] {
  const gyms = useStore((s) => s.gyms);
  return useMemo(() => live(gyms).sort((a, b) => a.createdAt - b.createdAt), [gyms]);
}

export function useSelectedGym(): Gym | null {
  const gyms = useGyms();
  const selected = useStore((s) => s.selectedGymId);
  return gyms.find((g) => g.id === selected) ?? gyms[0] ?? null;
}

export function useTemplates(gymId: string | null): Template[] {
  const templates = useStore((s) => s.templates);
  return useMemo(
    () =>
      live(templates)
        .filter((t) => t.gymId === gymId)
        .sort((a, b) => a.createdAt - b.createdAt),
    [templates, gymId]
  );
}

export function useHistory(): Workout[] {
  const workouts = useStore((s) => s.workouts);
  return useMemo(
    () =>
      live(workouts)
        .filter((w) => w.finishedAt !== null)
        .sort((a, b) => b.startedAt - a.startedAt),
    [workouts]
  );
}

export function useExercises(): { list: Exercise[]; map: Map<string, Exercise> } {
  const custom = useStore((s) => s.customExercises);
  return useMemo(() => {
    const mine: Exercise[] = live(custom).map((c) => ({
      id: c.id,
      name: c.name,
      muscle: c.muscle,
      equipment: c.equipment,
      custom: true,
    }));
    const list = [...mine, ...BUILT_IN_EXERCISES].sort((a, b) => a.name.localeCompare(b.name));
    return { list, map: new Map(list.map((e) => [e.id, e])) };
  }, [custom]);
}
