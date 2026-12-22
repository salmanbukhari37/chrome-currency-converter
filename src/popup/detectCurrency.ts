import { isSourceCurrency } from '../shared/currencies';
import type { DetectCurrencyMessage } from '../shared/messages';
import { saveDetectedCurrency } from '../storage/store';

/**
 * Asks the Steam page behind the popup which currency it shows and remembers the
 * answer. On any other page nobody replies, and the last answer stays in use.
 */
export async function detectCurrency(): Promise<void> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined) return;
    const reply = await chrome.tabs.sendMessage<DetectCurrencyMessage, unknown>(tab.id, {
      type: 'detect-currency',
    });
    if (isSourceCurrency(reply)) await saveDetectedCurrency(reply);
  } catch {
    // Not a Steam page, or one opened before the extension was installed.
  }
}
