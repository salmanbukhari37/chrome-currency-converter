# Project instructions

Chrome Manifest V3 extension that shows PKR estimates on Steam and Eldorado.gg. Read PLAN.md for the architecture and
decisions, and PROGRESS.md for status. Work only within the approved phase and stop at its checkpoint.

## Commands

- `pnpm check` must pass before work is reported as complete.
- `pnpm build && pnpm smoke` tests live Steam pages. Look at the screenshots in `.smoke/` too: counts
  do not reveal clipped or overlapping estimates.

## Rules

- Never alter a site's text, forms, requests or payment amounts.
- Never add nodes to pages. Use the attributes in `priceRenderer.ts`.
- Never write a selector that uses a hashed Steam class name (such as `QYFii1vIT5Q-`).
- Never hardcode or guess an exchange rate, tax or bank charge. Without a rate, show it as unavailable.
- Validate everything read from storage or the network with a `parse...` function.
- Only the service worker requests rates, and only through `createRateRefresher`.
- Keep permissions to `storage`, `alarms` and the rate API. Ask before adding any.
- Keep the attribution link in the popup; the rate provider requires it.
- Keep website-specific knowledge in `src/content/adapters`.
- Keep the content script free of React.
- Base fixtures on real Steam markup and record the capture date.
- Do not push, publish or commit secrets.
