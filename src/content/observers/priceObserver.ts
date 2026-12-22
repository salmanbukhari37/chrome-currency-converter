import { ATTRIBUTE } from '../renderers/priceRenderer';

const BATCH_DELAY = 60;
/** Longest uninterrupted work, leaving room in a 16 ms frame for the page itself. */
const SLICE_BUDGET = 6;

export interface PriceObserver {
  stop(): void;
}

/**
 * Passes every element that may show a price to `processElement`: first for the
 * whole of `root`, then only for the parts of it that change.
 */
export function observePrices(
  root: Element,
  processElement: (element: Element) => void,
): PriceObserver {
  const document = root.ownerDocument;
  const pending = new Set<Node>([root]);
  let walker: TreeWalker | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  function visitText(text: Node): void {
    if (text.parentElement && /\d/.test(text.nodeValue ?? '')) processElement(text.parentElement);
  }

  /** Re-checks an element whose own content changed, plus the price it may be paired with. */
  function visitChanged(element: Element): void {
    for (const item of [element.previousElementSibling, element, element.nextElementSibling]) {
      if (!item || item.childElementCount > 0) {
        if (item?.hasAttribute(ATTRIBUTE.text)) processElement(item);
        continue;
      }
      if (item.hasAttribute(ATTRIBUTE.text) || /\d/.test(item.textContent)) processElement(item);
    }
  }

  function runSlice(): void {
    timer = undefined;
    const deadline = performance.now() + SLICE_BUDGET;
    while (!stopped) {
      if (walker) {
        const text = walker.nextNode();
        if (text) visitText(text);
        else walker = null;
      } else {
        const next = pending.values().next();
        if (next.done) return;
        pending.delete(next.value);
        if (next.value.isConnected) {
          if (next.value instanceof Element) visitChanged(next.value);
          walker = document.createTreeWalker(next.value, NodeFilter.SHOW_TEXT);
          if (next.value.nodeType === Node.TEXT_NODE) visitText(next.value);
        }
      }
      if (performance.now() >= deadline) {
        timer = setTimeout(runSlice, 0);
        return;
      }
    }
  }

  const observer = new MutationObserver((records) => {
    for (const { type, target, addedNodes } of records) {
      if (type === 'characterData') {
        if (target.parentElement) pending.add(target.parentElement);
        continue;
      }
      for (const node of addedNodes) if (node instanceof Element) pending.add(node);
      // Text-only elements had their text replaced. Larger containers are covered
      // by their added nodes, so they are not walked again.
      if (target instanceof Element) {
        if (target.childElementCount === 0) pending.add(target);
        else if (target.hasAttribute(ATTRIBUTE.text)) processElement(target);
      }
    }
    // A fixed delay (not a debounce) keeps constant page activity from starving updates.
    if (pending.size > 0) timer ??= setTimeout(runSlice, BATCH_DELAY);
  });

  observer.observe(root, { childList: true, characterData: true, subtree: true });
  runSlice();

  return {
    stop() {
      stopped = true;
      observer.disconnect();
      clearTimeout(timer);
      pending.clear();
      walker = null;
    },
  };
}
