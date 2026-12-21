# MCP Connect Screen

The OAuth approval screen an AI app opens at `#/connect?...` when connecting to Syntax (`server/src/oauth.ts`). Rebuilt so the learner sees a calm, focused consent card with their signed-in account clearly shown, stacked full-width actions, and a choreographed confirmation and fade-out handoff back to the AI app.

## What the person sees

- **Focused canvas**: site navigation bars and phone bottom tabs hide on `/connect`, leaving a single centered card (`max-width: 480px`) over Syntax's page ground in both light and dark mode.
- **Connection header**: a `76x76` black squircle badge carrying Syntax's own S mark from its app icon (`public/favicon.svg`), black in both themes with a hairline edge in dark, `Connect {appName} to Syntax`, and one plain-language scope sentence naming `{appName}` and noting that only the person can publish a course.
- **Signed-in account row**: a full-width `48px` tinted row showing the person's avatar (or initial monogram), display name, optional email or handle, and a quiet `Switch` button that saves `#/connect?...`, signs out, and returns here after signing into another account. Below it sits one quiet caption (`You can disconnect {appName} anytime in Create.`), replaced inline by `role="alert"` if an approval attempt fails.
- **Action stack and destination**: stacked full-width Syntax `Key` buttons (`Continue` on top, `Cancel` below) and a centered footnote naming where continuing will return them (`redirect_uri` host and path).
- **Choreographed handoff (DECISIONS N41: `transform` and `opacity` only)**:
  1. Entrance: `220ms` fade and subtle lift.
  2. Pressing `Continue`: card and account stay visible with zero layout jump; `Continue` shows an inline spinner and `Connecting...` (`aria-busy="true"`), and `Cancel` disables.
  3. Server approves: a `320ms` confirmation beat (`Connected` with a check icon, plus a confirmed check on the account row), followed by a `240ms` card fade-out (`opacity: 1 -> 0`, `scale(1) -> scale(0.975)`), then `window.location.assign(redirect)`.
  4. Reduced motion (`prefers-reduced-motion: reduce`): drops transforms and uses a short opacity fade while keeping the `Connected` status beat.
- **Edge states**: invalid/expired requests, signed-out visits, and loading skeletons all share the same centered `480px` card frame so nothing jumps or feels disconnected.

## Files

- `src/site/connect/ConnectPage.tsx`: route component handling OAuth query parameters, `/api/connect/app` lookup, signed-out fallback, account switching, approval/cancel requests, inline errors, and the confirmation/fade-out handoff sequence.
- `src/site/connect/connect.css`: centered full-viewport canvas, elevated card proportions for desktop and phone, account row, inline spinner, and `transform`/`opacity`-only entrance and exit transitions with full `prefers-reduced-motion` support.
- `src/site/frame/SiteFrame.tsx`: hides site nav chrome when `route.cleanPath === '/connect'`.

## Other ways, and why not

- **Bare `StateBlock` under the main site header**: left navigation chrome visible, hid which account was being connected, and jumped abruptly to plain text on click.
- **Immediate redirect with no confirmation beat**: left the user unsure whether their click succeeded or which account was linked before the browser left Syntax.

## Tests

`src/site/__tests__/connect-problem.test.tsx` and `src/site/__tests__/connect-page.test.tsx`: invalid/expired request states, signed-out state, signed-in account row, `Continue` inline loading -> `Connected` beat -> fade-out redirect, `Cancel` flow, inline error alert with one-click retry, and `Switch` account preserving `#/connect?...`.
