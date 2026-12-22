import { readState, subscribeToState } from '../storage/store';
import { isRecord } from '../shared/isRecord';
import { isFromExtensionPage } from '../shared/messages';
import { findAdapter } from './adapters';
import { createController } from './controller';
import { findMainCurrency } from './detectedCurrency';

const adapter = findAdapter(new URL(location.href));
if (adapter) {
  const apply = createController(adapter, document);
  let changed = false;
  subscribeToState((state) => {
    changed = true;
    apply(state);
  });
  chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    if (!isFromExtensionPage(sender)) return;
    if (isRecord(message) && message.type === 'detect-currency') {
      sendResponse(findMainCurrency(document));
    }
  });
  void readState().then((state) => {
    // A change that arrived during the first read is newer than its result.
    if (!changed) apply(state);
  });
}
