import type { SourceCurrency } from '../shared/currencies';
import type { Settings } from '../storage/settings';
import { isStale, type RateSnapshot } from './exchangeRates';

export interface EffectiveRate {
  pkrPerUnit: number;
  kind: 'manual' | 'fresh' | 'stale';
}

/** The rate to use for a currency right now, or null when there is none. */
export function getEffectiveRate(
  currency: SourceCurrency,
  settings: Pick<Settings, 'useManualRates' | 'manualRates'>,
  rates: RateSnapshot | null,
  now: number,
): EffectiveRate | null {
  const manual = settings.manualRates[currency];
  if (settings.useManualRates && manual !== undefined)
    return { pkrPerUnit: manual, kind: 'manual' };
  const automatic = rates?.pkrPerUnit[currency];
  if (!rates || automatic === undefined) return null;
  return { pkrPerUnit: automatic, kind: isStale(rates, now) ? 'stale' : 'fresh' };
}
