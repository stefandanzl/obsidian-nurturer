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