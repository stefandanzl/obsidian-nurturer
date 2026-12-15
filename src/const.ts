import { Unit } from './types';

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
  SATURATED_FAT: 'saturated_fat',

  PER_SERVING: 'per_serving',
  PORTION: 'portion',
  PACKAGE_SIZE: 'package_size',
  SOURCE: 'source',
  OFF_CODE: 'off_code',
  BRAND: 'brand',
  NUTRITION_GRADE: 'nutrition_grade',
  NOVA_GROUP: 'nova_group',
  DATA_QUALITY: 'data_quality',
  CREATED: 'created',
} as const;

export const NUTRITION_DATA_ZERO = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
  sugars: 0,
  saturated_fat: 0,
};

export const NUTRITION_RENDER_TOTALS: { label: string; name: string; unit: Unit }[] = [
  { label: 'Calories', name: 'calories', unit: 'energy' },
  { label: 'Protein', name: 'protein', unit: 'mass' },
  { label: 'Fat', name: 'fat', unit: 'mass' },
  { label: 'Carbs', name: 'carbs', unit: 'mass' },
];

export const NUTRITION_ARRAY_CORE = ['calories', 'protein', 'fat', 'carbs'] as const;
export const NUTRITION_ARRAY_ALL = [...NUTRITION_ARRAY_CORE, 'sugars', 'fiber', 'salt', 'saturated_fat'] as const;
export const FRONTMATTER_ARRAY_ALL = [...NUTRITION_ARRAY_ALL, 'portion', 'per_serving'];

export type FoodFrontmatterKey = keyof typeof FRONTMATTER_KEYS;
export const FOOD_FRONTMATTER_VALUES = Object.values(FRONTMATTER_KEYS) as string[];
export const FOOD_FRONTMATTER_KEYS = Object.keys(FRONTMATTER_KEYS) as string[];

export const PER_SERVING_DEFAULT = 100;

export const CODE_BLOCK_NAMES = ['nurturer'];

// export const DATE_FORMAT = 'YYYY-MM-DD';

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
 *   - `- Food Name: *N` — multiplier using portion frontmatter
 *   - `- Food Name: Xg *N` — explicit grams × multiplier
 *   - `#` lines and blank/whitespace-only lines are skipped
 *   - Inline `//` comments preserved on meal and food lines
 */

export const MEAL_HEADER_RE = /^meal:\s*(.+?)(?:\s+@(\d{1,2}:\d{2}))?(?:\s*\/\/(.*))?$/i;
export const ITEM_RE = /^-\s+(.+?)(?:\s*:\s*(.*))?$/;
export const GRAMS_RE = /(\d+(?:\.\d+)?)\s*g/i;
export const MULTIPLIER_RE = /\*(\d+(?:\.\d+)?)\b/i;
export const NUTRITION_KEY_RE = /^\s*(calories|protein|carbs|fat|fiber|sugars|saturated_fat):\s*(.+)$/i;
export const BLANK_RE = /^\s*$/;
export const HASH_COMMENT_RE = /^\s*#/;
export const INLINE_COMMENT_RE = /\s*\/\/.*$/;
export const ID_RE = /^id:\s*(.+)$/i;

// renderer.ts
export const SUGGEST_TRIGGER_RE = /^-\s*([^\n]*)$/;
export const MEAL_LINE_RE = /^meal:|@\d{2}:\d{2}/g;
export const CODE_BLOCK_RE = /^\s*(`{3,}|~{3,})\s*(.*)$/;
export const COMMENT_LINE_RE = /^\s*#/;
export const FOOD_ENTRY_RE = /^(-\s*)([^:]+):/;

// parser.ts
export const SLASH_COMMENT_RE = /^\s*\/\/.*$/;

// utils.ts
//export const CODE_BLOCK_RE = /^\s*(`{3,}|~{3,})\s*(.*)$/
export const GRAMS_NUMBER_RE = /(\d+(\.\d+)?)/;
