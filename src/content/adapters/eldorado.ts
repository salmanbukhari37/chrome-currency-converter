import type { SiteAdapter } from './types';

/** ISO 4217 code for "no currency", so that a bare "$" is not assumed to be USD. */
const UNKNOWN_CURRENCY = 'XXX';

export const eldoradoAdapter: SiteAdapter = {
  name: 'Eldorado',
  matches: (url) => url.hostname === 'www.eldorado.gg' || url.hostname === 'eldorado.gg',
  spendsWallet: false,
  getPageCurrency(document) {
    // US, Canadian and Australian dollars all read "$5.50" here. Only the header's
    // language and currency button ("English | USD - $") tells them apart.
    for (const button of document.querySelectorAll('button')) {
      const code = /\b([A-Z]{3}) - \S{1,3}$/.exec(button.textContent.trim())?.[1];
      if (code) return code;
    }
    return UNKNOWN_CURRENCY;
  },
  // Prices carry a symbol ("$5.44"). "500 INR" is what a gift card is worth, not its price.
  isPriceText: (text) => /[$€£]/.test(text),
  excludedSelector: 'script, style, noscript, textarea, [contenteditable="true"], footer',
  originalPriceSelector: 's, del, .line-through',
  isWholePayment: () => true,
  getLayout: () => 'stacked',
  getGiftCard(document) {
    const details = document.querySelector('eld-gift-card-offer-details');
    if (!details) return null;
    let value: string | null = null;
    let price: string | null = null;
    for (const element of details.querySelectorAll('*')) {
      if (element.childElementCount > 0) continue;
      const text = element.textContent.trim();
      if (!value && /^[\d.,]+ [A-Z]{3}$/.test(text)) value = text;
      if (!price && /^\$[\d.,]+$/.test(text)) price = text;
    }
    return value && price ? { value, price } : null;
  },
};
