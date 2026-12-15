import { RangeSetBuilder } from '@codemirror/state';
import { Decoration, DecorationSet, EditorView, WidgetType } from '@codemirror/view';
import { parseMealFoodCodeBlock } from './parser';
import { Token } from './types';
import { formatCalories, formatComponent, formatGrams, formatMissing } from './utils';
import NurturerPlugin from './main';
import { CODE_BLOCK_NAMES, CODE_BLOCK_RE, COMMENT_LINE_RE, FOOD_ENTRY_RE, MEAL_LINE_RE } from './const';
import { TFile } from 'obsidian';

/**
 * Renders day totals after the codeblock.
 * Uses the parsed day total structure from the types module.
 *
 * Each component is shown as "TOTAL / GOAL (PERCENTAGE %)" with a color
 * gradient from red (too low) through orange/yellow to green (~100%) and
 * blue (above 100%).
 */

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

/**
 * CM6 block widget rendered directly below a nurturer codeblock in the editor.
 * Shows the day totals (TOTAL / GOAL (PERCENT%)) with gradient colors.
 */
class TotalsWidget extends WidgetType {
  constructor(
    private plugin: NurturerPlugin,
    private startLine: number, // 1-indexed line of opening fence
    private endLine: number, // 1-indexed line of closing fence
  ) {
    super();
  }

  toDOM(view: EditorView): HTMLElement {
    const doc = view.state.doc;
    const lines: string[] = [];
    for (let i = this.startLine; i <= this.endLine; i++) {
      if (i >= 1 && i <= doc.lines) {
        lines.push(doc.line(i).text);
      }
    }
    // Strip fence lines (first and last) to get just the codeblock content
    const content = lines.slice(1, -1).join('\n');

    const file = this.plugin.app.workspace.getActiveFile();

    if (!(file instanceof TFile)) {
      throw new Error(`no instance of file`);
    }
    const frontmatter = this.plugin.app.metadataCache.getFileCache(file)?.frontmatter;

    const result = parseMealFoodCodeBlock(content, frontmatter, this.plugin.foodDb);
    const totals = result.daily_totals;

    const el = document.createElement('div');
    el.className = 'nurturer-day-totals';
    renderDayTotals(
      totals.nutritionTotal.calories,
      totals.nutritionTotal.protein,
      totals.nutritionTotal.fat,
      totals.nutritionTotal.carbs,
      this.plugin.settings.goalCalories,
      this.plugin.settings.goalProtein,
      this.plugin.settings.goalFat,
      this.plugin.settings.goalCarbs,
      el,
    );
    return el;
  }

  estimateHeight(): number {
    return 60;
  }

  eq(other: WidgetType): boolean {
    return false;
  }

  updateDOM(dom: HTMLElement, view: EditorView, from: this): boolean {
    return false;
  }
}

// Shared by editor (CM6 decorations) and rendered view (DOM spans).
// Offsets are relative to the line, sorted ascending.
function tokenize(line: string, foodNotesFolder?: string, existingFoodFiles?: Set<string>): Token[] {
  if (COMMENT_LINE_RE.test(line)) return [{ from: 0, to: line.length, cls: 'nur-comment' }];

  const tokens: Token[] = [];
  const c = line.indexOf('//');
  const code = c < 0 ? line : line.slice(0, c);
  const food = code.match(FOOD_ENTRY_RE);

  if (food) {
    const from = food[1].length;
    const name = food[2];
    const target = foodNotesFolder ? `${foodNotesFolder}/${name.trim()}.md` : `${name.trim()}.md`;
    const exists = existingFoodFiles ? existingFoodFiles.has(target) : false;
    tokens.push({
      from,
      to: from + name.length,
      cls: exists ? 'nur-food' : 'nur-food-missing',
      href: target,
    });
  } else {
    for (const m of code.matchAll(MEAL_LINE_RE)) {
      tokens.push({
        from: m.index!,
        to: m.index! + m[0].length,
        cls: m[0] === 'meal:' ? 'nur-keyword' : 'nur-time',
      });
    }
  }

  if (c >= 0) tokens.push({ from: c, to: line.length, cls: 'nur-comment' });
  return tokens;
}

export function decorate(
  view: EditorView,
  foodNotesFolder: string | undefined,
  existingFoodFiles: Set<string>,
  plugin: NurturerPlugin,
): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  let fence: string | null = null;
  let ours = false;
  let blockStartLine = 0;

  for (let n = 1; n <= view.state.doc.lines; n++) {
    const line = view.state.doc.line(n);
    const m = line.text.match(CODE_BLOCK_RE);

    if (fence === null) {
      if (m) {
        fence = m[1];
        ours = CODE_BLOCK_NAMES.contains(m[2].trim());
        blockStartLine = n;
      }
    } else if (m && m[1].startsWith(fence) && m[2] === '') {
      fence = null;
      if (ours) {
        // Tokenize the closing fence line too
        for (const t of tokenize(line.text, foodNotesFolder, existingFoodFiles)) {
          builder.add(
            line.from + t.from,
            line.from + t.to,
            Decoration.mark({
              class: t.cls,
              attributes: t.href ? { 'data-nur-href': t.href } : undefined,
            }),
          );
        }
        // Add totals widget directly after the closing fence
        const endPos = line.to;
        builder.add(
          endPos,
          endPos,
          Decoration.widget({
            widget: new TotalsWidget(plugin, blockStartLine, n),
          }),
        );
      }
      ours = false;
    } else if (ours) {
      for (const t of tokenize(line.text, foodNotesFolder, existingFoodFiles)) {
        builder.add(
          line.from + t.from,
          line.from + t.to,
          Decoration.mark({
            class: t.cls,
            attributes: t.href ? { 'data-nur-href': t.href } : undefined,
          }),
        );
      }
    }
  }

  return builder.finish();
}
