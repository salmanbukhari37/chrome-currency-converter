import type { RefreshOutcome } from '../services/rateRefresher';

export interface RefreshRatesMessage {
  type: 'refresh-rates';
}

/** Sent to a Steam tab, which replies with a SourceCurrency or null. */
export interface DetectCurrencyMessage {
  type: 'detect-currency';
}

export type RefreshRatesResponse = RefreshOutcome;

/** True only for messages from this extension's own pages, not from content scripts. */
export function isFromExtensionPage(sender: chrome.runtime.MessageSender): boolean {
  return (
    sender.id === chrome.runtime.id && (sender.url?.startsWith(chrome.runtime.getURL('')) ?? false)
  );
}
