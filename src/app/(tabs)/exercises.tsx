import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseList } from '@/components/exercise-list';
import { Button, IconButton } from '@/components/kit';
import { space, useTheme } from '@/lib/theme';

export default function ExercisesScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top }}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: t.text }]} accessibilityRole="header">
          Exercises
        </Text>
        <IconButton
          name="add-circle-outline"
          label="Create custom exercise"
          size={28}
          onPress={() => router.push('/exercise-edit')}
        />
      </View>
      <ExerciseList
        bottomInset={90}
        onPress={(e) => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })}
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

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.sm,
  },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
});
