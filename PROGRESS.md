# Progress

## Phase 5, part 1: Eldorado.gg - complete, awaiting review (2026-12-22)

- PKR estimates on gift card, item and account pages, including bank charges
- Gift card rates for Steam, entered by hand or taken from the card selected on Eldorado
- Settings from version 1.0.0 are kept
- 108 tests. The smoke test selects a 500 INR card on the live site and checks the rate on Steam

Not verified: Eldorado while signed in, including its checkout and any fee added there. Unit prices
with three or more decimals, such as `$0.0078`, are not converted.

## Phase 4 - complete (2026-12-22)

- Extension icons, version 1.0.0, installation and troubleshooting guide
- The popup now says to reload the Steam page when it cannot detect a currency

### Audit results

| Area         | Result                                                                                        |
| ------------ | --------------------------------------------------------------------------------------------- |
| Currencies   | GBP, EUR, AED, SAR and USD convert on live search pages; Canadian dollars are ignored         |
| Layout       | Home, search, game and wishlist pages at 480px wide, and hover cards, are undisturbed         |
| Speed        | 1,000 prices in about 0.4 s and 10,000 in about 2.5 s, in short slices; no added freezes seen |
| Busy pages   | About 0.4 ms of script per change of 20 rows, on pages of 1,000 and 10,000 prices             |
| Memory       | No growth after 150 replacements of 20 rows                                                   |
| Permissions  | `storage`, `alarms` and the rate service; nothing unused                                      |
| Network      | One address: `open.er-api.com/v6/latest/INR`                                                  |
| Dependencies | `pnpm audit` reports no known vulnerabilities; shipped packages are MIT licensed              |

Speed was measured on a generated page with Steam-like rows, on the development computer.

### Still to be verified by the user

- Signed-in pages for both accounts, especially INR on the wishlist and cart
- A long browsing session, and a real rate limit or network failure

## Phase 3 - complete (2026-12-22)

- Bank percentage, transaction tax and fixed fee, all 0 by default
- Estimated payment on Steam prices with a breakdown in the tooltip, and a calculator in the popup
- The fixed fee is added once, to the cart total. Verified on a live cart with two games (USD)
- Dark and light popup themes (requested during review)
- 98 tests

Limitation: if Steam adds other labelled amounts to the cart, such as a subtotal, each would be treated
as a whole payment.

## Phase 2 - complete (2026-12-22)

- Full popup: currency selection, rate card, manual rates, original price toggle, decimals, reset
- Loading, offline, failed refresh, outdated rate and invalid input states
- Settings apply to open pages at once, and quick successive changes cannot overwrite each other
- Fixed: the service worker ignored the popup's refresh request when the popup was open in a tab
- Fixed after review: with automatic detection the popup always showed, and applied manual rates to,
  INR. It now follows the currency of the open Steam page
- 90 tests. The smoke test now drives each setting in real Chrome against an open Steam page, and
  checks persistence, the offline and rate-limited messages, and the popup's height

## Phase 1 - complete (2026-12-22)

- Manifest V3 build, Steam adapter, price parser, rate service with caching, estimates, minimal popup
- 81 unit and DOM tests, plus a smoke test in real Chrome

### Verified on live Steam pages (Chrome 158, signed out)

| Page                                         | Currency shown |
| -------------------------------------------- | -------------- |
| Home, search with infinite scroll, game, DLC | INR            |
| DLC list, bundle                             | INR            |
| Specials, wishlist, cart                     | USD            |

Also verified: rates download on installation, and the popup toggle applies to open pages at once.

### Known limitations

- Estimates make discount boxes slightly wider or taller
- Prices inside embedded frames (Steam widgets) are not converted

## Next

The remaining parts of Phase 5 each need approval. See PLAN.md.

## Blockers

None.
