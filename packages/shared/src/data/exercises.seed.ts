import type { InjuryFlag } from '../schemas/onboarding.schema';

/**
 * Curated 80-exercise catalog.
 * Source of truth: docs/05_COACHING_AND_ENGINEERING_RULES.md Part A and
 * docs/04_STEP_BY_STEP_IMPLEMENTATION_ROADMAP.md Task 1.2.
 *
 * Tier 1 = heavy axial / barbell compounds.
 * Tier 2 = secondary compounds.
 * Tier 3 = isolations, cables, machines and carries.
 */

export const MUSCLE_GROUPS = [
  'chest',
  'lats',
  'upper_back',
  'lower_back',
  'front_delts',
  'side_delts',
  'rear_delts',
  'traps',
  'biceps',
  'triceps',
  'forearms',
  'core',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'abductors',
  'adductors',
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const EQUIPMENT_TYPES = [
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'bodyweight',
  'ez_bar',
  'trap_bar',
  'ab_wheel',
] as const;

export type EquipmentType = (typeof EQUIPMENT_TYPES)[number];
export type TrainingTier = 1 | 2 | 3;
export type ContraindicationFlag = Exclude<InjuryFlag, 'none'>;

export interface ExerciseSeed {
  id: string;
  name: string;
  tier: TrainingTier;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: readonly MuscleGroup[];
  equipment: readonly EquipmentType[];
  contraindicatedInjuries: readonly ContraindicationFlag[];
  shortCue: string;
  mediaUrl: null;
}

export const EXERCISES: readonly ExerciseSeed[] = [
  // -------------------------------------------------------------------------
  // Chest
  // -------------------------------------------------------------------------
  {
    id: 'barbell_bench_press',
    name: 'Barbell Bench Press',
    tier: 1,
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps', 'front_delts'],
    equipment: ['barbell'],
    contraindicatedInjuries: [],
    shortCue:
      'Retract the shoulder blades, touch the lower chest, and drive through the feet.',
    mediaUrl: null,
  },
  {
    id: 'barbell_incline_bench_press',
    name: 'Barbell Incline Bench Press',
    tier: 1,
    primaryMuscle: 'chest',
    secondaryMuscles: ['front_delts', 'triceps'],
    equipment: ['barbell'],
    contraindicatedInjuries: ['shoulder'],
    shortCue:
      'Set the bench to 30 degrees, tuck the elbows, and press toward the upper chest.',
    mediaUrl: null,
  },
  {
    id: 'dumbbell_bench_press',
    name: 'Dumbbell Bench Press',
    tier: 2,
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps', 'front_delts'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: [],
    shortCue:
      'Lower until the elbows are just below the bench, then press without clanging the dumbbells.',
    mediaUrl: null,
  },
  {
    id: 'incline_dumbbell_press',
    name: 'Incline Dumbbell Press',
    tier: 2,
    primaryMuscle: 'chest',
    secondaryMuscles: ['front_delts', 'triceps'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: ['shoulder'],
    shortCue:
      'Keep the bench at 30 degrees and press slightly inward without losing shoulder control.',
    mediaUrl: null,
  },
  {
    id: 'machine_chest_press',
    name: 'Machine Chest Press',
    tier: 2,
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps', 'front_delts'],
    equipment: ['machine'],
    contraindicatedInjuries: [],
    shortCue:
      'Set the handles at mid-chest height and press without shrugging.',
    mediaUrl: null,
  },
  {
    id: 'push_up',
    name: 'Push-Up',
    tier: 2,
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps', 'front_delts', 'core'],
    equipment: ['bodyweight'],
    contraindicatedInjuries: ['wrist'],
    shortCue:
      'Brace the core, keep a straight line from head to heels, and lower the chest to one fist above the floor.',
    mediaUrl: null,
  },
  {
    id: 'dip',
    name: 'Chest Dip',
    tier: 2,
    primaryMuscle: 'chest',
    secondaryMuscles: ['triceps', 'front_delts'],
    equipment: ['bodyweight'],
    contraindicatedInjuries: ['shoulder'],
    shortCue:
      'Lean slightly forward and stop when the upper arms are parallel to the floor.',
    mediaUrl: null,
  },
  {
    id: 'dumbbell_fly',
    name: 'Dumbbell Fly',
    tier: 3,
    primaryMuscle: 'chest',
    secondaryMuscles: ['front_delts'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: ['shoulder'],
    shortCue:
      'Keep a soft elbow bend and hug the weights in a wide arc.',
    mediaUrl: null,
  },
  {
    id: 'cable_crossover',
    name: 'Cable Crossover',
    tier: 3,
    primaryMuscle: 'chest',
    secondaryMuscles: ['front_delts'],
    equipment: ['cable'],
    contraindicatedInjuries: ['shoulder'],
    shortCue:
      'Step forward, keep the elbows slightly bent, and bring the hands together without shrugging.',
    mediaUrl: null,
  },
  {
    id: 'pec_deck_machine',
    name: 'Pec Deck Machine',
    tier: 3,
    primaryMuscle: 'chest',
    secondaryMuscles: ['front_delts'],
    equipment: ['machine'],
    contraindicatedInjuries: ['shoulder'],
    shortCue:
      'Set the seat so the handles align with mid-chest and squeeze without slamming.',
    mediaUrl: null,
  },

  // -------------------------------------------------------------------------
  // Back and posterior chain
  // -------------------------------------------------------------------------
  {
    id: 'conventional_deadlift',
    name: 'Conventional Deadlift',
    tier: 1,
    primaryMuscle: 'hamstrings',
    secondaryMuscles: ['glutes', 'lower_back', 'traps', 'lats', 'forearms'],
    equipment: ['barbell'],
    contraindicatedInjuries: ['lower_back'],
    shortCue:
      'Brace hard, push the floor away, and keep the bar dragging close to the legs.',
    mediaUrl: null,
  },
  {
    id: 'sumo_deadlift',
    name: 'Sumo Deadlift',
    tier: 1,
    primaryMuscle: 'glutes',
    secondaryMuscles: ['hamstrings', 'quads', 'lower_back', 'traps'],
    equipment: ['barbell'],
    contraindicatedInjuries: ['lower_back'],
    shortCue:
      'Widen the stance, turn the toes out, and drive the knees over the toes as the bar leaves the floor.',
    mediaUrl: null,
  },
  {
    id: 'trap_bar_deadlift',
    name: 'Trap Bar Deadlift',
    tier: 1,
    primaryMuscle: 'quads',
    secondaryMuscles: ['glutes', 'hamstrings', 'lower_back', 'traps'],
    equipment: ['trap_bar'],
    contraindicatedInjuries: ['lower_back'],
    shortCue:
      'Stand inside the handles, brace, and stand tall without leaning back.',
    mediaUrl: null,
  },
  {
    id: 'barbell_bent_over_row',
    name: 'Barbell Bent-Over Row',
    tier: 2,
    primaryMuscle: 'upper_back',
    secondaryMuscles: ['lats', 'biceps', 'lower_back'],
    equipment: ['barbell'],
    contraindicatedInjuries: ['lower_back'],
    shortCue:
      'Hinge to 45 degrees, keep the spine neutral, and pull the bar to the lower ribs.',
    mediaUrl: null,
  },
  {
    id: 'pendlay_row',
    name: 'Pendlay Row',
    tier: 2,
    primaryMuscle: 'upper_back',
    secondaryMuscles: ['lats', 'biceps', 'lower_back'],
    equipment: ['barbell'],
    contraindicatedInjuries: ['lower_back'],
    shortCue:
      'Start from the floor each rep and pull explosively to the lower chest.',
    mediaUrl: null,
  },
  {
    id: 'dumbbell_one_arm_row',
    name: 'One-Arm Dumbbell Row',
    tier: 2,
    primaryMuscle: 'lats',
    secondaryMuscles: ['upper_back', 'biceps'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: [],
    shortCue:
      'Brace on the bench, pull the elbow toward the hip, and pause at the top.',
    mediaUrl: null,
  },
  {
    id: 'seated_cable_row',
    name: 'Seated Cable Row',
    tier: 2,
    primaryMuscle: 'upper_back',
    secondaryMuscles: ['lats', 'biceps'],
    equipment: ['cable'],
    contraindicatedInjuries: [],
    shortCue:
      'Keep the chest tall and pull the handle to the navel without leaning back.',
    mediaUrl: null,
  },
  {
    id: 'chest_supported_row_machine',
    name: 'Chest-Supported Row Machine',
    tier: 2,
    primaryMuscle: 'upper_back',
    secondaryMuscles: ['lats', 'biceps'],
    equipment: ['machine'],
    contraindicatedInjuries: [],
    shortCue:
      'Keep the chest glued to the pad and drive the elbows straight back.',
    mediaUrl: null,
  },
  {
    id: 'inverted_row',
    name: 'Inverted Row',
    tier: 2,
    primaryMuscle: 'upper_back',
    secondaryMuscles: ['lats', 'biceps', 'core'],
    equipment: ['bodyweight'],
    contraindicatedInjuries: [],
    shortCue: 'Keep the body rigid and pull the chest to the bar.',
    mediaUrl: null,
  },
  {
    id: 'lat_pulldown',
    name: 'Lat Pulldown',
    tier: 2,
    primaryMuscle: 'lats',
    secondaryMuscles: ['upper_back', 'biceps'],
    equipment: ['cable'],
    contraindicatedInjuries: [],
    shortCue:
      'Set the thighs under the pad and pull the bar to the upper chest without swinging.',
    mediaUrl: null,
  },
  {
    id: 'pull_up',
    name: 'Pull-Up',
    tier: 2,
    primaryMuscle: 'lats',
    secondaryMuscles: ['upper_back', 'biceps', 'forearms', 'core'],
    equipment: ['bodyweight'],
    contraindicatedInjuries: ['shoulder'],
    shortCue:
      'Start from a dead hang, pull the elbows down, and clear the chin over the bar.',
    mediaUrl: null,
  },
  {
    id: 'chin_up',
    name: 'Chin-Up',
    tier: 2,
    primaryMuscle: 'lats',
    secondaryMuscles: ['biceps', 'upper_back'],
    equipment: ['bodyweight'],
    contraindicatedInjuries: ['shoulder'],
    shortCue:
      'Use a shoulder-width underhand grip and pull until the chin clears the bar.',
    mediaUrl: null,
  },
  {
    id: 'straight_arm_pulldown',
    name: 'Straight-Arm Pulldown',
    tier: 3,
    primaryMuscle: 'lats',
    secondaryMuscles: ['triceps', 'core'],
    equipment: ['cable'],
    contraindicatedInjuries: [],
    shortCue:
      'Keep the arms almost straight and sweep the bar to the thighs.',
    mediaUrl: null,
  },
  {
    id: 'dumbbell_pullover',
    name: 'Dumbbell Pullover',
    tier: 3,
    primaryMuscle: 'lats',
    secondaryMuscles: ['chest', 'triceps'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: ['shoulder'],
    shortCue:
      'Keep a soft elbow bend and lower the dumbbell behind the head until the lats stretch.',
    mediaUrl: null,
  },

  // -------------------------------------------------------------------------
  // Shoulders
  // -------------------------------------------------------------------------
  {
    id: 'barbell_overhead_press',
    name: 'Barbell Overhead Press',
    tier: 1,
    primaryMuscle: 'front_delts',
    secondaryMuscles: ['triceps', 'side_delts', 'upper_back', 'core'],
    equipment: ['barbell'],
    contraindicatedInjuries: ['lower_back', 'shoulder'],
    shortCue:
      'Brace the core, keep the bar over mid-foot, and press without leaning back.',
    mediaUrl: null,
  },
  {
    id: 'seated_dumbbell_shoulder_press',
    name: 'Seated Dumbbell Shoulder Press',
    tier: 2,
    primaryMuscle: 'front_delts',
    secondaryMuscles: ['triceps', 'side_delts'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: ['shoulder'],
    shortCue:
      'Keep the ribs down and press the dumbbells until the arms are straight.',
    mediaUrl: null,
  },
  {
    id: 'arnold_press',
    name: 'Arnold Press',
    tier: 2,
    primaryMuscle: 'front_delts',
    secondaryMuscles: ['side_delts', 'triceps'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: ['shoulder'],
    shortCue:
      'Start palms-in and rotate smoothly as you press overhead.',
    mediaUrl: null,
  },
  {
    id: 'machine_shoulder_press',
    name: 'Machine Shoulder Press',
    tier: 2,
    primaryMuscle: 'front_delts',
    secondaryMuscles: ['triceps', 'side_delts'],
    equipment: ['machine'],
    contraindicatedInjuries: ['shoulder'],
    shortCue:
      'Set the handles at shoulder height and press without arching the lower back.',
    mediaUrl: null,
  },
  {
    id: 'dumbbell_lateral_raise',
    name: 'Dumbbell Lateral Raise',
    tier: 3,
    primaryMuscle: 'side_delts',
    secondaryMuscles: ['front_delts', 'traps'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: [],
    shortCue: 'Lead with the elbows and stop at shoulder height.',
    mediaUrl: null,
  },
  {
    id: 'cable_lateral_raise',
    name: 'Cable Lateral Raise',
    tier: 3,
    primaryMuscle: 'side_delts',
    secondaryMuscles: ['front_delts', 'traps'],
    equipment: ['cable'],
    contraindicatedInjuries: [],
    shortCue:
      'Keep a slight lean and raise the handle in a smooth arc to shoulder height.',
    mediaUrl: null,
  },
  {
    id: 'dumbbell_front_raise',
    name: 'Dumbbell Front Raise',
    tier: 3,
    primaryMuscle: 'front_delts',
    secondaryMuscles: ['side_delts'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: [],
    shortCue:
      'Raise to eye level with a soft elbow and lower under control.',
    mediaUrl: null,
  },
  {
    id: 'dumbbell_rear_delt_fly',
    name: 'Dumbbell Rear Delt Fly',
    tier: 3,
    primaryMuscle: 'rear_delts',
    secondaryMuscles: ['upper_back', 'traps'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: [],
    shortCue:
      'Hinge slightly, keep the elbows soft, and sweep the weights outward.',
    mediaUrl: null,
  },
  {
    id: 'reverse_pec_deck',
    name: 'Reverse Pec Deck',
    tier: 3,
    primaryMuscle: 'rear_delts',
    secondaryMuscles: ['upper_back', 'traps'],
    equipment: ['machine'],
    contraindicatedInjuries: [],
    shortCue:
      'Set the handles at shoulder height and pull with the rear delts, not the traps.',
    mediaUrl: null,
  },
  {
    id: 'face_pull',
    name: 'Face Pull',
    tier: 3,
    primaryMuscle: 'rear_delts',
    secondaryMuscles: ['upper_back', 'traps'],
    equipment: ['cable'],
    contraindicatedInjuries: [],
    shortCue:
      'Pull the rope toward the forehead and rotate the thumbs back at the end.',
    mediaUrl: null,
  },

  // -------------------------------------------------------------------------
  // Biceps
  // -------------------------------------------------------------------------
  {
    id: 'barbell_curl',
    name: 'Barbell Curl',
    tier: 3,
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    equipment: ['barbell'],
    contraindicatedInjuries: ['wrist'],
    shortCue:
      'Keep the elbows pinned to the ribs and lower until the arms are almost straight.',
    mediaUrl: null,
  },
  {
    id: 'dumbbell_curl',
    name: 'Dumbbell Curl',
    tier: 3,
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: [],
    shortCue:
      'Supinate as you curl and avoid swinging the elbows forward.',
    mediaUrl: null,
  },
  {
    id: 'hammer_curl',
    name: 'Hammer Curl',
    tier: 3,
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: [],
    shortCue:
      'Keep the palms facing in and curl without moving the upper arms.',
    mediaUrl: null,
  },
  {
    id: 'cable_curl',
    name: 'Cable Curl',
    tier: 3,
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    equipment: ['cable'],
    contraindicatedInjuries: [],
    shortCue:
      'Set the cable low and keep tension through the full range.',
    mediaUrl: null,
  },
  {
    id: 'preacher_curl_machine',
    name: 'Preacher Curl Machine',
    tier: 3,
    primaryMuscle: 'biceps',
    secondaryMuscles: ['forearms'],
    equipment: ['machine'],
    contraindicatedInjuries: ['wrist'],
    shortCue:
      'Keep the armpits on the pad and stop just short of full extension.',
    mediaUrl: null,
  },

  // -------------------------------------------------------------------------
  // Triceps
  // -------------------------------------------------------------------------
  {
    id: 'close_grip_bench_press',
    name: 'Close-Grip Bench Press',
    tier: 2,
    primaryMuscle: 'triceps',
    secondaryMuscles: ['chest', 'front_delts'],
    equipment: ['barbell'],
    contraindicatedInjuries: ['shoulder', 'wrist'],
    shortCue:
      'Use a shoulder-width grip, tuck the elbows, and press to lockout.',
    mediaUrl: null,
  },
  {
    id: 'bench_dip',
    name: 'Bench Dip',
    tier: 2,
    primaryMuscle: 'triceps',
    secondaryMuscles: ['chest', 'front_delts'],
    equipment: ['bodyweight'],
    contraindicatedInjuries: ['shoulder', 'wrist'],
    shortCue:
      'Keep the hips close to the bench and lower until the elbows reach 90 degrees.',
    mediaUrl: null,
  },
  {
    id: 'triceps_rope_pushdown',
    name: 'Triceps Rope Pushdown',
    tier: 3,
    primaryMuscle: 'triceps',
    secondaryMuscles: [],
    equipment: ['cable'],
    contraindicatedInjuries: [],
    shortCue:
      'Pin the elbows to the ribs and spread the rope at the bottom.',
    mediaUrl: null,
  },
  {
    id: 'overhead_cable_extension',
    name: 'Overhead Cable Extension',
    tier: 3,
    primaryMuscle: 'triceps',
    secondaryMuscles: [],
    equipment: ['cable'],
    contraindicatedInjuries: ['shoulder'],
    shortCue:
      'Keep the elbows narrow and extend fully without arching the back.',
    mediaUrl: null,
  },
  {
    id: 'skull_crusher',
    name: 'EZ-Bar Skull Crusher',
    tier: 3,
    primaryMuscle: 'triceps',
    secondaryMuscles: [],
    equipment: ['ez_bar'],
    contraindicatedInjuries: ['wrist'],
    shortCue:
      'Lower the bar beside the head with the upper arms vertical, then extend.',
    mediaUrl: null,
  },
  {
    id: 'dumbbell_overhead_extension',
    name: 'Dumbbell Overhead Extension',
    tier: 3,
    primaryMuscle: 'triceps',
    secondaryMuscles: [],
    equipment: ['dumbbell'],
    contraindicatedInjuries: ['shoulder'],
    shortCue:
      'Support the working elbow and lower the dumbbell behind the head under control.',
    mediaUrl: null,
  },

  // -------------------------------------------------------------------------
  // Quads
  // -------------------------------------------------------------------------
  {
    id: 'barbell_back_squat',
    name: 'Barbell Back Squat',
    tier: 1,
    primaryMuscle: 'quads',
    secondaryMuscles: ['glutes', 'hamstrings', 'lower_back', 'core'],
    equipment: ['barbell'],
    contraindicatedInjuries: ['lower_back', 'knee'],
    shortCue:
      'Brace, sit down between the hips, and drive the knees out over the toes.',
    mediaUrl: null,
  },
  {
    id: 'barbell_front_squat',
    name: 'Barbell Front Squat',
    tier: 1,
    primaryMuscle: 'quads',
    secondaryMuscles: ['glutes', 'core', 'upper_back'],
    equipment: ['barbell'],
    contraindicatedInjuries: ['wrist', 'knee'],
    shortCue:
      'Keep the elbows high and the torso upright as you squat.',
    mediaUrl: null,
  },
  {
    id: 'goblet_squat',
    name: 'Goblet Squat',
    tier: 2,
    primaryMuscle: 'quads',
    secondaryMuscles: ['glutes', 'core'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: ['knee'],
    shortCue:
      'Hold the weight at the chest and sit straight down between the hips.',
    mediaUrl: null,
  },
  {
    id: 'leg_press',
    name: 'Leg Press',
    tier: 2,
    primaryMuscle: 'quads',
    secondaryMuscles: ['glutes', 'hamstrings'],
    equipment: ['machine'],
    contraindicatedInjuries: ['knee'],
    shortCue:
      'Keep the lower back on the pad and stop before the hips tuck.',
    mediaUrl: null,
  },
  {
    id: 'hack_squat',
    name: 'Hack Squat',
    tier: 2,
    primaryMuscle: 'quads',
    secondaryMuscles: ['glutes'],
    equipment: ['machine'],
    contraindicatedInjuries: ['knee'],
    shortCue:
      'Keep the whole foot planted and descend under control.',
    mediaUrl: null,
  },
  {
    id: 'walking_lunge',
    name: 'Walking Lunge',
    tier: 2,
    primaryMuscle: 'quads',
    secondaryMuscles: ['glutes', 'hamstrings', 'core'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: ['knee'],
    shortCue:
      'Take a long step, drop the back knee straight down, and push through the front foot.',
    mediaUrl: null,
  },
  {
    id: 'bulgarian_split_squat',
    name: 'Bulgarian Split Squat',
    tier: 2,
    primaryMuscle: 'quads',
    secondaryMuscles: ['glutes', 'hamstrings', 'core'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: ['knee'],
    shortCue:
      'Keep most of the weight on the front leg and descend straight down.',
    mediaUrl: null,
  },
  {
    id: 'step_up',
    name: 'Dumbbell Step-Up',
    tier: 2,
    primaryMuscle: 'quads',
    secondaryMuscles: ['glutes', 'hamstrings'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: ['knee'],
    shortCue:
      'Drive through the top leg without pushing off the trailing foot.',
    mediaUrl: null,
  },
  {
    id: 'bodyweight_squat',
    name: 'Bodyweight Squat',
    tier: 2,
    primaryMuscle: 'quads',
    secondaryMuscles: ['glutes', 'core'],
    equipment: ['bodyweight'],
    contraindicatedInjuries: ['knee'],
    shortCue:
      'Keep the heels down and reach the hips back to a comfortable depth.',
    mediaUrl: null,
  },
  {
    id: 'leg_extension',
    name: 'Leg Extension',
    tier: 3,
    primaryMuscle: 'quads',
    secondaryMuscles: [],
    equipment: ['machine'],
    contraindicatedInjuries: ['knee'],
    shortCue:
      'Align the knees with the machine pivot and extend without swinging.',
    mediaUrl: null,
  },

  // -------------------------------------------------------------------------
  // Hamstrings
  // -------------------------------------------------------------------------
  {
    id: 'barbell_romanian_deadlift',
    name: 'Barbell Romanian Deadlift',
    tier: 2,
    primaryMuscle: 'hamstrings',
    secondaryMuscles: ['glutes', 'lower_back'],
    equipment: ['barbell'],
    contraindicatedInjuries: ['lower_back'],
    shortCue:
      'Push the hips back with a soft knee and keep the bar close to the legs.',
    mediaUrl: null,
  },
  {
    id: 'dumbbell_romanian_deadlift',
    name: 'Dumbbell Romanian Deadlift',
    tier: 2,
    primaryMuscle: 'hamstrings',
    secondaryMuscles: ['glutes', 'lower_back'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: ['lower_back'],
    shortCue:
      'Hinge until the hamstrings stretch, then squeeze the glutes to stand.',
    mediaUrl: null,
  },
  {
    id: 'lying_leg_curl',
    name: 'Lying Leg Curl',
    tier: 3,
    primaryMuscle: 'hamstrings',
    secondaryMuscles: [],
    equipment: ['machine'],
    contraindicatedInjuries: [],
    shortCue:
      'Keep the hips down and curl the heels toward the glutes.',
    mediaUrl: null,
  },
  {
    id: 'seated_leg_curl',
    name: 'Seated Leg Curl',
    tier: 3,
    primaryMuscle: 'hamstrings',
    secondaryMuscles: [],
    equipment: ['machine'],
    contraindicatedInjuries: [],
    shortCue:
      'Keep the back against the pad and control the return.',
    mediaUrl: null,
  },
  {
    id: 'nordic_curl',
    name: 'Nordic Hamstring Curl',
    tier: 2,
    primaryMuscle: 'hamstrings',
    secondaryMuscles: ['glutes', 'core'],
    equipment: ['bodyweight'],
    contraindicatedInjuries: ['knee'],
    shortCue:
      'Keep the hips extended and lower as slowly as you can control.',
    mediaUrl: null,
  },

  // -------------------------------------------------------------------------
  // Glutes
  // -------------------------------------------------------------------------
  {
    id: 'barbell_hip_thrust',
    name: 'Barbell Hip Thrust',
    tier: 2,
    primaryMuscle: 'glutes',
    secondaryMuscles: ['hamstrings', 'core'],
    equipment: ['barbell'],
    contraindicatedInjuries: [],
    shortCue:
      'Tuck the chin, keep the ribs down, and squeeze the glutes at the top.',
    mediaUrl: null,
  },
  {
    id: 'hip_thrust_machine',
    name: 'Hip Thrust Machine',
    tier: 2,
    primaryMuscle: 'glutes',
    secondaryMuscles: ['hamstrings'],
    equipment: ['machine'],
    contraindicatedInjuries: [],
    shortCue:
      'Drive through the heels and avoid overextending the lower back.',
    mediaUrl: null,
  },
  {
    id: 'glute_bridge',
    name: 'Glute Bridge',
    tier: 2,
    primaryMuscle: 'glutes',
    secondaryMuscles: ['hamstrings', 'core'],
    equipment: ['bodyweight'],
    contraindicatedInjuries: [],
    shortCue:
      'Press through the heels and lift the hips until the body forms a straight line.',
    mediaUrl: null,
  },
  {
    id: 'reverse_lunge',
    name: 'Reverse Lunge',
    tier: 2,
    primaryMuscle: 'glutes',
    secondaryMuscles: ['quads', 'hamstrings'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: ['knee'],
    shortCue:
      'Step back softly and drive through the front heel to return.',
    mediaUrl: null,
  },
  {
    id: 'dumbbell_sumo_squat',
    name: 'Dumbbell Sumo Squat',
    tier: 2,
    primaryMuscle: 'glutes',
    secondaryMuscles: ['quads', 'adductors'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: ['knee'],
    shortCue:
      'Turn the toes out, keep the chest tall, and drive the knees wide.',
    mediaUrl: null,
  },
  {
    id: 'cable_glute_kickback',
    name: 'Cable Glute Kickback',
    tier: 3,
    primaryMuscle: 'glutes',
    secondaryMuscles: ['hamstrings'],
    equipment: ['cable'],
    contraindicatedInjuries: [],
    shortCue:
      'Brace the core and extend the hip without arching the lower back.',
    mediaUrl: null,
  },
  {
    id: 'hip_abduction_machine',
    name: 'Hip Abduction Machine',
    tier: 3,
    primaryMuscle: 'glutes',
    secondaryMuscles: ['abductors'],
    equipment: ['machine'],
    contraindicatedInjuries: [],
    shortCue:
      'Keep the torso still and push the knees apart under control.',
    mediaUrl: null,
  },

  // -------------------------------------------------------------------------
  // Calves
  // -------------------------------------------------------------------------
  {
    id: 'standing_calf_raise_machine',
    name: 'Standing Calf Raise Machine',
    tier: 3,
    primaryMuscle: 'calves',
    secondaryMuscles: [],
    equipment: ['machine'],
    contraindicatedInjuries: [],
    shortCue:
      'Drop the heels for a full stretch, then rise onto the toes.',
    mediaUrl: null,
  },
  {
    id: 'seated_calf_raise_machine',
    name: 'Seated Calf Raise Machine',
    tier: 3,
    primaryMuscle: 'calves',
    secondaryMuscles: [],
    equipment: ['machine'],
    contraindicatedInjuries: [],
    shortCue:
      'Keep the knees bent and pause at the top of each rep.',
    mediaUrl: null,
  },
  {
    id: 'dumbbell_standing_calf_raise',
    name: 'Dumbbell Standing Calf Raise',
    tier: 3,
    primaryMuscle: 'calves',
    secondaryMuscles: [],
    equipment: ['dumbbell'],
    contraindicatedInjuries: [],
    shortCue:
      'Hold a dumbbell at one side and rise slowly onto the toes.',
    mediaUrl: null,
  },

  // -------------------------------------------------------------------------
  // Core
  // -------------------------------------------------------------------------
  {
    id: 'plank',
    name: 'Plank',
    tier: 3,
    primaryMuscle: 'core',
    secondaryMuscles: [],
    equipment: ['bodyweight'],
    contraindicatedInjuries: [],
    shortCue:
      'Squeeze the glutes and keep a straight line from head to heels.',
    mediaUrl: null,
  },
  {
    id: 'dead_bug',
    name: 'Dead Bug',
    tier: 3,
    primaryMuscle: 'core',
    secondaryMuscles: [],
    equipment: ['bodyweight'],
    contraindicatedInjuries: [],
    shortCue:
      'Press the lower back into the floor and extend opposite arm and leg slowly.',
    mediaUrl: null,
  },
  {
    id: 'hanging_leg_raise',
    name: 'Hanging Leg Raise',
    tier: 2,
    primaryMuscle: 'core',
    secondaryMuscles: ['lats', 'forearms'],
    equipment: ['bodyweight'],
    contraindicatedInjuries: ['lower_back', 'shoulder'],
    shortCue:
      'Keep the ribs down and raise the legs without swinging.',
    mediaUrl: null,
  },
  {
    id: 'cable_crunch',
    name: 'Cable Crunch',
    tier: 3,
    primaryMuscle: 'core',
    secondaryMuscles: [],
    equipment: ['cable'],
    contraindicatedInjuries: ['lower_back'],
    shortCue:
      'Curl the ribs toward the pelvis and keep the hips in place.',
    mediaUrl: null,
  },
  {
    id: 'pallof_press',
    name: 'Pallof Press',
    tier: 3,
    primaryMuscle: 'core',
    secondaryMuscles: [],
    equipment: ['cable'],
    contraindicatedInjuries: [],
    shortCue:
      'Stand tall and resist the rotation as you press the handle forward.',
    mediaUrl: null,
  },
  {
    id: 'ab_wheel_rollout',
    name: 'Ab Wheel Rollout',
    tier: 2,
    primaryMuscle: 'core',
    secondaryMuscles: ['lats', 'front_delts'],
    equipment: ['ab_wheel'],
    contraindicatedInjuries: ['lower_back', 'shoulder'],
    shortCue:
      'Tuck the ribs and roll only as far as you can keep the back flat.',
    mediaUrl: null,
  },

  // -------------------------------------------------------------------------
  // Traps and forearms
  // -------------------------------------------------------------------------
  {
    id: 'barbell_shrug',
    name: 'Barbell Shrug',
    tier: 3,
    primaryMuscle: 'traps',
    secondaryMuscles: ['forearms'],
    equipment: ['barbell'],
    contraindicatedInjuries: [],
    shortCue:
      'Stand tall and lift the shoulders straight up without rolling them.',
    mediaUrl: null,
  },
  {
    id: 'farmer_carry',
    name: 'Farmer Carry',
    tier: 2,
    primaryMuscle: 'traps',
    secondaryMuscles: ['forearms', 'core'],
    equipment: ['dumbbell'],
    contraindicatedInjuries: ['lower_back'],
    shortCue:
      'Walk tall with the ribs stacked and the weights hanging close.',
    mediaUrl: null,
  },
  {
    id: 'wrist_curl',
    name: 'Wrist Curl',
    tier: 3,
    primaryMuscle: 'forearms',
    secondaryMuscles: [],
    equipment: ['dumbbell', 'barbell'],
    contraindicatedInjuries: ['wrist'],
    shortCue:
      'Rest the forearms on the thighs and curl the wrists slowly.',
    mediaUrl: null,
  },
  {
    id: 'reverse_wrist_curl',
    name: 'Reverse Wrist Curl',
    tier: 3,
    primaryMuscle: 'forearms',
    secondaryMuscles: [],
    equipment: ['dumbbell', 'barbell'],
    contraindicatedInjuries: ['wrist'],
    shortCue:
      'Keep the knuckles up and extend the wrists under control.',
    mediaUrl: null,
  },
];
