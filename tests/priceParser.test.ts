import { describe, expect, it } from 'vitest';
import { parseAmount, parsePrice, type CurrencyContext } from '../src/content/parsers/priceParser';

const none: CurrencyContext = { pageCurrency: null, userCurrency: null };

describe('parsePrice', () => {
  it.each([
    ['₹ 439', 'INR', 439],
    ['₹1,599.00', 'INR', 1599],
    ['\n\t\t₹ 4,799\t', 'INR', 4799],
    ['₹\u00a02,199', 'INR', 2199],
    ['₹ 1,09,999', 'INR', 109999],
    ['₹12,34,567.50', 'INR', 1234567.5],
    ['INR 999', 'INR', 999],
    ['$39.99', 'USD', 39.99],
    ['$7.99 USD', 'USD', 7.99],
    ['US$1,234.50', 'USD', 1234.5],
    ['£5.99', 'GBP', 5.99],
    ['39,99€', 'EUR', 39.99],
    ['1.234,56 €', 'EUR', 1234.56],
    ['1 234,56€', 'EUR', 1234.56],
    ['39,--€', 'EUR', 39],
    ['149.00 AED', 'AED', 149],
    ['29.80 SR', 'SAR', 29.8],
    ['SAR 1,149.00', 'SAR', 1149],
  ])('reads %j', (text, currency, amount) => {
    expect(parsePrice(text, none)).toEqual({ currency, amount });
  });

  it.each([
    '',
    '-80%',
    '80%',
    'Free',
    'Free To Play',
    '18 Dec, 2026',
    '4.5',
    '1,099',
    '(88,505)',
    '₹',
    '₹ 0',
    '-₹ 100',
    'A$ 10.00',
    'CDN$ 10.00',
    'HK$ 80',
    'R$ 20,00',
    '¥ 1200',
    '$8 CAD',
    '₹ 100 €',
    '€10 $',
    '$1.234',
    '£0.004',
    '₹ 1,2,3',
    '₹ 12.34.56',
    'Under ₹ 1,500',
    '70% off. ₹2,999.00 normally, discounted to ₹899.00',
  ])('ignores %j', (text) => {
    expect(parsePrice(text, none)).toBeNull();
  });

  it('reads price ranges', () => {
    const range = { currency: 'INR', amount: 100, maxAmount: 1500 };
    expect(parsePrice('₹ 100 - ₹ 1,500', none)).toEqual(range);
    expect(parsePrice('₹100–1,500', none)).toEqual(range);
    expect(parsePrice('₹ 500 - ₹ 100', none)).toBeNull();
    expect(parsePrice('₹ 100 - $ 500', none)).toBeNull();
  });

  it('resolves shared symbols only with supporting evidence', () => {
    expect(parsePrice('$10', { ...none, pageCurrency: 'USD' })?.currency).toBe('USD');
    expect(parsePrice('$10', { ...none, pageCurrency: 'CAD' })).toBeNull();
    expect(parsePrice('$10', { pageCurrency: 'CAD', userCurrency: 'USD' })?.currency).toBe('USD');
    expect(parsePrice('Rs. 500', none)).toBeNull();
    expect(parsePrice('Rs. 500', { ...none, pageCurrency: 'INR' })?.currency).toBe('INR');
    expect(parsePrice('Rs 500', { ...none, userCurrency: 'INR' })?.currency).toBe('INR');
  });

  it('never lets the user setting override a clear symbol', () => {
    expect(parsePrice('€5,00', { ...none, userCurrency: 'INR' })?.currency).toBe('EUR');
  });
});

describe('parseAmount', () => {
  it('rejects malformed grouping', () => {
    for (const text of ['1,2345', '0,123', '1,23,45', '1.2.3', '12,', '']) {
      expect(parseAmount(text), text).toBeNull();
    }
  });
});
