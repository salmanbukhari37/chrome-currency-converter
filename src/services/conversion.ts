import { isPositiveFinite } from '../shared/currencies';

/** Returns null rather than a misleading figure when either input is unusable. */
export function convertToPkr(amount: number, pkrPerUnit: number | undefined): number | null {
  if (!isPositiveFinite(amount) || !isPositiveFinite(pkrPerUnit)) return null;
  const result = amount * pkrPerUnit;
  return Number.isFinite(result) ? result : null;
}

const formatters = new Map<number, Intl.NumberFormat>();

export function formatPkr(amount: number, decimalPlaces: number): string {
  let formatter = formatters.get(decimalPlaces);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: decimalPlaces,
      maximumFractionDigits: decimalPlaces,
    });
    formatters.set(decimalPlaces, formatter);
  }
  return `Rs. ${formatter.format(amount)}`;
}
