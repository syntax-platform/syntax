# About Section, Channel Switching, and Error Recovery

This part gives every learner a clear About card at the bottom of Settings -> General showing which Syntax channel and version they are running, lets them opt into Syntax Beta so visiting Syntax redirects to Beta automatically, and adds a polished "Switch to Stable" escape button to every error screen on Beta. It is not for switching local Dev builds into hosted channels automatically, nor for changing account data sync.

## Files

- `src/site/core/channelPreference.ts` - Reads and writes the learner's channel preference (`stable` or `beta`), builds cross-subdomain URLs with loop-safe handoff parameters (`?channel=beta` or `?channel=stable`), sets the shared root-domain cookie (`.syntax1.one`), and performs the channel switch navigation.
- `src/site/channelSky/channelSky.ts` - Extends the inline `<head>` script so `?channel=stable` / `?channel=beta` handoffs sync localStorage and the shared cookie before first paint, cleans the query parameter, and redirects `app.<domain>` to `beta.<domain>` before React loads when Beta is chosen.
- `src/site/core/storage/saved.ts` - Registers `syntax.channel-preference.v1` under the `device` group so backups and Delete Everything account for it.
- `src/site/core/labs.ts` - Typed Labs registry (`LABS`) with experimental features disabled by default (`pixelBanners`), `useLab`, `useAllLabs`, `setLabEnabled`, `resetAllLabs`, and one-time warning acceptance (`syntax.labs.v1`, `syntax.labs.warning-accepted.v1`).
- `src/site/ui/page/Page.tsx` and `src/site/ui/page/page.css` - Gates pixel page banners (`scene`) behind `useLab('pixelBanners')` (off by default) so pages render compact, high-density headers until opted in.
- `src/site/settings/tabs/SettingsPage.tsx`, `GeneralSection.tsx`, `LabsSection.tsx`, `AboutSection.tsx`, and `settingsPage.css` - Top tabs (`Settings`, `Courses`, `Community`), Settings sub-tab bar (`General`, `Labs`, `About`) over a straight centered single-column layout (`max-width: 720px`), one-time Labs warning gate, and dedicated About showcase screen.
- `src/site/whatsNew/changes.ts`, `Update.tsx`, `WhatsNewPage.tsx`, `WhatsNew.tsx`, `whatsNewState.ts`, and `whatsNew.css` - Visual release cards with semantic tags (`New`, `Labs`, `Improved`, `Fixed`), `Beta` channel badges, and a smooth animated `Show Beta` toggle on Stable.
- `.claude/skills/deploy-syntax/SKILL.md` - Strict Beta-first, owner-gated Stable deployment protocol modeled on T3 Code.
- `src/site/components/ErrorScreen.tsx` and `src/site/components/errorScreen.css` - Upgrades the error screen into a calm, bordered recovery card with channel context and, when on Beta, a prominent "Switch to Stable" recovery banner that clears Beta preference and navigates back to Stable.
- `vite.config.ts` - Exposes `VITE_SYNTAX_VERSION` from `package.json` (or `VITE_RELEASE_TAG`) and `VITE_SYNTAX_APP_ORIGIN` / `VITE_SYNTAX_BETA_ORIGIN` derived from `address.ts`.

## Exports

`src/site/core/channelPreference.ts`:
- `export type PreferredChannel = 'stable' | 'beta'`
- `export const CHANNEL_PREFERENCE_KEY = 'syntax.channel-preference.v1'`
- `export const CHANNEL_COOKIE_NAME = 'syntax_channel'`
- `export function readChannelPreference(): PreferredChannel`
- `export function writeChannelPreference(next: PreferredChannel, locationLike?: { hostname: string; protocol: string }): void`
- `export function channelTargetUrl(target: PreferredChannel, options?: { currentHref?: string; hash?: string; keepHash?: boolean }): string`
- `export function switchChannel(target: PreferredChannel, options?: { keepHash?: boolean; source?: 'settings' | 'error'; navigate?: (url: string) => void }): string`
- `export function getVersionLabel(): string`

`src/site/settings/tabs/AboutSection.tsx`:
- `export interface AboutSectionProps { channel: SyntaxChannel; onNavigate: (path: string) => void; onNotice?: (message: string) => void }`
- `export function AboutSection(props: AboutSectionProps): JSX.Element`

## Key logic and edge cases

1. **Cross-subdomain persistence without redirect loops.** `app.syntax1.one` and `beta.syntax1.one` do not share `localStorage`. Writing both `localStorage['syntax.channel-preference.v1']` and a root-domain cookie (`syntax_channel=beta; Domain=.syntax1.one; Path=/; Max-Age=31536000; SameSite=Lax; Secure`), plus navigating with `?channel=stable` or `?channel=beta`, ensures both origins stay in sync.
2. **Pre-React redirect in `<head>`.** The inline script processes `?channel=stable|beta` first (storing the preference, updating the cookie, stripping the query param via `history.replaceState`), then redirects `app.<domain>` to `beta.<domain>` only when `channel === 'stable'`, host starts with `app.`, preference is `beta`, and no redirect ran in the last 4 seconds (`sessionStorage` loop guard). Local Dev, `.pages.dev` preview URLs, and the root marketing site (`syntax1.one`) never auto-redirect.
3. **Beta error escape.** On any `ErrorScreen` when `channel === 'beta'`, a dedicated recovery panel offers "Switch to Stable". Clicking it writes `'stable'` to storage and cookie, logs `channel.switched_from_error`, and navigates to `https://app.syntax1.one/?channel=stable` (dropping the crashing hash on full-page crashes so the learner lands safely on Home).
4. **Reduced motion and scroll smoothness.** No off-screen animations, no backdrop blur over scrolling content, and only `transform` and `opacity` transitions on press/hover.

## Dependencies

- `channelPreference.ts` depends on `core/channel.ts`, `core/log.ts`, and `address.ts` (via Vite defines).
- `AboutSection.tsx` depends on `channelPreference.ts`, `components/SyntaxMark.tsx`, `whatsNew/changes.ts`, `ui/tabs` (`CapsuleControl`), `ui/page` (`Row`, `RowList`), and `settings/tabs/Card.tsx`.
- `ErrorScreen.tsx` depends on `channelPreference.ts`, `ui/action`, and `ui/key`.

## Testing

- Unit tests in `src/site/__tests__/channel-preference.test.tsx`:
  - `channelTargetUrl` maps `app.syntax1.one` <-> `beta.syntax1.one` with `?channel=...`, preserves or drops hash as requested, and handles `localhost` fallback cleanly.
  - Inline boot script in `channelSky.ts` redirects `app.syntax1.one` to `beta.syntax1.one` when Beta is preferred, honours `?channel=stable` without looping, never redirects on `localhost` or `syntax1.one`, and stops if the loop guard is active.
  - `AboutSection` renders Stable, Beta, and Dev looks, shows version and commit, and switches channels cleanly.
  - `ErrorScreen` renders "Switch to Stable" on Beta (and calls the stable handoff), and hides it on Stable and Dev.

## Alternatives rejected

1. **Only storing Beta preference in `localStorage`.** Rejected because `app.syntax1.one` and `beta.syntax1.one` are separate origins; switching back to Stable from Beta would leave `'beta'` in `app.syntax1.one`'s `localStorage` and trigger an infinite redirect loop.
2. **Server-side HTTP 302 redirect via Cloudflare Workers.** Rejected for now because it adds extra infrastructure and deployment surface outside the app bundle; a pre-paint `<head>` redirect using a shared parent-domain cookie plus query handoff works instantaneously with zero extra services and keeps `syntax1.one` cleanly static on Cloudflare Pages.
