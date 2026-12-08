import { describe, expect, it } from 'vitest';
import {
  EQUIPMENT_TYPES,
  EXERCISES,
  INDIAN_FOODS,
  INDIAN_FOOD_IDS,
  MUSCLE_GROUPS,
} from '../index';

const DIET_TYPES = ['veg', 'eggetarian', 'non_veg'] as const;
const KITCHEN_TAGS = [
  'home_food',
  'bachelor_no_fridge',
  'hostel_mess',
] as const;
const BUDGET_TIERS = ['budget', 'moderate', 'flexible'] as const;
const INJURY_FLAGS = ['lower_back', 'knee', 'shoulder', 'wrist'] as const;

const MAJOR_MUSCLES = [
  'chest',
  'lats',
  'upper_back',
  'front_delts',
  'side_delts',
  'rear_delts',
  'biceps',
  'triceps',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'core',
] as const;

const REQUIRED_FOOD_IDS = [
  'rolled_oats',
  'toned_milk',
  'paneer',
  'curd',
  'whole_egg',
  'egg_white',
  'chicken_breast',
  'soya_chunks',
  'moong_dal',
  'toor_dal',
  'chana',
  'rajma',
  'wheat_roti',
  'white_rice',
  'peanut_butter',
  'banana',
  'whey_protein',
  'ghee',
  'roasted_peanuts',
  'sprouts',
  'poha',
  'idli',
  'multigrain_bread',
] as const;

function idsOf<T extends { id: string }>(items: readonly T[]): string[] {
  return items.map((item) => item.id);
}

describe('Exercise seed catalog', () => {
  it('contains exactly 80 exercises with unique IDs and names', () => {
    expect(EXERCISES).toHaveLength(80);

    const ids = idsOf(EXERCISES);
    expect(new Set(ids).size).toBe(ids.length);

    const names = EXERCISES.map((exercise) => exercise.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('has valid fields, muscle tags and injury flags', () => {
    const muscleSet = new Set<string>(MUSCLE_GROUPS);
    const equipmentSet = new Set<string>(EQUIPMENT_TYPES);
    const injurySet = new Set<string>(INJURY_FLAGS);

    for (const exercise of EXERCISES) {
      expect(exercise.id).toMatch(/^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/);
      expect([1, 2, 3]).toContain(exercise.tier);
      expect(muscleSet.has(exercise.primaryMuscle)).toBe(true);
      expect(exercise.secondaryMuscles).not.toContain(exercise.primaryMuscle);
      expect(new Set(exercise.secondaryMuscles).size).toBe(
        exercise.secondaryMuscles.length,
      );

      for (const muscle of exercise.secondaryMuscles) {
        expect(muscleSet.has(muscle)).toBe(true);
      }

      expect(exercise.equipment.length).toBeGreaterThan(0);
      for (const equipment of exercise.equipment) {
        expect(equipmentSet.has(equipment)).toBe(true);
      }

      for (const injury of exercise.contraindicatedInjuries) {
        expect(injurySet.has(injury)).toBe(true);
      }

      expect(exercise.mediaUrl).toBeNull();
      expect(exercise.shortCue.length).toBeGreaterThan(10);
    }
  });

  it('tags conventional deadlifts as unsafe for lower-back injuries', () => {
    const deadlift = EXERCISES.find(
      (exercise) => exercise.id === 'conventional_deadlift',
    );
    expect(deadlift).toBeDefined();
    expect(deadlift?.contraindicatedInjuries).toContain('lower_back');
  });

  it('covers every muscle group and every major muscle with 2+ equipment types', () => {
    for (const muscle of MUSCLE_GROUPS) {
      const appears = EXERCISES.some(
        (exercise) =>
          exercise.primaryMuscle === muscle ||
          exercise.secondaryMuscles.includes(muscle),
      );
      expect(appears, `Missing muscle coverage: ${muscle}`).toBe(true);
    }

    for (const muscle of MAJOR_MUSCLES) {
      const primary = EXERCISES.filter(
        (exercise) => exercise.primaryMuscle === muscle,
      );
      const equipment = new Set(primary.flatMap((exercise) => exercise.equipment));
      expect(
        equipment.size,
        `Not enough equipment variety for ${muscle}`,
      ).toBeGreaterThanOrEqual(2);
    }
  });

  it('supports home-dumbbell users for every major muscle group', () => {
    const homeEquipment = new Set(['dumbbell', 'bodyweight']);
    const homeExercises = EXERCISES.filter((exercise) =>
      exercise.equipment.some((equipment) => homeEquipment.has(equipment)),
    );

    for (const muscle of MAJOR_MUSCLES) {
      const covered = homeExercises.some(
        (exercise) => exercise.primaryMuscle === muscle,
      );
      expect(covered, `Home setup cannot train ${muscle}`).toBe(true);
    }
  });

  it('keeps every Tier 1 lift on a barbell or trap bar', () => {
    const tierOne = EXERCISES.filter((exercise) => exercise.tier === 1);
    expect(tierOne.length).toBeGreaterThanOrEqual(8);

    for (const exercise of tierOne) {
      expect(
        exercise.equipment.some(
          (equipment) => equipment === 'barbell' || equipment === 'trap_bar',
        ),
      ).toBe(true);
    }
  });
});

describe('Indian food seed catalog', () => {
  it('contains exactly 35 foods with unique IDs and names', () => {
    expect(INDIAN_FOODS).toHaveLength(35);
    expect(INDIAN_FOOD_IDS).toHaveLength(35);

    const ids = idsOf(INDIAN_FOODS);
    expect(new Set(ids).size).toBe(ids.length);
    expect(INDIAN_FOOD_IDS).toEqual(ids);

    const names = INDIAN_FOODS.map((food) => food.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('contains every staple required by the roadmap', () => {
    for (const requiredId of REQUIRED_FOOD_IDS) {
      expect(INDIAN_FOOD_IDS).toContain(requiredId);
    }
  });

  it('has valid macros, GI, diet tags, kitchen tags and budget tiers', () => {
    const dietSet = new Set<string>(DIET_TYPES);
    const kitchenSet = new Set<string>(KITCHEN_TAGS);
    const budgetSet = new Set<string>(BUDGET_TIERS);

    for (const food of INDIAN_FOODS) {
      expect(food.id).toMatch(/^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/);
      expect(food.servingLabel.length).toBeGreaterThan(0);

      for (const macro of [
        food.kcal,
        food.proteinG,
        food.carbsG,
        food.fatsG,
        food.fiberG,
      ]) {
        expect(macro).toBeGreaterThanOrEqual(0);
      }

      expect(food.fiberG).toBeLessThanOrEqual(food.carbsG);
      expect(food.glycemicIndex).toBeGreaterThanOrEqual(0);
      expect(food.glycemicIndex).toBeLessThanOrEqual(110);

      expect(food.dietTypes.length).toBeGreaterThan(0);
      for (const dietType of food.dietTypes) {
        expect(dietSet.has(dietType)).toBe(true);
      }

      expect(food.kitchenTags.length).toBeGreaterThan(0);
      for (const kitchenTag of food.kitchenTags) {
        expect(kitchenSet.has(kitchenTag)).toBe(true);
      }

      expect(budgetSet.has(food.budgetTier)).toBe(true);
    }
  });

  it('keeps calories within 10% of the Atwater macro total', () => {
    for (const food of INDIAN_FOODS) {
      const atwater =
        food.proteinG * 4 + food.carbsG * 4 + food.fatsG * 9;
      const deviation = Math.abs(food.kcal - atwater) / food.kcal;
      expect(
        deviation,
        `${food.id} macro mismatch (${food.kcal} vs ${atwater})`,
      ).toBeLessThan(0.1);
    }
  });

  it('has inclusive diet coverage and realistic kitchen coverage', () => {
    const countForDiet = (dietType: (typeof DIET_TYPES)[number]) =>
      INDIAN_FOODS.filter((food) => food.dietTypes.includes(dietType)).length;

    expect(countForDiet('veg')).toBeGreaterThanOrEqual(25);
    expect(countForDiet('eggetarian')).toBeGreaterThan(countForDiet('veg'));
    expect(countForDiet('non_veg')).toBeGreaterThan(
      countForDiet('eggetarian'),
    );

    for (const kitchenTag of KITCHEN_TAGS) {
      const count = INDIAN_FOODS.filter((food) =>
        food.kitchenTags.includes(kitchenTag),
      ).length;
      expect(count, `Not enough options for ${kitchenTag}`).toBeGreaterThanOrEqual(
        5,
      );
    }

    for (const budgetTier of BUDGET_TIERS) {
      const count = INDIAN_FOODS.filter(
        (food) => food.budgetTier === budgetTier,
      ).length;
      expect(count, `Missing budget tier ${budgetTier}`).toBeGreaterThan(0);
    }
  });

  it('provides enough low-GI choices for PCOS mode', () => {
    const lowGiFoods = INDIAN_FOODS.filter((food) => food.glycemicIndex <= 55);
    expect(lowGiFoods.length).toBeGreaterThanOrEqual(15);
    expect(lowGiFoods.map((food) => food.id)).toContain('rolled_oats');
  });
});
