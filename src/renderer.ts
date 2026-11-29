/**
 * Renders day totals after the codeblock.
 * Uses the parsed day total structure from the types module.
 *
 * Each component is shown as "TOTAL / GOAL (PERCENTAGE %)" with a color
 * gradient from red (too low) through orange/yellow to green (~100%) and
 * blue (above 100%).
 */

function formatCalories(calories: number): string {
  return `${Math.round(calories)} kcal`;
}

function formatGrams(grams: number): string {
  return `${Math.round(grams)}g`;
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
function percentToColor(pct: number): string {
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
function hslInterpolate(h1: number, s1: number, l1: number, h2: number, s2: number, l2: number, t: number): string {
  const h = h1 + (h2 - h1) * t;
  const s = s1 + (s2 - s1) * t;
  const l = l1 + (l2 - l1) * t;
  return `hsl(${h}, ${s}%, ${l}%)`;
}

/**
 * Format a component line as "TOTAL / GOAL" with a color applied.
 */
function formatComponent(total: number, goal: number, formatter: (v: number) => string): { html: string; pct: number } {
  const pct = goal > 0 ? (total / goal) * 100 : 0;
  const color = percentToColor(pct);
  const html = `<span class="nurturer-total-value" style="color: ${color}">${formatter(total)} / ${formatter(goal)}</span>`;
  return { html, pct };
}

/**
 * Format the missing/over line for a component.
 */
function formatMissing(total: number, goal: number, unit: string): string {
  const diff = total - goal;
  if (diff > 0) {
    return `${Math.round(diff)} ${unit} over`;
  } else if (diff < 0) {
    return `${Math.round(-diff)} ${unit} missing`;
  }
  return `0 ${unit}`;
}

/**
 * Renders day totals after the codeblock.
 * Creates a simple HTML element with the totals.
 *
 * @param calories Total calories
 * @param protein Total protein in grams
 * @param fat Total fat in grams
 * @param carbs Total carbs in grams
 * @param goalCalories Daily calorie goal
 * @param goalProtein Daily protein goal in grams
 * @param goalFat Daily fat goal in grams
 * @param goalCarbs Daily carbs goal in grams
 * @param container DOM element to render into
 */
export function renderDayTotals(
  calories: number,
  protein: number,
  fat: number,
  carbs: number,
  goalCalories: number,
  goalProtein: number,
  goalFat: number,
  goalCarbs: number,
  container: HTMLElement,
): void {
  const cal = formatComponent(calories, goalCalories, formatCalories);
  const pro = formatComponent(protein, goalProtein, formatGrams);
  const fa = formatComponent(fat, goalFat, formatGrams);
  const ca = formatComponent(carbs, goalCarbs, formatGrams);

  const calMissing = formatMissing(calories, goalCalories, 'kcal');
  const proMissing = formatMissing(protein, goalProtein, 'g');
  const fatMissing = formatMissing(fat, goalFat, 'g');
  const carbsMissing = formatMissing(carbs, goalCarbs, 'g');

  container.innerHTML = `
    <table class="nurturer-day-totals-table">
      <tr class="nurturer-day-totals-row">
        <td class="nurturer-day-totals-label">Calories:</td>
        <td class="nurturer-total-value">${cal.html}</td>
        <td class="nurturer-total-value">${Math.round(cal.pct)}%</td>
        <td class="nurturer-total-value">${calMissing}</td>
      </tr>
      <tr class="nurturer-day-totals-row">
        <td class="nurturer-day-totals-label">Protein:</td>
        <td class="nurturer-total-value">${pro.html}</td>
        <td class="nurturer-total-value">${Math.round(pro.pct)}%</td>
        <td class="nurturer-total-value">${proMissing}</td>
      </tr>
      <tr class="nurturer-day-totals-row">
        <td class="nurturer-day-totals-label">Fat:</td>
        <td class="nurturer-total-value">${fa.html}</td>
        <td class="nurturer-total-value">${Math.round(fa.pct)}%</td>
        <td class="nurturer-total-value">${fatMissing}</td>
      </tr>
      <tr class="nurturer-day-totals-row">
        <td class="nurturer-day-totals-label">Carbs:</td>
        <td class="nurturer-total-value">${ca.html}</td>
        <td class="nurturer-total-value">${Math.round(ca.pct)}%</td>
        <td class="nurturer-total-value">${carbsMissing}</td>
      </tr>
    </table>
  `;
}
