import { Editor } from 'obsidian';
import { CODE_BLOCK_NAMES, CODE_BLOCK_RE, GRAMS_NUMBER_RE, PER_SERVING_DEFAULT } from './const';
import { Unit } from './types';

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

/** Format a value vs goal string like "Total / Goal" */
export function formatVsGoal(total: number, goal: number, formatter: (v: number) => string): string {
  return `${formatter(total)} / ${formatter(goal)}`;
}

export function formatCalories(calories: number): string {
  return `${Math.round(calories)} kcal`;
}

export function formatGrams(grams: number): string {
  return `${Math.round(grams)}g`;
}

/**
 * Parsing Utilities
 */
export function parseGrams(value: string): number {
  const str = typeof value === 'string' ? value : String(value ?? '');
  const match = str.match(GRAMS_NUMBER_RE);
  return match ? parseFloat(match[0]) : NaN;
}

export function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Map a percentage (0-150+) to a color along a gradient:
 *   red   → too low (< 25%)
 *   orange→ low (~50%)
 *   yellow→ mid (~75%)
 *   green → on target (~100%)
 *   blue  → above target (> 100%)
 *
 * Returns an HSL string suitable for CSS color.
 */
export function percentToColor(pct: number): string {
  // Clamp to 0-150 for gradient purposes
  const clamped = Math.max(0, Math.min(150, pct));

  if (clamped < 25) {
    // Red → Orange (0% red, 25% orange)
    const t = clamped / 25;
    return hslInterpolate(0, 100, 50, 30, 100, 50, t); // red to orange
  } else if (clamped < 50) {
    // Orange → Yellow
    const t = (clamped - 25) / 25;
    return hslInterpolate(30, 100, 50, 60, 100, 50, t);
  } else if (clamped < 75) {
    // Yellow → Green
    const t = (clamped - 50) / 25;
    return hslInterpolate(60, 100, 50, 120, 100, 50, t);
  } else if (clamped < 100) {
    // Green → slightly lighter green approaching target
    const t = (clamped - 75) / 25;
    return hslInterpolate(120, 100, 50, 100, 80, 50, t);
  } else {
    // Green → Blue (above 100%)
    const t = Math.min(1, (clamped - 100) / 50);
    return hslInterpolate(100, 80, 50, 220, 100, 50, t);
  }
}

/**
 * Interpolate between two HSL colors.
 */
export function hslInterpolate(
  h1: number,
  s1: number,
  l1: number,
  h2: number,
  s2: number,
  l2: number,
  t: number,
): string {
  const h = h1 + (h2 - h1) * t;
  const s = s1 + (s2 - s1) * t;
  const l = l1 + (l2 - l1) * t;
  return `hsl(${h}, ${s}%, ${l}%)`;
}

/**
 * Format a component line as "TOTAL / GOAL" with a color applied.
 *
 * @todo: add "kJ" too !
 */
export function formatComponent(
  total: number,
  goal: number,
  unit: Unit,
): { span: string; pct: number; percent: string } {
  const pct = goal > 0 ? Math.round((total / goal) * 100) : 0;
  const color = percentToColor(pct);
  let formatter = (v: number) => '';
  if (unit === 'mass') {
    formatter = formatGrams;
  } else if (unit === 'energy') {
    formatter = formatCalories;
  }

  const span = `<span class="nurturer-total-value" style="color: ${color}">${formatter(total)} / ${formatter(goal)}</span>`;
  const percent = `${pct}%`;
  return { span, pct, percent };
}

/**
 * Format the missing/over line for a component.
 */
export function formatMissing(total: number, goal: number, unit: string): string {
  const diff = total - goal;
  if (diff > 0) {
    return `${Math.round(diff)} ${unit} over`;
  } else if (diff < 0) {
    return `${Math.round(-diff)} ${unit} missing`;
  }
  return `0 ${unit}`;
}

/**
 * Check if a given line number is inside a nurturer fenced code block.
 */
export function isInsideNurturerBlock(editor: Editor, line: number): boolean {
  let inBlock = false;
  let fenceChar = '';
  let fenceLen = 0;
  for (let i = 1; i <= line; i++) {
    const text = editor.getLine(i - 1);
    const fenceMatch = text.match(CODE_BLOCK_RE);
    if (fenceMatch) {
      const fence = fenceMatch[1];
      const lang = fenceMatch[2].trim();
      if (!inBlock && CODE_BLOCK_NAMES.contains(lang)) {
        inBlock = true;
        fenceChar = fence[0];
        fenceLen = fence.length;
      } else if (inBlock && lang === '' && fence[0] === fenceChar && fence.length >= fenceLen) {
        inBlock = false;
      }
    }
  }
  return inBlock;
}
