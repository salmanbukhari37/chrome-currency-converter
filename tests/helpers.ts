import type { RateSnapshot } from '../src/services/exchangeRates';

export const HOUR = 3_600_000;
export const NOW = Date.UTC(2026, 11, 22, 8);

/** Illustrative rates for tests only. */
export function makeRates(overrides: Partial<RateSnapshot> = {}): RateSnapshot {
  return {
    pkrPerUnit: { INR: 3, USD: 280 },
    providerUpdatedAt: NOW - 8 * HOUR,
    nextUpdateAt: NOW + 16 * HOUR,
    fetchedAt: NOW - HOUR,
    ...overrides,
  };
}

export function makePayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    result: 'success',
    base_code: 'INR',
    time_last_update_unix: (NOW - 8 * HOUR) / 1000,
    time_next_update_unix: (NOW + 16 * HOUR) / 1000,
    rates: { INR: 1, PKR: 3, USD: 0.0125, GBP: 0.01, EUR: 0.01, AED: 0.04, SAR: 0.04 },
    ...overrides,
  };
}
