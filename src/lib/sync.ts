import { create } from 'zustand';

import { useStore } from '@/store';

import { supabase } from './supabase';
import type { RecordKind, SyncMeta } from './types';

interface SyncState {
  status: 'idle' | 'syncing' | 'error';
  lastSyncedAt: number | null;
  error: string | null;
}

export const useSyncState = create<SyncState>(() => ({
  status: 'idle',
  lastSyncedAt: null,
  error: null,
}));

interface Row {
  id: string;
  kind: RecordKind;
  data: SyncMeta;
  deleted: boolean;
  updated_at: string;
}

const PAGE = 500;
let inFlight: Promise<boolean> | null = null;
let queued = false;

/**
 * Pull remote changes, then push local ones. Safe to call as often as you
 * like: concurrent calls collapse into one run plus at most one follow-up.
 * Resolves true when local and remote are in agreement.
 */
export function syncNow(): Promise<boolean> {
  if (inFlight) {
    queued = true;
    return inFlight;
  }
  inFlight = run().finally(() => {
    inFlight = null;
    if (queued) {
      queued = false;
      void syncNow();
    }
  });
  return inFlight;
}

async function run(): Promise<boolean> {
  if (!supabase) return false;
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;
  if (!userId) return false;

  const store = useStore.getState();
  if (store.ownerId !== userId) return false;

  useSyncState.setState({ status: 'syncing', error: null });
  try {
    // ---- pull ----
    let cursor = store.lastPulledAt;
    for (;;) {
      let query = supabase
        .from('records')
        .select('id, kind, data, deleted, updated_at')
        .order('updated_at', { ascending: true })
        .limit(PAGE);
      if (cursor) query = query.gt('updated_at', cursor);
      const { data, error } = await query;
      if (error) throw error;
      const rows = (data ?? []) as Row[];
      if (rows.length === 0) break;
      cursor = rows[rows.length - 1].updated_at;
      useStore.getState().applyRemote(
        rows.map((r) => ({ kind: r.kind, record: { ...r.data, id: r.id, deleted: r.deleted } })),
        cursor
      );
      if (rows.length < PAGE) break;
    }

    // ---- push ----
    const dirty = useStore.getState().dirtyRecords();
    for (let i = 0; i < dirty.length; i += PAGE) {
      const batch = dirty.slice(i, i + PAGE);
      const { error } = await supabase.from('records').upsert(
        batch.map(({ kind, record }) => {
          const { dirty: _dirty, ...data } = record;
          return {
            user_id: userId,
            id: record.id,
            kind,
            data,
            deleted: record.deleted === true,
            client_updated_at: new Date(record.updatedAt).toISOString(),
          };
        }),
        { onConflict: 'user_id,id' }
      );
      if (error) throw error;
      useStore
        .getState()
        .markClean(batch.map((b) => ({ kind: b.kind, id: b.record.id, updatedAt: b.record.updatedAt })));
    }

    useSyncState.setState({ status: 'idle', lastSyncedAt: Date.now(), error: null });
    return true;
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Sync failed';
    useSyncState.setState({ status: 'error', error: message });
    return false;
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;

/** Debounced sync, used after local edits. */
export function scheduleSync(delayMs = 2500) {
  if (!supabase) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void syncNow();
  }, delayMs);
}

/** Watch the store and sync whenever something becomes dirty. */
export function startAutoSync(): () => void {
  if (!supabase) return () => {};
  return useStore.subscribe((state, prev) => {
    if (!state.ownerId) return;
    if (
      state.gyms !== prev.gyms ||
      state.templates !== prev.templates ||
      state.workouts !== prev.workouts ||
      state.customExercises !== prev.customExercises
    ) {
      if (state.dirtyRecords().length > 0) scheduleSync();
    }
  });
}
