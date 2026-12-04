import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import {
  Button,
  Card,
  Chip,
  ChipRow,
  Empty,
  Icon,
  IconButton,
  SectionTitle,
  TabScreen,
  Txt,
} from '@/components/kit';
import { confirm } from '@/lib/dialog';
import { relativeDay } from '@/lib/format';
import { tap } from '@/lib/rest';
import { space, useTheme } from '@/lib/theme';
import { useNow } from '@/lib/use-now';
import type { Template } from '@/lib/types';
import { exerciseName, formatDuration } from '@/lib/workout';
import { useExercises, useGyms, useHistory, useSelectedGym, useStore, useTemplates } from '@/store';

export default function HomeScreen() {
  const t = useTheme();
  const gyms = useGyms();
  const gym = useSelectedGym();
  const templates = useTemplates(gym?.id ?? null);
  const history = useHistory();
  const { map } = useExercises();
  const active = useStore((s) => s.active);
  const selectGym = useStore((s) => s.selectGym);
  const startWorkout = useStore((s) => s.startWorkout);

  async function start(templateId: string | null) {
    if (!gym) return;
    if (active) {
      const resume = await confirm({
        title: 'Workout in progress',
        message: `Finish or discard "${active.name}" before starting another.`,
        confirmLabel: 'Resume it',
      });
      if (resume) router.push('/workout');
      return;
    }
    tap();
    startWorkout(gym.id, templateId);
    router.push('/workout');
  }

  if (gyms.length === 0 || !gym) {
    return (
      <TabScreen title="Workout">
        <Empty
          icon="barbell-outline"
          title="Add your first gym"
          body="Every gym gets its own tab with its own equipment and workout templates, so your home setup and your commercial gym never get mixed up.">
          <Button
            label="Add a gym"
            icon="add"
            onPress={() => router.push('/gym')}
            style={{ alignSelf: 'stretch', marginTop: space.md }}
          />
        </Empty>
      </TabScreen>
    );
  }

  const lastAtGym = history.find((w) => w.gymId === gym.id);

  return (
    <TabScreen
      title="Workout"
      right={
        <IconButton
          name="create-outline"
          label={`Edit ${gym.name}`}
          onPress={() => router.push({ pathname: '/gym', params: { id: gym.id } })}
        />
      }
      pinned={
        <ChipRow style={{ paddingBottom: space.sm }}>
          {gyms.map((g) => (
            <Chip
              key={g.id}
              label={g.name}
              color={g.color}
              selected={g.id === gym.id}
              onPress={() => {
                tap();
                selectGym(g.id);
              }}
              onLongPress={() => router.push({ pathname: '/gym', params: { id: g.id } })}
            />
          ))}
          <Chip label="Gym" icon="add" onPress={() => router.push('/gym')} />
        </ChipRow>
      }>
      {active ? <ActiveBanner /> : null}

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ width: 10, height: 36, borderRadius: 5, backgroundColor: gym.color }} />
          <View style={{ flex: 1 }}>
            <Txt variant="title" numberOfLines={1}>
              {gym.name}
            </Txt>
            <Txt variant="caption">
              {lastAtGym ? `Last workout ${relativeDay(lastAtGym.startedAt).toLowerCase()}` : 'No workouts here yet'}
            </Txt>
          </View>
        </View>
        <Button
          label="Start empty workout"
          variant="secondary"
          icon="flash-outline"
          onPress={() => start(null)}
        />
      </Card>

      <SectionTitle
        right={
          <Button
            small
            variant="ghost"
            icon="add"
            label="New"
            onPress={() => router.push({ pathname: '/template/[id]', params: { id: 'new', gymId: gym.id } })}
          />
        }>
        Templates
      </SectionTitle>

      {templates.length === 0 ? (
        <Card>
          <Txt variant="headline">No templates for {gym.name} yet</Txt>
          <Txt variant="caption" style={{ fontSize: 15, lineHeight: 21 }}>
            Build a template once — Push Day, Leg Day, whatever you run here — then start it with a
            single tap next time.
          </Txt>
          <Button
            label="Create a template"
            icon="add"
            onPress={() => router.push({ pathname: '/template/[id]', params: { id: 'new', gymId: gym.id } })}
          />
        </Card>
      ) : (
        templates.map((tpl) => (
          <TemplateCard
            key={tpl.id}
            template={tpl}
            lastDone={history.find((w) => w.templateId === tpl.id)?.startedAt ?? null}
            summary={tpl.exercises.map((e) => exerciseName(map, e.exerciseId)).join(' · ')}
            onStart={() => start(tpl.id)}
            subtextColor={t.subtext}
          />
        ))
      )}
    </TabScreen>
  );
}

function TemplateCard(props: {
  template: Template;
  summary: string;
  lastDone: number | null;
  onStart: () => void;
  subtextColor: string;
}) {
  const { template } = props;
  const count = template.exercises.length;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt variant="headline" numberOfLines={1}>
            {template.name}
          </Txt>
          <Txt variant="caption" numberOfLines={2} style={{ lineHeight: 18 }}>
            {count === 0 ? 'No exercises yet' : props.summary}
          </Txt>
        </View>
        <IconButton
          name="ellipsis-horizontal-circle-outline"
          label={`Edit ${template.name}`}
          onPress={() => router.push({ pathname: '/template/[id]', params: { id: template.id } })}
        />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="time-outline" size={14} color={props.subtextColor} />
          <Txt variant="caption">
            {count} {count === 1 ? 'exercise' : 'exercises'}
            {props.lastDone ? ` · ${relativeDay(props.lastDone)}` : ''}
          </Txt>
        </View>
        <Button
          small
          label="Start workout"
          icon="play"
          onPress={props.onStart}
          accessibilityHint={`Starts ${template.name}`}
        />
      </View>
    </Card>
  );
}

function ActiveBanner() {
  const t = useTheme();
  const active = useStore((s) => s.active);
  const now = useNow();
  if (!active) return null;
  return (
    <Card style={{ backgroundColor: t.accent }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Txt variant="caption" color="#FFFFFFCC">
            WORKOUT IN PROGRESS
          </Txt>
          <Txt variant="headline" color="#fff" numberOfLines={1}>
            {active.name} · {formatDuration((now - active.startedAt) / 1000)}
          </Txt>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Resume workout"
          onPress={() => router.push('/workout')}
          style={({ pressed }) => ({
            backgroundColor: '#fff',
            borderRadius: 8,
            paddingHorizontal: 14,
            height: 36,
            justifyContent: 'center',
            opacity: pressed ? 0.7 : 1,
          })}>
          <Txt color="#111" style={{ fontWeight: '600', fontSize: 15 }}>
            Resume
          </Txt>
        </Pressable>
      </View>
    </Card>
  );
}
