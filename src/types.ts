import { NUTRITION_DATA_ZERO } from './const';

export type NutritionData = typeof NUTRITION_DATA_ZERO;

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

export interface NurturerBlock {
  id: string;
  meals: MealBlock[];
  nutritionTotal: NutritionData;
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
  sugars?: number;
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

export type EnergyUnit = 'kcal' | 'kJ';
export type Unit = 'mass' | 'energy';
