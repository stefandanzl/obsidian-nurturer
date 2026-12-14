import { App, PluginSettingTab, Setting } from 'obsidian';
import NurturerPlugin from './main';

/**
 * Plugin settings — stored in Obsidian plugin data JSON.
 */
export interface NurturerSettings {
  /** Energy unit: 'kcal' or 'kJ' */
  energyUnit: 'kcal' | 'kJ';
  /** Daily calorie goal */
  goalCalories: number;
  /** Daily protein goal in grams */
  goalProtein: number;
  /** Daily fat goal in grams */
  goalFat: number;
  /** Daily carbs goal in grams */
  goalCarbs: number;
  /** Folder path where food notes are stored (relative to vault root) */
  foodNotesFolder: string;
}

/** Default settings values */
export const DEFAULT_SETTINGS: NurturerSettings = {
  energyUnit: 'kcal',
  goalCalories: 2000,
  goalProtein: 100,
  goalFat: 65,
  goalCarbs: 250,
  foodNotesFolder: '',
};

export class NurturerSettingTab extends PluginSettingTab {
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
