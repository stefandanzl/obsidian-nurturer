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
  /** Serving size string (e.g. "100g") */
  servingSize: string;
  /** Optional default serving size in grams (e.g. "13g") */
  defaultServingSize?: string;
}

/**
 * Modal for manually entering food nutrition data.
 * Opens a form where users input name, macros, and serving size.
 */
export class ManualFoodEntryModal extends Modal {
  private component: Component;
  private foodNameInput: HTMLInputElement;
  private caloriesInput: HTMLInputElement;
  private proteinInput: HTMLInputElement;
  private fatInput: HTMLInputElement;
  private carbsInput: HTMLInputElement;
  private servingSizeInput: HTMLInputElement;
  private defaultServingSizeInput: HTMLInputElement;
  private onSubmit: (entry: ManualFoodEntry) => void;

  constructor(
    app: App,
    onSubmit: (entry: ManualFoodEntry) => void
  ) {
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
    const servingContainer = contentEl.createDiv({ cls: 'form-row' });
    servingContainer.createEl('label', { text: 'Serving Size (e.g. 100g)' });
    this.servingSizeInput = servingContainer.createEl('input', {
      type: 'text',
      cls: 'form-input',
      attr: { placeholder: '100g' },
    });

    // Default serving size (optional)
    const defaultServingContainer = contentEl.createDiv({ cls: 'form-row' });
    defaultServingContainer.createEl('label', { text: 'Default Serving Size (optional, e.g. 13g)' });
    this.defaultServingSizeInput = defaultServingContainer.createEl('input', {
      type: 'text',
      cls: 'form-input',
      attr: { placeholder: 'default_serving_size' },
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
    window.setTimeout(() => this.foodNameInput.focus(), 100);
  }

  private handleSubmit(): void {
    const name = this.foodNameInput.value.trim();
    if (!name) {
      new Notice('Please enter a food name');
      return;
    }

    const calories = parseFloat(this.caloriesInput.value) || 0;
    const protein = parseFloat(this.proteinInput.value) || 0;
    const fat = parseFloat(this.fatInput.value) || 0;
    const carbs = parseFloat(this.carbsInput.value) || 0;
    const servingSize = this.servingSizeInput.value.trim() || '100g';
    const defaultServingSize = this.defaultServingSizeInput.value.trim() || undefined;

    const entry: ManualFoodEntry = {
      name,
      calories,
      protein,
      fat,
      carbs,
      servingSize,
      ...(defaultServingSize ? { defaultServingSize } : {}),
    };

    this.onSubmit(entry);
    this.close();
  }

  onClose(): void {
    this.component.unload();
    this.contentEl.empty();
  }
}