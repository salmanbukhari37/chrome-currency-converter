export type PriceLayout = 'stacked' | 'inline';

/** Everything the conversion engine needs to know about one website. */
export interface SiteAdapter {
  readonly id: string;
  matches(url: URL): boolean;
  /** ISO currency code stated by the page, if any. */
  getPageCurrency(document: Document): string | null;
  /** Areas where text that looks like a price is not a product price. */
  readonly excludedSelector: string;
  /** Pre-discount prices. The engine also recognises unmarked original/final pairs. */
  readonly originalPriceSelector: string;
  /**
   * Whether this price is a complete payment, so that a fee charged once per
   * payment belongs to it. False for one item among several in a cart.
   */
  isWholePayment(priceElement: Element): boolean;
  /** Where the estimate fits next to this price without disturbing the page. */
  getLayout(priceElement: Element): PriceLayout;
}
