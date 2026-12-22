import {
  isPositiveFinite,
  SOURCE_CURRENCIES,
  isSourceCurrency,
  type SourceCurrency,
} from '../shared/currencies';
import type { Charges } from '../services/paymentCost';
import { isRecord } from '../shared/isRecord';

export const DECIMAL_PLACES = [0, 1, 2] as const;
export type DecimalPlaces = (typeof DECIMAL_PLACES)[number];

export const MAX_MANUAL_RATE = 100_000;
export const MAX_PERCENT = 100;
export const MAX_FIXED_FEE = 1_000_000;
export const MAX_CARD_AMOUNT = 1_000_000;

export const RATE_MODES = ['automatic', 'manual', 'card'] as const;

/** Zero means not entered yet. */
export interface GiftCard {
  /** Everything paid for the card, in US dollars. */
  paidUsd: number;
  /** What the card adds to the wallet, in the wallet's currency. */
  value: number;
}

export interface Settings {
  enabled: boolean;
  /**
   * Resolves symbols that several currencies share; never overrides a clear one.
   * It also selects the currency whose rate the popup shows.
   */
  sourceCurrency: 'auto' | SourceCurrency;
  decimalPlaces: DecimalPlaces;
  showOriginalPrice: boolean;
  /** Currencies without a matching entry below keep using the automatic rate. */
  rateMode: (typeof RATE_MODES)[number];
  /** PKR per unit. */
  manualRates: Partial<Record<SourceCurrency, number>>;
  giftCards: Partial<Record<SourceCurrency, GiftCard>>;
  charges: Charges;
  /** Popup only. Steam itself is always dark. */
  theme: 'dark' | 'light';
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  enabled: true,
  sourceCurrency: 'auto',
  decimalPlaces: 0,
  showOriginalPrice: true,
  rateMode: 'automatic',
  manualRates: {},
  giftCards: {},
  charges: { bankPercent: 0, taxPercent: 0, fixedFee: 0 },
  theme: 'dark',
};

export function isValidManualRate(value: unknown): value is number {
  return isPositiveFinite(value) && value <= MAX_MANUAL_RATE;
}

/** Reads what a person typed. Returns null unless it is a plain number from 0 to `max`. */
export function parseNumber(input: string, max: number): number | null {
  const text = input.trim();
  if (!/^(\d+\.?\d*|\.\d+)$/.test(text)) return null;
  const value = Number(text);
  return value <= max ? value : null;
}

export function parseManualRate(input: string): number | null {
  const value = parseNumber(input, MAX_MANUAL_RATE);
  return isValidManualRate(value) ? value : null;
}

function isAmount(value: unknown, max: number): value is number {
  return typeof value === 'number' && value >= 0 && value <= max;
}

function parseGiftCards(value: unknown): Settings['giftCards'] {
  const cards: Settings['giftCards'] = {};
  if (!isRecord(value)) return cards;
  for (const currency of SOURCE_CURRENCIES) {
    const card = value[currency];
    if (!isRecord(card)) continue;
    const { paidUsd, value: worth } = card;
    if (isAmount(paidUsd, MAX_CARD_AMOUNT) && isAmount(worth, MAX_CARD_AMOUNT)) {
      cards[currency] = { paidUsd, value: worth };
    }
  }
  return cards;
}

function parseCharges(value: unknown): Charges {
  const raw = isRecord(value) ? value : {};
  const read = (key: keyof Charges, max: number) => {
    const stored = raw[key];
    return isAmount(stored, max) ? stored : DEFAULT_SETTINGS.charges[key];
  };
  return {
    bankPercent: read('bankPercent', MAX_PERCENT),
    taxPercent: read('taxPercent', MAX_PERCENT),
    fixedFee: read('fixedFee', MAX_FIXED_FEE),
  };
}

/** Accepts anything read from storage and replaces each invalid field with its default. */
export function parseSettings(value: unknown): Settings {
  const raw = isRecord(value) ? value : {};
  const flag = (key: 'enabled' | 'showOriginalPrice') => {
    const stored = raw[key];
    return typeof stored === 'boolean' ? stored : DEFAULT_SETTINGS[key];
  };
  const manualRates: Settings['manualRates'] = {};
  if (isRecord(raw.manualRates)) {
    for (const currency of SOURCE_CURRENCIES) {
      const rate = raw.manualRates[currency];
      if (isValidManualRate(rate)) manualRates[currency] = rate;
    }
  }
  return {
    enabled: flag('enabled'),
    sourceCurrency: isSourceCurrency(raw.sourceCurrency)
      ? raw.sourceCurrency
      : DEFAULT_SETTINGS.sourceCurrency,
    decimalPlaces:
      DECIMAL_PLACES.find((places) => places === raw.decimalPlaces) ??
      DEFAULT_SETTINGS.decimalPlaces,
    showOriginalPrice: flag('showOriginalPrice'),
    rateMode:
      RATE_MODES.find((mode) => mode === raw.rateMode) ??
      // Version 1.0.0 stored a switch instead of a mode.
      (raw.useManualRates === true ? 'manual' : DEFAULT_SETTINGS.rateMode),
    manualRates,
    giftCards: parseGiftCards(raw.giftCards),
    charges: parseCharges(raw.charges),
    theme: raw.theme === 'light' ? 'light' : 'dark',
  };
}
