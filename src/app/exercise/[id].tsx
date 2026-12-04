import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { Button, Card, Empty, Page, SectionTitle, Txt } from '@/components/kit';
import { EQUIPMENT_LABELS, MUSCLE_LABELS } from '@/data/exercises';
import { confirm } from '@/lib/dialog';
import { relativeDay, shortDate } from '@/lib/format';
import { space, useTheme } from '@/lib/theme';
import { exerciseStats, formatWeight } from '@/lib/workout';
import { useExercises, useHistory, useStore } from '@/store';

export default function ExerciseDetailScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { map } = useExercises();
  const exercise = map.get(id);
  const history = useHistory();
  const unit = useStore((s) => s.settings.unit);
  const gyms = useStore((s) => s.gyms);
  const deleteCustomExercise = useStore((s) => s.deleteCustomExercise);

  const stats = useMemo(() => exerciseStats(history, id, unit), [history, id, unit]);
  const sessions = useMemo(
    () =>
      history
        .map((w) => ({
          workout: w,
          sets: w.exercises.filter((e) => e.exerciseId === id).flatMap((e) => e.sets),
        }))
        .filter((s) => s.sets.length > 0)
        .slice(0, 15),
    [history, id]
  );

  if (!exercise) {
    return (
      <Page>
        <Empty icon="alert-circle-outline" title="Exercise not found" body="It may have been deleted." />
      </Page>
    );
  }

  async function remove() {
    const ok = await confirm({
      title: `Delete ${exercise?.name}?`,
      message: 'Past workouts keep their logged sets, but the name will no longer be shown.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) {
      deleteCustomExercise(id);
      router.back();
    }
  }

  return (
    <Page>
      <View style={{ gap: 4 }}>
        <Txt variant="title">{exercise.name}</Txt>
        <Txt variant="caption" style={{ fontSize: 15 }}>
          {MUSCLE_LABELS[exercise.muscle]} · {EQUIPMENT_LABELS[exercise.equipment]}
          {exercise.custom ? ' · Custom' : ''}
        </Txt>
      </View>

      <Card style={{ flexDirection: 'row' }}>
        <Stat label="Sessions" value={String(stats.sessions)} />
        <Stat
          label="Heaviest"
          value={
            stats.bestWeight
              ? `${formatWeight(stats.bestWeight.weight)} ${unit} × ${stats.bestWeight.reps}`
              : '—'
          }
        />
        <Stat
          label="Est. 1RM"
          value={stats.bestOneRepMax ? `${formatWeight(stats.bestOneRepMax.value)} ${unit}` : '—'}
        />
      </Card>

      <SectionTitle>Recent sessions</SectionTitle>
      {sessions.length === 0 ? (
        <Txt variant="caption" style={{ fontSize: 15 }}>
          You haven’t logged this exercise yet.
        </Txt>
      ) : (
        sessions.map(({ workout, sets }) => (
          <Card key={workout.id} style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
              <Txt variant="headline" numberOfLines={1} style={{ flex: 1 }}>
                {shortDate(workout.startedAt)}
              </Txt>
              <Txt variant="caption">
                {gyms[workout.gymId]?.name ?? 'Deleted gym'} · {relativeDay(workout.startedAt)}
              </Txt>
            </View>
            <Txt variant="mono" color={t.subtext} style={{ lineHeight: 22 }}>
              {sets
                .map((s) =>
                  s.weight !== null && s.weight > 0
                    ? `${formatWeight(s.weight)} ${workout.unit} × ${s.reps ?? 0}`
                    : `${s.reps ?? 0} reps`
                )
                .join('   ')}
            </Txt>
          </Card>
        ))
      )}

      {exercise.custom ? (
        <View style={{ gap: space.sm, marginTop: space.lg }}>
          <Button
            label="Edit exercise"
            variant="secondary"
            onPress={() => router.push({ pathname: '/exercise-edit', params: { id } })}
          />
          <Button label="Delete exercise" variant="danger" onPress={remove} />
        </View>
      ) : null}
    </Page>
  );
}

function Stat(props: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <Txt variant="headline" style={{ textAlign: 'center', fontSize: 15 }}>
        {props.value}
      </Txt>
      <Txt variant="caption">{props.label}</Txt>
    </View>
  );
}
