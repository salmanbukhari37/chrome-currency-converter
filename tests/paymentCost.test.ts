import { describe, expect, it } from 'vitest';
import { calculateCost, hasCharges } from '../src/services/paymentCost';
import { DEFAULT_SETTINGS, parseNumber, parseSettings } from '../src/storage/settings';

const none = DEFAULT_SETTINGS.charges;

describe('calculateCost', () => {
  it('adds nothing by default', () => {
    expect(hasCharges(none)).toBe(false);
    expect(calculateCost(1000, none, true).total).toBe(1000);
  });

  it('applies both percentages to the base price and adds the fee', () => {
    const cost = calculateCost(1000, { bankPercent: 3, taxPercent: 5, fixedFee: 50 }, true);
    expect(cost).toEqual({ base: 1000, bank: 30, tax: 50, fixedFee: 50, total: 1130 });
  });

  it('leaves the fee out of a price that is only part of a payment', () => {
    const cost = calculateCost(1000, { bankPercent: 2.5, taxPercent: 0, fixedFee: 50 }, false);
    expect(cost).toMatchObject({ fixedFee: 0, total: 1025 });
  });

  it('charges a cart one fee, not one per item', () => {
    const charges = { bankPercent: 4, taxPercent: 0, fixedFee: 50 };
    const items = [500, 700, 800];
    const itemTotals = items.map((base) => calculateCost(base, charges, false).total);
    const cart = calculateCost(2000, charges, true).total;
    expect(cart).toBe(itemTotals.reduce((sum, total) => sum + total, 0) + 50);
  });
});

describe('charge settings', () => {
  it('replaces unusable stored values with zero', () => {
    const charges = { bankPercent: -1, taxPercent: 101, fixedFee: NaN };
    expect(parseSettings({ charges }).charges).toEqual(none);
    expect(parseSettings({ charges: { bankPercent: 3.5 } }).charges).toEqual({
      ...none,
      bankPercent: 3.5,
    });
  });

  it('accepts typed numbers within range only', () => {
    expect(parseNumber('0', 100)).toBe(0);
    expect(parseNumber('2.5', 100)).toBe(2.5);
    for (const text of ['', '-1', '101', '5%', '1,5']) {
      expect(parseNumber(text, 100), text).toBeNull();
    }
  });
});
