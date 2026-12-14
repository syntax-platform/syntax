# First minutes of Syntax: sign-in gate, empty Home, Create intro and course finish

This blueprint covers the four finishing pieces that join onboarding (#472), Sema 3D (#470), Home, Create (#344, #468) and the lesson end screen into one first-minutes flow. It is a leaf change across existing screens and one small option on `Dialog`. It does not touch the Library, the phone menu, the tab bar or the lesson's Next Up bar.

Decisions: N86 (Sema 3D), N87 (account first).

## What a person sees

1. **Sign in required with CRT turn-on.** Signed-out Profile carries no Sign In or Sign Up block (only the device summary on builds without accounts, and a raised 3D Try the Demo Account button on Dev). Wherever accounts are set up, signing in is required on the full-screen welcome (`WelcomeGate`), which opens with the site's CRT turn-on animation (a point of light stretches into a line, opens vertically into the screen, warm-up flash settles; skipped when reduced motion is on or the person skips arrival) and tells the person to sign in or create a free account to get started. Creating a new account starts with zero installed courses.
2. **Home when empty, and Welcome Back.** When no course is installed, Try Next stays empty and Continue renders a clean "No Courses Inside" state instead of pulling uninstalled courses. For a signed-in account with no courses, Home opens a required first-step popup (cannot be dismissed by Escape, backdrop click or a close button) with Sema and two raised 3D buttons: **Add a Class** (`/library`) and **Add a Course** (`/add`). On Welcome Back, Sema is larger and higher in the layout with a short transform-only welcome hop on mount, and the signed-out desktop welcome card uses balanced vertical spacing instead of stretching a cramped row across the left column.
3. **Create popup two-page flow.** Pressing the Create button (which keeps its #468 look and sweep) opens the same-size `Sheet` titled **How to Connect Your AI**. Page 1 explains what Syntax Create helps you do (make your own course) and frames connecting your AI as just one extra step, with a raised 3D **Next** button. Pressing **Next** slides smoothly into Page 2 (PR #344's AI chooser and per-AI steps), with a raised 3D **Back** button back to Page 1.
4. **Course completion burst.** Finishing the last lesson of a course plays Sema's 3D course-finish burst (`Sema3D.finish()`) on the lesson end screen, with automatic fallback to pixel Sema when WebGL is missing, reduced motion is on or loading fails. Normal lesson finishes keep the lightweight pixel Sema.

## Files changed

| File | Why |
|---|---|
| `src/site/profile/ProfileSignedOut.tsx`, `profileSignedOut.css` | Remove leftover sign-in class names and upgrade Try the Demo Account to `Key`. |
| `src/site/welcome/WelcomeStage.tsx`, `WelcomeGate.tsx`, `welcome.css` | Add the CRT turn-on stage around the welcome and a clear required sign-in line. |
| `src/site/ui/dialog/ConfirmDialog.tsx` | Add `required?: boolean` to `Dialog` (hides close button, blocks Escape and backdrop dismissal). |
| `src/site/home/homeData.ts` | Return `empty-library` and an empty row when `libraryCourses.length === 0`. |
| `src/site/home/HomeSema.tsx` | Larger Sema, transform-only welcome hop and brief happy greeting on mount. |
| `src/site/home/HomePage.tsx`, `home.css`, `src/site/SiteApp.tsx` | Pass `active` to `HomePage`; improved Welcome Back spacing and Sema placement; "No Courses Inside" layout with `Key`; required first-step popup (`Add a Class` / `Add a Course`). |
| `src/site/create/connect/ConnectPanel.tsx`, `src/site/create/create.css` | Add Page 1 intro ("Make Your Own Course", one extra step) with raised 3D `Next` sliding to Page 2 AI chooser and steps. |
| `src/site/lesson/screen/LessonEnd.tsx`, `lesson.css` | Play `Sema3D.finish()` burst when `finishedLessons >= lessons && lessons > 0`, with pixel Sema fallback. |

## Key lines and edge cases

- **Keep-alive safety:** `HomePage` stays mounted inside `KeepAlivePane` when the person navigates to `/library` or `/add`. Passing `active={activeKeepAliveTab === 'home'}` ensures the required No Data popup closes immediately while on another route and returns if the person comes back to Home with still no courses.
- **Reduced motion:** CRT beam/flash/clip-path, Home Sema welcome hop, Create slide, and 3D burst all honour `prefers-reduced-motion: reduce`.
- **Smoothness (N41):** Only `transform`, `opacity` and one-shot `clip-path` animate; nothing loops off screen; no layout reads in scroll or animation loops.
- **Raised 3D buttons:** Every added button uses `Key` from `src/site/ui/key`.

## Tests

- Unit and integration tests in Vitest:
  - CRT stage presence on `WelcomeStage` and required sign-in note on `WelcomeGate`.
  - Signed-out `ProfileSignedOut` has no Sign In / Sign Up controls.
  - `HomePage` with 0 courses renders empty Try Next, "No Courses Inside", and opens the required popup for a signed-in account (ignoring Escape and backdrop clicks, navigating on Add a Class / Add a Course, closing when inactive).
  - `ConnectPanel` starts on Page 1, slides to AI list on Next, slides back on Back, and reaches each AI's steps.
  - `LessonEnd` renders the 3D burst host (with pixel Sema fallback in jsdom) only when the whole course is finished.
- Live browser checks in Chromium and Firefox at 1440x900 and 390x844, light and dark, 0 page errors, plus live PR preview check.

## Other ways it could have been written

- **Building a separate popup component for Home's No Data modal.** Rejected: adding one `required` boolean to the shared `Dialog` keeps focus trap, `inert` background and scroll lock in one place.
- **Rendering `CreateSheet` as two separate sheets.** Rejected: keeping Page 1 and Page 2 inside `ConnectPanel`'s existing `AnimatePresence` gives one consistent horizontal slide and keeps the exact same sheet size.
- **Always loading `Sema3D` on every lesson end.** Rejected: loading `Sema3D` only when `finishedLessons >= lessons` keeps normal lesson finishes free of the 569 KB three.js chunk.
