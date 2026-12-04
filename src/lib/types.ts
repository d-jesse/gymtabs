export type Equipment =
  | 'barbell'
  | 'dumbbell'
  | 'kettlebell'
  | 'machine'
  | 'cable'
  | 'smith'
  | 'ez_bar'
  | 'trap_bar'
  | 'bodyweight'
  | 'pullup_bar'
  | 'dip_station'
  | 'band'
  | 'landmine'
  | 'medicine_ball'
  | 'other';

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'core'
  | 'full_body';

export type WeightUnit = 'lb' | 'kg';

export interface Exercise {
  id: string;
  name: string;
  muscle: MuscleGroup;
  equipment: Equipment;
  custom?: boolean;
}

/** Fields shared by every record that syncs to the cloud. */
export interface SyncMeta {
  id: string;
  /** ms since epoch, set on every local change */
  updatedAt: number;
  /** soft-delete tombstone so deletions propagate across devices */
  deleted?: boolean;
  /** true until the record has been pushed to the server */
  dirty?: boolean;
}

export interface Gym extends SyncMeta {
  name: string;
  equipment: Equipment[];
  color: string;
  createdAt: number;
}

export interface CustomExercise extends SyncMeta {
  name: string;
  muscle: MuscleGroup;
  equipment: Equipment;
}

export interface TemplateExercise {
  id: string;
  exerciseId: string;
  sets: number;
  reps: number;
  /** seconds; null = no timed break for this lift */
  restSeconds: number | null;
}

export interface Template extends SyncMeta {
  gymId: string;
  name: string;
  exercises: TemplateExercise[];
  createdAt: number;
}

export interface WorkoutSet {
  id: string;
  weight: number | null;
  reps: number | null;
  done: boolean;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  restSeconds: number | null;
  sets: WorkoutSet[];
}

export interface Workout extends SyncMeta {
  gymId: string;
  templateId: string | null;
  name: string;
  unit: WeightUnit;
  startedAt: number;
  finishedAt: number | null;
  exercises: WorkoutExercise[];
}

export interface RestTimer {
  endsAt: number;
  duration: number;
  exerciseName: string;
}

export interface Settings {
  unit: WeightUnit;
  /** seconds applied to newly added exercises; null = breaks off by default */
  defaultRestSeconds: number | null;
  haptics: boolean;
  keepAwake: boolean;
  restNotifications: boolean;
}

export type RecordKind = 'gym' | 'template' | 'workout' | 'exercise';
