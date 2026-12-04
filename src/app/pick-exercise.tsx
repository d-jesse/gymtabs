import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ExerciseList } from '@/components/exercise-list';
import { Button, HeaderButton } from '@/components/kit';
import { resolvePicker } from '@/lib/picker';
import { tap } from '@/lib/rest';
import { space, useTheme } from '@/lib/theme';
import { useStore } from '@/store';

export default function PickExerciseScreen() {
  const t = useTheme();
  const { gymId } = useLocalSearchParams<{ gymId?: string }>();
  const gym = useStore((s) => (gymId ? s.gyms[gymId] : undefined));
  const [selected, setSelected] = useState<string[]>([]);

  function done() {
    router.back();
    resolvePicker(selected);
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: space.md }}>
      <Stack.Screen
        options={{
          headerLeft: () => (
            <HeaderButton
              label="Cancel"
              onPress={() => {
                router.back();
                resolvePicker([]);
              }}
            />
          ),
          headerRight: () => (
            <HeaderButton
              label={selected.length > 0 ? `Add (${selected.length})` : 'Add'}
              bold
              disabled={selected.length === 0}
              onPress={done}
            />
          ),
        }}
      />
      <ExerciseList
        gymEquipment={gym && !gym.deleted ? gym.equipment : undefined}
        gymName={gym?.name}
        selectedIds={selected}
        onPress={(e) => {
          tap();
          setSelected((cur) => (cur.includes(e.id) ? cur.filter((x) => x !== e.id) : [...cur, e.id]));
        }}
        emptyAction={(query) => (
          <Button
            small
            variant="secondary"
            icon="add"
            label="Create custom exercise"
            onPress={() => router.push({ pathname: '/exercise-edit', params: { name: query } })}
            style={{ marginTop: space.md }}
          />
        )}
      />
    </View>
  );
}
