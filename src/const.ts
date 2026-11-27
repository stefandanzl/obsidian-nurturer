/**
 * Central registry of all food frontmatter keys used by the plugin.
 * Keep this file as the single source of truth for nutrition/food metadata.
 */
export const FRONTMATTER_KEYS = {
  CALORIES: 'calories',
  FAT: 'fat',
  CARBS: 'carbs',
  PROTEIN: 'protein',
  SUGARS: 'sugars',
  FIBER: 'fiber',
  SALT: 'salt',
  SERVING_SIZE: 'serving_size',
  DEFAULT_SERVING_SIZE: 'default_serving_size',
  PACKAGE_SIZE: 'package_size',
  SOURCE: 'source',
  OFF_CODE: 'off_code',
  BRAND: 'brand',
  NUTRITION_GRADE: 'nutrition_grade',
  NOVA_GROUP: 'nova_group',
  DATA_QUALITY: 'data_quality',
  CREATED: 'created',
} as const;

export type FoodFrontmatterKey = keyof typeof FRONTMATTER_KEYS;
export const FOOD_FRONTMATTER_KEYS = Object.values(FRONTMATTER_KEYS) as string[];