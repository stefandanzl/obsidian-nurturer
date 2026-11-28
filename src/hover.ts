/**
 * Hover preview data for food names.
 * Shows kcal / Protein / Fat / Carbs when hovering over a food entry.
 */
export interface FoodHoverData {
  /** Food name as written in the codeblock */
  name: string;
  /** Calories per serving (kcal) */
  calories: number;
  /** Protein per serving (g) */
  protein: number;
  /** Fat per serving (g) */
  fat: number;
  /** Carbs per serving (g) */
  carbs: number;
  /** Serving size string (e.g. "100g") */
  serving: string;
  /** Effective gram amount after applying any *N multiplier */
  effectiveGrams: number;
  /** The multiplier that was applied */
  multiplier?: number;
}

/**
 * Extract hover preview data from a parsed nutrition entry for a given food name.
 * Returns the hover data showing kcal / Protein / Fat / Carbs per serving.
 */
export function getFoodHoverData(
  entry: {
    meals: {
      header: string;
      items: {
        name: string;
        nutrition: {
          calories: number;
          protein: number;
          carbs: number;
          fat: number;
        };
      }[];
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
    }[];
  },
  foodName: string,
): FoodHoverData | null {
  for (const meal of entry.meals) {
    for (const item of meal.items) {
      if (item.name.toLowerCase() === foodName.toLowerCase()) {
        return {
          name: item.name,
          calories: item.nutrition.calories,
          protein: item.nutrition.protein,
          fat: item.nutrition.fat,
          carbs: item.nutrition.carbs,
          serving: `${item.nutrition.calories > 0 ? item.nutrition.calories : 0}g`,
          effectiveGrams: 0,
        };
      }
    }
  }
  return null;
}