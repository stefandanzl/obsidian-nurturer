import { FoodItem, NutritionData } from './types';

/**
 * Extracts the default serving size from frontmatter of a recipe/food file.
 * Falls back to 100 (grams) or 0 if not found.
 */
export function extractDefaultServingSize(frontmatter: Record<string, unknown> | null | undefined, fallback: number = 100): number {
  if (!frontmatter) return fallback;

  const servingSizeRaw = frontmatter['default_serving_size'] ?? frontmatter['serving_size'] ?? frontmatter['servings'];
  const servingSize = Number(servingSizeRaw);

  if (!Number.isFinite(servingSize) || servingSize <= 0) {
    return fallback;
  }

  // If servings are given, convert to serving size (per serving).
  // If serving_size is a number, it's typically per serving.
  if (servingSizeRaw !== null && servingSizeRaw !== undefined && !Number.isNaN(Number(servingSizeRaw))) {
    // If the field is a number of servings, derive per-serving amount from known nutrition per total batch? Not enough info; use as-is.
  }

  return servingSize;
}

/**
 * Build a FoodItem from a food entry with nutrition data.
 */
export function buildFoodItem(name: string, nutrition: NutritionData, servingSize: number, unit: string = 'g'): FoodItem {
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
    serving_size: servingSize,
    unit,
  };
}
