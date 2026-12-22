import type { PageInfo } from '../shared/messages';
import type { SiteAdapter } from './adapters/types';
import { findMainCurrency } from './detectedCurrency';
import { parsePrice } from './parsers/priceParser';

/** What the popup needs to know about the page it was opened on. */
export function describePage(adapter: SiteAdapter, document: Document): PageInfo {
  const context = { pageCurrency: adapter.getPageCurrency(document), userCurrency: null };
  const card = adapter.getGiftCard?.(document);
  const value = card && parsePrice(card.value, context);
  const price = card && parsePrice(card.price, context);
  return {
    currency: findMainCurrency(document),
    giftCard:
      value && price?.currency === 'USD'
        ? { currency: value.currency, value: value.amount, paidUsd: price.amount }
        : null,
  };
}
