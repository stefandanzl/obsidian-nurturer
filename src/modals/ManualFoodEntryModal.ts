import { PER_SERVING_DEFAULT } from '@/const';
import { App, Modal, Notice, Component } from 'obsidian';

/**
 * Result from the manual food entry modal.
 * All macro values are per serving.
 */
export interface ManualFoodEntry {
  /** Name of the food item */
  name: string;
  /** Energy per serving (kcal) */
  calories: number;
  /** Protein per serving (g) */
  protein: number;
  /** Fat per serving (g) */
  fat: number;
  /** Carbs per serving (g) */
  carbs: number;
  /** Per serving string (e.g. "100g") */
  perServing: string;
  /** Optional portion size in grams (e.g. "13g") */
  portion?: string;
}

/**
 * Modal for manually entering food nutrition data.
 * Opens a form where users input name, macros, and serving size.
 */
export class ManualFoodEntryModal extends Modal {
  private component: Component;
  private foodNameInput: HTMLInputElement | undefined;
  private caloriesInput: HTMLInputElement | undefined;
  private proteinInput: HTMLInputElement | undefined;
  private fatInput: HTMLInputElement | undefined;
  private carbsInput: HTMLInputElement | undefined;
  private perServingInput: HTMLInputElement | undefined;
  private portionInput: HTMLInputElement | undefined;
  private onSubmit: (entry: ManualFoodEntry) => void;

  constructor(app: App, onSubmit: (entry: ManualFoodEntry) => void) {
    super(app);
    this.onSubmit = onSubmit;
    this.component = new Component();
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass('manual-food-entry-modal');

    contentEl.createEl('h2', { text: 'Add Food Manually', cls: 'manual-food-entry-title' });

    // Food name
    const nameContainer = contentEl.createDiv({ cls: 'form-row' });
    nameContainer.createEl('label', { text: 'Food Name' });
    this.foodNameInput = nameContainer.createEl('input', {
      type: 'text',
      cls: 'form-input',
      attr: { placeholder: 'e.g. Vollkorn Toast' },
    });

    // Serving size
    const perServingContainer = contentEl.createDiv({ cls: 'form-row' });
    perServingContainer.createEl('label', { text: 'Per Serving (e.g. 100g)' });
    this.perServingInput = perServingContainer.createEl('input', {
      type: 'text',
      cls: 'form-input',
      attr: { placeholder: '100g' },
    });

    // Portion size (optional)
    const portionContainer = contentEl.createDiv({ cls: 'form-row' });
    portionContainer.createEl('label', { text: 'Portion Size (optional, e.g. 13g)' });
    this.portionInput = portionContainer.createEl('input', {
      type: 'text',
      cls: 'form-input',
      attr: { placeholder: 'portion' },
    });

    // Calories
    const calContainer = contentEl.createDiv({ cls: 'form-row' });
    calContainer.createEl('label', { text: 'Calories (kcal)' });
    this.caloriesInput = calContainer.createEl('input', {
      type: 'number',
      cls: 'form-input',
      attr: { min: '0', step: '0.1' },
    });

    // Protein
    const proContainer = contentEl.createDiv({ cls: 'form-row' });
    proContainer.createEl('label', { text: 'Protein (g)' });
    this.proteinInput = proContainer.createEl('input', {
      type: 'number',
      cls: 'form-input',
      attr: { min: '0', step: '0.1' },
    });

    // Fat
    const fatContainer = contentEl.createDiv({ cls: 'form-row' });
    fatContainer.createEl('label', { text: 'Fat (g)' });
    this.fatInput = fatContainer.createEl('input', {
      type: 'number',
      cls: 'form-input',
      attr: { min: '0', step: '0.1' },
    });

    // Carbs
    const carbContainer = contentEl.createDiv({ cls: 'form-row' });
    carbContainer.createEl('label', { text: 'Carbs (g)' });
    this.carbsInput = carbContainer.createEl('input', {
      type: 'number',
      cls: 'form-input',
      attr: { min: '0', step: '0.1' },
    });

    // Button container
    const buttonContainer = contentEl.createDiv({ cls: 'button-container' });

    const submitBtn = buttonContainer.createEl('button', {
      text: 'Add Food',
      cls: 'mod-cta',
    });
    submitBtn.onclick = () => this.handleSubmit();

    const cancelBtn = buttonContainer.createEl('button', {
      text: 'Cancel',
      cls: 'mod-muted',
    });
    cancelBtn.onclick = () => this.close();

    // Focus first input
    window.setTimeout(() => this.foodNameInput?.focus(), 100);
  }

  private handleSubmit(): void {
    const name = this.foodNameInput?.value.trim();
    if (!name) {
      new Notice('Please enter a food name');
      return;
    }

    const calories = parseFloat(this.caloriesInput?.value || '');
    const protein = parseFloat(this.proteinInput?.value || '');
    const fat = parseFloat(this.fatInput?.value || '');
    const carbs = parseFloat(this.carbsInput?.value || '');
    const perServing = this.perServingInput?.value.trim() || `${PER_SERVING_DEFAULT}g`;
    const portion = this.portionInput?.value.trim() || undefined;

    const entry: ManualFoodEntry = {
      name,
      calories,
      protein,
      fat,
      carbs,
      perServing,
      ...(portion ? { portion } : {}),
    };

    this.onSubmit(entry);
    this.close();
  }

  onClose(): void {
    this.component.unload();
    this.contentEl.empty();
  }
}
