import { App, Plugin, Notice, Setting, SettingTab, PluginSettingTab, Editor, EditorSuggest } from 'obsidian';
import { parseMealFoodCodeBlock } from './parser';
import { NurturerEditorSuggest } from './completions';
import {
  NurturerSettings,
  DEFAULT_SETTINGS,
  formatEnergy,
  formatGrams,
  formatVsGoal,
} from './settings';

const NURTURER_CSS = `
/* Nurturer plugin styles — match Obsidian defaults */

.nurturer-day-totals {
  margin-top: 1rem;
  padding: 0.75rem 1rem;
  background: var(--background-secondary);
  border: 1px solid var(--background-modifier-border);
  border-radius: 0.5rem;
  font-size: 0.875rem;
  line-height: 1.5;
}

.nurturer-day-totals.nurturer-minimal {
  margin-top: 0.5rem;
  padding: 0.5rem 0.75rem;
  background: transparent;
  border: none;
  font-size: 0.8rem;
}

.nurturer-day-totals-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.25rem;
}

.nurturer-day-totals-row:last-child {
  margin-bottom: 0;
}

.nurturer-day-totals-label {
  color: var(--text-muted);
  font-weight: 500;
}

.nurturer-day-totals-calories {
  font-weight: 600;
  color: var(--text-normal);
}

.nurturer-day-totals-macro {
  color: var(--text-normal);
}

.nurturer-day-totals-missing .nurturer-day-totals-macro {
  color: var(--text-muted);
}

.nurturer-day-totals-missing .nurturer-day-totals-label {
  color: var(--text-muted);
}

.nurturer-codeblock-source {
  white-space: pre-wrap;
  font-family: var(--code-font, monospace);
  font-size: var(--code-font-size, 0.9em);
  background: var(--background-modifier-code);
  padding: 0.5rem;
  border-radius: 0.375rem;
  margin-bottom: 0.5rem;
}

.manual-food-entry-modal {
  min-width: 350px;
}

.manual-food-entry-title {
  margin-top: 0;
}

.form-row {
  margin-bottom: 1rem;
}

.form-row label {
  display: block;
  margin-bottom: 0.25rem;
  font-weight: 500;
  color: var(--text-muted);
}

.form-input {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid var(--background-modifier-border);
  border-radius: 0.375rem;
  background: var(--background-primary);
  color: var(--text-normal);
  font-size: 0.875rem;
}

.button-container {
  display: flex;
  gap: 0.5rem;
  margin-top: 1rem;
}

.mod-cta {
  flex: 1;
  padding: 0.5rem 1rem;
  background: var(--interactive-accent);
  color: var(--text-on-accent);
  border: none;
  border-radius: 0.375rem;
  font-weight: 500;
  cursor: pointer;
}

.mod-cta:hover {
  opacity: 0.9;
}

.mod-muted {
  flex: 1;
  padding: 0.5rem 1rem;
  background: var(--background-secondary);
  color: var(--text-normal);
  border: 1px solid var(--background-modifier-border);
  border-radius: 0.375rem;
  font-weight: 500;
  cursor: pointer;
}

.mod-muted:hover {
  background: var(--background-modifier-hover);
}
`;

export default class NurturerPlugin extends Plugin {
  settings: NurturerSettings = DEFAULT_SETTINGS;

  async onload() {
    console.log('NurturerPlugin loaded');

    // Load settings
    await this.loadSettings();

    // Register settings tab
    this.addSettingTab(new NurturerSettingTab(this.app, this));

    // Register hover link source for food names (enables [[Food]] hover popovers)
    this.registerHoverLinkSource('nurturer', {
      display: 'Food',
      defaultMod: false,
    });

    // Register editor suggest for nurturer codeblocks (dropdown completions)
    this.registerEditorSuggest(new NurturerEditorSuggest(this.app));

    // Register CSS styles
    this.register(() => {
      const styleEl = document.createElement('style');
      styleEl.textContent = NURTURER_CSS;
      document.head.appendChild(styleEl);
      return () => styleEl.remove();
    });

    // Register codeblock processor with "nurturer" id
    // Renders original source + widget below (codeblock stays visible in live preview)
    this.registerMarkdownCodeBlockProcessor('nurturer', (source, el, ctx) => {
      // Try to read frontmatter from the current file for *N resolution
      const frontmatter = (ctx as any).file?.frontmatter ?? undefined;

      const result = parseMealFoodCodeBlock(source, frontmatter);

      // Show a notice with parsed result
      new Notice(
        `Parsed ${result.meals.length} meal(s) — Total: ${formatEnergy(
          result.daily_totals.total_calories,
          this.settings.energyUnit,
        )}`,
      );

      // Render the original codeblock source first (so it stays visible)
      const sourcePre = el.createDiv({ cls: 'nurturer-codeblock-source' });
      sourcePre.createDiv({ text: source });

      // Render day totals widget with all macros and goal comparison (below codeblock)
      const totals = result.daily_totals;
      const widget = el.createDiv({ cls: 'nurturer-day-totals' });

      const missingCalories = Math.max(0, this.settings.goalCalories - totals.total_calories);
      const missingProtein = Math.max(0, this.settings.goalProtein - totals.total_protein);
      const missingFat = Math.max(0, this.settings.goalFat - totals.total_fat);
      const missingCarbs = Math.max(0, this.settings.goalCarbs - totals.total_carbs);

      const missingStr = `${formatVsGoal(missingCalories, 0, (v) => formatEnergy(v, this.settings.energyUnit))} / ${formatVsGoal(missingProtein, 0, formatGrams)} / ${formatVsGoal(missingFat, 0, formatGrams)} / ${formatVsGoal(missingCarbs, 0, formatGrams)}`;

      widget.createDiv({ text: `Total: ${formatVsGoal(totals.total_calories, this.settings.goalCalories, (v) => formatEnergy(v, this.settings.energyUnit))}` });
      widget.createDiv({ text: `Protein: ${formatVsGoal(totals.total_protein, this.settings.goalProtein, formatGrams)}` });
      widget.createDiv({ text: `Fat: ${formatVsGoal(totals.total_fat, this.settings.goalFat, formatGrams)}` });
      widget.createDiv({ text: `Carbs: ${formatVsGoal(totals.total_carbs, this.settings.goalCarbs, formatGrams)}` });
      widget.createDiv({ text: `Missing: ${missingStr}` });

      console.log('Parsed nutrition data:', result);
    });

    // Register codeblock processor with "macros-min" id (minimal UI variant)
    this.registerMarkdownCodeBlockProcessor('macros-min', (source, el, ctx) => {
      const frontmatter = (ctx as any).file?.frontmatter ?? undefined;
      const result = parseMealFoodCodeBlock(source, frontmatter);

      const totals = result.daily_totals;

      const missingCalories = Math.max(0, this.settings.goalCalories - totals.total_calories);
      const missingProtein = Math.max(0, this.settings.goalProtein - totals.total_protein);
      const missingFat = Math.max(0, this.settings.goalFat - totals.total_fat);
      const missingCarbs = Math.max(0, this.settings.goalCarbs - totals.total_carbs);

      const missingStr = `${formatVsGoal(missingCalories, 0, (v) => formatEnergy(v, this.settings.energyUnit))} / ${formatVsGoal(missingProtein, 0, formatGrams)} / ${formatVsGoal(missingFat, 0, formatGrams)} / ${formatVsGoal(missingCarbs, 0, formatGrams)}`;

      const widget = el.createDiv({ cls: 'nurturer-day-totals nurturer-minimal' });

      widget.createDiv({ text: `Total: ${formatVsGoal(totals.total_calories, this.settings.goalCalories, (v) => formatEnergy(v, this.settings.energyUnit))}` });
      widget.createDiv({ text: `Protein: ${formatVsGoal(totals.total_protein, this.settings.goalProtein, formatGrams)}` });
      widget.createDiv({ text: `Fat: ${formatVsGoal(totals.total_fat, this.settings.goalFat, formatGrams)}` });
      widget.createDiv({ text: `Carbs: ${formatVsGoal(totals.total_carbs, this.settings.goalCarbs, formatGrams)}` });
      widget.createDiv({ text: `Missing: ${missingStr}` });

      console.log('Parsed nutrition data (minimal):', result);
    });

    // Register command: Toggle line comment in codeblocks
    this.addCommand({
      id: 'toggle-line-comment',
      name: 'Toggle line comment',
      editorCheckCallback: (checking: boolean, editor: Editor, view: any) => {
        if (checking) {
          return editor.somethingSelected();
        }
        const selections = editor.listSelections();
        const ranges = selections.map((s) => ({
          anchor: s.anchor,
          head: s.head,
        }));

        ranges.forEach((range) => {
          const from = range.anchor.line;
          const to = range.head.line;
          const startLine = Math.min(from, to);
          const endLine = Math.max(from, to);

          // Check if all selected lines are already commented
          let allCommented = true;
          for (let i = startLine; i <= endLine; i++) {
            const line = editor.getLine(i);
            if (line.trim() && !line.trimStart().startsWith('//')) {
              allCommented = false;
              break;
            }
          }

          if (allCommented) {
            // Uncomment: remove leading //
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
            // Comment: add // at start of each line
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

  async onunload() {
    console.log('NurturerPlugin unloaded');
  }

  async loadSettings() {
    const saved = await this.loadData();
    this.settings = { ...DEFAULT_SETTINGS, ...(saved as Partial<NurturerSettings> | undefined) };
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }
}

/**
 * Settings tab for Nurturer plugin — kcal/kJ toggle, daily goals, food notes folder.
 */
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
          }),
      );
  }
}