import { isPositiveFinite } from '../shared/currencies';
import { isRecord } from '../shared/isRecord';
import { isExpired, parseApiResponse, RATES_URL, type RateSnapshot } from './exchangeRates';

const MINUTE = 60_000;
const TIMEOUT = 10_000;

const FAILURE_REASONS = ['network', 'rate-limited', 'http', 'invalid-response'] as const;
export type FailureReason = (typeof FAILURE_REASONS)[number];

export interface RateFailure {
  reason: FailureReason;
  at: number;
  /** No request is sent before this time, whether automatic or manual. */
  retryAt: number;
}

export type RefreshOutcome = 'updated' | 'already-current' | 'waiting' | 'failed';

export interface RefresherDeps {
  fetch: typeof fetch;
  now: () => number;
  read: () => Promise<{ rates: RateSnapshot | null; failure: RateFailure | null }>;
  saveRates: (rates: RateSnapshot) => Promise<void>;
  saveFailure: (failure: RateFailure) => Promise<void>;
}

export function parseRateFailure(value: unknown): RateFailure | null {
  if (!isRecord(value)) return null;
  const { at, retryAt } = value;
  const reason = FAILURE_REASONS.find((known) => known === value.reason);
  if (!reason || !isPositiveFinite(at) || !isPositiveFinite(retryAt)) return null;
  return { reason, at, retryAt };
}

async function download(
  deps: RefresherDeps,
): Promise<{ rates: RateSnapshot } | { reason: FailureReason }> {
  let response: Response;
  try {
    response = await deps.fetch(RATES_URL, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(TIMEOUT),
    });
  } catch {
    return { reason: 'network' };
  }
  if (response.status === 429) return { reason: 'rate-limited' };
  if (!response.ok) return { reason: 'http' };
  const payload: unknown = await response.json().catch(() => null);
  const rates = parseApiResponse(payload, deps.now());
  return rates ? { rates } : { reason: 'invalid-response' };
}

/** Returns a refresh function that shares one request between concurrent callers. */
export function createRateRefresher(deps: RefresherDeps): () => Promise<RefreshOutcome> {
  let inFlight: Promise<RefreshOutcome> | null = null;

  async function refresh(): Promise<RefreshOutcome> {
    const { rates, failure } = await deps.read();
    const now = deps.now();
    if (rates && !isExpired(rates, now)) return 'already-current';
    if (failure && now >= failure.at && now < failure.retryAt) return 'waiting';

    const result = await download(deps);
    if ('rates' in result) {
      await deps.saveRates(result.rates);
      return 'updated';
    }
    // The provider lifts a rate limit after 20 minutes.
    const wait = result.reason === 'rate-limited' ? 21 * MINUTE : MINUTE;
    const at = deps.now();
    await deps.saveFailure({ reason: result.reason, at, retryAt: at + wait });
    return 'failed';
  }

  return () => {
    inFlight ??= refresh().finally(() => {
      inFlight = null;
    });
    return inFlight;
  };
}
