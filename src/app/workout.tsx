import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { memo, useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Empty, HeaderButton, Icon, IconButton, Txt } from '@/components/kit';
import { RestOptions } from '@/components/rest-options';
import { confirm } from '@/lib/dialog';
import { relativeDay } from '@/lib/format';
import { pickExercises } from '@/lib/picker';
import { adjustRest, restFinished, startRest, stopRest, success, tap } from '@/lib/rest';
import { radius, space, useTheme } from '@/lib/theme';
import { useNow } from '@/lib/use-now';
import type { Workout, WorkoutExercise, WorkoutSet } from '@/lib/types';
import {
  completedSets,
  convertWeight,
  formatDuration,
  formatRest,
  formatWeight,
  lastPerformance,
  newSet,
  parseNumber,
} from '@/lib/workout';
import { newId, useExercises, useHistory, useStore } from '@/store';

const KEEP_AWAKE_TAG = 'gymtabs-workout';

export default function WorkoutScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const active = useStore((s) => s.active);
  const updateActive = useStore((s) => s.updateActive);
  const keepAwake = useStore((s) => s.settings.keepAwake);
  const defaultRest = useStore((s) => s.settings.defaultRestSeconds);
  const gymName = useStore((s) => (s.active ? s.gyms[s.active.gymId]?.name : undefined));

  useEffect(() => {
    if (!keepAwake || Platform.OS === 'web') return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [keepAwake]);

  if (!active) return <View style={{ flex: 1, backgroundColor: t.bg }} />;

  const doneCount = completedSets(active);
  const totalCount = active.exercises.reduce((n, e) => n + e.sets.length, 0);

  async function finish() {
    const current = useStore.getState().active;
    if (!current) return;
    const done = completedSets(current);
    if (done === 0) {
      const ok = await confirm({
        title: 'Nothing logged yet',
        message: 'Check off at least one set to save this workout, or discard it.',
        confirmLabel: 'Discard workout',
        cancelLabel: 'Keep going',
        destructive: true,
      });
      if (ok) {
        stopRest();
        useStore.getState().discardWorkout();
        router.back();
      }
      return;
    }
    const total = current.exercises.reduce((n, e) => n + e.sets.length, 0);
    const ok = await confirm({
      title: 'Finish workout?',
      message:
        done < total
          ? `${total - done} unchecked ${total - done === 1 ? 'set' : 'sets'} will not be saved.`
          : undefined,
      confirmLabel: 'Finish',
    });
    if (!ok) return;
    stopRest();
    const id = useStore.getState().finishWorkout();
    success();
    if (id) router.replace({ pathname: '/history/[id]', params: { id, fresh: '1' } });
    else router.back();
  }

  async function discard() {
    const ok = await confirm({
      title: 'Discard this workout?',
      message: 'Everything logged in this session will be lost.',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep going',
      destructive: true,
    });
    if (!ok) return;
    stopRest();
    useStore.getState().discardWorkout();
    router.back();
  }

  function addExercises() {
    if (!active) return;
    pickExercises(active.gymId, (ids) => {
      updateActive((w) => ({
        ...w,
        exercises: [
          ...w.exercises,
          ...ids.map((exerciseId) => ({
            id: newId(),
            exerciseId,
            restSeconds: defaultRest,
            sets: [newSet(newId)],
          })),
        ],
      }));
    });
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <View style={[styles.header, { borderBottomColor: t.border }]}>
        <HeaderButton label="Minimize" onPress={() => router.back()} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Elapsed startedAt={active.startedAt} />
          <Txt variant="caption" numberOfLines={1}>
            {gymName ?? 'Workout'} · {doneCount}/{totalCount} sets
          </Txt>
        </View>
        <HeaderButton label="Finish" bold onPress={finish} />
      </View>

      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 160 }}>
        <TextInput
          value={active.name}
          onChangeText={(name) => updateActive((w) => ({ ...w, name }))}
          placeholder="Workout name"
          placeholderTextColor={t.subtext}
          accessibilityLabel="Workout name"
          maxLength={50}
          returnKeyType="done"
          style={{ color: t.text, fontSize: 26, fontWeight: '800', paddingVertical: 4 }}
        />

        {active.exercises.length === 0 ? (
          <Empty
            icon="barbell-outline"
            title="Add your first exercise"
            body="Pick the lifts you're doing, then check off sets as you go."
          />
        ) : null}

        {active.exercises.map((ex, index) => (
          <ExerciseCard
            key={ex.id}
            exercise={ex}
            index={index}
            count={active.exercises.length}
            workout={active}
          />
        ))}

        <Button label="Add exercises" icon="add" variant="secondary" onPress={addExercises} />
        <Button label="Discard workout" variant="danger" onPress={discard} />
      </ScrollView>

      <RestBanner />
    </View>
  );
}

function Elapsed({ startedAt }: { startedAt: number }) {
  const t = useTheme();
  const now = useNow();
  return (
    <Text
      style={{ color: t.text, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] }}
      accessibilityLabel={`Elapsed time ${formatDuration((now - startedAt) / 1000)}`}>
      {formatDuration((now - startedAt) / 1000)}
    </Text>
  );
}

function ExerciseCard(props: {
  exercise: WorkoutExercise;
  index: number;
  count: number;
  workout: Workout;
}) {
  const { exercise, workout } = props;
  const t = useTheme();
  const { map } = useExercises();
  const history = useHistory();
  const updateActive = useStore((s) => s.updateActive);
  const [menuOpen, setMenuOpen] = useState(false);
  const name = map.get(exercise.exerciseId)?.name ?? 'Deleted exercise';

  const previous = useMemo(() => {
    const prev = lastPerformance(history, exercise.exerciseId, workout.gymId);
    if (!prev) return null;
    const sets = prev.exercise.sets
      .filter((s) => s.done)
      .map((s) => {
        const w = s.weight !== null ? convertWeight(s.weight, prev.workout.unit, workout.unit) : null;
        return w !== null ? `${formatWeight(w)}×${s.reps ?? 0}` : `${s.reps ?? 0} reps`;
      });
    return `Last (${relativeDay(prev.workout.startedAt).toLowerCase()}): ${sets.join(', ')}`;
  }, [history, exercise.exerciseId, workout.gymId, workout.unit]);

  function patchExercise(fn: (e: WorkoutExercise) => WorkoutExercise) {
    updateActive((w) => ({
      ...w,
      exercises: w.exercises.map((e) => (e.id === exercise.id ? fn(e) : e)),
    }));
  }

  function move(dir: -1 | 1) {
    updateActive((w) => {
      const next = [...w.exercises];
      const i = next.findIndex((e) => e.id === exercise.id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= next.length) return w;
      [next[i], next[j]] = [next[j], next[i]];
      return { ...w, exercises: next };
    });
  }

  async function remove() {
    if (exercise.sets.some((s) => s.done)) {
      const ok = await confirm({
        title: `Remove ${name}?`,
        message: 'The sets you logged for it will be lost.',
        confirmLabel: 'Remove',
        destructive: true,
      });
      if (!ok) return;
    }
    updateActive((w) => ({ ...w, exercises: w.exercises.filter((e) => e.id !== exercise.id) }));
  }

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
        <View style={{ flex: 1, gap: 3 }}>
          <Txt variant="headline">{name}</Txt>
          {previous ? (
            <Txt variant="caption" numberOfLines={2}>
              {previous}
            </Txt>
          ) : null}
        </View>
        <IconButton
          name={menuOpen ? 'chevron-up-circle-outline' : 'ellipsis-horizontal-circle-outline'}
          label={`Options for ${name}`}
          onPress={() => setMenuOpen((v) => !v)}
        />
      </View>

      {menuOpen ? (
        <View style={[styles.menu, { backgroundColor: t.elevated }]}>
          <Txt variant="caption">BREAK BETWEEN SETS</Txt>
          <RestOptions
            value={exercise.restSeconds}
            onChange={(restSeconds) => patchExercise((e) => ({ ...e, restSeconds }))}
          />
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            <Button
              small
              variant="ghost"
              icon="arrow-up"
              label="Move up"
              disabled={props.index === 0}
              onPress={() => move(-1)}
            />
            <Button
              small
              variant="ghost"
              icon="arrow-down"
              label="Move down"
              disabled={props.index === props.count - 1}
              onPress={() => move(1)}
            />
            <Button small variant="danger" icon="trash-outline" label="Remove" onPress={remove} />
          </View>
        </View>
      ) : null}

      <View style={styles.setRow}>
        <Text style={[styles.colSetHead, styles.colHead, { color: t.subtext }]}>SET</Text>
        <Text style={[styles.colInput, styles.colHead, { color: t.subtext }]}>
          {workout.unit.toUpperCase()}
        </Text>
        <Text style={[styles.colInput, styles.colHead, { color: t.subtext }]}>REPS</Text>
        <View style={styles.colCheck} />
      </View>

      {exercise.sets.map((set, i) => (
        <SetRow
          key={set.id}
          set={set}
          index={i}
          exerciseRowId={exercise.id}
          exerciseName={name}
          restSeconds={exercise.restSeconds}
          canRemove={exercise.sets.length > 1}
        />
      ))}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Button
          small
          variant="secondary"
          icon="add"
          label="Add set"
          style={{ flex: 1 }}
          onPress={() => {
            tap();
            patchExercise((e) => ({
              ...e,
              sets: [...e.sets, newSet(newId, e.sets[e.sets.length - 1])],
            }));
          }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Break between sets: ${formatRest(exercise.restSeconds)}. Tap to change.`}
          onPress={() => setMenuOpen(true)}
          style={[styles.restPill, { backgroundColor: t.elevated }]}>
          <Icon name="timer-outline" size={15} color={t.subtext} />
          <Txt variant="caption" style={{ fontWeight: '600' }}>
            {formatRest(exercise.restSeconds)}
          </Txt>
        </Pressable>
      </View>
    </Card>
  );
}

const SetRow = memo(function SetRow(props: {
  set: WorkoutSet;
  index: number;
  exerciseRowId: string;
  exerciseName: string;
  restSeconds: number | null;
  canRemove: boolean;
}) {
  const { set } = props;
  const t = useTheme();
  const updateActive = useStore((s) => s.updateActive);
  const [weightText, setWeightText] = useState(formatWeight(set.weight));
  const [repsText, setRepsText] = useState(set.reps === null ? '' : String(set.reps));
  const [needsReps, setNeedsReps] = useState(false);

  function patch(change: Partial<WorkoutSet>) {
    updateActive((w) => ({
      ...w,
      exercises: w.exercises.map((e) =>
        e.id !== props.exerciseRowId
          ? e
          : { ...e, sets: e.sets.map((s) => (s.id === set.id ? { ...s, ...change } : s)) }
      ),
    }));
  }

  function toggle() {
    if (set.done) {
      patch({ done: false });
      return;
    }
    if (set.reps === null || set.reps <= 0) {
      setNeedsReps(true);
      return;
    }
    tap();
    patch({ done: true });
    if (props.restSeconds) startRest(props.restSeconds, props.exerciseName);
  }

  async function remove() {
    if (!props.canRemove) return;
    const ok = await confirm({
      title: `Remove set ${props.index + 1}?`,
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (!ok) return;
    updateActive((w) => ({
      ...w,
      exercises: w.exercises.map((e) =>
        e.id !== props.exerciseRowId ? e : { ...e, sets: e.sets.filter((s) => s.id !== set.id) }
      ),
    }));
  }

  const inputStyle = [
    styles.input,
    {
      color: t.text,
      backgroundColor: set.done ? 'transparent' : t.elevated,
      borderColor: 'transparent',
    },
  ];

  return (
    <View
      style={[
        styles.setRow,
        styles.setRowBody,
        set.done && { backgroundColor: t.successBg },
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Set ${props.index + 1}`}
        accessibilityHint={props.canRemove ? 'Touch and hold to remove this set' : undefined}
        onLongPress={remove}
        style={styles.colSet}>
        <Text style={{ color: t.subtext, fontSize: 16, fontWeight: '700', textAlign: 'center' }}>
          {props.index + 1}
        </Text>
      </Pressable>
      <View style={styles.colInput}>
        <TextInput
          value={weightText}
          onChangeText={(v) => {
            setWeightText(v);
            patch({ weight: parseNumber(v) });
          }}
          keyboardType="decimal-pad"
          placeholder="–"
          placeholderTextColor={t.subtext}
          selectTextOnFocus
          maxLength={7}
          accessibilityLabel={`Weight for set ${props.index + 1}`}
          style={inputStyle}
        />
      </View>
      <View style={styles.colInput}>
        <TextInput
          value={repsText}
          onChangeText={(v) => {
            setRepsText(v);
            setNeedsReps(false);
            patch({ reps: parseNumber(v, { integer: true }) });
          }}
          keyboardType="number-pad"
          placeholder="–"
          placeholderTextColor={t.subtext}
          selectTextOnFocus
          maxLength={4}
          accessibilityLabel={`Reps for set ${props.index + 1}`}
          style={[inputStyle, needsReps && { borderColor: t.danger }]}
        />
      </View>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={`Complete set ${props.index + 1}`}
        accessibilityState={{ checked: set.done }}
        hitSlop={6}
        onPress={toggle}
        style={[
          styles.colCheck,
          styles.check,
          { backgroundColor: set.done ? t.success : t.elevated },
        ]}>
        <Icon name="checkmark" size={20} color={set.done ? '#fff' : t.subtext} />
      </Pressable>
    </View>
  );
});

function RestBanner() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const rest = useStore((s) => s.rest);
  const now = useNow(250, rest !== null);
  const expired = rest !== null && now >= rest.endsAt;

  useEffect(() => {
    if (expired) restFinished();
  }, [expired]);

  if (!rest) return null;
  const remaining = Math.min(rest.duration, Math.max(0, (rest.endsAt - now) / 1000));
  const progress = rest.duration > 0 ? Math.min(1, remaining / rest.duration) : 0;

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.rest,
        { backgroundColor: t.card, borderColor: t.border, bottom: Math.max(insets.bottom, space.md) },
      ]}>
      <View style={[styles.restTrack, { backgroundColor: t.elevated }]}>
        <View style={{ width: `${progress * 100}%`, backgroundColor: t.accent, height: 4 }} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md }}>
        <View style={{ flex: 1 }}>
          <Txt variant="caption" numberOfLines={1}>
            REST · {rest.exerciseName}
          </Txt>
          <Text
            style={{ color: t.text, fontSize: 30, fontWeight: '800', fontVariant: ['tabular-nums'] }}
            accessibilityLabel={`${Math.ceil(remaining)} seconds of rest left`}>
            {formatDuration(Math.ceil(remaining))}
          </Text>
        </View>
        <Button small variant="secondary" label="−15s" onPress={() => adjustRest(-15)} />
        <Button small variant="secondary" label="+15s" onPress={() => adjustRest(15)} />
        <Button small label="Skip" onPress={stopRest} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: space.sm,
  },
  menu: { borderRadius: radius.md, padding: space.md, gap: space.md },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  setRowBody: { borderRadius: radius.sm, paddingVertical: 4, marginHorizontal: -4, paddingHorizontal: 4 },
  colHead: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  colSetHead: { width: 36 },
  colSet: { width: 36, minHeight: 40, justifyContent: 'center' },
  colInput: { flex: 1 },
  colCheck: { width: 44 },
  input: {
    height: 40,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  check: { height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  restPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
  },
  rest: {
    position: 'absolute',
    left: space.md,
    right: space.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  restTrack: { height: 4, alignSelf: 'stretch' },
});
