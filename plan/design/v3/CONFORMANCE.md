# Syntax v3: what was built against the design

Each line of `plan/design/v3/EXPERIENCE.md` (commit `21bd1886`, sections 1 to 9 and 7b) against the build on branch `feat/v3-journey`. Where the owner changed the design after it was written (their list of 12-13, relayed by the orchestrator), the owner's word wins and the row says so. Open readings are in `QUESTIONS.md`.

**Built** means it is on screen and was looked at on a desk (1440 x 900 and 1366 x 768) and a phone (390 x 844), in light and dark. **Owner change** means it was built the way the owner asked instead of the way the design says. **Not built** says why.

## 2. Modes and places

| Design | State | Where |
|---|---|---|
| With My School: Home, the school's own tab with its mark, Profile, and an Others bubble | Built | `frame/DesktopBar.tsx`, `frame/PhoneFrame.tsx` |
| On My Own: Home, Library, Profile | Built | same |
| Modes shown in onboarding as two tiles with moving previews | Built | `onboarding/V3Onboarding.tsx`, `v3/ModePreview.tsx` |
| Mode in Settings as one wide tile with left and right arrows | Built | `settings/v3/SettingsV3.tsx` |
| Changing mode animates the tab bar, nothing is lost | Built | classes stay in the student store; courses stay installed |
| Others is a bubble, not a tab, and the tab bar shows you are in Others | Built | the phone bubble now sits above the bottom fade, so it no longer looks washed out |
| A person in two schools gets one tab per school | Built | the tab bar names the first school; Settings > Classes lists every school |
| Sign in with your school | Not built | the design says "later, once a school allows it" |
| Every page fits one screen within limits | Partly | Home fits on a desk; the school tab, Library and phone pages scroll when full (see `QUESTIONS.md`) |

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
| School link goes straight to the circle join, then grade and classes | Built | `#/join/<school>`; a class link opened from the welcome now starts its own path |
| Friend link shows who invited you and the shared course | Built | `#/invite/<id>` |
| Three welcome scenes, Next, Skip | Built | `V3Onboarding.tsx` |
| How Do You Want to Learn?, nothing preselected, quiet note | Built | same |
| Join Your School: search, school buttons, circle join, not-found line and Learn On My Own Instead | Built | checked typed, empty and not-found at 1440, 1366 x 768 and 390: nothing overlaps (owner item 11) |
| Your Grade, Your Classes (official first, community after) | Built | same |
| **Owner change (12-14):** ONE unified full-screen onboarding frame with Back at top consistently, progress bar, scaled desktop stage, minimal subtext, no AI tells (sparkles/blobs/decorative icon boxes removed), upgraded scenes, and miniature-UI ModePreview | Built | `onboarding/V3Onboarding.tsx`, `onboarding/v3Onboarding.css`, `onboarding/CircleJoin.tsx`, `v3/ModePreview.tsx` |
| **Owner change:** ask whether to add starter lessons, and add them if yes | Built | step "Start With a Few Lessons?" before All Set, on every path; `v3/installCourse.ts` |
| All Set with the tab bar animating in | Built | same |
| Swipe between steps on a phone, quiet Back | Built | same |
| A new account is empty: Try Next empty, one first step on Home | Built | `home/HomePage.tsx` |

## 5. The school tab

| Design | State | Where |
|---|---|---|
| Sticky bar: mark and name, Add a Class, Accolades | Built | `school/SchoolPage.tsx`; on a phone Add a Class shows its plus alone so the name fits |
| **Owner change:** a proper school mark instead of the shield placeholder | Built | lettered mark, `v3/TeacherAvatar.tsx` `SchoolCrest` |
| **Owner change:** no pockets, no Others pocket, no gather animation, no carousels; a shelf layout of simple rows by class | Built | one shelf per class (name, teacher, Open Class, three dots) with its courses as 3D tiles |
| Pinned classes first, then in the order added | Built | Pin from the three dots |
| **Owner change:** Past Classes as a shelf | Built | the last shelf, each past class a 3D button, "No Longer Used" in its line |
| **Owner change:** three-dot menus in the shared menu style | Built | `ui/menu` `MenuItem`, Leave in the danger colour |
| Inside a class: sticky header, official or community mark explaining itself, teacher, creator, Update, three dots | Built | `school/ClassPage.tsx` |
| **Owner change:** Stream first, Classwork second | Built | Stream is also the view a class opens on |
| Classwork by topic, Next Up larger at the top, finished ones calmer with a check | Built | topics use the shared course tile |
| Stream: one line each, newest first, each opening the thing | Built | |
| Add a Class: the Join Your School steps as a pop-up, Another School at the top | Built | `school/AddClassSheet.tsx` |
| Pressing a pocket grows into the class page | Not built | there are no pockets any more (owner change) |

## 6. Others and the Library

| Design | State | Where |
|---|---|---|
| **Owner change:** the Installed and All Courses switch only on Others (With My School) | Built | `library/LibraryPage.tsx` |
| **Owner change:** On My Own gets the shelf Library | Built | shelves by subject, each course a 3D tile |
| **Owner change:** All Courses is a way out to the community site, not a second catalogue | Built | "Open the Community Site" and "Add a Syntax Course"; the site has no address yet, see `QUESTIONS.md` |
| Search Library: an icon that opens in place into a compact field | Built | |
| **Owner change:** the top bar's search fades out fast on the Library and Others and comes back on leaving | Built | `frame/frame.css`, 140 ms opacity |
| **Owner change:** the filter is the original's (progress strip, then Subject and Order in one menu), not the Filter dropdown | Built | `LibraryStrip`, `LibraryViewMenu`, kept in the address so Back restores it; Hide Finished is the strip's Not Started and In Progress choices |
| **Owner change, keep:** the phone's swipe-down sheet | Kept | read as the filter menu that drops down on the phone, see `QUESTIONS.md` |

## 7. Home

| Design | State | Where |
|---|---|---|
| The approved Board, Welcome Back with Sema | Built | `home/HomePage.tsx` |
| Next Up from classes first, then your own courses | Built | `home/homeData.ts` |
| Try Next empty until something is installed and not started | Built | |
| A new account sees only the first step | Built | |

## 7b. Profile

| Design | State | Where |
|---|---|---|
| Keeps the approved look | Built | `profile/ProfilePage.tsx` |
| Classes and schools, Statistics tab | Built | `profile/ProfileClasses.tsx`, `ProfileTabs.tsx` |
| Account window with Sign Out and the circle effect | Built | `profile/AccountWindow.tsx`, now as wide as the owner asked |
| Accolades opens from Profile | Built | |

## Accolades (owner change, 12-13)

| Owner's words | State | Where |
|---|---|---|
| The Accolades button shows in both modes | Built | the school bar with a school; the Library's bar on your own; Profile in both |
| A newly designed pop-up with card carousels, one per course and per topic | Built | sideways rows: one per class with a school, then one per topic (reading in `QUESTIONS.md`) |
| Opening a card flips it; a new closed and flipped card design | Built | a closed card shows its own course's pixel picture with its name and "Earned" or "Finish to Earn"; opening turns it over to the full card; a card not earned yet shows the same art dimmed, with a lock; reduced motion swaps it in place |
| Card carousels live only there | Built | none on the school tab, a class, Home or the Library |

## 8. Create

Built earlier in this pull request and not changed in this round: the Create button, the two-page pop-up before an AI is connected (Make Your Own Course, Connect Your AI with the Choose Your AI strip), and Syntax Create once connected. A connected AI cannot be shown in the demo, see `QUESTIONS.md`.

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
| A page's file is gone after a new version goes live | Fixed | the page reloads once to fetch the new version, logs it, and never loops; `lazyPage.ts`, test in `reload-and-renames.test.tsx` |
| An old saved school address or id (`example-academy`) | Fixed | moved to `study-academy`; an unknown school address goes Home calmly with a log line |
