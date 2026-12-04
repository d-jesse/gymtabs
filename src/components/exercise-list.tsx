import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EQUIPMENT_LABELS, MUSCLE_LABELS, MUSCLES } from '@/data/exercises';
import { space, useTheme } from '@/lib/theme';
import type { Equipment, Exercise, MuscleGroup } from '@/lib/types';
import { useExercises } from '@/store';

import { Chip, ChipRow, Empty, Icon, SearchField } from './kit';

/**
 * Searchable, filterable exercise library. Used by the Exercises tab
 * (browse) and by the picker (multi-select).
 */
export function ExerciseList(props: {
  onPress: (exercise: Exercise) => void;
  selectedIds?: string[];
  /** When set, offers an "At this gym" filter limited to this equipment. */
  gymEquipment?: Equipment[];
  gymName?: string;
  bottomInset?: number;
  emptyAction?: (query: string) => ReactNode;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { list } = useExercises();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const [gymOnly, setGymOnly] = useState(!!props.gymEquipment);

  const filtered = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const allowed = gymOnly && props.gymEquipment ? new Set(props.gymEquipment) : null;
    return list.filter((e) => {
      if (muscle && e.muscle !== muscle) return false;
      if (allowed && !allowed.has(e.equipment)) return false;
      if (words.length === 0) return true;
      const hay = `${e.name} ${MUSCLE_LABELS[e.muscle]} ${EQUIPMENT_LABELS[e.equipment]}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [list, query, muscle, gymOnly, props.gymEquipment]);

  const selected = props.selectedIds ?? [];

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Search exercises" />
      </View>
      <ChipRow style={{ paddingBottom: space.sm }}>
        {props.gymEquipment ? (
          <Chip
            label={props.gymName ? `At ${props.gymName}` : 'At this gym'}
            icon="location-outline"
            selected={gymOnly}
            onPress={() => setGymOnly((v) => !v)}
          />
        ) : null}
        {MUSCLES.map((m) => (
          <Chip
            key={m}
            label={MUSCLE_LABELS[m]}
            selected={muscle === m}
            onPress={() => setMuscle((cur) => (cur === m ? null : m))}
          />
        ))}
      </ChipRow>
      <FlatList
        data={filtered}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={20}
        contentContainerStyle={{
          paddingHorizontal: space.lg,
          paddingBottom: (props.bottomInset ?? 0) + insets.bottom + space.xl,
        }}
        ListEmptyComponent={
          <Empty
            icon="search-outline"
            title="No matches"
            body={
              gymOnly && props.gymEquipment
                ? 'Nothing matches with this gym’s equipment. Turn off the gym filter to see every lift.'
                : 'Try a different search, or add it as a custom exercise.'
            }>
            {props.emptyAction?.(query)}
          </Empty>
        }
        renderItem={({ item }) => {
          const index = selected.indexOf(item.id);
          const isSelected = index >= 0;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.name}
              accessibilityState={{ selected: isSelected }}
              onPress={() => props.onPress(item)}
              style={({ pressed }) => [
                styles.row,
                { borderBottomColor: t.border, opacity: pressed ? 0.6 : 1 },
              ]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: t.text, fontSize: 16, fontWeight: '500' }} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={{ color: t.subtext, fontSize: 13 }}>
                  {MUSCLE_LABELS[item.muscle]} · {EQUIPMENT_LABELS[item.equipment]}
                  {item.custom ? ' · Custom' : ''}
                </Text>
              </View>
              {props.selectedIds ? (
                <View
                  style={[
                    styles.check,
                    {
                      borderColor: isSelected ? t.accent : t.border,
                      backgroundColor: isSelected ? t.accent : 'transparent',
                    },
                  ]}>
                  {isSelected ? (
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>{index + 1}</Text>
                  ) : null}
                </View>
              ) : (
                <Icon name="chevron-forward" size={18} color={t.subtext} />
              )}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 12,
    minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
