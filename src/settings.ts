/**
 * Plugin settings — stored in Obsidian plugin data JSON.
 */
export interface NurturerSettings {
  /** Energy unit: 'kcal' or 'kJ' */
  energyUnit: 'kcal' | 'kJ';
  /** Daily calorie goal */
  goalCalories: number;
  /** Daily protein goal in grams */
  goalProtein: number;
  /** Daily fat goal in grams */
  goalFat: number;
  /** Daily carbs goal in grams */
  goalCarbs: number;
  /** Folder path where food notes are stored (relative to vault root) */
  foodNotesFolder: string;
}

/** Default settings values */
export const DEFAULT_SETTINGS: NurturerSettings = {
  energyUnit: 'kcal',
  goalCalories: 2000,
  goalProtein: 100,
  goalFat: 65,
  goalCarbs: 250,
  foodNotesFolder: '',
};

/** Convert kcal to kJ (1 kcal = 4.184 kJ) */
export function kcalToKJ(kcal: number): number {
  return kcal * 4.184;
}

/** Format energy value according to the selected unit */
export function formatEnergy(value: number, unit: 'kcal' | 'kJ'): string {
  if (unit === 'kJ') {
    return `${Math.round(kcalToKJ(value))} kJ`;
  }
  return `${Math.round(value)} kcal`;
}

/** Format grams value */
export function formatGrams(grams: number): string {
  return `${Math.round(grams)}g`;
}

/** Format a value vs goal string like "Total / Goal" */
export function formatVsGoal(total: number, goal: number, formatter: (v: number) => string): string {
  return `${formatter(total)} / ${formatter(goal)}`;
}