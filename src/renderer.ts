/**
 * Renders day totals after the codeblock.
 * Uses the parsed day total structure from the types module.
 */
function formatCalories(calories: number): string {
  return `${Math.round(calories)} kcal`;
}

function formatGrams(grams: number): string {
  return `${Math.round(grams)}g`;
}

/**
 * Renders day totals after the codeblock.
 * Creates a simple HTML element with the totals.
 * @param calories Total calories
 * @param protein Total protein in grams
 * @param fat Total fat in grams
 * @param carbs Total carbs in grams
 * @param container DOM element to render into
 */
export function renderDayTotals(calories: number, protein: number, fat: number, carbs: number, container: HTMLElement): void {
  container.innerHTML = `
    <div class="nurturer-day-totals">
      <div class="nurturer-day-totals-row">
        <span class="nurturer-day-totals-label">Total:</span>
        <span class="nurturer-day-totals-calories">${formatCalories(calories)}</span>
      </div>
      <div class="nurturer-day-totals-row">
        <span class="nurturer-day-totals-label">Protein:</span>
        <span class="nurturer-day-totals-macro">${formatGrams(protein)}g</span>
      </div>
      <div class="nurturer-day-totals-row">
        <span class="nurturer-day-totals-label">Fat:</span>
        <span class="nurturer-day-totals-macro">${formatGrams(fat)}g</span>
      </div>
      <div class="nurturer-day-totals-row">
        <span class="nurturer-day-totals-label">Carbs:</span>
        <span class="nurturer-day-totals-macro">${formatGrams(carbs)}g</span>
      </div>
    </div>
  `;
}