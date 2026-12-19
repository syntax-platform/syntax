# Blueprint: Syntax v3 Student Journey

This blueprint records the structure of Syntax version 3's student journey built into `src/site/` from `plan/design/v3/EXPERIENCE.md` (commit `21bd1886`, sections 1 to 9). It covers the full-screen sign-in gate, the three onboarding paths with mode selection and circle join, the two-mode tab bar with the Others bubble, the School tab with pockets and pixel collector card carousel, inside a class (Classwork and Stream), Others and Library with compact Search Library, Home's board and empty states, Profile's additions, Create's two-page pop-up, and Settings as a tab-swapping section list with swipe-up sheets.

## Architecture

1. **Part 1 (Sign-In, section 3)**:
   - `src/site/welcome/WelcomeGate.tsx`, `WelcomeStage.tsx`, `WelcomeReplay.tsx`, `welcome.css`, `returnPath.ts`, `welcomeStore.ts`: Full-screen CRT switch-on gate shown whenever nobody is signed in (including builds without Clerk, where only `"Sign In Is Not Available Here"`, `"This copy of Syntax cannot sign anyone in. Open the demo instead."`, and a 3D `Open the Demo` button appear). Big `"Learn by doing"` headline with Sema as its semicolon and a rewriting tagline (`"Graph a line."`, `"Sort a list."`, `"Prove a pattern."`). No speech pop-ups, no Try One, no signed-out Profile page, no sign-in toast.
   - `src/site/ui/key/key.css`: Shared 3D button and choice styles (`.sx-key-choice`, `.sx-key-select`, `.sx-key-switch`).
2. **Part 2 (Onboarding & Student Store, section 4)**:
   - `src/site/v3/studentStore.ts`, `demoData.ts`, `TeacherAvatar.tsx`: Single store for learning mode (`school` | `solo`), joined schools, grade, classes (pinned, order, past, update flag), friend invite, and onboarding completion. Demo data uses Example Academy, Example Tutoring, Teacher A, Teacher B, and drawn SVG avatars.
   - `src/site/onboarding/V3Onboarding.tsx`, `ModePreview.tsx`, `CircleJoin.tsx`, `v3Onboarding.css`: Full-screen onboarding with Sema beside each step across three paths (`#/join/example-academy`, `#/invite/friend-a`, and general path: 3 interactive scenes, How Do You Want to Learn? with moving previews, Join Your School with circle join, Your Grade, Your Classes, All Set).
3. **Part 3 (Modes and Tab Bar, section 2)**:
   - `src/site/frame/DesktopBar.tsx`, `PhoneFrame.tsx`, `routeState.ts`, `frame.css`: Two-mode tab bar (`With My School`: Home, each joined school tab, Profile on right, small round Others bubble beside tabs; `On My Own`: Home, Library, Profile on right) with animated transitions when switching mode or sliding between school and Others.
4. **Part 4 (School Tab & Inside a Class, section 5)**:
   - `src/site/v3/pixelCards/`: Reused pixel card art engine (`HoloCard`, `PixelSceneCanvas`, `scenes.ts`, `palette.ts`, `catalog.ts`) from `prototypes/library-v2/pixel-studio/`.
   - `src/site/deprecated/school/SchoolPage.tsx`, `ClassPage.tsx`, `AccoladesSheet.tsx`, `accolades.css`, `AddClassSheet.tsx`, `EditClassSheet.tsx`, `school.css`, and `src/site/courses/CourseTile.tsx` with `courseTile.css`: Sticky school bar (`Add a Class` + `Accolades`); one shelf per class, pinned first, its courses as 3D course tiles, with a three-dots menu (Pin, Edit, Leave); `Past Classes` as the last shelf. No pockets and no card carousels (owner, 12-13): the collector cards live only in Accolades, in sideways rows (per class with a school, then per topic), each card starting closed and flipping open. The Library, the school tab and a class's topics all use the one `CourseTile` on `sx-shelf` shelves. Inside a class: sticky header (official check or community symbol with explanation, teacher, course creator, conditional `Update` button, three-dots menu), centred `Stream` and `Classwork` switch with Stream first, large `Next Up` button, topic shelves of course tiles.
5. **Part 5 (Others and Library, section 6)**:
   - `src/site/library/LibraryPage.tsx`, `library.css`: Unified `/others` and `/library` page with centred `Installed` / `All Courses` switch, topic shelves of 3D buttons with pixel pictures and `Add`, top-right icon opening in place into compact `Search Library` field, and one quiet `Filter` 3D button (Topic, Hide Finished).
6. **Part 6 (Home & Profile, sections 7 and 7b)**:
   - `src/site/home/HomePage.tsx`, `HomeSema.tsx`, `homeData.ts`, `home.css`: Board layout fitting one desk screen, larger hopping Sema, `Next Up` from classes first then own courses, empty `Try Next` until unstarted courses are installed, required first-step popup (`Add a Course` / `Join Your School`) for new empty accounts.
   - `src/site/profile/ProfilePage.tsx`: Adds Schools and Classes section, Accolades button, and Account window with Sign Out circle farewell.
7. **Part 7 (Create Two-Page Pop-Up, section 8)**:
   - `src/site/create/connect/ConnectPanel.tsx`, `create.css`: Same-size two-page pop-up before an AI is connected: page 1 (`Make Your Own Course` with moving picture and `Next`), page 2 (`Connect Your AI` with 3D AI buttons, full-width bottom bar with 3D `Back` on left and non-pressable raised strip reading `Choose Your AI` filling the rest; choosing an AI shows its single step in place).
8. **Part 8 (Settings, section 9)**:
   - `src/site/settings/v3/SettingsV3.tsx` and `settingsV3.css` (the old `SettingsPage.tsx` and `ExtensionsPage.tsx` are removed), `src/site/frame/SettingsTabs.tsx`, and the phone tab bar in `PhoneFrame.tsx`: Opening Settings swaps the tab bar for `General`, `Classes` (in With My School mode), and `Courses` with a slide animation; each section is a short list of 3D button rows showing current value, opening a swipe-up/centred sheet on press; wide `Mode` tile with moving preview and left/right arrows; replaces separate Add and Courses and Tools pages.

## Key Constraints and Edge Cases

- Smoothness (N41): animate only `transform`, `opacity`, and one-shot `clip-path`; honour `prefers-reduced-motion: reduce`.
- Every pressable control uses raised 3D button styling from `src/site/ui/key/`, except the non-pressable `Choose Your AI` strip in Create.
- Title Case labels, plain English, zero em dashes, zero real school or teacher names, zero sideways scroll across 1440, 1366x768, and 390 viewports in light and dark themes.
- Verification: `npx tsc -b`, `npx vitest run`, `npm run build`, and live checks in Chromium and Firefox plus the GitHub Pages PR preview.
