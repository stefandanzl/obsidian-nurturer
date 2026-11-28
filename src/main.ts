import { App, Keymap, Plugin, Notice, Setting, SettingTab, PluginSettingTab, Editor, EditorSuggest, TFile } from 'obsidian';
import { RangeSetBuilder } from '@codemirror/state';
import { Decoration, DecorationSet, EditorView, ViewPlugin, ViewUpdate } from '@codemirror/view';
import { parseMealFoodCodeBlock, FoodDatabase } from './parser';
import { NurturerEditorSuggest } from './completions';
import {
  NurturerSettings,
  DEFAULT_SETTINGS,
  formatEnergy,
  formatGrams,
  formatVsGoal,
} from './settings';

type Token = { from: number; to: number; cls: string; href?: string };

// Shared by editor (CM6 decorations) and rendered view (DOM spans).
// Offsets are relative to the line, sorted ascending.
function tokenize(
  line: string,
  foodNotesFolder?: string,
  existingFoodFiles?: Set<string>,
): Token[] {
  if (/^\s*#/.test(line)) return [{ from: 0, to: line.length, cls: 'nur-comment' }];

  const tokens: Token[] = [];
  const c = line.indexOf('//');
  const code = c < 0 ? line : line.slice(0, c);
  const food = code.match(/^(-\s*)([^:]+):/);

  if (food) {
    const from = food[1].length;
    const name = food[2];
    const target = foodNotesFolder ? `${foodNotesFolder}/${name.trim()}.md` : `${name.trim()}.md`;
    const exists = existingFoodFiles ? existingFoodFiles.has(target) : false;
    tokens.push({ from, to: from + name.length, cls: exists ? 'nur-food' : 'nur-food-missing', href: target });
  } else {
    for (const m of code.matchAll(/^meal:|@\d{2}:\d{2}/g)) {
      tokens.push({ from: m.index!, to: m.index! + m[0].length, cls: m[0] === 'meal:' ? 'nur-keyword' : 'nur-time' });
    }
  }

  if (c >= 0) tokens.push({ from: c, to: line.length, cls: 'nur-comment' });
  return tokens;
}

function decorate(
  view: EditorView,
  foodNotesFolder: string | undefined,
  existingFoodFiles: Set<string>,
): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  let fence: string | null = null;
  let ours = false;

  for (let n = 1; n <= view.state.doc.lines; n++) {
    const line = view.state.doc.line(n);
    const m = line.text.match(/^\s*(`{3,}|~{3,})\s*(.*)$/);

    if (fence === null) {
      if (m) {
        fence = m[1];
        ours = m[2].trim() === 'nurturer';
      }
    } else if (m && m[1].startsWith(fence) && m[2] === '') {
      fence = null;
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

/**
 * Check if a given line number is inside a nurturer fenced code block.
 */
function isInsideNurturerBlock(editor: Editor, line: number): boolean {
  let inBlock = false;
  let fenceChar = '';
  let fenceLen = 0;
  for (let i = 1; i <= line; i++) {
    const text = editor.getLine(i - 1);
    const fenceMatch = text.match(/^\s*(`{3,}|~{3,})\s*(.*)$/);
    if (fenceMatch) {
      const fence = fenceMatch[1];
      const lang = fenceMatch[2].trim();
      if (!inBlock && lang === 'nurturer') {
        inBlock = true;
        fenceChar = fence[0];
        fenceLen = fence.length;
      } else if (
        inBlock &&
        lang === '' &&
        fence[0] === fenceChar &&
        fence.length >= fenceLen
      ) {
        inBlock = false;
      }
    }
  }
  return inBlock;
}

export default class NurturerPlugin extends Plugin {
  settings: NurturerSettings = DEFAULT_SETTINGS;
  private foodDb: FoodDatabase = {};
  private existingFoodFiles: Set<string> = new Set();

  async onload() {
    console.log('NurturerPlugin loaded');

    // Load settings
    await this.loadSettings();

    // const init = () => { /* your code */ };
    if (this.app.workspace.layoutReady) this.reloadFoodDb();
    else this.app.workspace.onLayoutReady(() => this.reloadFoodDb());
    // Load food database from configured folder using Obsidian metadata cache
    //await this.reloadFoodDb();

    // Register settings tab
    this.addSettingTab(new NurturerSettingTab(this.app, this));

    // Register hover link source for food names (enables [[Food]] hover popovers)
    this.registerHoverLinkSource('nurturer', {
      display: 'Food',
      defaultMod: false,
    });

    // Register editor suggest for food files after "- " at line start
    this.registerEditorSuggest(new NurturerEditorSuggest(this.app, this.settings.foodNotesFolder));

    // Reading view only: in Live Preview the block stays editable text
    this.registerMarkdownPostProcessor((element) => {
      for (const code of Array.from(element.querySelectorAll('code.language-nurturer'))) {
        const pre = code.parentElement!;
        const source = (code.textContent ?? '').replace(/\n$/, '');
        pre.empty();
        pre.className = 'nurturer'; // drops the language class

        const sourcePath = this.app.workspace.getActiveFile()?.path ?? '';

        for (const line of source.split('\n')) {
          let pos = 0;
          for (const t of tokenize(line, this.settings.foodNotesFolder, this.existingFoodFiles)) {
            pre.appendText(line.slice(pos, t.from));
            const text = line.slice(t.from, t.to);
            if (t.cls === 'nur-food') {
              const file = this.app.vault.getFileByPath(t.href);
              if (file) {
                const a = pre.createEl('a', { cls: 'internal-link', text, href: file.path });
                a.addEventListener('click', (evt) => {
                  evt.preventDefault();
                  evt.stopPropagation();
                  this.app.workspace.openLinkText(file.path, sourcePath, Keymap.isModEvent(evt));
                });
              } else {
                pre.createSpan({ cls: t.cls, text });
              }
            } else {
              pre.createSpan({ cls: t.cls, text });
            }
            pos = t.to;
          }
          pre.appendText(line.slice(pos) + '\n');
        }
      }
    });

    this.registerMarkdownCodeBlockProcessor('macros-min', (source, el, ctx) => {
      const frontmatter = (ctx as any).file?.frontmatter ?? undefined;
      const result = parseMealFoodCodeBlock(source, frontmatter, this.foodDb);

      const totals = result.daily_totals;

      const missingCalories = Math.max(0, this.settings.goalCalories - totals.total_calories);
      const missingProtein = Math.max(0, this.settings.goalProtein - totals.total_protein);
      const missingFat = Math.max(0, this.settings.goalFat - totals.total_fat);
      const missingCarbs = Math.max(0, this.settings.goalCarbs - totals.total_carbs);

      const missingStr = `${formatEnergy(missingCalories, this.settings.energyUnit)} / ${formatGrams(missingProtein)} / ${formatGrams(missingFat)} / ${formatGrams(missingCarbs)}`;

      const widget = el.createDiv({ cls: 'nurturer-day-totals nurturer-minimal' });

      widget.createDiv({ text: `Total: ${formatVsGoal(totals.total_calories, this.settings.goalCalories, (v) => formatEnergy(v, this.settings.energyUnit))}` });
      widget.createDiv({ text: `Protein: ${formatVsGoal(totals.total_protein, this.settings.goalProtein, formatGrams)}` });
      widget.createDiv({ text: `Fat: ${formatVsGoal(totals.total_fat, this.settings.goalFat, formatGrams)}` });
      widget.createDiv({ text: `Carbs: ${formatVsGoal(totals.total_carbs, this.settings.goalCarbs, formatGrams)}` });
      widget.createDiv({ text: `Missing: ${missingStr}` });

      console.log('Parsed nutrition data (minimal):', result);
    });

    // Editor-time syntax highlighting via CodeMirror 6 decorations
    const foodNotesFolder = this.settings.foodNotesFolder;
    const existingFoodFiles = this.existingFoodFiles;
    this.registerEditorExtension(
      ViewPlugin.fromClass(
        class {
          decorations: DecorationSet;
          constructor(view: EditorView) {
            this.decorations = decorate(view, foodNotesFolder, existingFoodFiles);
          }
          update(u: ViewUpdate) {
            if (u.docChanged) {
              this.decorations = decorate(u.view, foodNotesFolder, existingFoodFiles);
            }
          }
        },
        {
          decorations: (v) => v.decorations,
          eventHandlers: {
            // Ctrl/Cmd+click follows the food link; a plain click still places the cursor
            mousedown: (evt: MouseEvent) => {
              const el = (evt.target as HTMLElement).closest('[data-nur-href]');
              if (!el || !Keymap.isModEvent(evt)) return false;
              evt.preventDefault();
              const href = el.getAttribute('data-nur-href');
              if (href) {
                const sourcePath = this.app.workspace.getActiveFile()?.path ?? '';
                this.app.workspace.openLinkText(href, sourcePath, Keymap.isModEvent(evt));
              }
              return true;
            },
            // Hover preview for food links
            mouseover: (evt: MouseEvent) => {
              const el = (evt.target as HTMLElement).closest('[data-nur-href]');
              if (!el) return;
              const href = el.getAttribute('data-nur-href');
              if (!href) return;
              const file = this.app.vault.getFileByPath(href);
              if (file) {
                new Notice(
                  `Opening: ${href}\n` +
                  `Use Ctrl/Cmd+click to open the food note.`,
                  2000,
                );
              }
            },
          },
        },
      )
    );

    this.addCommand({
      id: 'toggle-line-comment',
      name: 'Toggle line comment',
      editorCheckCallback: (checking: boolean, editor: Editor, view: any) => {
        // Only available inside nurturer code blocks
        const cursor = editor.getCursor();
        if (!isInsideNurturerBlock(editor, cursor.line + 1)) return false;

        if (checking) {
         // return editor.somethingSelected();
           return isInsideNurturerBlock(editor, cursor.line + 1);
        }
        const selections = editor.listSelections();
        const ranges = selections.map((s) => ({ anchor: s.anchor, head: s.head }));

        ranges.forEach((range) => {
          const from = range.anchor.line;
          const to = range.head.line;
          const startLine = Math.min(from, to);
          const endLine = Math.max(from, to);

          // Use the first line to determine the direction
          const firstLine = editor.getLine(startLine);
          const shouldComment = !firstLine.trimStart().startsWith('#');

          for (let i = startLine; i <= endLine; i++) {
            if (!isInsideNurturerBlock(editor, i + 1)) continue;
            const line = editor.getLine(i);
            const trimmed = line.trimStart();
            const indent = line.slice(0, line.indexOf(trimmed));

            if (shouldComment) {
              // Add # at start if not already there
              if (!trimmed.startsWith('#')) {
                editor.replaceRange(
                  '# ' + line,
                  { line: i, ch: 0 },
                  { line: i, ch: line.length },
                );
              }
            } else {
              // Remove # at start if present
              if (trimmed.startsWith('#')) {
                const afterHash = trimmed.replace(/^#\s*/, '');
                editor.replaceRange(
                  indent + afterHash,
                  { line: i, ch: 0 },
                  { line: i, ch: line.length },
                );
              }
            }
          }
        });
      },
    });
  }

  async onunload() {
    console.log('NurturerPlugin unloaded');
  }

  async reloadFoodDb() {
    const folder = this.settings.foodNotesFolder?.trim();
      this.foodDb = {};
    if (!folder) {
      return;
    }

    this.existingFoodFiles.clear();

    const folderObj = this.app.vault.getFolderByPath(folder);
    if (!folderObj) {
      console.log('Nurturer: Folder not found:', folder);
      console.log('Nurturer: Original setting:', this.settings.foodNotesFolder );
      return;
    }

    for (const file of folderObj.children) {
      if (!(file instanceof TFile)) continue;
      if (file.extension !== 'md') continue;

      this.existingFoodFiles.add(file.path);

      // Use Obsidian metadata cache instead of raw YAML parsing
      const cache = this.app.metadataCache.getFileCache(file);
      if (!cache || !cache.frontmatter) continue;

      const fm: Record<string, unknown> = cache.frontmatter;
      const name = ((fm.name as string | undefined) || file.basename || '').toLowerCase();
      if (!name) continue;

      const nutrition: Record<string, unknown> = {};
      for (const key of ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'saturated_fat', 'serving_size']) {
        if (fm[key] !== undefined && fm[key] !== '') {
          const num = parseFloat(String(fm[key]));
          if (!isNaN(num)) {
            nutrition[key] = num;
          }
        }
      }

      if (Object.keys(nutrition).length > 0) {
        this.foodDb[name] = nutrition;
      }
    }

    console.log('Nurturer: Loaded food database with', Object.keys(this.foodDb).length, 'entries');
  }

  async loadSettings() {
    const saved = await this.loadData();
    this.settings = { ...DEFAULT_SETTINGS, ...(saved as Partial<NurturerSettings> | undefined) };
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}

class NurturerSettingTab extends PluginSettingTab {
  private plugin: NurturerPlugin;

  constructor(app: App, plugin: NurturerPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl('h2', { text: 'Nurturer Settings' });

    // Energy unit toggle
    new Setting(containerEl)
      .setName('Energy Unit')
      .setDesc('Toggle between kcal and kJ for energy display.')
      .addDropdown((dropdown) =>
        dropdown
          .addOption('kcal', 'kcal')
          .addOption('kJ', 'kJ')
          .setValue(this.plugin.settings.energyUnit)
          .onChange(async (value) => {
            this.plugin.settings.energyUnit = value as 'kcal' | 'kJ';
            await this.plugin.saveSettings();
          }),
      );

    containerEl.createEl('h3', { text: 'Daily Goals' });

    // Calorie goal
    new Setting(containerEl)
      .setName('Daily Calorie Goal')
      .setDesc('Target calories per day.')
      .addText((text) =>
        text
          .setPlaceholder('2000')
          .setValue(String(this.plugin.settings.goalCalories))
          .onChange(async (value) => {
            const parsed = parseInt(value, 10);
            if (!isNaN(parsed)) {
              this.plugin.settings.goalCalories = parsed;
              await this.plugin.saveSettings();
            }
          }),
      );

    // Protein goal
    new Setting(containerEl)
      .setName('Daily Protein Goal')
      .setDesc('Target protein in grams per day.')
      .addText((text) =>
        text
          .setPlaceholder('100')
          .setValue(String(this.plugin.settings.goalProtein))
          .onChange(async (value) => {
            const parsed = parseInt(value, 10);
            if (!isNaN(parsed)) {
              this.plugin.settings.goalProtein = parsed;
              await this.plugin.saveSettings();
            }
          }),
      );

    // Fat goal
    new Setting(containerEl)
      .setName('Daily Fat Goal')
      .setDesc('Target fat in grams per day.')
      .addText((text) =>
        text
          .setPlaceholder('65')
          .setValue(String(this.plugin.settings.goalFat))
          .onChange(async (value) => {
            const parsed = parseInt(value, 10);
            if (!isNaN(parsed)) {
              this.plugin.settings.goalFat = parsed;
              await this.plugin.saveSettings();
            }
          }),
      );

    // Carbs goal
    new Setting(containerEl)
      .setName('Daily Carbs Goal')
      .setDesc('Target carbs in grams per day.')
      .addText((text) =>
        text
          .setPlaceholder('250')
          .setValue(String(this.plugin.settings.goalCarbs))
          .onChange(async (value) => {
            const parsed = parseInt(value, 10);
            if (!isNaN(parsed)) {
              this.plugin.settings.goalCarbs = parsed;
              await this.plugin.saveSettings();
            }
          }),
      );

    containerEl.createEl('h3', { text: 'Food Notes Folder' });

    // Food notes folder path
    new Setting(containerEl)
      .setName('Food Notes Folder')
      .setDesc('Folder path where food notes are stored (e.g. "Food/Entries"). Relative to vault root.')
      .addText((text) =>
        text
          .setPlaceholder('Food/Entries')
          .setValue(this.plugin.settings.foodNotesFolder)
          .onChange(async (value) => {
            this.plugin.settings.foodNotesFolder = value.trim();
            await this.plugin.saveSettings();
            await this.plugin.reloadFoodDb();
          }),
      );
  }
}
