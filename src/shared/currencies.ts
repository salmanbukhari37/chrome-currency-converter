export const SOURCE_CURRENCIES = ['INR', 'USD', 'GBP', 'EUR', 'AED', 'SAR'] as const;
export type SourceCurrency = (typeof SOURCE_CURRENCIES)[number];

export function isSourceCurrency(value: unknown): value is SourceCurrency {
  return (SOURCE_CURRENCIES as readonly unknown[]).includes(value);
}

export function isPositiveFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}
