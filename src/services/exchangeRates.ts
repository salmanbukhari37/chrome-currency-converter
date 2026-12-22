import {
  isPositiveFinite,
  isSourceCurrency,
  SOURCE_CURRENCIES,
  type SourceCurrency,
} from '../shared/currencies';
import { isRecord } from '../shared/isRecord';

export const RATES_URL = 'https://open.er-api.com/v6/latest/INR';

const HOUR = 3_600_000;
/** The provider documents hourly requests as always acceptable. */
export const MIN_FETCH_INTERVAL = HOUR;
/** Bounds a wrong "next update" value so it can never freeze the cache. */
const MAX_CACHE_AGE = 48 * HOUR;
/** Allows for a late provider update or a sleeping computer before warning the user. */
const STALE_GRACE = 6 * HOUR;

export interface RateSnapshot {
  /** PKR value of one unit of each currency. */
  pkrPerUnit: Partial<Record<SourceCurrency, number>>;
  /** When the provider published these rates (ms). */
  providerUpdatedAt: number;
  /** When the provider expects to publish the next ones (ms). */
  nextUpdateAt: number;
  /** When this extension downloaded them (ms). */
  fetchedAt: number;
}

/** Validates an API payload. Returns null when it cannot be trusted. */
export function parseApiResponse(payload: unknown, now: number): RateSnapshot | null {
  if (!isRecord(payload) || payload.result !== 'success' || payload.base_code !== 'INR')
    return null;
  const { rates, time_last_update_unix: updated, time_next_update_unix: next } = payload;
  if (!isRecord(rates) || !isPositiveFinite(rates.PKR) || rates.INR !== 1) return null;
  if (!isPositiveFinite(updated) || !isPositiveFinite(next) || next <= updated) return null;

  const pkrPerUnit: RateSnapshot['pkrPerUnit'] = {};
  for (const currency of SOURCE_CURRENCIES) {
    const unitsPerInr = rates[currency];
    if (isPositiveFinite(unitsPerInr)) pkrPerUnit[currency] = rates.PKR / unitsPerInr;
  }
  return {
    pkrPerUnit,
    providerUpdatedAt: updated * 1000,
    nextUpdateAt: next * 1000,
    fetchedAt: now,
  };
}

/** Validates a snapshot read back from storage. */
export function parseRateSnapshot(value: unknown): RateSnapshot | null {
  if (!isRecord(value) || !isRecord(value.pkrPerUnit)) return null;
  const { providerUpdatedAt, nextUpdateAt, fetchedAt } = value;
  if (
    !isPositiveFinite(providerUpdatedAt) ||
    !isPositiveFinite(nextUpdateAt) ||
    !isPositiveFinite(fetchedAt)
  ) {
    return null;
  }
  const pkrPerUnit: RateSnapshot['pkrPerUnit'] = {};
  for (const [currency, rate] of Object.entries(value.pkrPerUnit)) {
    if (isSourceCurrency(currency) && isPositiveFinite(rate)) pkrPerUnit[currency] = rate;
  }
  return { pkrPerUnit, providerUpdatedAt, nextUpdateAt, fetchedAt };
}

/** Earliest time at which asking the provider again could return new data. */
export function nextFetchAt(rates: RateSnapshot): number {
  return Math.min(
    Math.max(rates.nextUpdateAt, rates.fetchedAt + MIN_FETCH_INTERVAL),
    rates.fetchedAt + MAX_CACHE_AGE,
  );
}

export function isExpired(rates: RateSnapshot, now: number): boolean {
  // A fetch time in the future means the system clock moved back; do not trust it.
  return now >= nextFetchAt(rates) || rates.fetchedAt > now + HOUR;
}

export function isStale(rates: RateSnapshot, now: number): boolean {
  return now >= rates.nextUpdateAt + STALE_GRACE;
}
