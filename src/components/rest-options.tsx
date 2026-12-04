import { View } from 'react-native';

import { space } from '@/lib/theme';
import { formatRest } from '@/lib/workout';

import { Chip } from './kit';

export const REST_CHOICES: (number | null)[] = [null, 30, 45, 60, 90, 120, 180, 240, 300];

/** Wrap of chips for choosing a timed break between sets (or none). */
export function RestOptions(props: { value: number | null; onChange: (v: number | null) => void }) {
  const choices = REST_CHOICES.includes(props.value)
    ? REST_CHOICES
    : [...REST_CHOICES, props.value].sort((a, b) => (a ?? 0) - (b ?? 0));
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {choices.map((c) => (
        <Chip
          key={String(c)}
          label={c === null ? 'No timer' : formatRest(c)}
          selected={props.value === c}
          onPress={() => props.onChange(c)}
        />
      ))}
    </View>
  );
}
