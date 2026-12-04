import { router } from 'expo-router';

/**
 * The exercise picker is a modal route, and route params must be
 * serializable, so the caller's callback is parked here while it is open.
 */
let pending: ((exerciseIds: string[]) => void) | null = null;

export function pickExercises(gymId: string, onPick: (exerciseIds: string[]) => void) {
  pending = onPick;
  router.push({ pathname: '/pick-exercise', params: { gymId } });
}

export function resolvePicker(exerciseIds: string[]) {
  const cb = pending;
  pending = null;
  if (cb && exerciseIds.length > 0) cb(exerciseIds);
}
