# Blueprint: Library with Classes

## Purpose

Make the Library tab the home for both your school classes and your full course Library, built entirely from Syntax's raised 3D tiles and buttons (`PressFace` and `Key`), with earned collector cards shown separately as accolades in an interactive carousel.

It is not for editing Home, Create, sign-in, onboarding, or the phone menu and tab bar.

## Files added or changed

- `src/site/ui/card/CourseTile.tsx`, `courseTile.css`, `index.ts`: Shared raised 3D course tile (`CourseTile`) and plus tile (`PlusTile`) built on `PressFace` and `PressName`.
- `src/site/library/shelf/`: `model.ts`, `rules.ts`, `store.ts`, `sample.ts`, `sample-data.json` (reused class and school data model, rules, device persistence, and placeholder demo schools `Example Academy`, `Example Tutoring`, and `Example Coding Club`).
- `src/site/library/shelfData.ts`: Hook combining device courses, device shelf, and in-memory demo people (`ana`, `ben`, `cleo`, plus empty state).
- `src/site/library/cards/`: `HoloCard.tsx`, `holoCards.css`, `earnedCards.ts`, `EarnedCardsCarousel.tsx`, `earnedCards.css`, and `engine/*` (`palette.ts`, `stage.ts`, `scenes.ts`, `catalog.ts`, `PixelSceneCanvas.tsx`) for earned collector card accolades.
- `src/site/library/LibraryTopBar.tsx`: Single-row 3D top bar with `Classes`, one 3D tab per school, a dedicated 3D `Full Library` swap button, `Add a Class` beside `Add Course`, and a compact 3D icon leading to Profile's Card Collection. No count badge beside the title and no double stacking.
- `src/site/library/AddClassSheet.tsx`: Two-step 3D flow ("Add a School, then Tick Its Classes") supporting picking a school or joining via a school link or code, never asking questions the learner might not know.
- `src/site/library/ClassTile.tsx`: Raised 3D `PressFace` tile for a class, with school crest, teacher, live status line, and 3D menu trigger (Pin, Who Made This, Move to Past Classes with Undo, Leave Class).
- `src/site/library/ClassDetailView.tsx`: Inside an opened class, organized by topic, with 3D `CourseTile`s for courses and 3D assignment tiles with Done ticks, plus `Hide Finished`.
- `src/site/library/SchoolLibraryView.tsx`: Full library for a chosen school (`Example Academy`, `Example Tutoring`, etc.), with grade 3D filters, `Hide Finished`, sort menu, and every school course shown in full colour on 3D `CourseTile`s (never locked or grey).
- `src/site/library/LibraryPage.tsx`, `LibraryStates.tsx`, `LibraryViewMenu.tsx`, `library.css`: Coordinates the animated GPU swap between `Classes`, `Full Library`, `School`, and `Class` views, `Hide Finished`, `Past Classes`, empty states (new account with `Add a Class` and `Add Course` side by side), and demo preview switcher.
- `src/site/components/SearchField.tsx`, `src/site/search/search.css`, `src/site/frame/DesktopBar.tsx`: Compact Library search that transitions smoothly from the search icon to compact mode when on Library or Classes, with placeholder `Search Library`, and focus-visible-only rings.
- `src/site/frame/routeState.ts`, `src/site/SiteApp.tsx`: Routes `/classes`, `/classes/:classId`, `/library`, `/library/all`, and `/library/:schoolId` under the kept-alive Library tab.
- `src/site/profile/ProfilePage.tsx`: Adds an `Earned Cards` collection section on Profile so the Library's compact icon lands on a real collector card showcase.
- `.github/workflows/preview.yml`: Sets `VITE_SYNTAX_CHANNEL: dev` on PR previews so previews open with the demo schools and classes ready to try.

## Key behaviors and edge cases

1. **Everything is a 3D button**: Course tiles, class tiles, school choices, top bar tabs, `Full Library`, `Add a Class`, `Add Course`, `Hide Finished`, sort and filter controls, and modal buttons all use `PressFace` or raised `Key` styling with a thick bottom edge that presses down.
2. **Courses open from 3D tiles, never collector cards**: Clicking a `CourseTile` opens the course. Collector cards live only in the `EarnedCardsCarousel` (and Profile's Card Collection) and open `HoloCardPopover` to inspect and flip in 3D.
3. **Never locked or grey in school libraries**: Every course under a school tab renders in full colour on a pressable 3D `CourseTile`. Real courses navigate to `#/course/<id>`; demo-only school courses open an interactive course preview sheet so nothing hits Not Here or looks disabled.
4. **No blue outline on click**: Every interactive surface suppresses `:focus:not(:focus-visible)` outline and draws `2px solid var(--sx-accent)` only on `:focus-visible`.
5. **Animated mode swap**: Switching between `Classes`, a school tab, `Full Library`, and an opened class uses `transform` and `opacity` transitions only, honoring `prefers-reduced-motion`.
6. **Empty and edge states**: A new account with zero courses and zero classes sees `No Courses Yet` with `Add a Class` and `Add Course` side by side. A learner with only past classes sees `Your School Year Is Over` with a fold for past classes and `Add a Class`. Searching with zero results offers `Make This Course`, `Clear Search`, or `Search All of Syntax`.

## Alternatives considered

1. **Flat album wall with text tabs (PR #473)**: Rejected by the owner because cards were flat, courses opened from collector cards, counts sat beside titles, and school items appeared locked.
2. **Single scrolling shelf page (PR #424)**: Rejected because it did not swap cleanly between Classes and Full Library, stacked headers twice, and did not let you click through each school from a 3D top bar.

## Testing

- Unit tests in `src/site/__tests__/library.test.tsx`, `src/site/__tests__/library-classes.test.tsx`, and `src/site/library/shelf/*.test.ts` covering 3D tiles, top bar tabs, school views never locked, `Hide Finished`, `Add a Class` by school pick and by code/link, `Past Classes`, `EarnedCardsCarousel`, compact `Search Library`, empty state side-by-side buttons, and Profile Card Collection.
- Browser verification in Chromium and Firefox at 1440x900, 1366x768, and 390x844 in light and dark themes, verifying 0 page errors and 0 horizontal overflow.
