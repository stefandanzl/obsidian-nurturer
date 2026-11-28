import { parseMealFoodCodeBlock, shouldSkipLine, isMealHeader, extractMealName, parseItemLine, exportToJSON, parseAndExport } from '../parser';

describe('shouldSkipLine', () => {
  it('skips blank lines', () => {
    expect(shouldSkipLine('')).toBe(true);
    expect(shouldSkipLine('   ')).toBe(true);
    expect(shouldSkipLine('\t')).toBe(true);
  });

  it('skips // comment lines', () => {
    expect(shouldSkipLine('// this is a comment')).toBe(true);
    expect(shouldSkipLine('  // indented comment')).toBe(true);
  });

  it('skips # comment lines', () => {
    expect(shouldSkipLine('# this is a comment')).toBe(true);
    expect(shouldSkipLine('  # indented comment')).toBe(true);
  });

  it('does not skip content lines', () => {
    expect(shouldSkipLine('meal: Breakfast')).toBe(false);
    expect(shouldSkipLine('- Oatmeal: 100g')).toBe(false);
  });
});

describe('isMealHeader', () => {
  it('detects meal headers', () => {
    expect(isMealHeader('meal: Breakfast')).toBe(true);
    expect(isMealHeader('meal: Lunch @12:00')).toBe(true);
    expect(isMealHeader('meal: Dinner // comment')).toBe(true);
  });

  it('rejects non-meal lines', () => {
    expect(isMealHeader('- Oatmeal: 100g')).toBe(false);
    expect(isMealHeader('# comment')).toBe(false);
    expect(isMealHeader('')).toBe(false);
  });
});

describe('extractMealName', () => {
  it('extracts meal name', () => {
    expect(extractMealName('meal: Breakfast')).toBe('Breakfast');
    expect(extractMealName('meal: Lunch @12:00')).toBe('Lunch');
    expect(extractMealName('meal: Dinner // comment')).toBe('Dinner');
  });
});

describe('parseItemLine', () => {
  it('parses explicit grams', () => {
    const result = parseItemLine('- Oatmeal: 100g');
    expect(result.name).toBe('Oatmeal');
    expect(result.grams).toBe(100);
    expect(result.multiplier).toBeNull();
  });

  it('parses multiplier only', () => {
    const result = parseItemLine('- Eggs: *2');
    expect(result.name).toBe('Eggs');
    expect(result.grams).toBeNull();
    expect(result.multiplier).toBe(2);
  });

  it('parses grams with multiplier', () => {
    const result = parseItemLine('- Toast: 150g *3');
    expect(result.name).toBe('Toast');
    expect(result.grams).toBe(150);
    expect(result.multiplier).toBe(3);
  });

  it('handles inline comments in food name', () => {
    const result = parseItemLine('- Oatmeal: 100g // morning carb');
    expect(result.name).toBe('Oatmeal');
    expect(result.grams).toBe(100);
  });

  it('parses decimal multiplier', () => {
    const result = parseItemLine('- Protein: 50g *2.5');
    expect(result.multiplier).toBe(2.5);
  });
});

describe('parseMealFoodCodeBlock', () => {
  const frontmatter = { default_serving_size: 100 };

  it('parses single meal with items', () => {
    const source = `\`\`\`nurturer
meal: Breakfast
- Oatmeal: 100g
- Eggs: 200g *2
\`\`\``;
    const result = parseMealFoodCodeBlock(source, frontmatter);
    expect(result.meals.length).toBe(1);
    expect(result.meals[0].header).toBe('Breakfast');
    expect(result.meals[0].items.length).toBe(2);
    expect(result.meals[0].items[0].name).toBe('Oatmeal');
    expect(result.meals[0].items[0].serving_size).toBe(100);
    // Eggs: 200g * 2 = 400g
    expect(result.meals[0].items[1].serving_size).toBe(400);
  });

  it('allows blank lines between meal header and first bullet', () => {
    const source = `\`\`\`nurturer
meal: Breakfast

- Oatmeal: 100g
\`\`\``;
    const result = parseMealFoodCodeBlock(source, frontmatter);
    expect(result.meals.length).toBe(1);
    expect(result.meals[0].items.length).toBe(1);
  });

  it('allows blank lines between bullet items', () => {
    const source = `\`\`\`nurturer
meal: Breakfast
- Oatmeal: 100g

- Eggs: 200g
\`\`\``;
    const result = parseMealFoodCodeBlock(source, frontmatter);
    expect(result.meals.length).toBe(1);
    expect(result.meals[0].items.length).toBe(2);
  });

  it('skips # comment lines', () => {
    const source = `\`\`\`nurturer
meal: Breakfast
# this comment should not break the block
- Oatmeal: 100g
\`\`\``;
    const result = parseMealFoodCodeBlock(source, frontmatter);
    expect(result.meals.length).toBe(1);
    expect(result.meals[0].items.length).toBe(1);
  });

  it('skips // comment lines', () => {
    const source = `\`\`\`nurturer
meal: Breakfast
// this comment should not break the block
- Oatmeal: 100g
\`\`\``;
    const result = parseMealFoodCodeBlock(source, frontmatter);
    expect(result.meals.length).toBe(1);
    expect(result.meals[0].items.length).toBe(1);
  });

  it('parses multiple meals', () => {
    const source = `\`\`\`nurturer
meal: Breakfast
- Oatmeal: 100g

meal: Lunch
- Chicken Salad: 150g
\`\`\``;
    const result = parseMealFoodCodeBlock(source, frontmatter);
    expect(result.meals.length).toBe(2);
    expect(result.meals[0].header).toBe('Breakfast');
    expect(result.meals[1].header).toBe('Lunch');
  });

  it('parses meal with @HH:MM time', () => {
    const source = `\`\`\`nurturer
meal: Breakfast @08:30
- Oatmeal: 100g
\`\`\``;
    const result = parseMealFoodCodeBlock(source, frontmatter);
    expect(result.meals[0].header).toBe('Breakfast');
  });

  it('parses meal with inline // comment', () => {
    const source = `\`\`\`nurturer
meal: Breakfast // morning meal
- Oatmeal: 100g
\`\`\``;
    const result = parseMealFoodCodeBlock(source, frontmatter);
    expect(result.meals[0].header).toBe('Breakfast');
  });

  it('resolves *N using default_serving_size from frontmatter', () => {
    const source = `\`\`\`nurturer
meal: Breakfast
- Toast: *3
\`\`\``;
    const result = parseMealFoodCodeBlock(source, frontmatter);
    // default_serving_size: 100, *3 = 300g
    expect(result.meals[0].items[0].serving_size).toBe(300);
  });

  it('uses fallback serving size when frontmatter missing', () => {
    const source = `\`\`\`nurturer
meal: Breakfast
- Toast: *2
\`\`\``;
    const result = parseMealFoodCodeBlock(source, undefined);
    // fallback: 100g, *2 = 200g
    expect(result.meals[0].items[0].serving_size).toBe(200);
  });

  it('calculates day totals', () => {
    const source = `\`\`\`nurturer
meal: Breakfast
- Oatmeal: 100g
meal: Lunch
- Chicken Salad: 150g
\`\`\``;
    const result = parseMealFoodCodeBlock(source, frontmatter);
    expect(result.daily_totals.total_calories).toBeGreaterThanOrEqual(0);
    expect(result.daily_totals.total_protein).toBeGreaterThanOrEqual(0);
    expect(result.daily_totals.total_carbs).toBeGreaterThanOrEqual(0);
    expect(result.daily_totals.total_fat).toBeGreaterThanOrEqual(0);
  });
});

describe('backward compatibility', () => {
  it('handles - Food: 150g format', () => {
    const source = `\`\`\`nurturer
meal: Breakfast
- Oatmeal: 150g
\`\`\``;
    const result = parseMealFoodCodeBlock(source, { default_serving_size: 100 });
    expect(result.meals[0].items[0].serving_size).toBe(150);
  });

  it('handles food with no spec (uses default serving size)', () => {
    const source = `\`\`\`nurturer
meal: Breakfast
- Oatmeal
\`\`\``;
    const result = parseMealFoodCodeBlock(source, { default_serving_size: 100 });
    expect(result.meals[0].items[0].serving_size).toBe(100);
  });
});

describe('exportToJSON', () => {
  const frontmatter = { default_serving_size: 100 };
  const source = `\`\`\`nurturer
meal: Breakfast
- Oatmeal: 100g
\`\`\``;

  it('produces valid JSON', () => {
    const result = parseMealFoodCodeBlock(source, frontmatter);
    const json = exportToJSON(result);
    const parsed = JSON.parse(json);
    expect(parsed).toHaveProperty('date');
    expect(parsed).toHaveProperty('meals');
    expect(parsed).toHaveProperty('daily_totals');
    expect(parsed.meals[0].header).toBe('Breakfast');
  });

  it('includes meals and daily_totals', () => {
    const result = parseMealFoodCodeBlock(source, frontmatter);
    const json = exportToJSON(result);
    const parsed = JSON.parse(json);
    expect(Array.isArray(parsed.meals)).toBe(true);
    expect(parsed.daily_totals.total_calories).toBeDefined();
  });
});

describe('parseAndExport', () => {
  const frontmatter = { default_serving_size: 100 };

  it('returns valid JSON string', () => {
    const source = `\`\`\`nurturer
meal: Breakfast
- Oatmeal: 100g
\`\`\``;
    const json = parseAndExport(source, frontmatter);
    const parsed = JSON.parse(json);
    expect(parsed.meals.length).toBe(1);
    expect(parsed.meals[0].header).toBe('Breakfast');
  });
});