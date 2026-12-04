import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Share, Switch, View } from 'react-native';

import { Button, Card, Chip, ListRow, SectionTitle, TabScreen, Txt } from '@/components/kit';
import { RestOptions } from '@/components/rest-options';
import { APP_NAME, SUPPORT_EMAIL } from '@/lib/config';
import { confirm, notify } from '@/lib/dialog';
import { cloudEnabled } from '@/lib/supabase';
import { syncNow, useSyncState } from '@/lib/sync';
import { space, useTheme } from '@/lib/theme';
import { formatRest } from '@/lib/workout';
import { useStore } from '@/store';
import { deleteAccount, signOut, unsyncedCount, useAuth } from '@/store/auth';

export default function SettingsScreen() {
  const t = useTheme();
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const session = useAuth((s) => s.session);
  const [restOpen, setRestOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function exportData() {
    const s = useStore.getState();
    const alive = <T extends { deleted?: boolean }>(r: Record<string, T>) =>
      Object.values(r).filter((x) => !x.deleted);
    const payload = JSON.stringify(
      {
        app: APP_NAME,
        exportedAt: new Date().toISOString(),
        gyms: alive(s.gyms),
        templates: alive(s.templates),
        customExercises: alive(s.customExercises),
        workouts: alive(s.workouts),
      },
      null,
      2
    );
    try {
      await Share.share({ title: `${APP_NAME} export`, message: payload });
    } catch {
      notify('Export failed', 'Could not open the share sheet.');
    }
  }

  async function eraseLocal() {
    const ok = await confirm({
      title: 'Erase all data?',
      message:
        'This permanently deletes every gym, template, custom exercise and workout on this device. It cannot be undone.',
      confirmLabel: 'Erase everything',
      destructive: true,
    });
    if (ok) useStore.getState().clearUserData();
  }

  async function doSignOut() {
    setBusy(true);
    const synced = await syncNow();
    setBusy(false);
    const pending = unsyncedCount();
    if (!synced && pending > 0) {
      const ok = await confirm({
        title: 'Some changes are not backed up',
        message: `${pending} ${pending === 1 ? 'change has' : 'changes have'} not synced yet (are you offline?). Signing out now will lose them.`,
        confirmLabel: 'Sign out anyway',
        destructive: true,
      });
      if (!ok) return;
    }
    await signOut();
  }

  async function doDeleteAccount() {
    const ok = await confirm({
      title: 'Delete your account?',
      message:
        'Your account and all workout data stored for it will be permanently deleted from our servers and from this device. This cannot be undone.',
      confirmLabel: 'Delete account',
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    const result = await deleteAccount();
    setBusy(false);
    if (result.ok) notify('Account deleted', 'Your account and data have been permanently removed.');
    else notify('Could not delete account', `${result.message}\n\nCheck your connection and try again, or email ${SUPPORT_EMAIL}.`);
  }

  return (
    <TabScreen title="Settings">
      <SectionTitle>Account</SectionTitle>
      <Card>
        {session ? (
          <>
            <View style={{ gap: 2 }}>
              <Txt variant="headline" numberOfLines={1}>
                {session.user.email ?? 'Signed in'}
              </Txt>
              <SyncStatus />
            </View>
            <Button label="Sign out" variant="secondary" onPress={doSignOut} loading={busy} />
          </>
        ) : cloudEnabled ? (
          <>
            <Txt variant="headline">Back up your workouts</Txt>
            <Txt variant="caption" style={{ fontSize: 15, lineHeight: 21 }}>
              Your data is saved on this device. Create a free account to back it up and sync across
              devices — everything you’ve logged so far comes with you.
            </Txt>
            <Button label="Sign in or create account" onPress={() => router.push('/auth')} />
          </>
        ) : (
          <>
            <Txt variant="headline">Saved on this device</Txt>
            <Txt variant="caption" style={{ fontSize: 15, lineHeight: 21 }}>
              Cloud accounts aren’t available in this build. All of your data is stored locally.
            </Txt>
          </>
        )}
      </Card>

      <SectionTitle>Preferences</SectionTitle>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        <ListRow
          title="Weight unit"
          right={
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Chip label="lb" selected={settings.unit === 'lb'} onPress={() => setSettings({ unit: 'lb' })} />
              <Chip label="kg" selected={settings.unit === 'kg'} onPress={() => setSettings({ unit: 'kg' })} />
            </View>
          }
        />
        <ListRow
          title="Default break between sets"
          subtitle="Applied to exercises you add. Change it per exercise any time."
          onPress={() => setRestOpen((v) => !v)}
          right={<Txt color={t.accent}>{formatRest(settings.defaultRestSeconds)}</Txt>}
        />
        {restOpen ? (
          <View style={{ paddingVertical: space.md }}>
            <RestOptions
              value={settings.defaultRestSeconds}
              onChange={(v) => {
                setSettings({ defaultRestSeconds: v });
                setRestOpen(false);
              }}
            />
          </View>
        ) : null}
        <ToggleRow
          title="Rest timer alerts"
          subtitle="Notify me when a break ends while the app is in the background."
          value={settings.restNotifications}
          onChange={(v) => setSettings({ restNotifications: v })}
        />
        <ToggleRow
          title="Haptics"
          value={settings.haptics}
          onChange={(v) => setSettings({ haptics: v })}
        />
        <ToggleRow
          title="Keep screen on during workouts"
          value={settings.keepAwake}
          onChange={(v) => setSettings({ keepAwake: v })}
          last
        />
      </Card>

      <SectionTitle>Your data</SectionTitle>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        <ListRow title="Export my data" subtitle="Share a JSON copy of everything you’ve logged." chevron onPress={exportData} last />
      </Card>

      <SectionTitle>About</SectionTitle>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        <ListRow title="Privacy Policy" chevron onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'privacy' } })} />
        <ListRow title="Terms of Use" chevron onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'terms' } })} />
        <ListRow
          title="Contact support"
          subtitle={SUPPORT_EMAIL}
          chevron
          onPress={() =>
            Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`${APP_NAME} support`)}`).catch(() =>
              notify('Contact support', `Email us at ${SUPPORT_EMAIL}`)
            )
          }
        />
        <ListRow title="Version" right={<Txt color={t.subtext}>{Constants.expoConfig?.version ?? '1.0.0'}</Txt>} last />
      </Card>

      <SectionTitle>Danger zone</SectionTitle>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        {session ? (
          <ListRow
            title="Delete account"
            subtitle="Permanently delete your account and all of its data."
            destructive
            onPress={doDeleteAccount}
            last
          />
        ) : (
          <ListRow
            title="Erase all data"
            subtitle="Permanently delete everything stored on this device."
            destructive
            onPress={eraseLocal}
            last
          />
        )}
      </Card>

      <Txt variant="caption" style={{ textAlign: 'center', marginTop: space.md, lineHeight: 18 }}>
        {APP_NAME} is a logging tool, not medical advice. Consult a physician before starting any
        exercise program.
      </Txt>
    </TabScreen>
  );
}

function ToggleRow(props: {
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
}) {
  const t = useTheme();
  return (
    <ListRow
      title={props.title}
      subtitle={props.subtitle}
      last={props.last}
      right={
        <Switch
          value={props.value}
          onValueChange={props.onChange}
          trackColor={{ true: t.accent }}
          accessibilityLabel={props.title}
        />
      }
    />
  );
}

function SyncStatus() {
  const t = useTheme();
  const sync = useSyncState();
  if (sync.status === 'syncing') return <Txt variant="caption">Syncing…</Txt>;
  if (sync.status === 'error') {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Txt variant="caption" color={t.danger} style={{ flex: 1 }}>
          Couldn’t sync. Your changes are safe on this device and will retry.
        </Txt>
        <Button small variant="ghost" label="Retry" onPress={() => void syncNow()} />
      </View>
    );
  }
  return (
    <Txt variant="caption">
      {sync.lastSyncedAt
        ? `Backed up at ${new Date(sync.lastSyncedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`
        : 'Backup is on'}
    </Txt>
  );
}
