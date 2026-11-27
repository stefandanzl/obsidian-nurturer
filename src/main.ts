import { App, Plugin, Notice, Setting, SettingTab } from 'obsidian';
import { parseMealFoodCodeBlock } from './parser';
import {
  NurturerSettings,
  DEFAULT_SETTINGS,
  formatEnergy,
  formatGrams,
  formatVsGoal,
} from './settings';

export default class NurturerPlugin extends Plugin {
  settings: NurturerSettings = DEFAULT_SETTINGS;

  async onload() {
    console.log('NurturerPlugin loaded');

    // Load settings
    await this.loadSettings();

    // Register settings tab
    this.addSettingTab(new NurturerSettingTab(this.app, this));

    // Register codeblock processor with "nurturer" id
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

      // Render day totals widget with all macros and goal comparison
      const totals = result.daily_totals;
      const widget = el.createDiv({ cls: 'nurturer-day-totals' });

      // Calories with goal comparison
      const calRow = widget.createDiv({ cls: 'nurturer-day-totals-row' });
      calRow.createSpan({ text: 'Total:' }).addClass('nurturer-day-totals-label');
      const calVal = calRow.createSpan({ text: '' }).addClass('nurturer-day-totals-calories');
      calVal.textContent = formatVsGoal(
        totals.total_calories,
        this.settings.goalCalories,
        (v) => formatEnergy(v, this.settings.energyUnit),
      );

      // Protein with goal comparison
      const proRow = widget.createDiv({ cls: 'nurturer-day-totals-row' });
      proRow.createSpan({ text: 'Protein:' }).addClass('nurturer-day-totals-label');
      const proVal = proRow.createSpan({ text: '' }).addClass('nurturer-day-totals-macro');
      proVal.textContent = formatVsGoal(
        totals.total_protein,
        this.settings.goalProtein,
        formatGrams,
      );

      // Fat with goal comparison
      const fatRow = widget.createDiv({ cls: 'nurturer-day-totals-row' });
      fatRow.createSpan({ text: 'Fat:' }).addClass('nurturer-day-totals-label');
      const fatVal = fatRow.createSpan({ text: '' }).addClass('nurturer-day-totals-macro');
      fatVal.textContent = formatVsGoal(totals.total_fat, this.settings.goalFat, formatGrams);

      // Carbs with goal comparison
      const carbRow = widget.createDiv({ cls: 'nurturer-day-totals-row' });
      carbRow.createSpan({ text: 'Carbs:' }).addClass('nurturer-day-totals-label');
      const carbVal = carbRow.createSpan({ text: '' }).addClass('nurturer-day-totals-macro');
      carbVal.textContent = formatVsGoal(totals.total_carbs, this.settings.goalCarbs, formatGrams);

      console.log('Parsed nutrition data:', result);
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
 * Settings tab for Nurturer plugin — kcal/kJ toggle and daily goals.
 */
class NurturerSettingTab extends SettingTab {
  constructor(app: App, private plugin: NurturerPlugin) {
    super(app, plugin);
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
  }
}