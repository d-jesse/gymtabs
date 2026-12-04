import { router } from 'expo-router';
import { Fragment } from 'react';
import { Pressable, View } from 'react-native';

import { Card, Empty, Icon, SectionTitle, TabScreen, Txt } from '@/components/kit';
import { compactNumber, monthKey, shortDate } from '@/lib/format';
import { space, useTheme } from '@/lib/theme';
import { completedSets, formatDuration, workoutVolume } from '@/lib/workout';
import { useHistory, useStore } from '@/store';

export default function HistoryScreen() {
  const t = useTheme();
  const history = useHistory();
  const gyms = useStore((s) => s.gyms);

  if (history.length === 0) {
    return (
      <TabScreen title="History">
        <Empty
          icon="calendar-outline"
          title="No workouts yet"
          body="Finished workouts show up here, with every set you logged."
        />
      </TabScreen>
    );
  }

  return (
    <TabScreen title="History">
      {history.map((w, i) => {
        const month = monthKey(w.startedAt);
        const showMonth = i === 0 || monthKey(history[i - 1].startedAt) !== month;
        const gym = gyms[w.gymId];
        const volume = workoutVolume(w);
        return (
          <Fragment key={w.id}>
            {showMonth ? <SectionTitle>{month}</SectionTitle> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${w.name}, ${shortDate(w.startedAt)}`}
              onPress={() => router.push({ pathname: '/history/[id]', params: { id: w.id } })}
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <View
                    style={{
                      width: 6,
                      alignSelf: 'stretch',
                      borderRadius: 3,
                      backgroundColor: gym && !gym.deleted ? gym.color : t.border,
                    }}
                  />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Txt variant="headline" numberOfLines={1}>
                      {w.name}
                    </Txt>
                    <Txt variant="caption" numberOfLines={1}>
                      {shortDate(w.startedAt)} · {gym?.name ?? 'Deleted gym'}
                    </Txt>
                    <Txt variant="caption" numberOfLines={1}>
                      {formatDuration(((w.finishedAt ?? w.startedAt) - w.startedAt) / 1000)} ·{' '}
                      {completedSets(w)} sets
                      {volume > 0 ? ` · ${compactNumber(volume)} ${w.unit}` : ''}
                    </Txt>
                  </View>
                  <Icon name="chevron-forward" size={18} color={t.subtext} />
                </View>
              </Card>
            </Pressable>
          </Fragment>
        );
      })}
    </TabScreen>
  );
}
