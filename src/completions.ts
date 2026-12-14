import { App, Editor, EditorPosition, EditorSuggest, TFile } from 'obsidian';
import { isInsideNurturerBlock } from './utils';
import { SUGGEST_TRIGGER_RE } from './const';

/**
 * Editor suggest for nurturer codeblocks.
 * Provides dropdown completions for food file names after "- " at line start.
 */
export class NurturerEditorSuggest extends EditorSuggest<string> {
  private lastEditor: Editor | null = null;
  private pluginApp: App;
  private foodNotesFolder: string | undefined;

  constructor(app: App, foodNotesFolder?: string) {
    super(app);
    this.pluginApp = app;
    this.foodNotesFolder = foodNotesFolder;
  }

  onTrigger(
    cursor: EditorPosition,
    editor: Editor,
    file: TFile | null,
  ): { start: EditorPosition; end: EditorPosition; query: string } | null {
    this.lastEditor = editor;

    if (!isInsideNurturerBlock(editor, cursor.line + 1)) return null;
    const line = editor.getLine(cursor.line);
    const textBeforeCursor = line.slice(0, cursor.ch);

    // Trigger on "- Food Name" at line start
    const match = textBeforeCursor.match(SUGGEST_TRIGGER_RE);
    if (!match) return null;

    return {
      start: { line: cursor.line, ch: 2 }, // after "- "
      end: cursor,
      query: match[1],
    };
  }

  getSuggestions(context: { query: string }): string[] {
    const query = context.query.toLowerCase();

    // Collect food note files only from the configured food notes folder
    const foodFiles: string[] = [];
    for (const file of this.pluginApp.vault.getMarkdownFiles()) {
      // Skip files outside the configured food folder
      if (this.foodNotesFolder && !file.path.startsWith(this.foodNotesFolder + '/')) {
        continue;
      }
      const name = file.basename;
      if (name.toLowerCase().includes(query)) {
        foodFiles.push(name);
      }
    }

    return foodFiles.sort();
  }

  renderSuggestion(value: string, el: HTMLElement): void {
    el.createDiv({ text: value });
  }

  selectSuggestion(value: string, evt: MouseEvent | KeyboardEvent): void {
    const editor = this.lastEditor;
    if (!editor) return;

    const context = this.context;
    if (!context) return;

    const newValue = `${value}: `;

    // Replace text from "- " to cursor with the selected food name
    editor.replaceRange(newValue, context.start, context.end);

    const endCursor = {
      line: context.start.line,
      ch: context.start.ch + newValue.length,
    };
    editor.setCursor(endCursor);
  }
}
