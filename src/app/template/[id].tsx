import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
  Button,
  Card,
  Empty,
  Field,
  HeaderButton,
  IconButton,
  Page,
  SectionTitle,
  Stepper,
  Txt,
} from '@/components/kit';
import { RestOptions } from '@/components/rest-options';
import { EQUIPMENT_LABELS, MUSCLE_LABELS } from '@/data/exercises';
import { confirm } from '@/lib/dialog';
import { pickExercises } from '@/lib/picker';
import { space, useTheme } from '@/lib/theme';
import type { TemplateExercise } from '@/lib/types';
import { formatRest } from '@/lib/workout';
import { newId, useExercises, useStore } from '@/store';

export default function TemplateScreen() {
  const t = useTheme();
  const params = useLocalSearchParams<{ id: string; gymId?: string }>();
  const existing = useStore((s) => (params.id !== 'new' ? s.templates[params.id] : undefined));
  const gymId = existing?.gymId ?? params.gymId ?? '';
  const gym = useStore((s) => s.gyms[gymId]);
  const defaultRest = useStore((s) => s.settings.defaultRestSeconds);
  const saveTemplate = useStore((s) => s.saveTemplate);
  const deleteTemplate = useStore((s) => s.deleteTemplate);
  const { map } = useExercises();

  const [name, setName] = useState(existing?.name ?? '');
  const [items, setItems] = useState<TemplateExercise[]>(existing?.exercises ?? []);
  const [restOpenFor, setRestOpenFor] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);

  const canSave = name.trim().length > 0 && items.length > 0;

  function patch(id: string, change: Partial<TemplateExercise>) {
    setChanged(true);
    setItems((cur) => cur.map((i) => (i.id === id ? { ...i, ...change } : i)));
  }

  function move(index: number, dir: -1 | 1) {
    setChanged(true);
    setItems((cur) => {
      const next = [...cur];
      const j = index + dir;
      if (j < 0 || j >= next.length) return cur;
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
  }

  function add() {
    pickExercises(gymId, (ids) => {
      setChanged(true);
      setItems((cur) => [
        ...cur,
        ...ids.map((exerciseId) => ({
          id: newId(),
          exerciseId,
          sets: 3,
          reps: 10,
          restSeconds: defaultRest,
        })),
      ]);
    });
  }

  function save() {
    if (!canSave) return;
    saveTemplate({ id: existing?.id, gymId, name, exercises: items });
    router.back();
  }

  async function cancel() {
    if (changed) {
      const ok = await confirm({
        title: 'Discard changes?',
        confirmLabel: 'Discard',
        cancelLabel: 'Keep editing',
        destructive: true,
      });
      if (!ok) return;
    }
    router.back();
  }

  async function remove() {
    if (!existing) return;
    const ok = await confirm({
      title: `Delete "${existing.name}"?`,
      message: 'Workouts you already logged with it stay in your history.',
      confirmLabel: 'Delete template',
      destructive: true,
    });
    if (ok) {
      deleteTemplate(existing.id);
      router.back();
    }
  }

  return (
    <Page>
      <Stack.Screen
        options={{
          title: existing ? 'Edit Template' : 'New Template',
          headerBackVisible: false,
          gestureEnabled: !changed,
          headerLeft: () => <HeaderButton label="Cancel" onPress={cancel} />,
          headerRight: () => <HeaderButton label="Save" bold disabled={!canSave} onPress={save} />,
        }}
      />
      <Field
        label={gym ? `Template name · ${gym.name}` : 'Template name'}
        value={name}
        onChangeText={(v) => {
          setChanged(true);
          setName(v);
        }}
        placeholder="e.g. Push Day"
        maxLength={50}
        autoFocus={!existing}
        returnKeyType="done"
      />

      <SectionTitle>Exercises</SectionTitle>
      {items.length === 0 ? (
        <Empty
          icon="list-outline"
          title="No exercises yet"
          body="Add the lifts you do in this workout, with your target sets and reps."
        />
      ) : null}

      {items.map((item, index) => {
        const ex = map.get(item.exerciseId);
        return (
          <Card key={item.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt variant="headline" numberOfLines={1}>
                  {ex?.name ?? 'Deleted exercise'}
                </Txt>
                {ex ? (
                  <Txt variant="caption">
                    {MUSCLE_LABELS[ex.muscle]} · {EQUIPMENT_LABELS[ex.equipment]}
                  </Txt>
                ) : null}
              </View>
              <IconButton
                name="arrow-up"
                label="Move up"
                color={t.subtext}
                disabled={index === 0}
                onPress={() => move(index, -1)}
              />
              <IconButton
                name="arrow-down"
                label="Move down"
                color={t.subtext}
                disabled={index === items.length - 1}
                onPress={() => move(index, 1)}
              />
              <IconButton
                name="trash-outline"
                label={`Remove ${ex?.name ?? 'exercise'}`}
                color={t.danger}
                onPress={() => {
                  setChanged(true);
                  setItems((cur) => cur.filter((i) => i.id !== item.id));
                }}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: space.md }}>
              <Stepper
                label="Sets"
                value={String(item.sets)}
                decDisabled={item.sets <= 1}
                incDisabled={item.sets >= 20}
                onDec={() => patch(item.id, { sets: item.sets - 1 })}
                onInc={() => patch(item.id, { sets: item.sets + 1 })}
              />
              <Stepper
                label="Reps"
                value={String(item.reps)}
                decDisabled={item.reps <= 1}
                incDisabled={item.reps >= 100}
                onDec={() => patch(item.id, { reps: item.reps - 1 })}
                onInc={() => patch(item.id, { reps: item.reps + 1 })}
              />
            </View>
            <Button
              small
              variant="secondary"
              icon="timer-outline"
              label={`Break between sets: ${formatRest(item.restSeconds)}`}
              onPress={() => setRestOpenFor((cur) => (cur === item.id ? null : item.id))}
            />
            {restOpenFor === item.id ? (
              <RestOptions
                value={item.restSeconds}
                onChange={(v) => {
                  patch(item.id, { restSeconds: v });
                  setRestOpenFor(null);
                }}
              />
            ) : null}
          </Card>
        );
      })}

      <Button label="Add exercises" icon="add" variant="secondary" onPress={add} />

      {existing ? (
        <Button label="Delete template" variant="danger" onPress={remove} style={{ marginTop: space.xl }} />
      ) : null}
    </Page>
  );
}
