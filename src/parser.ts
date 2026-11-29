import { MealBlock, FoodItem, NutritionData, DayTotal, NutritionEntry } from './types';
import { extractDefaultServingSize, buildFoodItem } from './serving';
import { parseGrams } from './gram';

/**
 * Nutrition data loaded from a food note's frontmatter.
 */
export interface FoodFrontmatter {
  name?: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
  sugar?: number;
  saturated_fat?: number;
  serving_size?: number;
  [key: string]: unknown;
}

/**
 * Lookup table of food items indexed by name (lowercased).
 */
export interface FoodDatabase {
  [key: string]: FoodFrontmatter;
}

/**
 * Parse a markdown code block (fenced or indented) into NutritionEntry.
 *
 * Supported format:
 *   ```nurturer
 *   id: 2026-01-15
 *   meal: Breakfast @08:30 // comment
 *
 *   - Oatmeal: 100g
 *   - Eggs: 200g *2
 *   - Toast: *3
 *   ```
 *
 * Grammar rules:
 *   - `id:` optional line — used as the entry identifier (verbatim, no auto date parsing)
 *   - `meal:` header starts a new meal block; supports @HH:MM time and // comments
 *   - Food lines: `- Food Name: Xg` — explicit grams
 *   - `- Food Name: *N` — multiplier using default_serving_size frontmatter
 *   - `- Food Name: Xg *N` — explicit grams × multiplier
 *   - `#` lines and blank/whitespace-only lines are skipped
 *   - Inline `//` comments preserved on meal and food lines
 */

const MEAL_HEADER_RE = /^meal:\s*(.+?)(?:\s+@(\d{1,2}:\d{2}))?(?:\s*\/\/(.*))?$/i;
const ITEM_RE = /^-\s+(.+?)(?:\s*:\s*(.*))?$/;
const GRAMS_RE = /(\d+(?:\.\d+)?)\s*g/i;
const MULTIPLIER_RE = /\*(\d+(?:\.\d+)?)\b/i;
const NUTRITION_KEY_RE = /^\s*(calories|protein|carbs|fat|fiber|sugar|saturated_fat):\s*(.+)$/i;
const BLANK_RE = /^\s*$/;
const HASH_COMMENT_RE = /^\s*#/;
const INLINE_COMMENT_RE = /\s*\/\/.*$/;
const ID_RE = /^id:\s*(.+)$/i;

/**
 * Determine if a line should be skipped (blank or comment).
 */
export function shouldSkipLine(line: string): boolean {
  const trimmed = line.trim();
  if (BLANK_RE.test(trimmed)) return true;
  if (/^\s*\/\/.*$/.test(trimmed)) return true;
  if (HASH_COMMENT_RE.test(trimmed)) return true;
  return false;
}

/**
 * Check if a line is a meal header (starts with "meal:").
 */
export function isMealHeader(line: string): boolean {
  return MEAL_HEADER_RE.test(line.trim());
}

/**
 * Extract the meal name from a meal header line.
 */
export function extractMealName(line: string): string {
  const match = line.match(MEAL_HEADER_RE);
  return match ? match[1].trim() : '';
}

/**
 * Extract optional time (@HH:MM) from a meal header.
 */
export function extractMealTime(line: string): string | null {
  const match = line.match(MEAL_HEADER_RE);
  return match ? match[2] ?? null : null;
}

/**
 * Extract inline comment from a meal header.
 */
export function extractMealComment(line: string): string | null {
  const match = line.match(MEAL_HEADER_RE);
  return match ? (match[3] ? match[3].trim() : null) : null;
}

/**
 * Check if a line starts a food item (starts with "-").
 */
export function isItemLine(line: string): boolean {
  return line.trim().startsWith('-');
}

/**
 * Parse a food item line into name, grams, and multiplier.
 * Formats:
 *   - Food Name: 100g
 *   - Food Name: *2
 *   - Food Name: 150g *2
 *   - Food Name: *2.5
 */
export function parseItemLine(line: string): { name: string; grams: number | null; multiplier: number | null } {
  const trimmed = line.trim();
  const match = trimmed.match(ITEM_RE);
  if (!match) return { name: '', grams: null, multiplier: null };

  const foodPart = match[1] || '';
  const specPart = match[2] || '';

  // Remove inline comments from food name
  const cleanFood = foodPart.replace(INLINE_COMMENT_RE, '').trim();

  // Parse multiplier from spec part
  const multMatch = specPart.match(MULTIPLIER_RE);
  const multiplier = multMatch ? parseFloat(multMatch[1]) : null;

  // Parse grams from spec part
  const gramMatch = specPart.match(GRAMS_RE);
  const grams = gramMatch ? parseFloat(gramMatch[1]) : null;

  return { name: cleanFood, grams, multiplier };
}

/**
 * Extract id from an "id:" line.
 */
export function extractId(line: string): string | null {
  const match = line.match(ID_RE);
  return match ? match[1].trim() : null;
}

/**
 * Aggregate nutrition from food items into meal totals, scaling by effective grams.
 * Nutrition values are per 100g, so multiply by effectiveGrams/100.
 */
function aggregateMealTotals(items: FoodItem[]): MealBlock {
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let fiber = 0;
  let sugar = 0;
  let saturated_fat = 0;

  for (const item of items) {
    const scale = item.serving_size / 100;
    calories += item.nutrition.calories * scale;
    protein += item.nutrition.protein * scale;
    carbs += item.nutrition.carbs * scale;
    fat += item.nutrition.fat * scale;
    fiber += item.nutrition.fiber * scale;
    sugar += item.nutrition.sugar * scale;
    saturated_fat += item.nutrition.saturated_fat * scale;
  }

  return {
    header: '',
    items,
    calories,
    protein,
    carbs,
    fat,
    fiber,
    sugar,
    saturated_fat,
  };
}

/**
 * Parse a code block containing meal-food data into structured NutritionEntry.
 *
 * @param codeBlockText The raw text inside the code block
 * @param frontmatter Optional frontmatter to resolve *N multipliers
 * @param foodDb Optional food database to look up nutrition data by food name
 * @returns Parsed nutrition entry with meals and day totals
 */
export function parseMealFoodCodeBlock(
  codeBlockText: string,
  frontmatter?: Record<string, unknown> | null | undefined,
  foodDb?: FoodDatabase | null | undefined,
): NutritionEntry {
  const lines = codeBlockText.split('\n');
  const meals: MealBlock[] = [];
  let currentMeal: MealBlock | null = null;
  let currentItems: FoodItem[] = [];
  let entryId: string | null = null;

  // Resolve default serving size from frontmatter
  const defaultServingSize = extractDefaultServingSize(frontmatter, 100);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Skip blank/whitespace-only lines and comments
    if (shouldSkipLine(line)) {
      continue;
    }

    // Check for id: line
    const idMatch = trimmed.match(ID_RE);
    if (idMatch) {
      entryId = idMatch[1].trim();
      continue;
    }

    // Check for meal header
    if (isMealHeader(trimmed)) {
      // Save previous meal if we have items
      if (currentMeal && currentItems.length > 0) {
        currentMeal.items = currentItems;
        const totals = aggregateMealTotals(currentItems);
        currentMeal.calories = totals.calories;
        currentMeal.protein = totals.protein;
        currentMeal.carbs = totals.carbs;
        currentMeal.fat = totals.fat;
        currentMeal.fiber = totals.fiber;
        currentMeal.sugar = totals.sugar;
        currentMeal.saturated_fat = totals.saturated_fat;
        meals.push(currentMeal);
        currentItems = [];
      }
      currentMeal = {
        header: extractMealName(trimmed),
        items: [],
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
        fiber: 0,
        sugar: 0,
        saturated_fat: 0,
      };
      continue;
    }

    // Check for item line
    if (isItemLine(trimmed)) {
      // If we don't have a meal block yet, start a default one
      if (!currentMeal) {
        currentMeal = {
          header: 'Unnamed Meal',
          items: [],
          calories: 0,
          protein: 0,
          carbs: 0,
          fat: 0,
          fiber: 0,
          sugar: 0,
          saturated_fat: 0,
        };
      }

      const { name, grams, multiplier } = parseItemLine(trimmed);

      if (!name) continue;

      // Determine effective grams: grams * multiplier if both, or serving size if *N only
      let effectiveGrams: number;
      if (grams !== null && multiplier !== null) {
        effectiveGrams = grams * multiplier;
      } else if (grams !== null) {
        effectiveGrams = grams;
      } else if (multiplier !== null) {
        // Multiplier-only syntax (- Food: *N): use food note's default_serving_size
        // If no food note or no default_serving_size, warn and fall back to 100g * multiplier
        effectiveGrams = 100 * multiplier;
        if (foodDb) {
          const lookupName = name.toLowerCase();
          const foodData = foodDb[lookupName];
          if (foodData) {
            const foodServingSize = foodData.default_serving_size ?? foodData.serving_size;
            if (foodServingSize !== undefined && foodServingSize !== null) {
              effectiveGrams = Number(foodServingSize) * multiplier;
            } else {
              console.warn(
                `Nurturer: The food "${name}" does not have a default_serving_size frontmatter value defined. Falling back to 100g * ${multiplier}.`,
              );
            }
          }
        }
      } else {
        // No grams or multiplier specified — default to daily log's defaultServingSize
        effectiveGrams = defaultServingSize;
      }

      const baseNutrition: NutritionData = {
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
        fiber: 0,
        sugar: 0,
        saturated_fat: 0,
      };

      // Try to look up nutrition from food database
      if (foodDb) {
        const lookupName = name.toLowerCase();
        const foodData = foodDb[lookupName];
        if (foodData) {
          for (const key of ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'saturated_fat']) {
            if (foodData[key] !== undefined) {
              (baseNutrition as any)[key] = foodData[key] as number;
            }
          }
          if (foodData.serving_size !== undefined && !grams && !multiplier) {
            effectiveGrams = foodData.serving_size as number;
          }
        }
      }

      const foodItem = buildFoodItem(name, baseNutrition, effectiveGrams, 'g');

      currentItems.push(foodItem);
      continue;
    }

    // Check for nutrition key:value as indented line under a food item
    const nutMatch = trimmed.match(NUTRITION_KEY_RE);
    if (nutMatch && currentItems.length > 0) {
      const key = nutMatch[1].toLowerCase();
      const val = parseFloat(nutMatch[2]);
      const lastItem = currentItems[currentItems.length - 1];
      if (key in lastItem.nutrition) {
        const oldVal = (lastItem.nutrition as any)[key];
        ;(lastItem.nutrition as any)[key] = val;
      }
      continue;
    }

    // Other lines - skip
  }

  // Finalize last meal
  if (currentMeal && currentItems.length > 0) {
    currentMeal.items = currentItems;
    const totals = aggregateMealTotals(currentItems);
    currentMeal.calories = totals.calories;
    currentMeal.protein = totals.protein;
    currentMeal.carbs = totals.carbs;
    currentMeal.fat = totals.fat;
    currentMeal.fiber = totals.fiber;
    currentMeal.sugar = totals.sugar;
    currentMeal.saturated_fat = totals.saturated_fat;
    meals.push(currentMeal);
  }

  // Calculate day totals
  const dayTotals = calculateDayTotals(meals);

  return {
    id: entryId ?? new Date().toISOString().split('T')[0],
    meals,
    daily_totals: dayTotals,
  };
}

/**
 * Calculate day totals from all meal blocks.
 */
function calculateDayTotals(meals: MealBlock[]): DayTotal {
  const total_calories = meals.reduce((sum, meal) => sum + meal.calories, 0);
  const total_protein = meals.reduce((sum, meal) => sum + meal.protein, 0);
  const total_carbs = meals.reduce((sum, meal) => sum + meal.carbs, 0);
  const total_fat = meals.reduce((sum, meal) => sum + meal.fat, 0);
  const total_fiber = meals.reduce((sum, meal) => sum + meal.fiber, 0);
  const total_sugar = meals.reduce((sum, meal) => sum + meal.sugar, 0);
  const total_saturated_fat = meals.reduce((sum, meal) => sum + meal.saturated_fat, 0);

  return {
    id: entryIdFromMeals(meals),
    meals,
    total_calories,
    total_protein,
    total_carbs,
    total_fat,
    total_fiber,
    total_sugar,
    total_saturated_fat,
  };

  function entryIdFromMeals(ms: MealBlock[]): string {
    return ms.length > 0 ? ms[0].header : new Date().toISOString().split('T')[0];
  }
}

/**
 * Process a markdown code block and return parsed data.
 * Used by the codeblock processor in main.ts.
 */
export function processCodeBlock(text: string): {
  meals: MealBlock[];
  entry: NutritionEntry;
} {
  const entry = parseMealFoodCodeBlock(text);
  return { meals: entry.meals, entry };
}

/**
 * Export parsed nutrition entry as JSON string.
 * Useful for external tools, scripts, or serialization.
 */
export function exportToJSON(entry: NutritionEntry): string {
  return JSON.stringify(entry, null, 2);
}

/**
 * Parse a code block and return JSON string.
 * Convenience function for command-line usage.
 */
export function parseAndExport(text: string, frontmatter?: Record<string, unknown> | null | undefined): string {
  const entry = parseMealFoodCodeBlock(text, frontmatter);
  return exportToJSON(entry);
}