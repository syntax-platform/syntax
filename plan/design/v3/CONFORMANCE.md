# Syntax v3: what was built against the design

Each line of `plan/design/v3/EXPERIENCE.md` (commit `21bd1886`, sections 1 to 9 and 7b) against the build on branch `feat/v3-school`. Where the owner changed the design after it was written (12-13 and 12-14), the owner's newest words win and the row says so. Open readings are in `QUESTIONS.md`.

**Built** means it is on screen and checked on a desk (1440 x 900 and 1366 x 768) and a phone (390 x 844), in light and dark. **Owner change** means it was built the way the owner asked instead of the way the earlier design says. **Not built** says why.

## 2. Modes and places

| Design | State | Where |
|---|---|---|
| With My School: Home, the school's own tab with its mark, Profile, and an Installed capsule | Built (owner change: renamed from Others to Installed) | `frame/DesktopBar.tsx`, `frame/PhoneFrame.tsx`, `frame/routeState.ts` |
| On My Own: Home, Library, Profile | Built | same |
| Modes shown in onboarding as two tiles with moving previews | Built | `onboarding/V3Onboarding.tsx`, `v3/ModePreview.tsx` |
| Mode in Settings as one wide tile with left and right arrows | Built | `settings/v3/SettingsV3.tsx` |
| Changing mode animates the tab bar, nothing is lost | Built | classes stay in the student store; lessons stay installed |
| **Owner change:** Installed capsule glides in 1:1 lockstep with main pop-out tabs; solo-active Installed renders as one unified raised pill; opening a lesson from Installed pops an attached lesson bubble with its color dot and close button | Built | `frame/DesktopBar.tsx`, `frame/useCourseTab.ts`, `frame/frame.css` |
| A person in two schools gets one tab per school | Built | `frame/DesktopBar.tsx`, Settings > Classes lists every school |
| Sign in with your school | Not built | the design says "later, once a school allows it" |
| Every page fits one screen within limits | Built | Home fits on a desk; Installed uses independently scrolling left and right panes within the viewport on a desk |

## 3. Signing in

| Design | State | Where |
|---|---|---|
| Full screen, nothing behind it, CRT switch-on | Built | `welcome/WelcomeGate.tsx`, `welcome/WelcomeStage.tsx` |
| "Learn by doing" stays; no speech pop-ups, no "Try one" | Built | `WelcomeStage.tsx` |
| A line that rewrites itself ("Graph a line.", ...) | Built | placed under the headline, see `QUESTIONS.md` section 3 |
| One session everywhere, no pop-up about it | Built | Clerk session |
| Without the account service: "Sign In Is Not Available Here" | Built | `account/accountState.ts`, `WelcomeGate.tsx`; **Owner change (12-14):** "Open the Demo" removed from sign-in screen in favor of the Dev States panel |
| Dev State Switcher ("States" panel on Dev and preview builds, never Stable) | Built | `core/dev/DevStatePanel.tsx`, `core/dev/devStateStore.ts`, `core/dev/AgentationHost.tsx`; grouped one-click presets for Sign In, Sign Up, all onboarding paths and steps, modes, Settings sections, Accolades, Reset Everything, plus Save/Load/Delete custom states surviving reload |
| No signed-out Profile | Built | signed out shows only the sign-in screen |

## 4. Onboarding

| Design | State | Where |
|---|---|---|
| School link goes straight to the circle join, then grade and classes | Built | `#/join/<school>`; a class link opened from the welcome starts its own path |
| Friend link shows who invited you and the shared lesson | Built | `#/invite/<id>` |
| Three welcome scenes, Next, Skip | Built | `V3Onboarding.tsx` |
| How Do You Want to Learn?, nothing preselected, quiet note | Built | same |
| Join Your School: search, school buttons, circle join, not-found line and Learn On My Own Instead | Built | `V3Onboarding.tsx` |
| Your Grade, Your Classes (official first, community after) | Built | same |
| **Owner change (12-14):** ONE unified full-screen onboarding frame with Back at top consistently, progress bar, scaled desktop stage, minimal subtext, no AI tells (sparkles/blobs/decorative icon boxes removed), upgraded scenes, and miniature-UI ModePreview | Built | `onboarding/V3Onboarding.tsx`, `onboarding/v3Onboarding.css`, `onboarding/CircleJoin.tsx`, `v3/ModePreview.tsx` |
| **Owner change:** ask whether to add starter lessons, and add them if yes | Built | step "Start With a Few Lessons?" before All Set, on every path; `v3/installCourse.ts` |
| All Set with the tab bar animating in | Built | same |
| Swipe between steps on a phone, quiet Back | Built | same |
| A new account is empty: no Next Up when nothing is next, calm first-visit Home | Built | `home/HomePage.tsx` |

## 5. The school tab

| Design | State | Where |
|---|---|---|
| Sticky bar: school mark, name, town/grade, Add a Class, Accolades | Built | `school/SchoolPage.tsx`; on a phone Add a Class shows its plus alone so the name fits |
| **Owner change:** Google Classroom-style full-width raised 3D class tiles (not shelves) with prominent Study Academy branding and constellation emblem, bespoke subject banner patterns, class codes, teacher portraits, and progress bars | Built | `school/SchoolPage.tsx`, `school/school.css`, `v3/TeacherAvatar.tsx`, `v3/V3Icons.tsx` |
| Pinned classes first, then in the order added | Built | Pin from the three dots |
| **Owner change:** Past Classes collapsed in a dropdown at the bottom | Built | `school/SchoolPage.tsx` (`school-past-toggle`), "No Longer Used" marked clearly |
| **Owner change:** clicking a class opens directly on its Stream | Built | `school/ClassPage.tsx` |
| **Owner change:** centered Stream below the class hero banner (with one-tap copyable class code pill), teacher posts newest first, structured single/multi lesson attachments, and clear completed vs active hierarchy | Built | `school/ClassPage.tsx`, `v3/demoData.ts` |
| **Owner change:** centered Classwork with topic filter bar, Hide Completed toggle, clean topic list, and Archived Work collapsible dropdown at the bottom | Built | `school/ClassPage.tsx`, `school/school.css` |
| Inside a class header: class name, class code, official/community mark explaining itself, teacher with picture, Update button, three dots | Built | `school/ClassPage.tsx` |
| Add a Class: the Join Your School steps as a pop-up, Another School at the top | Built | `school/AddClassSheet.tsx` |

## 6. Installed, Library, Bundles, and Community ("All Lessons")

| Design | State | Where |
|---|---|---|
| **Owner change:** renamed Others to Installed everywhere, and courses to lessons on screens | Built | `frame/DesktopBar.tsx`, `frame/PhoneFrame.tsx`, `frame/routeState.ts`, `library/LibraryPage.tsx`, `courses/CourseTile.tsx`, `home/HomePage.tsx` |
| **Owner change:** viewport-locked split pane on desktop so left group rail (Everything, Subjects, Bundles with bespoke glyphs) and right lesson pane scroll independently with edge fades and acrylic overflow arrows | Built | `library/LibraryPage.tsx`, `library/library.css`, `frame/frame.css`, `v3/V3Icons.tsx` |
| **Owner change:** two demo bundles ("Study Kit for Friday's Math Test", "Waves and Motion Lab Pack") with Start/Continue Bundle view | Built | `v3/demoData.ts` (`DEMO_BUNDLES`), `library/LibraryPage.tsx` |
| **Owner change:** easily manage installed lessons (micro progress bars, three-dot menu with Open Lesson and Remove From Installed with Undo), progress strip, Order menu, compact Search Lessons | Built | `courses/CourseTile.tsx`, `library/LibraryPage.tsx`, `library/LibraryStrip.tsx`, `library/LibraryViewMenu.tsx` |
| **Owner change:** calm editorial Community page under All Lessons (no gradient hero cards, no sparkles) with pixel-art bundle previews, Official Lessons by subject, one-press Add, and Open the Community Site | Built | `library/CommunityView.tsx`, `library/library.css` |

## 7. Home and Search

| Design | State | Where |
|---|---|---|
| The approved Board, Welcome Back with Sema | Built | `home/HomePage.tsx` |
| **Owner change:** Home Sema sized natively with zero CSS scale distortion or clipping | Built | `home/HomeSema.tsx`, `home/home.css` |
| **Owner change:** redesigned first-visit and no-lessons Home states ("Welcome, Ada" / "Welcome to Syntax", never "Welcome Back"), clean starter action card paired with a full-width 5-card 3D starter lesson row below, no huge empty space, no Next Up when nothing is next, and intentional empty progress | Built | `home/HomePage.tsx`, `home/home.css`, `v3/V3Icons.tsx` |
| Next Up from classes first, then installed lessons | Built | `home/homeData.ts` |
| **Owner change:** much more compact Search bar and results panel | Built | `search/search.css`, `frame/DesktopBar.tsx`, `library/library.css` |

## 7b. Profile

| Design | State | Where |
|---|---|---|
| Keeps the approved look | Built | `profile/ProfilePage.tsx` |
| Classes and schools, Statistics tab | Built | `profile/ProfileClasses.tsx`, `ProfileTabs.tsx` |
| Account window with Sign Out and the circle effect | Built | `profile/AccountWindow.tsx` |
| Accolades opens from Profile | Built | same |

## Accolades

| Owner's words | State | Where |
|---|---|---|
| No card pouches, no sparkles; wide calm gallery sheet; cards keep each lesson's own pixel picture and flip to open | Built | `school/AccoladesSheet.tsx`, `school/accolades.css`, `ui/sheet/Sheet.tsx` |
| **Owner change:** acrylic glass arrows shown only when a row overflows sideways (real ResizeObserver detection) | Built | `school/AccoladesSheet.tsx`, `school/accolades.css` |
| Earned summary progress bar and clean closed/flipped card framing | Built | `school/AccoladesSheet.tsx`, `school/accolades.css` |

## 8. Create

Built earlier and unchanged here: the Create button, the two-page pop-up before an AI is connected, and Syntax Create once connected.

## 9. Settings

| Design | State | Where |
|---|---|---|
| Opening Settings swaps the tab bar for its sections, Back swaps it back | Built | phone dock slides; desk shows the sections in the bar |
| General, Classes (school mode only), Installed (route `/settings/courses`) | Built | `frame/SettingsTabs.tsx` |
| **Owner change (12-14):** General rebuilt with PR #480 thick-tab Islands, minimal subtext, redesigned side-by-side 3D Mode tiles + stepper, glitch-free collapsible rows with separate recessed trays, ColorModeArt tiles, Course Layout setting, and Sema Studio | Built | `settings/v3/SettingsV3.tsx`, `settings/v3/settingsV3.css` |
| **Owner change (12-14):** Classes and Add a Class rebuilt with Google Classroom-style Class Code join + teacher preview + confirmation, Browse Schools, Pin, Edit Teacher/Grade, Leave, Past Classes | Built | `settings/v3/SettingsV3.tsx`, `school/AddClassSheet.tsx`, `school/addClassSheet.css`, `v3/demoData.ts` |
| **Owner change (12-14):** Installed lessons management rebuilt with pixel-art thumbnails, drag-to-reorder handle with keyboard Move Up / Move Down inside each row's menu (persisted in `syntax.installed.order.v1`), Starter Lessons cards, and "Installed" / "Lessons" wording | Built | `settings/v3/SettingsV3.tsx`, `courses/deviceStore.ts`, `courses/index.ts` |

## Loading problems (owner's error report, 12-13)

| Problem | State | Where |
|---|---|---|
| A page's file is gone after a new version goes live | Fixed | `lazyPage.ts`, test in `reload-and-renames.test.tsx` |
| An old saved school address or id (`example-academy`) | Fixed | moved to `study-academy`; `/others` aliases cleanly to `/installed` |
