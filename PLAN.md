# Plan

## Scope

Show PKR estimates beside Steam Store and Eldorado.gg prices. INR is the main source currency; USD, GBP, EUR, AED and
SAR are also supported. There is no backend, and the extension never touches payments or accounts.

## Architecture

```text
Service worker --fetch--> ExchangeRate-API
      | writes rates
      v
chrome.storage.local --change events--> Content script --> estimates on Steam pages
      ^
      | writes settings
React popup --"refresh-rates" message--> Service worker
```

| Path                            | Responsibility                                      |
| ------------------------------- | --------------------------------------------------- |
| `src/background`                | Alarm, install and startup events, refresh messages |
| `src/services/exchangeRates.ts` | Validating rates, cache expiry, staleness           |
| `src/services/rateRefresher.ts` | When to request, failures, retry timing             |
| `src/services/effectiveRate.ts` | Choosing between manual and automatic rates         |
| `src/services/paymentCost.ts`   | Charges and the estimated payment                   |
| `src/services/conversion.ts`    | Conversion and PKR formatting                       |
| `src/storage`                   | Validated reads and writes, change subscription     |
| `src/content/adapters`          | Per-website knowledge (`SiteAdapter`)               |
| `src/content/parsers`           | Text to currency and amount                         |
| `src/content/observers`         | Batched detection of new and changed text           |
| `src/content/renderers`         | Drawing and removing estimates                      |
| `src/content/priceEngine.ts`    | Joins the parts above for one element               |
| `src/content/controller.ts`     | Applies settings and rates to a page                |
| `src/popup`                     | React popup                                         |

To support another website, implement `SiteAdapter`, add it to `adapters/index.ts`, and add its
address to `content_scripts` in `manifest.json`.

## Decisions

1. **Prices are found by text, not by class.** Steam's sales, wishlist and cart pages use hashed class
   names that change between deployments. A price is an element with no child elements whose entire
   text is an amount with a known currency.
2. **Estimates are attributes drawn with CSS `::after`.** No nodes are added. This cannot break
   React's hydration, cannot produce duplicates, and cannot trigger the extension's own observer.
   The trade-off is that estimates cannot be selected or copied.
3. **Only the payable price gets an estimate.** The pre-discount value is in the tooltip, because
   discount boxes have no room for two more figures.
4. **Clear symbols always win.** The source currency setting only resolves shared symbols. Steam
   prefixes other dollars (`A$`, `CDN$`), so a bare `$` is USD unless page metadata disagrees.
5. **One INR-based request serves every currency.** Other rates are derived as `PKR / rate`. The API
   rounds to six decimals, so derived rates can differ by up to roughly 0.01%.
6. **The alarm runs hourly but usually sends nothing.** It requests rates only after the provider's
   stated next update, so a computer that slept still refreshes soon after waking.
7. **Two Vite builds, no extension plugin.** Chrome needs the content script as one classic file,
   while the popup and service worker are ES modules.
8. **TypeScript 6.0, not 7.** typescript-eslint 8.76 supports TypeScript below 6.1.

9. **Manual rates are stored per currency.** The popup edits the rate of the selected currency. When
   detecting automatically it asks the active Steam tab, then falls back to the last answer, then INR. Other currencies keep the automatic rate.
10. **Hiding the Steam price is visual only.** Its text stays in the page and moves to the tooltip. It
    is never hidden when no estimate can replace it.
11. **No separate options page.** Every setting fits in the popup, which Chrome limits to 600px tall.

12. **The cart total is recognised by its text label.** On `/cart` only the total follows a label, in every
    language. It alone receives the fixed fee. Elsewhere each price is treated as a single purchase.
13. **The popup is split into Rate, Charges and Display** to stay under Chrome's 600px limit.
14. **The theme affects the popup only.** Steam has no light theme, so estimates keep one set of colours.

15. **Gift cards store the price paid, not a rate.** The rate is derived from the current USD rate, so it
    stays right as the dollar moves. It applies only where a wallet pays (`spendsWallet`), never on
    Eldorado, where a bank card does.
16. **On Eldorado a bare `$` is not assumed to be USD.** Canadian and Australian dollars look the same
    there, so the header's currency button decides. Without it, nothing is converted.
17. **On Eldorado only amounts with a symbol are prices.** "500 INR" is a card's value.

## Exchange rate provider

Checked 2026-12-22 at <https://www.exchangerate-api.com/docs/free>: no key, daily updates, caching and
commercial use allowed, redistribution not allowed, attribution link required (it is in the popup).
Hourly requests are described as never rate limited. HTTP 429 clears after 20 minutes. The provider
may discontinue the endpoint, and would announce it in the response's `time_eol_unix` field.

## Phases

1. **Foundation and core conversion** - complete.
2. **Popup and settings** - complete.
3. **Payment cost calculator** - complete. Includes a light popup theme.
4. **Production hardening** - complete, awaiting review. Signed-in checks remain with the user.
5. **Future expansion** - one part at a time, each after approval:
   - Eldorado.gg prices and gift card rates - complete, awaiting review
   - SteamDB, Epic Games Store, profit margin calculator, historical prices - not started
   - KeyRift sourcing cost calculator - removed at the user's request; KeyRift sells in PKR
