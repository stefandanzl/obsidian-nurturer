import { MealBlock, FoodItem, NutritionData, DayTotal, NutritionEntry } from './types';
import { extractDefaultServingSize, buildFoodItem } from './serving';
import { parseGrams } from './gram';

/**
 * Parse a markdown code block (fenced or indented) into NutritionEntry.
 *
 * Supported format:
 *   ```nurturer
 *   meal: Breakfast @08:30 // comment
 *
 *   - Oatmeal: 100g
 *   - Eggs: 200g *2
 *   - Toast: *3
 *   ```
 *
 * Grammar rules:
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
 * Parse a code block containing meal-food data into structured NutritionEntry.
 *
 * @param codeBlockText The raw text inside the code block
 * @param frontmatter Optional frontmatter to resolve *N multipliers
 * @returns Parsed nutrition entry with meals and day totals
 */
export function parseMealFoodCodeBlock(
  codeBlockText: string,
  frontmatter?: Record<string, unknown> | null | undefined,
): NutritionEntry {
  const lines = codeBlockText.split('\n');
  const meals: MealBlock[] = [];
  let currentMeal: MealBlock | null = null;
  let currentItems: FoodItem[] = [];
  let currentDate = new Date().toISOString().split('T')[0];

  // Resolve default serving size from frontmatter
  const defaultServingSize = extractDefaultServingSize(frontmatter, 100);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Skip blank/whitespace-only lines and comments
    if (shouldSkipLine(line)) {
      continue;
    }

    // Check for meal header
    if (isMealHeader(trimmed)) {
      // Save previous meal if we have items
      if (currentMeal && currentItems.length > 0) {
        currentMeal.items = currentItems;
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

      // Determine effective grams: grams * multiplier if both, or grams * defaultServingSize if *N only
      let effectiveGrams: number;
      if (grams !== null && multiplier !== null) {
        effectiveGrams = grams * multiplier;
      } else if (grams !== null) {
        effectiveGrams = grams;
      } else if (multiplier !== null) {
        effectiveGrams = defaultServingSize * multiplier;
      } else {
        // No grams or multiplier specified — default to defaultServingSize
        effectiveGrams = defaultServingSize;
      }

      const foodItem = buildFoodItem(name, {
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
        fiber: 0,
        sugar: 0,
        saturated_fat: 0,
      }, effectiveGrams, 'g');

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
        ;(lastItem.nutrition as any)[key] = val;
      }
      continue;
    }

    // Other lines - skip
  }

  // Finalize last meal
  if (currentMeal && currentItems.length > 0) {
    currentMeal.items = currentItems;
    meals.push(currentMeal);
  }

  // Calculate day totals
  const dayTotals = calculateDayTotals(meals);

  return {
    date: currentDate,
    meals,
    daily_totals: dayTotals,
  };
}

/**
 * Calculate day totals from all meal blocks.
 */
function calculateDayTotals(meals: MealBlock[]): DayTotal {
  const today = new Date().toISOString().split('T')[0];
  const total_calories = meals.reduce((sum, meal) => sum + meal.calories, 0);
  const total_protein = meals.reduce((sum, meal) => sum + meal.protein, 0);
  const total_carbs = meals.reduce((sum, meal) => sum + meal.carbs, 0);
  const total_fat = meals.reduce((sum, meal) => sum + meal.fat, 0);
  const total_fiber = meals.reduce((sum, meal) => sum + meal.fiber, 0);
  const total_sugar = meals.reduce((sum, meal) => sum + meal.sugar, 0);
  const total_saturated_fat = meals.reduce((sum, meal) => sum + meal.saturated_fat, 0);

  return {
    date: today,
    meals,
    total_calories,
    total_protein,
    total_carbs,
    total_fat,
    total_fiber,
    total_sugar,
    total_saturated_fat,
  };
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