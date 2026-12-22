export type PriceLayout = 'stacked' | 'inline';

/** Everything the conversion engine needs to know about one website. */
export interface SiteAdapter {
  /** Shown in tooltips. */
  readonly name: string;
  matches(url: URL): boolean;
  /** ISO currency code stated by the page, if any. */
  getPageCurrency(document: Document): string | null;
  /**
   * Whether prices here are paid from a store wallet, so that the user's gift card
   * rate applies. False where the user pays with a bank card.
   */
  readonly spendsWallet: boolean;
  /** Rules out amounts that are written like prices but are not. */
  isPriceText(text: string): boolean;
  /** Text of the gift card selected on the page, on sites that sell them. */
  getGiftCard?(document: Document): { value: string; price: string } | null;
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
