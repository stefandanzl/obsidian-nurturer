import { PER_SERVING_DEFAULT } from './const';
import { FoodItem, NutritionData } from './types';

/**
 * Extracts the portion size from frontmatter of a recipe/food file.
 * Falls back to 100 (grams) or 0 if not found.
 */
export function extractPortion(
  frontmatter: Record<string, unknown> | null | undefined,
  fallback: number = 100,
): number {
  if (!frontmatter) return fallback;

  const perServingRaw = frontmatter['portion'] ?? frontmatter['per_serving'] ?? frontmatter['servings'];
  const perServing = Number(perServingRaw);

  if (!Number.isFinite(perServing) || perServing <= 0) {
    return fallback;
  }

  // If servings are given, convert to per serving (per serving).
  // If per_serving is a number, it's typically per serving.
  if (perServingRaw !== null && perServingRaw !== undefined && !Number.isNaN(Number(perServingRaw))) {
    // If the field is a number of servings, derive per-serving amount from known nutrition per total batch? Not enough info; use as-is.
  }

  return perServing;
}

/**
 * Build a FoodItem from a food entry with nutrition data.
 */
export function buildFoodItem(
  name: string,
  nutrition: NutritionData,
  perServing: number = PER_SERVING_DEFAULT,
): FoodItem {
  return {
    name,
    nutrition: {
      calories: nutrition.calories,
      protein: nutrition.protein,
      carbs: nutrition.carbs,
      fat: nutrition.fat,
      fiber: nutrition.fiber ?? 0,
      sugar: nutrition.sugar ?? 0,
      saturated_fat: nutrition.saturated_fat ?? 0,
    },
    per_serving: perServing,
    portion: perServing,
  };
}
