import { App, Keymap, Plugin, Notice, Setting, SettingTab, PluginSettingTab, Editor, EditorSuggest, TFile } from 'obsidian';
import { parseMealFoodCodeBlock, FoodDatabase } from './parser';
import { NurturerEditorSuggest } from './completions';
import {
  NurturerSettings,
  DEFAULT_SETTINGS,
  formatEnergy,
  formatGrams,
  formatVsGoal,
} from './settings';

export default class NurturerPlugin extends Plugin {
  settings: NurturerSettings = DEFAULT_SETTINGS;
  private foodDb: FoodDatabase = {};

  async onload() {
    console.log('NurturerPlugin loaded');

    // Load settings
    await this.loadSettings();

    // Load food database from configured folder using Obsidian metadata cache
    await this.reloadFoodDb();

    // Register settings tab
    this.addSettingTab(new NurturerSettingTab(this.app, this));

    // Register hover link source for food names (enables [[Food]] hover popovers)
    this.registerHoverLinkSource('nurturer', {
      display: 'Food',
      defaultMod: false,
    });

    // Register editor suggest for nurturer codeblocks (dropdown completions)
    this.registerEditorSuggest(new NurturerEditorSuggest(this.app));

    // Register codeblock processor with "nurturer" id
    // Renders original source with syntax highlighting + widget below (codeblock stays visible in live preview)
    this.registerMarkdownCodeBlockProcessor('nurturer', (source, el, ctx) => {
      // Try to read frontmatter from the current file for *N resolution
      const frontmatter = (ctx as any).file?.frontmatter ?? undefined;

      const result = parseMealFoodCodeBlock(source, frontmatter, this.foodDb);

      // Show a notice with parsed result
      new Notice(
        `Parsed ${result.meals.length} meal(s) — Total: ${formatEnergy(
          result.daily_totals.total_calories,
          this.settings.energyUnit,
        )}`,
      );

      // Render the original codeblock source with span-based syntax highlighting (stays visible)
      const pre = el.createEl('pre', { cls: 'nurturer-codeblock' });

      // Split source into lines and render each with span-based highlighting
      const lines = source.split('\n');
      for (const line of lines) {
        this.renderLine(pre, line, ctx.sourcePath);
        pre.appendText('\n');
      }

      // Render day totals widget below codeblock
      const totals = result.daily_totals;
      const widget = el.createDiv({ cls: 'nurturer-day-totals' });

      const missingCalories = Math.max(0, this.settings.goalCalories - totals.total_calories);
      const missingProtein = Math.max(0, this.settings.goalProtein - totals.total_protein);
      const missingFat = Math.max(0, this.settings.goalFat - totals.total_fat);
      const missingCarbs = Math.max(0, this.settings.goalCarbs - totals.total_carbs);

      const missingStr = `${formatEnergy(missingCalories, this.settings.energyUnit)} / ${formatGrams(missingProtein)} / ${formatGrams(missingFat)} / ${formatGrams(missingCarbs)}`;

      widget.createDiv({ text: `Total: ${formatVsGoal(totals.total_calories, this.settings.goalCalories, (v) => formatEnergy(v, this.settings.energyUnit))}` });
      widget.createDiv({ text: `Protein: ${formatVsGoal(totals.total_protein, this.settings.goalProtein, formatGrams)}` });
      widget.createDiv({ text: `Fat: ${formatVsGoal(totals.total_fat, this.settings.goalFat, formatGrams)}` });
      widget.createDiv({ text: `Carbs: ${formatVsGoal(totals.total_carbs, this.settings.goalCarbs, formatGrams)}` });
      widget.createDiv({ text: `Missing: ${missingStr}` });

      console.log('Parsed nutrition data:', result);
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

    this.addCommand({
      id: 'toggle-line-comment',
      name: 'Toggle line comment',
      editorCheckCallback: (checking: boolean, editor: Editor, view: any) => {
        if (checking) {
          return editor.somethingSelected();
        }
        const selections = editor.listSelections();
        const ranges = selections.map((s) => ({ anchor: s.anchor, head: s.head }));

        ranges.forEach((range) => {
          const from = range.anchor.line;
          const to = range.head.line;
          const startLine = Math.min(from, to);
          const endLine = Math.max(from, to);

          let allCommented = true;
          for (let i = startLine; i <= endLine; i++) {
            const line = editor.getLine(i);
            if (line.trim() && !line.trimStart().startsWith('//')) {
              allCommented = false;
              break;
            }
          }

          if (allCommented) {
            for (let i = startLine; i <= endLine; i++) {
              const line = editor.getLine(i);
              const trimmed = line.trimStart();
              if (trimmed.startsWith('//')) {
                const indent = line.slice(0, line.indexOf(trimmed));
                editor.replaceRange(
                  indent + trimmed.replace(/^\/\/\s*/, ''),
                  { line: i, ch: 0 },
                  { line: i, ch: line.length }
                );
              }
            }
          } else {
            for (let i = startLine; i <= endLine; i++) {
              const line = editor.getLine(i);
              if (line.trim()) {
                editor.replaceRange('// ' + line, { line: i, ch: 0 }, { line: i, ch: line.length });
              }
            }
          }
        });
      },
    });
  }

  private renderLine(el: HTMLElement, line: string, sourcePath: string) {
    // full-line comment
    if (/^\s*#/.test(line)) {
      el.createSpan({ cls: 'nurturer-syntax-comment', text: line });
      return;
    }

    // split off trailing // comment
    const i = line.indexOf('//');
    const code = i < 0 ? line : line.slice(0, i);
    const comment = i < 0 ? '' : line.slice(i);

    // "- Food name: amount"
    const food = code.match(/^(-\s*)([^:]+)(:.*)$/);
    if (food) {
      const [, dash, name, rest] = food;
      el.appendText(dash);
      this.addLink(el, name.trim(), sourcePath);
      el.appendText(rest);
    } else {
      // capturing group => matched tokens end up at odd indices
      code.split(/(^meal:|@\d{2}:\d{2})/).forEach((part, idx) => {
        if (idx % 2 === 0) el.appendText(part);
        else el.createSpan({
          cls: part === 'meal:' ? 'nurturer-syntax-meal' : 'nurturer-syntax-time',
          text: part,
        });
      });
    }

    if (comment) el.createSpan({ cls: 'nurturer-syntax-comment', text: comment });
  }

  private addLink(el: HTMLElement, name: string, sourcePath: string) {
    const folder = this.settings.foodNotesFolder;
    const target = folder ? `${folder}/${name}.md` : `${name}.md`;
    const file = this.app.vault.getFileByPath(target);

    if (file) {
      const a = el.createEl('a', { cls: 'internal-link', text: name, href: file.path });
      a.addEventListener('click', (evt) => {
        evt.preventDefault();
        evt.stopPropagation();
        this.app.workspace.openLinkText(file.path, sourcePath, Keymap.isModEvent(evt));
      });
    } else {
      el.appendText(name);
    }
  }

  async onunload() {
    console.log('NurturerPlugin unloaded');
  }

  async reloadFoodDb() {
    const folder = this.settings.foodNotesFolder;
    if (!folder) {
      this.foodDb = {};
      return;
    }

    this.foodDb = {};

    const folderObj = this.app.vault.getFolderByPath(folder);
    if (!folderObj) {
      console.log('Nurturer: Folder not found:', folder);
      return;
    }

    for (const file of folderObj.children) {
      if (!(file instanceof TFile)) continue;
      if (file.extension !== 'md') continue;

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