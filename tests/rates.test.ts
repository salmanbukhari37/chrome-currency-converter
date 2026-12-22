import { describe, expect, it, vi } from 'vitest';
import { convertToPkr, formatPkr } from '../src/services/conversion';
import {
  isExpired,
  isStale,
  parseApiResponse,
  parseRateSnapshot,
  RATES_URL,
} from '../src/services/exchangeRates';
import {
  createRateRefresher,
  parseRateFailure,
  type RefresherDeps,
} from '../src/services/rateRefresher';
import { getEffectiveRate } from '../src/services/effectiveRate';
import { DEFAULT_SETTINGS, parseManualRate, parseSettings } from '../src/storage/settings';
import { HOUR, makePayload, makeRates, NOW } from './helpers';

describe('conversion', () => {
  it('converts and formats', () => {
    expect(convertToPkr(1599, 3.1)).toBeCloseTo(4956.9);
    expect(formatPkr(4956.9, 0)).toBe('Rs. 4,957');
    expect(formatPkr(1234567.891, 2)).toBe('Rs. 1,234,567.89');
  });

  it.each([undefined, 0, -3, NaN, Infinity])('refuses the rate %s', (rate) => {
    expect(convertToPkr(100, rate)).toBeNull();
  });
});

describe('parseApiResponse', () => {
  it('derives the PKR value of every currency', () => {
    const rates = parseApiResponse(makePayload(), NOW);
    expect(rates?.pkrPerUnit.INR).toBe(3);
    expect(rates?.pkrPerUnit.USD).toBeCloseTo(240);
    expect(rates?.fetchedAt).toBe(NOW);
  });

  it('omits a currency with a bad rate instead of guessing', () => {
    const payload = makePayload({ rates: { INR: 1, PKR: 3, USD: 0, EUR: 'x' } });
    expect(parseApiResponse(payload, NOW)?.pkrPerUnit).toEqual({ INR: 3 });
  });

  it.each([
    ['null', null],
    ['an error result', makePayload({ result: 'error' })],
    ['another base', makePayload({ base_code: 'USD' })],
    ['no PKR rate', makePayload({ rates: { INR: 1 } })],
    ['a negative PKR rate', makePayload({ rates: { INR: 1, PKR: -3 } })],
    ['no timestamps', makePayload({ time_last_update_unix: undefined })],
  ])('rejects %s', (_name, payload) => {
    expect(parseApiResponse(payload, NOW)).toBeNull();
  });
});

describe('cache age', () => {
  it('expires at the next provider update and becomes stale after a grace period', () => {
    const rates = makeRates();
    expect(isExpired(rates, rates.nextUpdateAt - 1)).toBe(false);
    expect(isExpired(rates, rates.nextUpdateAt)).toBe(true);
    expect(isStale(rates, rates.nextUpdateAt)).toBe(false);
    expect(isStale(rates, rates.nextUpdateAt + 6 * HOUR)).toBe(true);
  });

  it('never refetches within an hour, nor trusts a far-off update time', () => {
    expect(isExpired(makeRates({ nextUpdateAt: NOW - HOUR, fetchedAt: NOW - 1000 }), NOW)).toBe(
      false,
    );
    const farOff = makeRates({ nextUpdateAt: NOW + 9000 * HOUR, fetchedAt: NOW - 48 * HOUR });
    expect(isExpired(farOff, NOW)).toBe(true);
  });
});

describe('stored values', () => {
  it('rejects corrupt rates and drops bad entries', () => {
    expect(parseRateSnapshot({ pkrPerUnit: {} })).toBeNull();
    expect(parseRateSnapshot('x')).toBeNull();
    const stored = { ...makeRates(), pkrPerUnit: { INR: 3, USD: -1, XXX: 5 } };
    expect(parseRateSnapshot(stored)?.pkrPerUnit).toEqual({ INR: 3 });
    expect(parseRateFailure({ reason: 'other', at: 1, retryAt: 2 })).toBeNull();
  });

  it('replaces each invalid setting with its default', () => {
    expect(parseSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ enabled: 'no', sourceCurrency: 'JPY', decimalPlaces: 9 })).toEqual(
      DEFAULT_SETTINGS,
    );
    const valid = {
      enabled: false,
      sourceCurrency: 'USD',
      decimalPlaces: 2,
      showOriginalPrice: false,
      rateMode: 'card',
      manualRates: { INR: 3.1 },
      giftCards: { INR: { paidUsd: 6.18, value: 500 } },
      charges: { bankPercent: 3, taxPercent: 5, fixedFee: 50 },
      theme: 'light',
    };
    expect(parseSettings(valid)).toEqual(valid);
  });
});

describe('manual rates', () => {
  it('drops stored rates that are unusable', () => {
    const manualRates = { INR: 3.1, USD: 0, EUR: '300', GBP: 1e9, XXX: 5 };
    expect(parseSettings({ manualRates }).manualRates).toEqual({ INR: 3.1 });
  });

  it('accepts plain positive numbers only', () => {
    expect(parseManualRate(' 3.10 ')).toBe(3.1);
    expect(parseManualRate('3.')).toBe(3);
    for (const text of ['', '0', '-3', '3,1', '1e3', 'abc', '100001', '.', 'Infinity']) {
      expect(parseManualRate(text), text).toBeNull();
    }
  });

  it('overrides only its own currency, and only while switched on', () => {
    const rates = makeRates();
    const on = { rateMode: 'manual', manualRates: { INR: 3.5 }, giftCards: {} } as const;
    expect(getEffectiveRate('INR', on, rates, NOW)).toEqual({ pkrPerUnit: 3.5, kind: 'manual' });
    expect(getEffectiveRate('USD', on, rates, NOW)).toEqual({ pkrPerUnit: 280, kind: 'fresh' });
    expect(getEffectiveRate('INR', { ...on, rateMode: 'automatic' }, rates, NOW)?.pkrPerUnit).toBe(
      3,
    );
    expect(getEffectiveRate('INR', on, null, NOW)?.kind).toBe('manual');
    expect(getEffectiveRate('USD', on, null, NOW)).toBeNull();
    expect(getEffectiveRate('USD', on, rates, NOW + 48 * HOUR)?.kind).toBe('stale');
  });
});

describe('gift card rates', () => {
  const card = {
    rateMode: 'card',
    manualRates: { INR: 9 },
    giftCards: { INR: { paidUsd: 6, value: 500 } },
  } as const;

  it('derives the rate from what was paid, and follows the dollar', () => {
    const rate = getEffectiveRate('INR', card, makeRates(), NOW);
    expect(rate?.kind).toBe('card');
    expect(rate?.pkrPerUnit).toBeCloseTo((6 / 500) * 280);
    const dearer = makeRates({ pkrPerUnit: { INR: 3, USD: 300 } });
    expect(getEffectiveRate('INR', card, dearer, NOW)?.pkrPerUnit).toBeCloseTo(3.6);
    expect(getEffectiveRate('INR', card, makeRates(), NOW + 48 * HOUR)?.kind).toBe('stale');
  });

  it('uses the automatic rate for other currencies and incomplete cards', () => {
    expect(getEffectiveRate('USD', card, makeRates(), NOW)?.kind).toBe('fresh');
    const incomplete = { ...card, giftCards: { INR: { paidUsd: 6, value: 0 } } };
    expect(getEffectiveRate('INR', incomplete, makeRates(), NOW)?.kind).toBe('fresh');
    expect(getEffectiveRate('INR', card, null, NOW)).toBeNull();
  });

  it('drops unusable stored cards and keeps the choice made in version 1.0.0', () => {
    const giftCards = { INR: { paidUsd: -1, value: 5 }, USD: { paidUsd: 11, value: 10 }, EUR: 3 };
    expect(parseSettings({ giftCards }).giftCards).toEqual({ USD: { paidUsd: 11, value: 10 } });
    expect(parseSettings({ useManualRates: true }).rateMode).toBe('manual');
    expect(parseSettings({ useManualRates: true, rateMode: 'automatic' }).rateMode).toBe(
      'automatic',
    );
  });
});

describe('refresher', () => {
  type State = Awaited<ReturnType<RefresherDeps['read']>>;

  function setup(respond: () => Promise<Response>, initial: Partial<State> = {}) {
    const state: State = { rates: null, failure: null, ...initial };
    const clock = { now: NOW };
    const fetchMock = vi.fn<typeof fetch>(respond);
    const refresh = createRateRefresher({
      fetch: fetchMock,
      now: () => clock.now,
      read: () => Promise.resolve({ ...state }),
      saveRates: (rates) => {
        state.rates = rates;
        state.failure = null;
        return Promise.resolve();
      },
      saveFailure: (failure) => {
        state.failure = failure;
        return Promise.resolve();
      },
    });
    return { state, clock, fetchMock, refresh };
  }
  const ok = () => Promise.resolve(Response.json(makePayload()));

  it('sends one request for concurrent callers, then uses the cache', async () => {
    const { fetchMock, refresh, state } = setup(ok);
    expect(await Promise.all([refresh(), refresh()])).toEqual(['updated', 'updated']);
    expect(await refresh()).toBe('already-current');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(RATES_URL);
    expect(state.rates?.pkrPerUnit.INR).toBe(3);
  });

  it('keeps old rates when offline, then recovers', async () => {
    const old = makeRates({ nextUpdateAt: NOW - HOUR, fetchedAt: NOW - 24 * HOUR });
    let online = false;
    const { state, clock, refresh } = setup(
      () => (online ? ok() : Promise.reject(new TypeError('offline'))),
      { rates: old },
    );
    expect(await refresh()).toBe('failed');
    expect(state.rates).toBe(old);
    expect(state.failure?.reason).toBe('network');

    online = true;
    expect(await refresh()).toBe('waiting');
    clock.now += 60_000;
    expect(await refresh()).toBe('updated');
    expect(state.failure).toBeNull();
  });

  it('waits out a rate limit for more than 20 minutes', async () => {
    const { clock, fetchMock, refresh } = setup(() =>
      Promise.resolve(new Response('', { status: 429 })),
    );
    await refresh();
    clock.now += 20 * 60_000;
    expect(await refresh()).toBe('waiting');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['http', () => new Response('', { status: 500 })],
    ['invalid-response', () => new Response('<html>')],
    ['invalid-response', () => Response.json({ result: 'success' })],
  ])('reports %s without storing rates', async (reason, respond) => {
    const { state, refresh } = setup(() => Promise.resolve(respond()));
    expect(await refresh()).toBe('failed');
    expect(state.failure?.reason).toBe(reason);
    expect(state.rates).toBeNull();
  });
});
