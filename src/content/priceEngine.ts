import { convertToPkr, formatPkr } from '../services/conversion';
import { getEffectiveRate, type EffectiveRate, type RateSettings } from '../services/effectiveRate';
import { calculateCost, hasCharges } from '../services/paymentCost';
import type { RateSnapshot } from '../services/exchangeRates';
import type { Settings } from '../storage/settings';
import type { SiteAdapter } from './adapters/types';
import { parsePrice, type CurrencyContext, type ParsedPrice } from './parsers/priceParser';
import { clearEstimate, renderEstimate } from './renderers/priceRenderer';

/** Milliseconds. */
const CONTEXT_LIFETIME = 50;

export interface EngineInput {
  adapter: SiteAdapter;
  document: Document;
  settings: Settings;
  rates: RateSnapshot | null;
  now: number;
}

/** Finds the price an element shows and draws (or removes) its estimate. */
export function createPriceEngine({ adapter, document, settings, rates, now }: EngineInput) {
  const userCurrency = settings.sourceCurrency === 'auto' ? null : settings.sourceCurrency;
  const rateSettings: RateSettings =
    settings.rateMode === 'card' && !adapter.spendsWallet
      ? { ...settings, rateMode: 'automatic' }
      : settings;

  // Single-page sites can switch currency without a reload, so this is read again
  // for each batch of work, but not for each of its many prices.
  let context: CurrencyContext | null = null;
  let contextReadAt = 0;
  function getContext(): CurrencyContext {
    const time = performance.now();
    if (!context || time - contextReadAt > CONTEXT_LIFETIME) {
      context = { pageCurrency: adapter.getPageCurrency(document), userCurrency };
      contextReadAt = time;
    }
    return context;
  }

  function readPrice(element: Element | null): ParsedPrice | null {
    // A price element holds text only. This keeps wrappers and sentences out.
    if (!element || element.childElementCount > 0) return null;
    const text = element.textContent;
    return adapter.isPriceText(text) ? parsePrice(text, getContext()) : null;
  }

  function isOriginalPrice(element: Element, price: ParsedPrice): boolean {
    if (element.matches(adapter.originalPriceSelector)) return true;
    // Hashed React markup: the higher of two adjacent prices is the crossed-out one.
    const next = readPrice(element.nextElementSibling);
    return next !== null && next.currency === price.currency && next.amount < price.amount;
  }

  const { charges } = settings;
  const charged = hasCharges(charges);
  const toText = (pkr: number) => formatPkr(pkr, settings.decimalPlaces);

  /** The estimate including charges, or null when it cannot be calculated. */
  function format(price: ParsedPrice, rate: EffectiveRate, wholePayment: boolean): string | null {
    const texts: string[] = [];
    for (const amount of [price.amount, price.maxAmount]) {
      if (amount === undefined) continue;
      const base = convertToPkr(amount, rate.pkrPerUnit);
      if (base === null) return null;
      texts.push(toText(calculateCost(base, charges, wholePayment).total));
    }
    return texts.join(' – ');
  }

  function describeCharges(
    price: ParsedPrice,
    rate: EffectiveRate,
    wholePayment: boolean,
  ): string[] {
    const base = convertToPkr(price.amount, rate.pkrPerUnit);
    if (!charged || base === null) return [];
    if (price.maxAmount !== undefined) return ['Includes your charges.'];
    const cost = calculateCost(base, charges, wholePayment);
    const lines = [`Converted price: ${toText(cost.base)}`];
    if (cost.bank > 0) lines.push(`Bank charges (${charges.bankPercent}%): ${toText(cost.bank)}`);
    if (cost.tax > 0) lines.push(`Transaction tax (${charges.taxPercent}%): ${toText(cost.tax)}`);
    if (cost.fixedFee > 0) lines.push(`Fixed fee: ${toText(cost.fixedFee)}`);
    else if (charges.fixedFee > 0) lines.push('Fixed fee: added once, to the cart total');
    lines.push(`${wholePayment ? 'Estimated payment' : 'With charges'}: ${toText(cost.total)}`);
    return lines;
  }

  function describe(
    element: Element,
    price: ParsedPrice,
    rate: EffectiveRate,
    wholePayment: boolean,
  ): string {
    const lines = [`Estimate only, not an official ${adapter.name} price.`];
    if (!settings.showOriginalPrice)
      lines.push(`${adapter.name} price: ${element.textContent.trim()}`);
    lines.push(...describeCharges(price, rate, wholePayment));
    const previous = element.previousElementSibling;
    const original = readPrice(previous);
    if (previous && original && isOriginalPrice(previous, original)) {
      const text = format(original, rate, wholePayment);
      if (text) lines.push(`Before discount: ≈ ${text}`);
    }
    const card = settings.giftCards[price.currency];
    if (rate.kind === 'card' && card) {
      lines.push(
        `Your gift card: $${card.paidUsd} for ${card.value} ${price.currency}`,
        `1 ${price.currency} = ${rate.pkrPerUnit.toFixed(4)} PKR`,
      );
    } else if (rate.kind === 'manual') {
      lines.push(`Your manual rate: 1 ${price.currency} = ${rate.pkrPerUnit} PKR`);
    } else if (rates) {
      const date = new Date(rates.providerUpdatedAt).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      const age = rate.kind === 'stale' ? 'outdated, ' : '';
      lines.push(`1 ${price.currency} = ${rate.pkrPerUnit.toFixed(4)} PKR (${age}${date})`);
    }
    return lines.join('\n');
  }

  return function processElement(element: Element): void {
    const price = readPrice(element);
    if (!price || element.closest(adapter.excludedSelector) || isOriginalPrice(element, price)) {
      clearEstimate(element);
      return;
    }
    const layout = adapter.getLayout(element);
    const rate = getEffectiveRate(price.currency, rateSettings, rates, now);
    const wholePayment = adapter.isWholePayment(element);
    const text = rate && format(price, rate, wholePayment);
    if (!text) {
      renderEstimate(element, {
        currency: price.currency,
        text: 'PKR n/a',
        tooltip: `No ${price.currency} to PKR exchange rate is available yet. Open Steam PKR Converter to retry.`,
        state: 'unavailable',
        layout,
        hideOriginal: false,
      });
      return;
    }
    renderEstimate(element, {
      currency: price.currency,
      // "total" tells the final payment apart from a plain conversion.
      text: `≈ ${text}${charged && wholePayment ? ' total' : ''}`,
      tooltip: describe(element, price, rate, wholePayment),
      state: rate.kind,
      layout,
      hideOriginal: !settings.showOriginalPrice,
    });
  };
}
