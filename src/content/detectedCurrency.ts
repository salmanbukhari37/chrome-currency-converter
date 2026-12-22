import { isSourceCurrency, type SourceCurrency } from '../shared/currencies';
import { ATTRIBUTE } from './renderers/priceRenderer';

/** The currency most prices on the page use, or null when none were found. */
export function findMainCurrency(root: ParentNode): SourceCurrency | null {
  const counts = new Map<SourceCurrency, number>();
  for (const element of root.querySelectorAll(`[${ATTRIBUTE.currency}]`)) {
    const currency = element.getAttribute(ATTRIBUTE.currency);
    if (isSourceCurrency(currency)) counts.set(currency, (counts.get(currency) ?? 0) + 1);
  }
  let main: SourceCurrency | null = null;
  for (const [currency, count] of counts) {
    if (main === null || count > (counts.get(main) ?? 0)) main = currency;
  }
  return main;
}
