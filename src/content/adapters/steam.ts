import type { SiteAdapter } from './types';

// Steam's older pages have stable class names. Its React pages (sales, wishlist,
// cart) hash theirs on every deployment, so nothing here may rely on a hashed
// name. Those prices are found by their text instead.
// Purchase boxes have a fixed height, so a second line would be clipped there.
const INLINE = [
  '.game_purchase_price',
  '.game_purchase_action .discount_final_price',
  '.game_area_dlc_price',
  '.package_totals_row .price',
].join(',');

export const steamAdapter: SiteAdapter = {
  name: 'Steam',
  matches: (url) => url.hostname === 'store.steampowered.com',
  getPageCurrency(document) {
    const content = document
      .querySelector('meta[itemprop="priceCurrency"]')
      ?.getAttribute('content')
      ?.trim()
      .toUpperCase();
    return content && /^[A-Z]{3}$/.test(content) ? content : null;
  },
  spendsWallet: true,
  isPriceText: () => true,
  excludedSelector: [
    'script',
    'style',
    'noscript',
    'textarea',
    '[contenteditable="true"]',
    '#global_header',
    '#header_wallet_balance',
    '#footer',
    '.game_area_description',
    '.game_description_snippet',
    '#game_area_reviews',
    '.user_reviews',
    '.user_reviews_container',
    '.review_box',
    '.bundle_savings',
  ].join(','),
  originalPriceSelector: '.discount_original_price, .StoreOriginalPrice',
  isWholePayment(element) {
    if (!/^\/cart(\/|$)/.test(element.ownerDocument.location.pathname)) return true;
    // In the cart only the total follows a text label. This holds in every language,
    // unlike the label's words, and does not depend on hashed class names.
    const label = element.previousElementSibling;
    return (
      label !== null &&
      label.childElementCount === 0 &&
      /\p{L}/u.test(label.textContent) &&
      !/\d/.test(label.textContent)
    );
  },
  getLayout: (element) => (element.matches(INLINE) ? 'inline' : 'stacked'),
};
