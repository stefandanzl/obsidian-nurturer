import { App, Editor, EditorPosition, EditorSuggest, TFile } from 'obsidian';

/**
 * Editor suggest for nurturer codeblocks.
 * Provides dropdown completions for meal names, portion sizes, and time.
 */
export class NurturerEditorSuggest extends EditorSuggest<string> {
  private static readonly MEAL_NAMES = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
  private static readonly PORTION_SIZES = ['50g', '100g', '150g', '200g', '250g', '300g'];
  private static readonly MULTIPLIERS = ['*2', '*3', '*1.5', '*0.5'];

  private lastEditor: Editor | null = null;

  onTrigger(cursor: EditorPosition, editor: Editor, file: TFile | null): { start: EditorPosition; end: EditorPosition; query: string } | null {
    this.lastEditor = editor;
    const line = editor.getLine(cursor.line);
    const textBeforeCursor = line.slice(0, cursor.ch);

    // Trigger on - Food Name: (portion or multiplier)
    const portionMatch = textBeforeCursor.match(/: (?:(\d+(?:\.\d+)?g|\*\d+(?:\.\d+)?))?$/);
    if (portionMatch) {
      return {
        start: { line: cursor.line, ch: cursor.ch - portionMatch[0].length + (portionMatch[1] ? portionMatch[1].length : 0) },
        end: cursor,
        query: portionMatch[1] || '',
      };
    }

    // Trigger on meal: Name
    const mealMatch = textBeforeCursor.match(/meal: (\w*)$/);
    if (mealMatch) {
      return {
        start: { line: cursor.line, ch: cursor.ch - mealMatch[1].length },
        end: cursor,
        query: mealMatch[1],
      };
    }

    return null;
  }

  getSuggestions(context: { query: string }): string[] {
    const query = context.query.toLowerCase();

    // If query starts with *, it's a multiplier
    if (query.startsWith('*')) {
      return NurturerEditorSuggest.MULTIPLIERS.filter((m) => m.toLowerCase().includes(query));
    }

    // If query contains digits and g, it's a portion size
    if (/\d/.test(query) && query.endsWith('g')) {
      return NurturerEditorSuggest.PORTION_SIZES.filter((p) => p.toLowerCase().includes(query));
    }

    // Otherwise, meal names
    return NurturerEditorSuggest.MEAL_NAMES.filter((m) => m.toLowerCase().includes(query));
  }

  renderSuggestion(value: string, el: HTMLElement): void {
    el.createDiv({ text: value });
  }

  selectSuggestion(value: string, evt: MouseEvent | KeyboardEvent): void {
    const editor = this.lastEditor;
    if (!editor) return;

    const context = this.context;
    if (!context) return;

    // Replace the matched text with the selected value
    editor.replaceRange(value, context.start, context.end);
  }
}
