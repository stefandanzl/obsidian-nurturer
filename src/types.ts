export interface NutritionData {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  saturated_fat: number;
}

export interface FoodItem {
  name: string;
  nutrition: NutritionData;
  per_serving?: number;
  portion?: number;
}

export interface MealBlock {
  header: string;
  items: FoodItem[];
  nutritionSum: NutritionData;
}

export interface DayTotal {
  id: string;
  meals: MealBlock[];
  nutritionTotal: NutritionData;
}

export interface NutritionEntry {
  id: string;
  meals: MealBlock[];
  daily_totals: DayTotal;
}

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
  per_serving?: number;
  portion?: number;
  [key: string]: unknown;
}

/**
 * Lookup table of food items indexed by name (lowercased).
 */
export interface FoodDatabase {
  [key: string]: FoodFrontmatter;
}

export type Token = { from: number; to: number; cls: string; href?: string };
