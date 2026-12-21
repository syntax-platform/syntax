# Blueprint: Connect Screen

Status: active (2026-12-21).
Builds on [mcp.md](mcp.md) and DECISIONS N41.

## 1. Purpose

The OAuth approval screen an AI app opens at `#/connect` when asking to create and edit courses in a signed-in person's Syntax account. It gives the person one calm, distraction-free decision: see which app is asking, confirm which Syntax account it will use, and continue back to the AI app with a smooth handoff.

## 2. Layout and visual hierarchy

- **Distraction-free canvas:** `/connect` renders outside `SiteFrame` (like `/welcome`), with no site bar, no tabs, and no navigation chrome, on a full-viewport centered canvas (`min-height: 100dvh`).
- **Elevated card:** `max-width: 460px`, `24px` radius, `44px 48px 40px` desktop padding, `32px 24px 28px` phone padding, `28px` vertical rhythm, `1px` border, and subtle elevation in both light and dark modes.
- **Hero brand badge:** Centered `72px` rounded-square (`22px` radius) inverse-contrast Syntax mark badge at the top of the card.
- **Title and scope:** Balanced heading `Connect {app} to Syntax` (`26px` to `28px`, bold, `text-wrap: balance`) above a single calm scope sentence: `{app} will be able to create and edit courses in your Syntax account. Only you can publish a course.`
- **Account identity row:** Full-width `48px` tinted pill (`14px` radius) showing the signed-in person's avatar (chosen photo or `InitialPicture` monogram), display name, email, and a subtle `Switch` button when account switching is available. Underneath sits a quiet `12px` caption (`You can disconnect {app} anytime in Create.`), replaced inline by a `role="alert"` error message when an action fails.
- **Stacked full-width actions:** Primary full-width `Continue` button (`Key`, `tone="ink"`) stacked above a full-width quiet `Cancel` button (`Key`, `tone="quiet"`) with a `12px` gap, followed by a centered `12px` redirect origin footnote (`Continuing will return you to <origin>`) parsed safely from `redirect_uri` (`http:` or `https:` only).

## 3. Motion and handoff (N41)

All animations use `transform` and `opacity` only and honor `prefers-reduced-motion: reduce`.

- **Entrance:** `220ms cubic-bezier(0.22, 1, 0.36, 1)` from `opacity: 0`, `translateY(8px) scale(0.985)` to resting.
- **In-place loading:** Pressing `Continue` keeps the card and account visible (never flashing a bare loading screen), puts `Continue` into an inline loading state (`Connecting...`, `aria-busy="true"`), and disables `Cancel` (`opacity: 0.45`).
- **Confirmation beat and fade-out:** When `POST /api/connect` returns `{ redirect }`, the card holds for `320ms` showing `Connected` with a check icon and a subtle confirmed highlight on the account row, then fades out over `240ms cubic-bezier(0.4, 0, 1, 1)` (`opacity: 1 -> 0`, `scale(1) -> scale(0.975)`), and calls `window.location.assign(redirect)` once the fade finishes (with a timeout fallback so browsers and tests never hang).
- **Reduced motion:** Skips scale and translate transforms, shortens the confirmation beat to `120ms`, and fades opacity over `120ms`.

## 4. Unusual situations

- **Refused request (`?problem=...`), unknown app (`404`), missing `client_id`, or load failure:** Renders inside the same centered card shell with `role="alert"`, a plain-English explanation, and `Try Again` (when retryable) or `Go to Syntax`.
- **Retryable submit failure (`status === 0`, `status >= 500`, or `signed-out`):** Keeps the card and account in place and replaces the quiet caption with an inline `role="alert"` error message so the person can press `Continue` again.
- **Switching accounts:** Saves the current `#/connect?...` address via `keepArrivalRoute` before signing out so signing back in returns to the same approval request.

## 5. Proof

- `src/site/__tests__/connect-problem.test.tsx` covers the ready state with account row and redirect origin, `Continue` inline loading, confirmation beat, fade-out handoff and redirect, `Cancel` decline flow, inline and card-level error/retry states, missing `client_id`, and refused requests.
