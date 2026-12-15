import { MealBlock, FoodItem, NutritionData, NurturerBlock, FoodDatabase } from './types';
import {
  BLANK_RE,
  HASH_COMMENT_RE,
  MEAL_HEADER_RE,
  ITEM_RE,
  INLINE_COMMENT_RE,
  MULTIPLIER_RE,
  GRAMS_RE,
  ID_RE,
  NUTRITION_KEY_RE,
  SLASH_COMMENT_RE,
  PER_SERVING_DEFAULT,
  NUTRITION_ARRAY_ALL,
  NUTRITION_DATA_ZERO,
} from './const';

/**
 * Determine if a line should be skipped (blank or comment).
 */
export function shouldSkipLine(line: string): boolean {
  const trimmed = line.trim();
  if (BLANK_RE.test(trimmed)) return true;
  if (SLASH_COMMENT_RE.test(trimmed)) return true;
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
  return match ? (match[2] ?? null) : null;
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
function aggregateMealTotals(items: FoodItem[]): NutritionData {
  let scaledNutrition = { ...NUTRITION_DATA_ZERO };

  for (const item of items) {
    // const scale = item.per_serving ? item.per_serving / PER_SERVING_DEFAULT : 1;
    const scale = (item.per_serving ?? PER_SERVING_DEFAULT) / 100;
    for (const ntr of NUTRITION_ARRAY_ALL) {
      scaledNutrition[ntr] += item.nutrition[ntr] * scale;
    }
  }
  return scaledNutrition;
}

/**
 * Parse a code block containing meal-food data into structured NutritionEntry.
 *
 * @param codeBlockText The raw text inside the code block
 * @param frontmatter Optional frontmatter to resolve *N multipliers
 * @param foodDb Optional food database to look up nutrition data by food name
 * @returns Parsed nutrition entry with meals and day totals
 */
export function parseMealFoodCodeBlock(codeBlockText: string, foodDb?: FoodDatabase | null | undefined): NurturerBlock {
  const lines = codeBlockText.split('\n');
  const meals: MealBlock[] = [];
  let currentMeal: MealBlock | null = null;
  let currentItems: FoodItem[] = [];
  let entryId: string | null = null;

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
        currentMeal.nutritionSum = aggregateMealTotals(currentItems);

        meals.push(currentMeal);
        currentItems = [];
      }
      currentMeal = {
        header: extractMealName(trimmed),
        items: [],
        nutritionSum: { ...NUTRITION_DATA_ZERO },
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
          nutritionSum: { ...NUTRITION_DATA_ZERO },
        };
      }

      const { name, grams, multiplier } = parseItemLine(trimmed);

      if (!name) continue;

      // Determine effective grams from grams/multiplier, resolved against food database
      // Fallback chain: food's portion → food's per_serving → hardcoded 100g
      const resolveFoodServing = (): number => {
        if (foodDb) {
          const foodData = foodDb[name.toLowerCase()];
          console.log('++++ ' + name);
          console.log(foodData);
          if (foodData) {
            return (foodData.portion as number | undefined) ?? (foodData.per_serving as number | undefined) ?? 100;
          }
        }
        return 100;
      };

      let effectiveGrams: number;
      if (grams !== null && multiplier !== null) {
        effectiveGrams = grams * multiplier;
      } else if (grams !== null) {
        effectiveGrams = grams;
      } else if (multiplier !== null) {
        // Multiplier-only syntax (- Food: *N): use food's portion * N
        effectiveGrams = resolveFoodServing() * multiplier;
      } else {
        // Bare food item (- Food:): default to *1 using food's portion
        effectiveGrams = resolveFoodServing();
      }

      const baseNutrition: NutritionData = { ...NUTRITION_DATA_ZERO };

      // Try to look up nutrition from food database
      if (foodDb) {
        const lookupName = name.toLowerCase();
        const foodData = foodDb[lookupName];
        if (foodData) {
          for (const key of NUTRITION_ARRAY_ALL) {
            if (foodData[key] !== undefined) {
              (baseNutrition as any)[key] = foodData[key] as number;
            }
          }
        }
      }

      const foodItem: FoodItem = {
        name,
        nutrition: baseNutrition,
        per_serving: effectiveGrams,
        portion: effectiveGrams,
      };
      console.log('FoodItem: ');
      console.log(foodItem);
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
        (lastItem.nutrition as any)[key] = val;
      }
      continue;
    }

    // Other lines - skip
  }

  // Finalize last meal
  if (currentMeal && currentItems.length > 0) {
    currentMeal.items = currentItems;
    currentMeal.nutritionSum = aggregateMealTotals(currentItems);
    meals.push(currentMeal);
  }
  const id = meals.length > 0 ? meals[0].header : new Date().toISOString().split('T')[0];
  // Calculate day totals
  const nutritionTotal = calculateDayTotals(meals);

  return {
    id,
    meals,
    nutritionTotal,
  };
}

/**
 * Calculate day totals from all meal blocks.
 */
function calculateDayTotals(meals: MealBlock[]): NutritionData {
  console.log(meals);
  let nutritionTotal = { ...NUTRITION_DATA_ZERO };

  for (const ntr of NUTRITION_ARRAY_ALL) {
    nutritionTotal[ntr] = meals.reduce((sum, meal) => sum + meal.nutritionSum[ntr], 0);
  }

  return nutritionTotal;
}
