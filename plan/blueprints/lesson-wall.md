# Blueprint: the wall of lessons on sign-in and the welcome

## Purpose

Show what a Syntax lesson is before a word is read, on the first two screens a new learner sees. Chosen from three mockups on 2026-12-19 (the reason is in the planning folder, `rebuild-2026-12-18/mockup-choices.md`).

## What the person sees

- **The onboarding welcome.** On a desk, Sema and "Welcome to Syntax" large on the left with one line under it, and six of Syntax's own lesson covers in two rows of three on the right. On a phone the covers come first, then the words. The key at the bottom says Pick Your First Lessons.
- **Sign-in, on a desk 1024px and wider.** The form keeps its column on the left; the same six covers and the same line stand on a quiet panel on the right. On a phone and a narrow window the form is alone.
- The covers are pictures only (`aria-hidden`); a screen reader hears the words. Light and dark come from the covers themselves.

## Files

| File | Why |
|---|---|
| `src/site/welcome/LessonWall.tsx`, `lessonWall.css` | The wall: the first six of `readCommunityLessons()`, each a `CourseCover` with no badge and no progress. |
| `src/site/welcome/WelcomeLayout.tsx`, `welcome.css` | The panel beside the sign-in column (`.sx-wel-side`). |
| `src/site/onboarding/steps/WelcomeStep.tsx`, `onboarding.css` | The welcome's grid: words on the left, the wall on the right, through `:has(.sx-onb-wall)`. |

## Edge cases

- Fewer than six lessons come with Syntax: the wall shows what there is.
- Reduced motion: nothing on the wall moves.

## Tests

`onboarding-flow.test.tsx` and `signin.test.tsx` cover the screens and their keys; the look is checked by screenshots at 1440x900 and 390x844, light and dark.
