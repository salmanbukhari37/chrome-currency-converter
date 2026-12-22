// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findAdapter } from '../src/content/adapters';
import { eldoradoAdapter } from '../src/content/adapters/eldorado';
import { steamAdapter } from '../src/content/adapters/steam';
import { describePage } from '../src/content/describePage';
import { findMainCurrency } from '../src/content/detectedCurrency';
import { createController } from '../src/content/controller';
import { DEFAULT_SETTINGS, type Settings } from '../src/storage/settings';
import { HOUR, makeRates, NOW } from './helpers';

const loadFixture = (name: string) => {
  document.body.innerHTML = readFileSync(`tests/fixtures/${name}.html`, 'utf8');
};
const byId = (id: string) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`missing #${id}`);
  return element;
};
const estimate = (id: string) => byId(id).getAttribute('data-spkr');
const estimateCount = () => document.querySelectorAll('[data-spkr]').length;
/** Delivers mutation records (a microtask) and runs the batched work. */
const settle = () => vi.advanceTimersByTimeAsync(200);

let apply: ReturnType<typeof createController>;
const start = async (settings: Partial<Settings> = {}, rates = makeRates()) => {
  apply({ settings: { ...DEFAULT_SETTINGS, ...settings }, rates });
  await settle();
};

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  apply = createController(steamAdapter, document);
});
afterEach(() => {
  history.replaceState(null, '', '/');
  apply({ settings: { ...DEFAULT_SETTINGS, enabled: false }, rates: null });
  document.head.innerHTML = '';
  vi.useRealTimers();
});

describe('Steam page structures', () => {
  it('converts payable prices on classic pages and nothing else', async () => {
    loadFixture('classic');
    const text = document.body.textContent;
    await start();
    expect(estimate('app-discounted')).toBe('≈ Rs. 1,317');
    expect(estimate('app-full')).toBe('≈ Rs. 14,397');
    expect(estimate('dlc')).toBe('≈ Rs. 1,797');
    expect(estimate('search')).toBe('≈ Rs. 2,697');
    expect(estimate('bundle')).toBe('≈ Rs. 3,660');
    expect(estimateCount()).toBe(5);
    expect(document.body.textContent).toBe(text);
    expect(byId('app-discounted').title).toContain('Before discount: ≈ Rs. 6,597');
  });

  it('uses one line where Steam boxes have a fixed height', async () => {
    loadFixture('classic');
    await start();
    expect(byId('app-discounted').dataset.spkrLayout).toBe('inline');
    expect(byId('search').dataset.spkrLayout).toBe('stacked');
  });

  it('converts React pages without relying on hashed class names', async () => {
    loadFixture('react');
    for (const element of document.querySelectorAll('[class]')) {
      if (!element.matches('.StoreOriginalPrice')) element.removeAttribute('class');
    }
    await start();
    expect(estimate('sale')).toBe('≈ Rs. 7,017');
    expect(estimate('wishlist')).toBe('≈ Rs. 3,747');
    expect(estimate('wishlist-full')).toBe('≈ Rs. 2,775');
    expect(estimate('cart-item')).toBe('≈ Rs. 1,317');
    expect(estimate('cart-total')).toBe('≈ Rs. 1,317');
    expect(estimateCount()).toBe(5);
  });

  it('only runs on the Steam store and reads its currency metadata', () => {
    expect(findAdapter(new URL('https://store.steampowered.com/app/1'))).toBe(steamAdapter);
    expect(findAdapter(new URL('https://checkout.steampowered.com/'))).toBeNull();
    expect(steamAdapter.getPageCurrency(document)).toBeNull();
    document.head.innerHTML = '<meta itemprop="priceCurrency" content="INR">';
    expect(steamAdapter.getPageCurrency(document)).toBe('INR');
  });
});

describe('detected currency', () => {
  it('is the one most prices use, with or without a rate', async () => {
    document.body.innerHTML = '<b>$1</b><b>₹ 5</b><b>$2</b>';
    await start();
    expect(findMainCurrency(document)).toBe('USD');
    document.body.innerHTML = '<b>£1</b>';
    await settle();
    expect(findMainCurrency(document)).toBe('GBP');
    document.body.innerHTML = '<b>Free</b>';
    await settle();
    expect(findMainCurrency(document)).toBeNull();
  });
});

describe('state changes', () => {
  it('re-renders without duplicates and cleans up completely', async () => {
    loadFixture('classic');
    const original = document.body.innerHTML;
    await start();
    await start({}, makeRates({ pkrPerUnit: { INR: 4 } }));
    expect(estimate('app-discounted')).toBe('≈ Rs. 1,756');
    expect(estimateCount()).toBe(5);
    await start({ decimalPlaces: 2 });
    expect(estimate('app-discounted')).toBe('≈ Rs. 1,317.00');
    await start({ enabled: false });
    expect(document.body.innerHTML).toBe(original);

    document.body.append(Object.assign(document.createElement('p'), { textContent: '₹ 10' }));
    await settle();
    expect(estimateCount()).toBe(0);
  });

  it('marks outdated and missing rates', async () => {
    document.body.innerHTML = '<b id="inr">₹ 10</b><b id="gbp">£10</b>';
    await start({}, makeRates({ nextUpdateAt: NOW - 7 * HOUR }));
    expect(byId('inr').dataset.spkrState).toBe('stale');
    expect(estimate('gbp')).toBe('PKR n/a');
    expect(byId('gbp').dataset.spkrState).toBe('unavailable');
  });

  it('applies and labels a manual rate', async () => {
    document.body.innerHTML = '<b id="inr">₹ 100</b><b id="usd">$10</b>';
    await start({ rateMode: 'manual', manualRates: { INR: 3.5 } });
    expect(estimate('inr')).toBe('≈ Rs. 350');
    expect(byId('inr').dataset.spkrState).toBe('manual');
    expect(byId('inr').title).toContain('Your manual rate: 1 INR = 3.5 PKR');
    expect(byId('usd').dataset.spkrState).toBe('fresh');
  });

  it('hides the Steam price only when an estimate replaces it', async () => {
    document.body.innerHTML = '<b id="inr">₹ 100</b><b id="gbp">£10</b>';
    const original = document.body.innerHTML;
    await start({ showOriginalPrice: false });
    expect(byId('inr').hasAttribute('data-spkr-only')).toBe(true);
    expect(byId('inr').textContent).toBe('₹ 100');
    expect(byId('inr').title).toContain('Steam price: ₹ 100');
    expect(byId('gbp').hasAttribute('data-spkr-only')).toBe(false);
    await start({ showOriginalPrice: true });
    expect(byId('inr').hasAttribute('data-spkr-only')).toBe(false);
    await start({ enabled: false, showOriginalPrice: false });
    expect(document.body.innerHTML).toBe(original);
  });

  it('keeps tooltips that belong to the page', async () => {
    document.body.innerHTML = '<b id="price" title="Steam">₹ 10</b>';
    await start();
    expect(byId('price').title).toBe('Steam');
    await start({ enabled: false });
    expect(byId('price').title).toBe('Steam');
  });
});

describe('payment charges', () => {
  const charges = { bankPercent: 3, taxPercent: 5, fixedFee: 50 };

  it('shows the estimated payment and explains it', async () => {
    document.body.innerHTML = '<b id="price">₹ 1,000</b>';
    await start({ charges });
    expect(estimate('price')).toBe('≈ Rs. 3,290 total');
    const { title } = byId('price');
    expect(title).toContain('Converted price: Rs. 3,000');
    expect(title).toContain('Bank charges (3%): Rs. 90');
    expect(title).toContain('Transaction tax (5%): Rs. 150');
    expect(title).toContain('Fixed fee: Rs. 50');
    expect(title).toContain('Estimated payment: Rs. 3,290');
  });

  it('adds the fixed fee to the cart total only', async () => {
    history.replaceState(null, '', '/cart');
    document.body.innerHTML = `
      <span><div id="full">₹200</div></span>
      <span><span>-50%</span><div><div class="StoreOriginalPrice">₹200</div><div id="sale">₹100</div></div></span>
      <div><div>अनुमानित कुल</div><div id="total">₹300</div></div>`;
    await start({ charges });
    expect(estimate('full')).toBe('≈ Rs. 648');
    expect(estimate('sale')).toBe('≈ Rs. 324');
    expect(estimate('total')).toBe('≈ Rs. 1,022 total');
    expect(byId('sale').title).toContain('Fixed fee: added once, to the cart total');
  });
});

describe('gift cards', () => {
  const card = {
    rateMode: 'card',
    giftCards: { INR: { paidUsd: 6, value: 500 }, USD: { paidUsd: 12, value: 10 } },
  } as const;

  it('price a Steam wallet at what the card cost', async () => {
    document.body.innerHTML = '<b id="price">₹ 500</b>';
    await start(card);
    expect(estimate('price')).toBe('≈ Rs. 1,680');
    expect(byId('price').dataset.spkrState).toBe('card');
    expect(byId('price').title).toContain('Your gift card: $6 for 500 INR');
  });

  it('do not affect Eldorado, where a bank card pays', async () => {
    loadFixture('eldorado');
    apply = createController(eldoradoAdapter, document);
    await start(card);
    expect(estimate('offer')).toBe('≈ Rs. 1,523');
  });
});

describe('Eldorado', () => {
  beforeEach(() => {
    loadFixture('eldorado');
    apply = createController(eldoradoAdapter, document);
  });

  it('converts prices but not the value of a card', async () => {
    await start();
    expect(estimate('tile')).toBe('≈ Rs. 409');
    expect(estimate('offer')).toBe('≈ Rs. 1,523');
    expect(estimate('seller')).toBe('≈ Rs. 1,660');
    expect(estimateCount()).toBe(3);
  });

  it('describes the selected card to the popup', async () => {
    await start();
    expect(describePage(eldoradoAdapter, document)).toEqual({
      currency: 'USD',
      giftCard: { currency: 'INR', value: 500, paidUsd: 5.44 },
    });
    expect(describePage(steamAdapter, document).giftCard).toBeNull();
  });

  it('never treats another dollar as USD', async () => {
    byId('currency').textContent = 'English | CAD - $';
    await start();
    expect(estimateCount()).toBe(0);
    expect(describePage(eldoradoAdapter, document).giftCard).toBeNull();
    byId('currency').remove();
    await start();
    expect(estimateCount()).toBe(0);
  });
});

describe('dynamic content', () => {
  it('converts added prices and follows text changes', async () => {
    document.body.innerHTML = '<div id="list"></div>';
    await start();
    byId('list').innerHTML = '<div><b id="new">₹ 100</b></div>';
    await settle();
    expect(estimate('new')).toBe('≈ Rs. 300');

    // React updates text through the node; other scripts replace it.
    const text = byId('new').firstChild;
    if (text) text.nodeValue = '₹ 200';
    await settle();
    expect(estimate('new')).toBe('≈ Rs. 600');
    byId('new').textContent = 'Free';
    await settle();
    expect(estimate('new')).toBeNull();
  });

  it('moves the estimate when a sale starts on a displayed price', async () => {
    document.body.innerHTML = '<div id="box"><b id="full">₹ 200</b></div>';
    await start();
    expect(estimate('full')).toBe('≈ Rs. 600');
    byId('box').insertAdjacentHTML('beforeend', '<b id="sale">₹ 50</b>');
    await settle();
    expect(estimate('full')).toBeNull();
    expect(estimate('sale')).toBe('≈ Rs. 150');
  });

  it('does not react to its own changes', async () => {
    loadFixture('classic');
    const records: MutationRecord[] = [];
    const observer = new MutationObserver((list) => records.push(...list));
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    await start();
    observer.disconnect();
    expect(records).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('works through a large page completely', async () => {
    document.body.innerHTML = '<div><i>₹ 200</i><b>₹ 100</b></div>'.repeat(3000);
    await start();
    await vi.advanceTimersByTimeAsync(5000);
    expect(estimateCount()).toBe(3000);
  });
});
