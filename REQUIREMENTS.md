# Obsidian Nurturer Plugin - Requirements

## Overview
Lightweight replacement for the "Macros" nutrition tracking plugin. Focus on:
- Tiny bundle size (main.js ~757 bytes vs macros' 1.4 MB)
- Clean, human-friendly codeblock syntax
- `*N` multiplier syntax using `default_serving_size` frontmatter
- `#` comment lines and blank lines never break a `meal:` block
- Day totals widget after the codeblock
- Hover preview on food names (kcal / Protein / Fat / Carbs)
- Manual food entry modal only (no external API imports)

## Codeblock Syntax

- [ ] Codeblock identifier: `nurturer` only (no `macros` support)
- [ ] `meal: Name @HH:MM // comment` — meal headers with time and inline comments
- [ ] `- Food Name: Xg` — explicit gram amount (backward compatible)
- [ ] `- Food Name: *N` — multiplier using `default_serving_size` frontmatter
- [ ] `- Food Name: Xg *N` — explicit grams × multiplier
- [ ] `#` lines are comments — ignored anywhere in the block
- [ ] Blank lines between `meal:` header and first bullet — allowed
- [ ] Blank lines between bullet items — allowed
- [ ] `//` inline comments on food lines — preserved

## Files & Structure

- [ ] `src/main.ts` — Plugin entry point
- [ ] `src/parser.ts` — Core parser (meals, bullets, `*N`, comments, blanks)
- [ ] `src/types.ts` — Data structures (`NutritionData`, `FoodEntry`, `MealBlock`, `DayTotal`, etc.)
- [ ] `src/const.ts` — Central `FRONTMATTER_KEYS` registry
- [ ] `src/gram.ts` — `parseGrams()`, `normalizeName()`
- [ ] `src/serving.ts` — `extractDefaultServingSize()` from frontmatter
- [ ] `src/renderer.ts` — Day totals widget after codeblock
- [ ] `src/hover.ts` — Hover preview over food names
- [ ] `src/modals/ManualFoodEntryModal.ts` — Manual food entry modal
- [ ] `manifest.json` — Obsidian plugin manifest
- [ ] `esbuild.config.mjs` — Build config (`minify: prod`)
- [ ] `package.json` — npm config
- [ ] `tsconfig.json` / `tsconfig.check.json` — TypeScript config
- [ ] `README.md` — Documentation

## Parsing Behavior

### Comment & Blank Line Tolerance
- [ ] `#` lines skipped entirely, anywhere in the block
- [ ] Blank/whitespace-only lines skipped before `meal:` items and between bullets
- [ ] Comment lines never break or empty a `meal:` block
- [ ] Inline `//` comments preserved on meal and food lines

### `*N` Multiplier Syntax
- [ ] `- Food Name: *N` → N × `default_serving_size` frontmatter
- [ ] `- Food Name: Xg *N` → Xg × N
- [ ] Token `*N` case-insensitive (`*2`, `*2.5`, `x2`)
- [ ] Backward compatible: `- Food Name: 150g` works unchanged

### Frontmatter Keys (in `src/const.ts`)
- [ ] `calories`, `fat`, `carbs`, `protein`, `sugars`, `fiber`, `salt`
- [ ] `serving_size`, `default_serving_size`
- [ ] `package_size`, `source`, `off_code`, `brand`, `nutrition_grade`, `nova_group`, `data_quality`, `created`

## Rendering

### Day Totals Widget
- [ ] Shown **after** the codeblock only
- [ ] Day total across all meals (not per-meal)
- [ ] Values: kcal / Protein / Fat / Carbs
- [ ] Format: "Total / Goal" (e.g. "2100 / 2500 kcal")

### Hover Preview on Food Names
- [ ] Hover over food name shows: kcal / Protein / Fat / Carbs
- [ ] No wiki-link rewriting (`[[Food]]`) — behaves like links but isn't rewritten
- [ ] No macros table widget

## Global Settings

### Energy Unit
- [ ] Toggle between kJ and kcal
- [ ] Default: kcal

### Daily Goals
- [ ] User-defined daily goal: kcal
- [ ] User-defined daily goal: g protein
- [ ] User-defined daily goal: g fat
- [ ] User-defined daily goal: g carbs

## Manual Food Entry Modal

- [ ] Fields: Name, energy kcal, protein g, fat g, carbs g, serving size
- [ ] Optional: `default_serving_size`
- [ ] Writes food markdown file with YAML frontmatter separators (`---`)

## Out of Scope (NOT implementing)
- [ ] Makro-Tabelle / Widget (too long-winded)
- [ ] Mikronährstoffe
- [ ] Barcode scanning
- [ ] External API imports (USDA, Open Food Facts, etc.)

## Acceptance Criteria

- [ ] Build succeeds (`npm run build` → exit 0)
- [ ] `main.js` stays under 50 KB minified
- [ ] `#` comment lines never break a `meal:` block
- [ ] Blank lines between `meal:` header and first bullet are allowed
- [ ] `*N` multiplier resolves `default_serving_size` from frontmatter
- [ ] `- Food: 150g` format still works unchanged
- [ ] Day totals widget appears after codeblock
- [ ] Hover preview on food names shows kcal / Protein / Fat / Carbs
- [ ] Settings: kcal/kJ toggle + daily goals work
- [ ] Manual food entry modal writes proper YAML frontmatter food file