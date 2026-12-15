import { Keymap, Plugin, Editor, TFile, HoverPopover } from 'obsidian';
import { DecorationSet, EditorView, ViewPlugin, ViewUpdate } from '@codemirror/view';
import { FoodDatabase } from './types';
import { decorate } from './renderer';
import { NurturerEditorSuggest } from './completions';
import { NurturerSettings, DEFAULT_SETTINGS, NurturerSettingTab } from './settings';
import { isInsideNurturerBlock } from './utils';
import { FRONTMATTER_ARRAY_ALL } from './const';

export default class NurturerPlugin extends Plugin {
  settings: NurturerSettings = DEFAULT_SETTINGS;
  foodDb: FoodDatabase = {};
  private existingFoodFiles: Set<string> = new Set();

  async onload() {
    console.log('NurturerPlugin loaded');

    // Load settings
    await this.loadSettings();

    if (this.app.workspace.layoutReady) this.initView();
    else this.app.workspace.onLayoutReady(() => this.initView());

    // Register settings tab
    this.addSettingTab(new NurturerSettingTab(this.app, this));

    // Register editor suggest for food files after "- " at line start
    this.registerEditorSuggest(new NurturerEditorSuggest(this.app, this.settings.foodNotesFolder));

    this.addCommand({
      id: 'toggle-line-comment',
      name: 'Toggle line comment',
      editorCheckCallback: (checking: boolean, editor: Editor, view: any) => {
        // Only available inside nurturer code blocks
        const cursor = editor.getCursor();
        if (!isInsideNurturerBlock(editor, cursor.line + 1)) return false;

        if (checking) {
          return isInsideNurturerBlock(editor, cursor.line + 1);
        }
        const selections = editor.listSelections();
        const ranges = selections.map((s) => ({ anchor: s.anchor, head: s.head }));

        ranges.forEach((range) => {
          const from = range.anchor.line;
          const to = range.head.line;
          const startLine = Math.min(from, to);
          const endLine = Math.max(from, to);

          const firstLine = editor.getLine(startLine);
          const shouldComment = !firstLine.trimStart().startsWith('#');

          for (let i = startLine; i <= endLine; i++) {
            if (!isInsideNurturerBlock(editor, i + 1)) continue;
            const line = editor.getLine(i);
            const trimmed = line.trimStart();
            const indent = line.slice(0, line.indexOf(trimmed));

            if (shouldComment) {
              if (!trimmed.startsWith('#')) {
                editor.replaceRange('# ' + line, { line: i, ch: 0 }, { line: i, ch: line.length });
              }
            } else {
              if (trimmed.startsWith('#')) {
                const afterHash = trimmed.replace(/^#\s*/, '');
                editor.replaceRange(indent + afterHash, { line: i, ch: 0 }, { line: i, ch: line.length });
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

  async initView() {
    // Editor-time syntax highlighting + totals widget + hover previews via CodeMirror 6
    const foodNotesFolder = this.settings.foodNotesFolder;
    const existingFoodFiles = this.existingFoodFiles;
    const plugin = this; // capture for inner classes

    await this.reloadFoodDb();

    this.registerEditorExtension(
      ViewPlugin.fromClass(
        class {
          decorations: DecorationSet;
          constructor(view: EditorView) {
            this.decorations = decorate(view, foodNotesFolder, existingFoodFiles, plugin);
          }
          update(u: ViewUpdate) {
            if (u.docChanged) {
              this.decorations = decorate(u.view, foodNotesFolder, existingFoodFiles, plugin);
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
                const sourcePath = plugin.app.workspace.getActiveFile()?.path ?? '';
                plugin.app.workspace.openLinkText(href, sourcePath, Keymap.isModEvent(evt));
              }
              return true;
            },
            // Hover preview for food links in the editor (Live Preview / edit mode)
            mouseover: (evt: MouseEvent) => {
              const el = (evt.target as HTMLElement).closest('[data-nur-href]');
              if (!el) return;
              const href = el.getAttribute('data-nur-href');
              if (!href) return;
              const file = plugin.app.vault.getFileByPath(href);
              if (!file) return;

              const cache = plugin.app.metadataCache.getFileCache(file);
              const fm = cache?.frontmatter ?? {};
              const calories = Number(fm.calories ?? 0);
              const protein = Number(fm.protein ?? 0);
              const fat = Number(fm.fat ?? 0);
              const carbs = Number(fm.carbs ?? 0);
              const per_serving = fm.per_serving;
              const portion = fm.portion;

              const popover = new HoverPopover(el as any, el as HTMLElement, 150);
              popover.hoverEl.empty();
              const container = popover.hoverEl.createEl('div', {
                cls: 'nurturer-hover-container',
              });
              container.createEl('div', { text: file.basename, cls: 'nurturer-hover-title' });
              container.createEl('div', {
                text: `${Math.round(calories)} kcal`,
                cls: 'nurturer-hover-value',
              });
              container.createEl('div', {
                text: `Protein: ${Math.round(protein)}g`,
                cls: 'nurturer-hover-value',
              });
              container.createEl('div', {
                text: `Fat: ${Math.round(fat)}g`,
                cls: 'nurturer-hover-value',
              });
              container.createEl('div', {
                text: `Carbs: ${Math.round(carbs)}g`,
                cls: 'nurturer-hover-value',
              });
              per_serving &&
                container.createEl('div', {
                  text: `Per serving: ${per_serving}`,
                  cls: 'nurturer-hover-serving',
                });
              portion &&
                container.createEl('div', {
                  text: `Portion: ${portion}`,
                  cls: 'nurturer-hover-serving',
                });

              const hide = () => {
                popover.unload();
                el.removeEventListener('mouseleave', hide);
              };
              el.addEventListener('mouseleave', hide);
            },
          },
        },
      ),
    );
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
      console.log('Nurturer: Original setting:', this.settings.foodNotesFolder);
      return;
    }

    for (const file of folderObj.children) {
      if (!(file instanceof TFile)) continue;
      if (file.extension !== 'md') continue;

      this.existingFoodFiles.add(file.path);

      const cache = this.app.metadataCache.getFileCache(file);
      if (!cache || !cache.frontmatter) continue;

      const fm: Record<string, unknown> = cache.frontmatter;
      const name = ((fm.name as string | undefined) || file.basename || '').toLowerCase();
      if (!name) continue;

      const nutrition: Record<string, unknown> = {};
      for (const key of FRONTMATTER_ARRAY_ALL) {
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
