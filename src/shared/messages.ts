import type { RefreshOutcome } from '../services/rateRefresher';
import { isPositiveFinite, isSourceCurrency, type SourceCurrency } from './currencies';
import { isRecord } from './isRecord';

export interface RefreshRatesMessage {
  type: 'refresh-rates';
}

export type RefreshRatesResponse = RefreshOutcome;

/** Sent to a supported page, which replies with a PageInfo. */
export interface DescribePageMessage {
  type: 'describe-page';
}

export interface PageGiftCard {
  currency: SourceCurrency;
  value: number;
  paidUsd: number;
}

export interface PageInfo {
  /** The currency most prices on the page use. */
  currency: SourceCurrency | null;
  /** The gift card selected on a marketplace page. */
  giftCard: PageGiftCard | null;
}

export function parsePageInfo(value: unknown): PageInfo {
  const raw = isRecord(value) ? value : {};
  const card = isRecord(raw.giftCard) ? raw.giftCard : {};
  return {
    currency: isSourceCurrency(raw.currency) ? raw.currency : null,
    giftCard:
      isSourceCurrency(card.currency) &&
      isPositiveFinite(card.value) &&
      isPositiveFinite(card.paidUsd)
        ? { currency: card.currency, value: card.value, paidUsd: card.paidUsd }
        : null,
  };
}

/** True only for messages from this extension's own pages, not from content scripts. */
export function isFromExtensionPage(sender: chrome.runtime.MessageSender): boolean {
  return (
    sender.id === chrome.runtime.id && (sender.url?.startsWith(chrome.runtime.getURL('')) ?? false)
  );
}
