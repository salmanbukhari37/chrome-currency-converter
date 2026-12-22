import type { ExtensionState } from '../storage/store';
import type { SiteAdapter } from './adapters/types';
import { observePrices, type PriceObserver } from './observers/priceObserver';
import { createPriceEngine } from './priceEngine';
import { clearAllEstimates } from './renderers/priceRenderer';

/** Applies extension state to a page. Each call fully replaces the previous one. */
export function createController(adapter: SiteAdapter, document: Document) {
  let observer: PriceObserver | null = null;

  return function apply({ settings, rates }: Pick<ExtensionState, 'settings' | 'rates'>): void {
    observer?.stop();
    observer = null;
    if (!settings.enabled) {
      clearAllEstimates(document);
      return;
    }
    observer = observePrices(
      document.body,
      createPriceEngine({ adapter, document, settings, rates, now: Date.now() }),
    );
  };
}
