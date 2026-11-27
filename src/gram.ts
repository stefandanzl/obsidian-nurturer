/**
 * Parsing Utilities
 */
export function parseGrams(value: string): number {
  const str = typeof value === 'string' ? value : String(value ?? '');
  const match = str.match(/(\d+(\.\d+)?)/);
  return match ? parseFloat(match[0]) : NaN;
}

export function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}