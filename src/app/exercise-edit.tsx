import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Chip, Field, HeaderButton, Page, SectionTitle, Txt } from '@/components/kit';
import { ALL_EQUIPMENT, EQUIPMENT_LABELS, MUSCLE_LABELS, MUSCLES } from '@/data/exercises';
import { space, useTheme } from '@/lib/theme';
import type { Equipment, MuscleGroup } from '@/lib/types';
import { useExercises, useStore } from '@/store';

export default function ExerciseEditScreen() {
  const t = useTheme();
  const params = useLocalSearchParams<{ id?: string; name?: string }>();
  const existing = useStore((s) => (params.id ? s.customExercises[params.id] : undefined));
  const saveCustomExercise = useStore((s) => s.saveCustomExercise);
  const { list } = useExercises();

  const [name, setName] = useState(existing?.name ?? params.name ?? '');
  const [muscle, setMuscle] = useState<MuscleGroup>(existing?.muscle ?? 'chest');
  const [equipment, setEquipment] = useState<Equipment>(existing?.equipment ?? 'barbell');

  const trimmed = name.trim();
  const duplicate = list.some(
    (e) => e.id !== existing?.id && e.name.toLowerCase() === trimmed.toLowerCase()
  );
  const canSave = trimmed.length > 0 && !duplicate;

  function save() {
    if (!canSave) return;
    saveCustomExercise({ id: existing?.id, name: trimmed, muscle, equipment });
    router.back();
  }

  return (
    <Page>
      <Stack.Screen
        options={{
          title: existing ? 'Edit Exercise' : 'Custom Exercise',
          headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />,
          headerRight: () => <HeaderButton label="Save" bold disabled={!canSave} onPress={save} />,
        }}
      />
      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Reverse-Band Bench Press"
        autoFocus
        maxLength={60}
        returnKeyType="done"
      />
      {duplicate ? (
        <Txt variant="caption" color={t.danger}>
          An exercise with this name already exists.
        </Txt>
      ) : null}

      <SectionTitle>Primary muscle</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {MUSCLES.map((m) => (
          <Chip key={m} label={MUSCLE_LABELS[m]} selected={m === muscle} onPress={() => setMuscle(m)} />
        ))}
      </View>

      <SectionTitle>Equipment</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {ALL_EQUIPMENT.map((e) => (
          <Chip
            key={e}
            label={EQUIPMENT_LABELS[e]}
            selected={e === equipment}
            onPress={() => setEquipment(e)}
          />
        ))}
      </View>
    </Page>
  );
}
