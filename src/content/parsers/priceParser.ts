import type { SourceCurrency } from '../../shared/currencies';

export interface ParsedPrice {
  currency: SourceCurrency;
  amount: number;
  /** Upper bound, present only for ranges such as "₹ 100 - ₹ 500". */
  maxAmount?: number;
}

export interface CurrencyContext {
  /** ISO code from page metadata. May be a currency this extension does not support. */
  pageCurrency: string | null;
  /** Currency chosen by the user, or null for automatic detection. */
  userCurrency: SourceCurrency | null;
}

const CLEAR_TOKENS: Readonly<Record<string, SourceCurrency>> = {
  '₹': 'INR',
  INR: 'INR',
  US$: 'USD',
  USD: 'USD',
  '£': 'GBP',
  GBP: 'GBP',
  '€': 'EUR',
  EUR: 'EUR',
  AED: 'AED',
  'د.إ': 'AED',
  SAR: 'SAR',
  SR: 'SAR',
  'ر.س': 'SAR',
};

const TOKEN = String.raw`₹|INR|US\$|USD|\$|£|GBP|€|EUR|AED|د\.إ|SAR|SR|ر\.س|Rs\.?`;
const NUMBER = String.raw`\d[\d.,' ]*(?:--)?`;
const PRICE = new RegExp(`^(${TOKEN})? ?(${NUMBER}) ?(${TOKEN})?$`, 'i');
const RANGE_SEPARATOR = / ?[-–—] ?(?=\D{0,4}\d)| to /i;
const MAX_LENGTH = 48;

/** Parses a number whose separators may follow Western, European or Indian conventions. */
export function parseAmount(input: string): number | null {
  const text = input
    .trim()
    .replace(/[.,]--$/, '')
    .replace(/(?<=\d)[' ](?=\d{3}(?!\d))/g, '');
  if (!/^\d[\d.,]*\d$|^\d$/.test(text)) return null;

  const lastSeparator = Math.max(text.lastIndexOf('.'), text.lastIndexOf(','));
  if (lastSeparator < 0) return Number(text);

  const separator = text.charAt(lastSeparator);
  const digitsAfter = text.length - lastSeparator - 1;
  const isDecimal = digitsAfter <= 2;
  const integerPart = isDecimal ? text.slice(0, lastSeparator) : text;
  const fraction = isDecimal ? text.slice(lastSeparator + 1) : '';

  const grouping = isDecimal ? (separator === '.' ? ',' : '.') : separator;
  const groups = integerPart.split(grouping);
  const [first = '', ...rest] = groups;
  if (!/^\d+$/.test(first)) return null;
  if (rest.length > 0) {
    // Western grouping is 1,234,567 and Indian grouping is 12,34,567.
    const last = rest.pop() ?? '';
    const valid =
      /^[1-9]\d{0,2}$/.test(first) &&
      /^\d{3}$/.test(last) &&
      (rest.every((group) => /^\d{3}$/.test(group)) ||
        rest.every((group) => /^\d{2}$/.test(group)));
    if (!valid) return null;
  }
  return Number(`${groups.join('')}.${fraction || '0'}`);
}

/**
 * Dollar and pound prices use a point for decimals, so "$1.234" is a unit price and
 * not a thousand. Neither reading is certain enough to show.
 */
function isAmbiguousAmount(text: string, currency: SourceCurrency | null): boolean {
  return (currency === 'USD' || currency === 'GBP') && /^\d{1,3}\.\d{3}$/.test(text.trim());
}

function resolveToken(token: string, context: CurrencyContext): SourceCurrency | null {
  const key = token.toUpperCase();
  const clear = CLEAR_TOKENS[key];
  if (clear) return clear;

  if (key === '$') {
    if (context.userCurrency === 'USD') return 'USD';
    // Steam prefixes every other dollar (A$, CDN$, HK$...), so a bare "$" is USD
    // unless the page itself states a different currency.
    return context.pageCurrency === null || context.pageCurrency === 'USD' ? 'USD' : null;
  }
  // "Rs" is shared by the Indian, Pakistani, Sri Lankan and Nepalese rupees.
  return context.userCurrency === 'INR' || context.pageCurrency === 'INR' ? 'INR' : null;
}

function parseSingle(
  text: string,
  context: CurrencyContext,
): { currency: SourceCurrency | null; hasToken: boolean; amount: number } | null {
  const match = PRICE.exec(text);
  if (!match?.[2]) return null;
  const amount = parseAmount(match[2]);
  if (amount === null) return null;

  const tokens = [match[1], match[3]].filter((token) => token !== undefined);
  // "$7.99 USD" carries two tokens. A currency code is clear, so it is tried first.
  const clear = tokens.map((token) => CLEAR_TOKENS[token.toUpperCase()]).filter(Boolean);
  if (new Set(clear).size > 1) return null;
  if (clear[0]) {
    const other = tokens.find((token) => !CLEAR_TOKENS[token.toUpperCase()]);
    if (other === '$' && clear[0] !== 'USD') return null;
    if (isAmbiguousAmount(match[2], clear[0])) return null;
    return { currency: clear[0], hasToken: true, amount };
  }
  const [token] = tokens;
  const currency = token ? resolveToken(token, context) : null;
  if (isAmbiguousAmount(match[2], currency)) return null;
  return {
    currency,
    hasToken: token !== undefined,
    amount,
  };
}

/**
 * Parses text that consists of a price and nothing else. Anything without a
 * recognised currency (percentages, dates, quantities, "Free") returns null.
 */
export function parsePrice(rawText: string, context: CurrencyContext): ParsedPrice | null {
  // Remove bidirectional marks, then treat every kind of space as a plain one.
  const text = rawText
    .replace(/[\u200e\u200f\u061c]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length === 0 || text.length > MAX_LENGTH || !/\d/.test(text)) return null;

  const single = parseSingle(text, context);
  if (single) {
    return single.currency && single.amount > 0
      ? { currency: single.currency, amount: single.amount }
      : null;
  }

  const parts = text.split(RANGE_SEPARATOR);
  if (parts.length !== 2) return null;
  const low = parseSingle(parts[0] ?? '', context);
  const high = parseSingle(parts[1] ?? '', context);
  if (!low || !high) return null;
  // One side may omit the currency ("₹ 100 - 500"), but an unsupported one is an error.
  if ((low.hasToken && !low.currency) || (high.hasToken && !high.currency)) return null;
  const currency = low.currency ?? high.currency;
  if (!currency || (low.currency && high.currency && low.currency !== high.currency)) return null;
  if (low.amount <= 0 || high.amount <= low.amount) return null;
  return { currency, amount: low.amount, maxAmount: high.amount };
}
