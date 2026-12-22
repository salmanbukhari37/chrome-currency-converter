import type { SourceCurrency } from '../shared/currencies';
import type { Settings } from '../storage/settings';
import { isStale, type RateSnapshot } from './exchangeRates';

export interface EffectiveRate {
  pkrPerUnit: number;
  kind: 'manual' | 'card' | 'fresh' | 'stale';
}

export type RateSettings = Pick<Settings, 'rateMode' | 'manualRates' | 'giftCards'>;

/**
 * The rate to use for a currency right now, or null when there is none. A currency
 * without its own manual rate or gift card uses the automatic rate.
 */
export function getEffectiveRate(
  currency: SourceCurrency,
  settings: RateSettings,
  rates: RateSnapshot | null,
  now: number,
): EffectiveRate | null {
  const manual = settings.manualRates[currency];
  if (settings.rateMode === 'manual' && manual !== undefined) {
    return { pkrPerUnit: manual, kind: 'manual' };
  }
  if (!rates) return null;
  const stale = isStale(rates, now);

  const card = settings.giftCards[currency];
  const usdRate = rates.pkrPerUnit.USD;
  if (settings.rateMode === 'card' && card && usdRate !== undefined) {
    // Following the dollar keeps the result current without entering the card again.
    if (card.value > 0 && card.paidUsd > 0) {
      const pkrPerUnit = (card.paidUsd / card.value) * usdRate;
      return { pkrPerUnit, kind: stale ? 'stale' : 'card' };
    }
  }
  const automatic = rates.pkrPerUnit[currency];
  if (automatic === undefined) return null;
  return { pkrPerUnit: automatic, kind: stale ? 'stale' : 'fresh' };
}
