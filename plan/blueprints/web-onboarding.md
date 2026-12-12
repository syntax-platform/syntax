# First-run onboarding with Sema

First-time learners at `/` with no courses walk through a five-step onboarding flow guided by Sema, then land on their next step and never see the flow again unless they open it from Settings.

## Files and boundaries

- `src/site/onboarding/onboardingModel.ts`: Onboarding state shape (`OnboardingStep`, `OnboardingStatus`, `OnboardingGoal`, `OnboardingState`), defaults, normalization, and goal options.
- `src/site/onboarding/onboardingPrompts.ts`: One original single-tap interactive prompt per subject category from `src/site/ui/planet/categories.ts`, plus a fallback for mod-added categories. Each prompt has an exact answer, an accessible hint, and plain-English feedback.
- `src/site/onboarding/OnboardingSema.tsx`: Public `<Sema>` wrapper driving the storyboard poses using CSS `transform`/`opacity` keyframes and SM3a's `move="turn"`. Does not modify `src/site/sema/pixel/renderer.ts`, `turnRaster.ts`, or the golden snapshot.
- `src/site/onboarding/OnboardingFlow.tsx` and `src/site/onboarding/onboarding.css`: Four-step UI using shared `Island`, `Button`, `Planet`, and `StateBlock` from `src/site/ui/` and motion tokens from `src/site/theme/tokens.css`.
- `src/site/settings/settingsModel.ts`: Persist `onboarding` inside `SitePrefs` (`PREFS_STORAGE_KEY`) and report whether `saveSitePrefs` succeeded so storage failures surface cleanly.
- `src/site/welcome/welcomeRule.ts`: Extend `decideRootScreen` with optional `onboardingDone` so `/` switches to Home once the learner has a course, has ever had a course, or has finished or skipped onboarding.
- `src/site/welcome/WelcomePage.tsx`: Fold the onboarding flow into `WelcomePage`, keeping `data-testid="page-welcome"`, `welcome.end@1` slot isolation, the "Back to Settings" bar when opened from Settings, and the quiet sign-in/add links. No "Open library" button and no search button.
- `src/site/settings/SettingsPage.tsx`: Update the welcome replay row to "Show the welcome again", opening `/welcome?from=settings` at step 1.
- `src/site/SiteApp.tsx`: Pass `onboarding` prefs and update callbacks to `WelcomePage`, and allow `/` to show onboarding on builds with no courses (N39) until onboarding is finished or skipped.

## Five-step storyboard (OB1 timings)

1. **Meet Sema.** One primary action beside an original greeting. Sema enters over 600 ms from a compressed silhouette (`scale(0.74, 0.65)`) and settles over 300 ms, with the comma canvas delayed by 80 ms (about 5 frames) after the head. The primary action is usable at once.
2. **Pick a starting point.** Subject choices come from `listCategories()` in `src/site/ui/planet/categories.ts`, paired with one goal choice. Sema stays in the same region, turns its eyes toward the selection via `lookAt`, and settles its acknowledgement within 1,000 ms while the next choice stays usable. Card transitions run for 300 ms with `--sx-ease-sheet`.
3. **Try one thing.** One small original single-tap prompt for the chosen subject. Selection acknowledges immediately, Sema lands a 200 ms squash and recovers over 350 ms, an accessible hint toggle is always available, and Continue lets the learner set the pace.
4. **Keep your progress.** Added 2026-12-12 at the owner's ask for "the sign-in thing, the Sign Up Later button" (N70). One question, "Want Syntax to remember where you are?", one line on what an account does, two plain points, then Sign Up (the Sign In window on its Sign Up tab) and Sign Up Later (on to the route). Someone already signed in skips it, and one who signs in here moves on by themselves.
5. **Show the route.** A short list of next steps with the first highlighted. Sema plays one expressive turn (`move="turn"`, 230 ms to profile, 570 ms back into view, 1,050 ms settle). The route stays usable during the turn. With samples enabled and a matching course, the first step opens that course. Otherwise, when one of Syntax's own courses (`courses/*.syntax`) covers the subject, the first step adds it to the device and opens it (`startBundledCourse` in `src/site/entryLinks.ts`). Only for a subject none covers does the first step lead to Add courses (`/add`).

## Controls, motion, and unusual cases

- **Skip and Back:** Skip is visible and keyboard reachable on every step. Back moves to the previous step on steps 2 to 5 (from the route straight to step 3 for someone signed in) (and back to Settings on step 1 when opened from Settings).
- **Never repeats:** Finishing or skipping saves `status: 'done'` or `'skipped'` in `SitePrefs`. Returning to `/` goes straight to Home.
- **Reduced motion:** Still poses (`animationPaused`), instant step transitions, and no CSS keyframes.
- **Performance:** Only `transform` and `opacity` animate. Off-screen and hidden-tab animations pause via `IntersectionObserver` and `usePageVisible()`. No `backdrop-filter` over scrolling content and no layout reads inside scroll or animation loops.
- **Storage unavailable:** If `localStorage.setItem` throws, show an inline notice explaining that choices will only last for this visit, offer "Try saving again" and "Continue without saving", and log `onboarding.storage_unavailable`.
- **No matching course:** When neither an installed course nor one of Syntax's own covers the subject, show a clear message naming the chosen subject, highlight "Add a course" (`/add`) as the first route step, and log `onboarding.no_matching_course`.
- **Reload mid-flow:** Save in-progress step and answers; on reload, resume at that step with a notice and a "Start over" action, and log `onboarding.resumed`.

## Alternatives considered

- **Separate route `/onboarding` instead of folding into `WelcomePage`:** Rejected because `/` already routes first-time visitors to `WelcomePage` via `decideRootScreen` and Settings already links to `/welcome?from=settings`. Folding into `WelcomePage` keeps one entry point and one mod slot (`welcome.end@1`).
- **Custom canvas animation inside `renderer.ts` for entrance and squash:** Rejected because the brief forbids changing `renderer.ts`, `turnRaster.ts`, or the golden snapshot, and compositor-only `transform`/`opacity` keyframes hit 0 ms/s paint cost with less code.
