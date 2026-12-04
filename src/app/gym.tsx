import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Card, Chip, Field, HeaderButton, Page, SectionTitle, Txt } from '@/components/kit';
import { ALL_EQUIPMENT, EQUIPMENT_LABELS, GYM_COLORS, GYM_PRESETS } from '@/data/exercises';
import { confirm } from '@/lib/dialog';
import { space, useTheme } from '@/lib/theme';
import type { Equipment } from '@/lib/types';
import { useGyms, useStore } from '@/store';

export default function GymScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useStore((s) => (id ? s.gyms[id] : undefined));
  const gymCount = useGyms().length;
  const saveGym = useStore((s) => s.saveGym);
  const deleteGym = useStore((s) => s.deleteGym);

  const [name, setName] = useState(existing?.name ?? '');
  const [color, setColor] = useState(existing?.color ?? GYM_COLORS[gymCount % GYM_COLORS.length]);
  const [equipment, setEquipment] = useState<Equipment[]>(existing?.equipment ?? ALL_EQUIPMENT);

  const canSave = name.trim().length > 0 && equipment.length > 0;

  function save() {
    if (!canSave) return;
    saveGym({ id: existing?.id, name, color, equipment });
    router.back();
  }

  function toggle(e: Equipment) {
    setEquipment((cur) => (cur.includes(e) ? cur.filter((x) => x !== e) : [...cur, e]));
  }

  async function remove() {
    if (!existing) return;
    const ok = await confirm({
      title: `Delete ${existing.name}?`,
      message:
        'Its templates will be deleted too. Workouts you already logged here stay in your history.',
      confirmLabel: 'Delete gym',
      destructive: true,
    });
    if (ok) {
      deleteGym(existing.id);
      router.back();
    }
  }

  return (
    <Page>
      <Stack.Screen
        options={{
          title: existing ? 'Edit Gym' : 'New Gym',
          headerLeft: () => <HeaderButton label="Cancel" onPress={() => router.back()} />,
          headerRight: () => <HeaderButton label="Save" bold disabled={!canSave} onPress={save} />,
        }}
      />
      <Field
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Downtown Gym, Garage, Work"
        autoFocus={!existing}
        maxLength={40}
        returnKeyType="done"
      />

      <SectionTitle>Tab color</SectionTitle>
      <View style={{ flexDirection: 'row', gap: space.md, flexWrap: 'wrap' }}>
        {GYM_COLORS.map((c) => (
          <Pressable
            key={c}
            accessibilityRole="button"
            accessibilityLabel={`Color ${c}`}
            accessibilityState={{ selected: c === color }}
            onPress={() => setColor(c)}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: c,
              borderWidth: 3,
              borderColor: c === color ? t.text : 'transparent',
            }}
          />
        ))}
      </View>

      <SectionTitle>Equipment at this gym</SectionTitle>
      <Txt variant="caption" style={{ fontSize: 14, lineHeight: 20 }}>
        Used to suggest only the lifts you can actually do here. You can still add any exercise.
      </Txt>
      <Card>
        <Txt variant="caption">QUICK SETUP</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {GYM_PRESETS.map((p) => (
            <Chip key={p.label} label={p.label} onPress={() => setEquipment(p.equipment)} />
          ))}
        </View>
      </Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {ALL_EQUIPMENT.map((e) => (
          <Chip
            key={e}
            label={EQUIPMENT_LABELS[e]}
            selected={equipment.includes(e)}
            onPress={() => toggle(e)}
          />
        ))}
      </View>
      {equipment.length === 0 ? (
        <Txt variant="caption" color={t.danger}>
          Pick at least one type of equipment.
        </Txt>
      ) : null}

      {existing ? (
        <Button label="Delete gym" variant="danger" onPress={remove} style={{ marginTop: space.xl }} />
      ) : null}
    </Page>
  );
}
