import { describe, expect, it } from 'vitest';
import {
  UNPLANNED_MEAL_PRESETS,
  buildDietNudge,
  getUnplannedMealPreset,
} from '../index';

describe('Unplanned meal smart nudge', () => {
  it('stays positive when the meal fits the remaining budget', () => {
    const nudge = buildDietNudge({
      unplannedCalories: 300,
      remainingCaloriesBeforeMeal: 500,
      remainingProteinG: 40,
    });

    expect(nudge.category).toBe('within_budget');
    expect(nudge.excessCalories).toBe(0);
    expect(nudge.message).toContain('within today’s budget');
  });

  it('uses the small-bump message up to 250 kcal of excess', () => {
    const nudge = buildDietNudge({
      unplannedCalories: 550,
      remainingCaloriesBeforeMeal: 300,
    });

    expect(nudge.category).toBe('small_bump');
    expect(nudge.excessCalories).toBe(250);
    expect(nudge.message).toBe(
      'Small bump — stick to your normal next meal, zero stress.',
    );
  });

  it('trims rotis or rice between 251 and 600 kcal of excess', () => {
    const nudge = buildDietNudge({
      unplannedCalories: 850,
      remainingCaloriesBeforeMeal: 300,
    });

    expect(nudge.category).toBe('moderate_excess');
    expect(nudge.excessCalories).toBe(550);
    expect(nudge.message).toContain('Calories are up by ~550 kcal');
    expect(nudge.message).toContain('trim 1–2 rotis or half a bowl of rice');
    expect(nudge.message).toContain('keep your protein source unchanged');
  });

  it('never tells a heavy-meal user to skip dinner or starve', () => {
    const nudge = buildDietNudge({
      unplannedCalories: 1200,
      remainingCaloriesBeforeMeal: 400,
      remainingProteinG: 20,
    });

    expect(nudge.category).toBe('heavy_meal');
    expect(nudge.excessCalories).toBe(800);
    expect(nudge.message).toContain('do NOT skip dinner or starve');
    expect(nudge.message).toContain('light protein-focused next meal');
    expect(nudge.prioritiseProtein).toBe(true);
  });

  it('exposes the six PRD Indian presets', () => {
    expect(UNPLANNED_MEAL_PRESETS).toHaveLength(6);
    expect(UNPLANNED_MEAL_PRESETS.map((preset) => preset.id)).toEqual([
      'biryani_plate',
      'two_samosas',
      'two_pizza_slices',
      'mithai',
      'heavy_restaurant_meal',
      'extra_protein_shake',
    ]);
    expect(getUnplannedMealPreset('biryani_plate')?.calories).toBe(650);
    expect(getUnplannedMealPreset('missing')).toBeNull();
  });

  it('is deterministic and never returns more than one line', () => {
    const input = {
      unplannedCalories: 900,
      remainingCaloriesBeforeMeal: 250,
      remainingProteinG: 30,
    };
    const first = buildDietNudge(input);
    const second = buildDietNudge(input);

    expect(first).toEqual(second);
    expect(first.message.split('\n')).toHaveLength(1);
    expect(first.message.length).toBeLessThanOrEqual(300);
  });
});
