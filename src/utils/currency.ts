// Parse a formatted price string like "$14.15" into integer cents to avoid floating-point issues.
export function parsePriceToCents(rawText: string): number {
  const normalized = rawText.replace(/[^0-9.-]+/g, '').trim();
  const parsed = Number.parseFloat(normalized);

  if (Number.isNaN(parsed)) {
    throw new Error(`Could not parse price from "${rawText}"`);
  }

  return Math.round(parsed * 100);
}

// Convert a numeric API price (e.g. 14.15) to integer cents (1415).
export function dollarsToCents(amount: number): number {
  if (!Number.isFinite(amount)) {
    throw new Error(`Invalid price amount: ${String(amount)}`);
  }
  return Math.round(amount * 100);
}
