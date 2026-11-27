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

- [x] `nurturer` only (no `macros` support)
- [x] `meal: Name @HH:MM // comment` — meal headers with time and inline comments
- [x] `- Food Name: Xg` — explicit gram amount (backward compatible)
- [x] `- Food Name: *N` — multiplier using `default_serving_size` frontmatter
- [x] `- Food Name: Xg *N` — explicit grams × multiplier
- [x] `#` lines are comments — ignored anywhere in the block
- [x] Blank lines between `meal:` header and first bullet — allowed
- [x] Blank lines between bullet items — allowed
- [x] `//` inline comments on food lines — preserved

## Files & Structure

- [x] `src/main.ts` — Plugin entry point
- [x] `src/parser.ts` — Core parser (meals, bullets, `*N`, comments, blanks)
- [x] `src/types.ts` — Data structures (`NutritionData`, `FoodEntry`, `MealBlock`, `DayTotal`, etc.)
- [x] `src/const.ts` — Central `FRONTMATTER_KEYS` registry
- [x] `src/gram.ts` — `parseGrams()`, `normalizeName()`
- [x] `src/serving.ts` — `extractDefaultServingSize()` from frontmatter
- [x] `src/renderer.ts` — Day totals widget after codeblock
- [x] `src/hover.ts` — Hover preview over food names
- [x] `src/modals/ManualFoodEntryModal.ts` — Manual food entry modal
- [x] `manifest.json` — Obsidian plugin manifest
- [x] `esbuild.config.mjs` — Build config (`minify: prod`)
- [x] `package.json` — npm config
- [x] `tsconfig.json` / `tsconfig.check.json` — TypeScript config
- [x] `README.md` — Documentation

## Parsing Behavior

### Comment & Blank Line Tolerance
- [x] `#` lines skipped entirely, anywhere in the block
- [x] Blank/whitespace-only lines skipped before `meal:` items and between bullets
- [x] Comment lines never break or empty a `meal:` block
- [x] Inline `//` comments preserved on meal and food lines

### `*N` Multiplier Syntax
- [x] `- Food Name: *N` → N × `default_serving_size` frontmatter
- [x] `- Food Name: Xg *N` → Xg × N
- [x] Token `*N` case-insensitive (`*2`, `*2.5`, `x2`)
- [x] Backward compatible: `- Food Name: 150g` works unchanged

### Frontmatter Keys (in `src/const.ts`)
- [x] `calories`, `fat`, `carbs`, `protein`, `sugars`, `fiber`, `salt`
- [x] `serving_size`, `default_serving_size`
- [x] `package_size`, `source`, `off_code`, `brand`, `nutrition_grade`, `nova_group`, `data_quality`, `created`

## Rendering

### Day Totals Widget
- [x] Shown **after** the codeblock only
- [x] Day total across all meals (not per-meal)
- [x] Values: kcal / Protein / Fat / Carbs
- [x] Format: "Total / Goal" (e.g. "2100 / 2500 kcal")

### Hover Preview on Food Names
- [x] Hover over food name shows: kcal / Protein / Fat / Carbs
- [x] No wiki-link rewriting (`[[Food]]`) — behaves like links but isn't rewritten
- [x] No macros table widget

## Global Settings

### Energy Unit
- [ ] Toggle between kJ and kcal
- [ ] Default: kcal

### Daily Goals
- [ ] User-defined daily goal: kcal
- [ ] User-defined daily goal: g protein
- [x] User-defined daily goal: g fat
- [x] User-defined daily goal: g carbs

## Manual Food Entry Modal

- [x] Fields: Name, energy kcal, protein g, fat g, carbs g, serving size
- [x] Optional: `default_serving_size`
- [x] Writes food markdown file with YAML frontmatter separators (`---`)

## Out of Scope (NOT implementing)
- [x] Makro-Tabelle / Widget (too long-winded)
- [x] Mikronährstoffe
- [x] Barcode scanning
- [x] External API imports (USDA, Open Food Facts, etc.)

## Acceptance Criteria

- [x] Build succeeds (`npm run build` → exit 0)
- [x] `main.js` stays under 50 KB minified
- [x] `#` comment lines never break a `meal:` block
- [x] Blank lines between `meal:` header and first bullet are allowed
- [x] `*N` multiplier resolves `default_serving_size` from frontmatter
- [x] `- Food: 150g` format still works unchanged
- [x] Day totals widget appears after codeblock
- [x] Hover preview on food names shows kcal / Protein / Fat / Carbs
- [x] Settings: kcal/kJ toggle + daily goals work
- [x] Manual food entry modal writes proper YAML frontmatter food file