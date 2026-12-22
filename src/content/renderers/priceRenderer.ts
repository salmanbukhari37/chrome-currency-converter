import type { SourceCurrency } from '../../shared/currencies';
import type { PriceLayout } from '../adapters/types';

export const ATTRIBUTE = {
  text: 'data-spkr',
  state: 'data-spkr-state',
  layout: 'data-spkr-layout',
  title: 'data-spkr-title',
  currency: 'data-spkr-currency',
  /** Present when the user chose to see the PKR estimate alone. */
  only: 'data-spkr-only',
} as const;

export interface Estimate {
  currency: SourceCurrency;
  text: string;
  tooltip: string;
  state: 'fresh' | 'stale' | 'manual' | 'card' | 'unavailable';
  layout: PriceLayout;
  hideOriginal: boolean;
}

/*
 * An estimate is stored in attributes and drawn by content.css with ::after.
 * No node is added to the page, so React hydration and re-rendering cannot
 * break, a price can never have two estimates, and the observer (which ignores
 * attributes) never reacts to this extension's own work.
 */

function setAttribute(element: Element, name: string, value: string): void {
  if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

export function renderEstimate(element: Element, estimate: Estimate): void {
  setAttribute(element, ATTRIBUTE.text, estimate.text);
  setAttribute(element, ATTRIBUTE.currency, estimate.currency);
  setAttribute(element, ATTRIBUTE.state, estimate.state);
  setAttribute(element, ATTRIBUTE.layout, estimate.layout);
  if (estimate.hideOriginal) setAttribute(element, ATTRIBUTE.only, '');
  else element.removeAttribute(ATTRIBUTE.only);
  // Never replace a tooltip that belongs to the page.
  if (!element.hasAttribute('title') || element.hasAttribute(ATTRIBUTE.title)) {
    setAttribute(element, ATTRIBUTE.title, '');
    setAttribute(element, 'title', estimate.tooltip);
  }
}

export function clearEstimate(element: Element): void {
  if (!element.hasAttribute(ATTRIBUTE.text)) return;
  if (element.hasAttribute(ATTRIBUTE.title)) element.removeAttribute('title');
  for (const name of Object.values(ATTRIBUTE)) element.removeAttribute(name);
}

export function clearAllEstimates(root: ParentNode): void {
  for (const element of root.querySelectorAll(`[${ATTRIBUTE.text}]`)) clearEstimate(element);
}
