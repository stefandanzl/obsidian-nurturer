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
  serving_size: number;
  unit: string;
}

export interface MealBlock {
  header: string;
  items: FoodItem[];
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  saturated_fat: number;
}

export interface DayTotal {
  id: string;
  meals: MealBlock[];
  total_calories: number;
  total_protein: number;
  total_carbs: number;
  total_fat: number;
  total_fiber: number;
  total_sugar: number;
  total_saturated_fat: number;
}

export interface NutritionEntry {
  id: string;
  meals: MealBlock[];
  daily_totals: DayTotal;
}

export type Token = { from: number; to: number; cls: string; href?: string };
