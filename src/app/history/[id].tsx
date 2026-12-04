import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Button, Card, Empty, Icon, Page, Txt } from '@/components/kit';
import { confirm, notify } from '@/lib/dialog';
import { clock, compactNumber, fullDate } from '@/lib/format';
import { space, useTheme } from '@/lib/theme';
import {
  completedSets,
  exerciseName,
  formatDuration,
  formatWeight,
  templateFromWorkout,
  workoutVolume,
} from '@/lib/workout';
import { newId, useExercises, useStore } from '@/store';

export default function WorkoutDetailScreen() {
  const t = useTheme();
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const workout = useStore((s) => s.workouts[id]);
  const gym = useStore((s) => (workout ? s.gyms[workout.gymId] : undefined));
  const deleteWorkout = useStore((s) => s.deleteWorkout);
  const insertTemplate = useStore((s) => s.insertTemplate);
  const { map } = useExercises();

  if (!workout || workout.deleted) {
    return (
      <Page>
        <Empty icon="alert-circle-outline" title="Workout not found" body="It may have been deleted." />
      </Page>
    );
  }

  const volume = workoutVolume(workout);
  const duration = ((workout.finishedAt ?? workout.startedAt) - workout.startedAt) / 1000;
  const gymAlive = gym && !gym.deleted;

  async function remove() {
    const ok = await confirm({
      title: 'Delete this workout?',
      message: 'This removes it from your history on all your devices.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) {
      deleteWorkout(id);
      router.back();
    }
  }

  function saveAsTemplate() {
    if (!workout) return;
    insertTemplate(templateFromWorkout(workout, newId, Date.now(), workout.name));
    notify('Template saved', `"${workout.name}" is now a template at ${gym?.name ?? 'this gym'}.`);
  }

  return (
    <Page>
      <Stack.Screen options={{ title: fresh ? 'Workout Complete' : 'Workout' }} />
      {fresh ? (
        <View style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.md }}>
          <Icon name="checkmark-circle" size={56} color={t.success} />
          <Txt variant="title">Nice work.</Txt>
        </View>
      ) : null}

      <View style={{ gap: 4 }}>
        <Txt variant="title">{workout.name}</Txt>
        <Txt variant="caption" style={{ fontSize: 15 }}>
          {fullDate(workout.startedAt)} · {clock(workout.startedAt)}
        </Txt>
        <Txt variant="caption" style={{ fontSize: 15 }}>
          {gym?.name ?? 'Deleted gym'}
        </Txt>
      </View>

      <Card style={{ flexDirection: 'row' }}>
        <Stat label="Duration" value={formatDuration(duration)} />
        <Stat label="Sets" value={String(completedSets(workout))} />
        <Stat label="Volume" value={volume > 0 ? `${compactNumber(volume)} ${workout.unit}` : '—'} />
      </Card>

      {workout.exercises.map((ex) => (
        <Card key={ex.id}>
          <Txt variant="headline">{exerciseName(map, ex.exerciseId)}</Txt>
          <View style={{ gap: 6 }}>
            {ex.sets.map((s, i) => (
              <View key={s.id} style={{ flexDirection: 'row', gap: space.md }}>
                <Txt variant="mono" color={t.subtext} style={{ width: 24 }}>
                  {i + 1}
                </Txt>
                <Txt variant="mono">
                  {s.weight !== null && s.weight > 0
                    ? `${formatWeight(s.weight)} ${workout.unit} × ${s.reps ?? 0}`
                    : `${s.reps ?? 0} reps`}
                </Txt>
              </View>
            ))}
          </View>
        </Card>
      ))}

      {gymAlive ? (
        <Button label="Save as template" icon="bookmark-outline" variant="secondary" onPress={saveAsTemplate} />
      ) : null}
      {fresh ? <Button label="Done" onPress={() => router.back()} /> : null}
      <Button label="Delete workout" variant="danger" onPress={remove} />
    </Page>
  );
}

function Stat(props: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Txt variant="headline">{props.value}</Txt>
      <Txt variant="caption">{props.label}</Txt>
    </View>
  );
}
