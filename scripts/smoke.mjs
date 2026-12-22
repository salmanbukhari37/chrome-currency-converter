// Loads dist/ into the installed Google Chrome with a throwaway profile and
// checks it against live Steam pages. Nobody is signed in. Run `pnpm build` first.
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const STORE = 'https://store.steampowered.com';
const PAGES = {
  home: '/?cc=in',
  search: '/search/?specials=1&cc=in',
  app: '/app/1426210/?cc=in',
  dlc: '/app/1245620/?cc=in',
  bundle: '/bundle/232/?cc=in',
  dlcList: '/dlc/1245620/?cc=in',
  specials: '/specials',
  wishlist: '/wishlist/profiles/76561198028121353/',
};
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const shots = path.resolve('.smoke');
mkdirSync(shots, { recursive: true });
const profile = mkdtempSync(path.join(tmpdir(), 'steam-pkr-smoke-'));
const problems = [];

const browser = await puppeteer.launch({
  ...(process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: 'chrome' }),
  headless: true,
  pipe: true,
  enableExtensions: [path.resolve('dist')],
  userDataDir: profile,
  defaultViewport: { width: 1280, height: 1000 },
  protocolTimeout: 30_000,
});

// Closing the browser makes any pending step fail, so a stuck run still cleans up and reports.
const watchdog = setTimeout(() => {
  problems.push('stopped after 90 seconds');
  void browser.close();
}, 90_000);

const readPrices = () => {
  const all = [...document.querySelectorAll('[data-spkr]')];
  const visible = all.filter((element) => element.getClientRects().length > 0);
  return {
    total: all.length,
    visible: visible.length,
    samples: [...new Set(visible.map((e) => `${e.textContent.trim()} ${e.dataset.spkr}`))].slice(
      0,
      4,
    ),
    unavailable: all.filter((e) => e.dataset.spkrState === 'unavailable').length,
  };
};

async function openPage(name, url) {
  const page = await browser.newPage();
  await page.goto(STORE + url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('[data-spkr]', { timeout: 15_000 }).catch(() => null);
  await wait(3000);
  return page;
}

// Chrome does not lay out some Steam content in background tabs, so this runs one page at a time.
async function inspectPage(name, page) {
  await page.bringToFront();
  await page
    .waitForFunction(
      () => [...document.querySelectorAll('[data-spkr]')].some((e) => e.getClientRects().length),
      { timeout: 8000 },
    )
    .catch(() => null);
  const result = await page.evaluate(readPrices);
  console.log(name.padEnd(9), JSON.stringify(result));
  if (result.visible === 0 || result.unavailable > 0)
    problems.push(`${name}: prices not converted`);
  await page.evaluate(() => {
    [...document.querySelectorAll('[data-spkr]')]
      .find((e) => e.getClientRects().length > 0)
      ?.scrollIntoView({ block: 'center' });
  });
  await wait(500);
  await page.screenshot({ path: path.join(shots, `${name}.png`) });
}

async function checkCart(discounted, fullPrice) {
  // Adds games to the anonymous cart of the throwaway profile, never a real one.
  for (const [page, packageId] of [
    [discounted, 500812],
    [fullPrice, 1010505],
  ]) {
    await page.bringToFront();
    await page.evaluate((id) => {
      location.href = `javascript:addToCart(${id});`;
    }, packageId);
    await wait(3500);
  }
  const cart = await openPage('cart', '/cart');
  await inspectPage('cart', cart);
  const estimates = await cart.evaluate(() =>
    [...document.querySelectorAll('[data-spkr]')]
      .filter((e) => !e.closest('a') && e.getClientRects().length > 0)
      .map((e) => ({ text: e.dataset.spkr, amount: Number(e.dataset.spkr.replace(/[^\d]/g, '')) })),
  );
  console.log('cart     ', JSON.stringify(estimates));
  const totals = estimates.filter(({ text }) => text.endsWith('total'));
  const items = estimates.filter(({ text }) => !text.endsWith('total'));
  const sum = items.reduce((result, { amount }) => result + amount, 50);
  // Each figure is rounded separately, so the sum may be off by a few rupees.
  if (items.length !== 2 || totals.length === 0 || Math.abs(totals[0].amount - sum) > 3) {
    problems.push('the cart total is not its items plus one fixed fee');
  }
}

try {
  const target = await browser.waitForTarget((t) => t.type() === 'service_worker', {
    timeout: 15_000,
  });
  const id = new URL(target.url()).host;
  const worker = await target.worker();
  await wait(2500);
  const stored = await worker.evaluate(() => chrome.storage.local.get());
  console.log('rates    ', JSON.stringify(stored.rates ?? stored));
  if (!stored.rates) problems.push('no exchange rate was stored after installation');

  const names = Object.entries(PAGES);
  const pages = {};
  for (let i = 0; i < names.length; i += 4) {
    await Promise.all(
      names.slice(i, i + 4).map(async ([name, url]) => {
        pages[name] = await openPage(name, url);
      }),
    );
  }

  for (const [name] of names) await inspectPage(name, pages[name]);

  const popup = await browser.newPage();
  await popup.setViewport({ width: 368, height: 420 });
  popup.on('pageerror', (error) => problems.push(`popup: ${error.message}`));
  popup.on('console', (m) => m.type() === 'error' && problems.push(`popup: ${m.text()}`));
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await popup.waitForSelector('#enabled');
  await popup.click('#refresh-rate');
  await wait(600);
  const shoot = async (name) => {
    await popup.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true });
    const height = await popup.evaluate(() => document.body.scrollHeight);
    console.log(name.padEnd(14), `${height}px tall`);
    if (height > 600) problems.push(`${name} is ${height}px tall; Chrome allows 600px`);
  };
  const popupText = () => popup.evaluate(() => document.body.innerText);
  if (!(await popupText()).includes('Already up to date')) {
    problems.push('the refresh button gave no answer');
  }
  await shoot('popup');

  const first = () =>
    pages.search.evaluate(() => {
      const price = document.querySelector('[data-spkr]');
      return price && { ...price.dataset, width: price.getBoundingClientRect().width };
    });
  const count = () => pages.search.evaluate(readPrices).then((result) => result.total);
  const expectPage = async (label, matches) => {
    await wait(500);
    const price = await first();
    console.log(label.padEnd(9), JSON.stringify(price));
    if (!matches(price)) problems.push(`setting did not reach the open page: ${label}`);
  };
  const toggle = (id) => popup.$eval(id, (input) => input.click());

  const before = await count();
  await toggle('#enabled');
  await expectPage('disabled', (price) => price === null);
  await toggle('#enabled');
  await expectPage('enabled', (price) => price?.spkrState === 'fresh');
  const enabled = await count();
  if (enabled !== before) problems.push(`re-enabling gave ${enabled} prices instead of ${before}`);

  await toggle('#section-display');
  await toggle('input[name=decimal-places][value="2"]');
  await expectPage('decimals', (price) => /\.\d\d$/.test(price?.spkr));

  await toggle('#section-rate');
  await toggle('input[name=rate-mode][value=manual]');
  await popup.waitForSelector('#manual-rate');
  await popup.click('#manual-rate', { count: 3 });
  await popup.type('#manual-rate', '10');
  await expectPage('manual', (price) => price?.spkrState === 'manual');
  await shoot('popup-manual');
  await popup.type('#manual-rate', 'x');
  await expectPage('invalid', (price) => price?.spkrState === 'manual');
  await popup.setOfflineMode(true);
  await wait(300);
  if (!(await popupText()).includes('You are offline')) problems.push('no offline message');
  await shoot('popup-offline');
  await popup.setOfflineMode(false);
  await worker.evaluate(() =>
    chrome.storage.local.set({
      rateFailure: { reason: 'rate-limited', at: Date.now(), retryAt: Date.now() + 1_260_000 },
    }),
  );
  await wait(300);
  await shoot('popup-failure');

  await toggle('#section-display');
  await toggle('#show-original');
  await expectPage('pkr only', (price) => price?.spkrOnly === '' && price.width > 0);
  for (const name of ['search', 'app', 'specials', 'home']) {
    await pages[name].bringToFront();
    await wait(300);
    await pages[name].screenshot({ path: path.join(shots, `${name}-pkr-only.png`) });
  }

  await popup.bringToFront();
  await toggle('#section-rate');
  await popup.select('#source-currency', 'USD');
  await wait(300);
  await toggle('#section-display');
  await toggle('input[name=theme][value=light]');
  await wait(300);
  await shoot('popup-light-display');
  await popup.reload();
  await popup.waitForSelector('#enabled');
  const persisted = await popup.$eval('#source-currency', (select) => select.value);
  if (persisted !== 'USD') problems.push('settings were lost when the popup was reopened');
  if ((await popup.evaluate(() => document.documentElement.dataset.theme)) !== 'light') {
    problems.push('the light theme was lost when the popup was reopened');
  }
  await shoot('popup-light-usd');

  await popup.evaluate(() => {
    [...document.querySelectorAll('footer button')].at(-1).click();
  });
  await wait(200);
  await popup.evaluate(() => {
    [...document.querySelectorAll('footer button')].at(-1).click();
  });
  await expectPage('reset', (price) => price?.spkrState === 'fresh' && !('spkrOnly' in price));

  // Illustrative charges, not real bank rates. They stay set for the cart check below.
  await toggle('#section-charges');
  const fill = async (id, value) => {
    await popup.click(id, { count: 3 });
    await popup.type(id, value);
  };
  await fill('#bank-percent', '3');
  await fill('#tax-percent', '5');
  await fill('#fixed-fee', '50');
  await expectPage('charges', (price) => / total$/.test(price?.spkr));
  await shoot('popup-charges');
  console.log('result   ', await popup.$eval('#calculator-result', (list) => list.innerText));
  await popup.click('#tax-percent', { count: 3 });
  await popup.type('#tax-percent', '5x');
  await shoot('popup-charges-invalid');
  await toggle('#section-display');
  await toggle('input[name=theme][value=light]');
  await toggle('#section-charges');
  await wait(300);
  await shoot('popup-light-charges');
  for (const name of ['app', 'home', 'specials']) {
    await pages[name].bringToFront();
    await wait(300);
    await pages[name].screenshot({ path: path.join(shots, `${name}-charges.png`) });
  }
  await popup.bringToFront();

  const openToolbarPopup = async (page) => {
    await page.bringToFront();
    const opened = browser.waitForTarget(
      (t) => t.type() === 'page' && t.url().endsWith('/popup.html') && t !== popup.target(),
      { timeout: 8000 },
    );
    // Chrome refuses while a previous popup is still closing.
    await worker.evaluate(async () => {
      for (let attempt = 1; ; attempt += 1) {
        try {
          return await chrome.action.openPopup();
        } catch (error) {
          if (attempt === 10) throw error;
          await new Promise((resolve) => setTimeout(resolve, 300));
        }
      }
    });
    return (await opened).asPage();
  };

  // The real toolbar popup must follow the page behind it, including for manual rates.
  for (const [name, currency] of [
    ['specials', 'USD'],
    ['search', 'INR'],
  ]) {
    const toolbar = await openToolbarPopup(pages[name]);
    await toolbar.waitForSelector('#current-rate');
    await wait(500);
    const card = await toolbar.$eval('section h2', (heading) => heading.textContent);
    const help = await toolbar.$eval('#source-currency-help', (text) => text.textContent);
    await toolbar.$eval('input[name=rate-mode][value=manual]', (input) => input.click());
    await wait(500);
    const { manualRates } = await worker.evaluate(
      async () => (await chrome.storage.local.get('settings')).settings,
    );
    console.log('toolbar  ', card, '|', help, '|', JSON.stringify(manualRates));
    if (card !== `${currency} to PKR`) problems.push(`popup shows "${card}" on a ${currency} page`);
    if (!manualRates[currency]) problems.push(`manual rate did not apply to ${currency}`);
    await toolbar.$eval('input[name=rate-mode][value=automatic]', (input) => input.click());
    await wait(200);
    await toolbar.evaluate(() => setTimeout(() => document.defaultView.close(), 50));
    await wait(300);
  }

  // Choosing a card on Eldorado must set the INR rate used on Steam.
  const eldorado = await browser.newPage();
  await eldorado.goto('https://www.eldorado.gg/steam-gift-card/v/42?te_v0=India&te_v1=5-5', {
    waitUntil: 'domcontentloaded',
  });
  await eldorado.waitForSelector('eld-gift-card-offer-details [data-spkr]', { timeout: 15_000 });
  await inspectPage('eldorado', eldorado);
  const faceValues = await eldorado.evaluate(
    () =>
      [...document.querySelectorAll('[data-spkr]')].filter((e) => /[A-Z]{3}/.test(e.textContent))
        .length,
  );
  if (faceValues > 0) problems.push('gift card values were converted as if they were prices');
  const cardPopup = await openToolbarPopup(eldorado);
  await cardPopup.waitForSelector('#use-page-card', { timeout: 5000 });
  await cardPopup.$eval('#use-page-card', (button) => button.click());
  await wait(500);
  console.log(
    'gift card',
    JSON.stringify(
      await cardPopup.evaluate(() => ({
        rate: document.querySelector('section').innerText.replaceAll('\n', ' '),
        value: document.querySelector('#card-value').value,
        paid: document.querySelector('#card-paid').value,
        height: document.body.scrollHeight,
      })),
    ),
  );
  await cardPopup.evaluate(() => setTimeout(() => document.defaultView.close(), 50));
  await expectPage('card rate', (price) => price?.spkrState === 'card');
  await popup.bringToFront();
  await toggle('#section-rate');
  await wait(200);
  await shoot('popup-card');
  await toggle('input[name=rate-mode][value=automatic]');

  await pages.search.bringToFront();
  await pages.search.evaluate(() => document.defaultView.scrollTo(0, document.body.scrollHeight));
  await wait(4000);
  const scrolled = await count();
  console.log('scroll   ', JSON.stringify({ enabled, scrolled }));
  if (scrolled <= enabled) problems.push('prices loaded by scrolling were not converted');

  await checkCart(pages.app, pages.dlc);
} catch (error) {
  problems.push(String(error));
} finally {
  clearTimeout(watchdog);
  await browser.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

console.log(problems.length > 0 ? `FAILED\n- ${problems.join('\n- ')}` : 'PASSED');
process.exitCode = problems.length > 0 ? 1 : 0;
