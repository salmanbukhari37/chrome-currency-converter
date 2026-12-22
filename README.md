# Steam PKR Converter

A Chrome extension that shows estimated Pakistani Rupee (PKR) prices next to official Steam prices.
It never changes your Steam region, currency, cart or payment.

Status: version 1.0.0. See [PROGRESS.md](PROGRESS.md).

## Build

Requires Node.js 22 or newer, and pnpm.

```sh
cd D:\work\games\steam-pkr-converter
pnpm install
pnpm build
```

In Git Bash, the first line is `cd /d/work/games/steam-pkr-converter`.

## Install in Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select `D:\work\games\steam-pkr-converter\dist`.
4. Open or reload a page on `https://store.steampowered.com`.

5. Optional: click Chrome's puzzle icon and pin the extension.

Keep the project folder where it is. Chrome loads the extension from it on every start.

### Update

1. Run `pnpm build`.
2. On `chrome://extensions`, click the circular arrow on the extension's card.
3. Reload open Steam tabs. Until then they keep running the previous version.

### Troubleshooting

| Problem                            | Solution                                                           |
| ---------------------------------- | ------------------------------------------------------------------ |
| No PKR prices                      | Reload the Steam tab, and check that **Show PKR prices** is on     |
| The popup shows the wrong currency | Reload the Steam tab, then open the popup while on that tab        |
| `PKR n/a`                          | No rate is available; open the popup to see why, or enter your own |
| "Manifest file is missing"         | Select the `dist` folder, not the project folder                   |

## Commands

| Command          | Purpose                                                               |
| ---------------- | --------------------------------------------------------------------- |
| `pnpm build`     | Production build in `dist/`                                           |
| `pnpm test`      | Unit and DOM tests                                                    |
| `pnpm typecheck` | TypeScript in strict mode                                             |
| `pnpm lint`      | ESLint                                                                |
| `pnpm format`    | Prettier                                                              |
| `pnpm check`     | All of the above checks, then a build                                 |
| `pnpm icons`     | Regenerates the PNG icons from `public/icons/icon.svg`                |
| `pnpm smoke`     | Loads `dist/` in installed Chrome and checks live Steam pages (~40 s) |

`pnpm smoke` uses a temporary, signed-out Chrome profile and writes screenshots to `.smoke/`.
Set `CHROME_PATH` if Chrome is not in its usual place.

## Settings

Click the extension's icon. Changes are saved and applied to open Steam pages immediately.

| Setting                   | Effect                                                                      |
| ------------------------- | --------------------------------------------------------------------------- |
| Show PKR prices           | Turns all estimates on or off                                               |
| Steam currency            | Used when a price's symbol is unclear, and selects the rate shown           |
| Use my own rate           | Replaces the automatic rate for the selected currency (or the detected one) |
| Show original Steam price | When off, shows PKR alone; the Steam price is in the tooltip                |
| Decimal places            | 0, 1 or 2                                                                   |
| Popup theme               | Dark or light; Steam pages keep their own colours                           |
| Reset to defaults         | Clears settings, including your own rates; downloaded rates are kept        |

Estimates are green with an automatic rate, blue with your own rate, and amber with an outdated one.

## Exchange rates

Rates come from the ExchangeRate-API open endpoint, which updates about once a day. The extension
caches them and asks again only when the next update is due. An amber estimate uses an outdated
rate; `PKR n/a` means no rate is available. [Rates By Exchange Rate API](https://www.exchangerate-api.com).

## Payment charges

The **Charges** tab holds your bank's percentage, transaction tax and fixed fee. All are 0 until you set
them, because they differ between banks.

```text
estimated payment = converted price + converted price x (bank % + tax %) + fixed fee
```

With charges set, prices on Steam read `≈ Rs. 14,702 total`, and the tooltip shows each part. A fixed
fee applies once per payment, so in the cart it is added to the total and not to each game. The amount
your bank takes may still differ.

## Privacy

The only permissions are `storage` (settings and rates), `alarms` (the daily rate check), and access to
the rate service. The extension runs on `store.steampowered.com` only, never on Steam's checkout site.

There is no tracking and no account access. The only request the extension makes is for exchange
rates, and it contains no information about you or the pages you visit.
