import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { useStore } from '@/store';

const native = Platform.OS !== 'web';
let scheduledId: string | null = null;

if (native) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      // The in-app banner already shows the countdown while the app is open.
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export function tap() {
  if (native && useStore.getState().settings.haptics) {
    Haptics.selectionAsync().catch(() => {});
  }
}

export function success() {
  if (native && useStore.getState().settings.haptics) {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }
}

async function cancelScheduled() {
  if (!native || !scheduledId) return;
  const id = scheduledId;
  scheduledId = null;
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
}

/**
 * Ask for notification permission only at the moment it is useful: the first
 * time a rest timer starts. Returns whether alerts can be delivered.
 */
async function ensurePermission(): Promise<boolean> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    const asked = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    });
    return asked.granted;
  } catch {
    return false;
  }
}

async function scheduleAlert(seconds: number, exerciseName: string) {
  await cancelScheduled();
  if (!native || !useStore.getState().settings.restNotifications) return;
  if (!(await ensurePermission())) return;
  try {
    scheduledId = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Rest over',
        body: `Time for your next set of ${exerciseName}.`,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, Math.round(seconds)),
      },
    });
  } catch {
    scheduledId = null;
  }
}

export function startRest(seconds: number, exerciseName: string) {
  useStore.getState().setRest({
    endsAt: Date.now() + seconds * 1000,
    duration: seconds,
    exerciseName,
  });
  void scheduleAlert(seconds, exerciseName);
}

export function adjustRest(deltaSeconds: number) {
  const { rest, setRest } = useStore.getState();
  if (!rest) return;
  const endsAt = Math.max(Date.now(), rest.endsAt + deltaSeconds * 1000);
  const remaining = (endsAt - Date.now()) / 1000;
  if (remaining <= 0) {
    stopRest();
    return;
  }
  setRest({ ...rest, endsAt, duration: Math.max(rest.duration + deltaSeconds, remaining) });
  void scheduleAlert(remaining, rest.exerciseName);
}

export function stopRest() {
  useStore.getState().setRest(null);
  void cancelScheduled();
}

/** Called by the banner when the countdown reaches zero in the foreground. */
export function restFinished() {
  useStore.getState().setRest(null);
  // The scheduled notification is suppressed in the foreground; buzz instead.
  scheduledId = null;
  success();
}
