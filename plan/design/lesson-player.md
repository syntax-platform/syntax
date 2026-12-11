# The lesson player, first draft

This is the player already built in the private study, put on the lesson page so it can be opened. It is a first draft. The five seats have not sat, and the council on the shared shape has not sat. Milestone 6 is not done.

## Where it came from

- Study commit `d8938c1c438fe4ce1125718ec1e03c313c36b175` (`d8938c1`). That commit contains `0855e99`. The study tree was clean at that commit when these files were copied.
- Entry: `components/player/Player.tsx`, and the choose-one part at `components/choose-one/index.ts`.
- The origin check is recorded in the study, not in a thread id these notes can name. The records are `components/player/ORIGIN.md`, `components/choose-one/ORIGIN.md` section 6, and `research/W2/m6-second-agent.md` (2026-12-08). A study agent that did not build the kinds reran the origin check and the side by side. This blueprint has not itself been compared by a study agent, and the seats have not sat.

## What was copied

Into `src/site/lesson/parts/`:

- `player/Player.tsx`, `player/player.css`
- `choose-one/` (the declaration, the view, the examples, the stylesheet, the part)
- `core/` except `core/maths.ts`: contract, problem, check-input, text, figure, view, tokens, example, say-maths, Rich, FigureView, Marks, base.css

Two changes so it builds here. Import paths no longer end in `.ts` or `.tsx`. The player's keyboard event is imported from `react`, because this project does not keep a global React name.

`src/site/lesson/LessonPlayer.tsx` mounts that player and follows the site's light or dark theme. The lesson page keeps Close, the bar, and Sounds.

## The other two kinds

Also copied, still from `d8938c1`, and still without the maths library:

- `components/build-from-tiles/` except `authoring.ts`, `solve.ts` and `marking.ts`
- `components/keypad/` except `authoring.ts`

`build-from-tiles/declaration.ts` names the trouble type itself, so it does not import `core/maths.ts`.

The questions a lesson plays for those two kinds were worked out by the study's own checker (`authoring.ts`) at that commit, and saved in `src/site/lesson/parts/worked/`. The page plays those results. It does not carry `@cortex-js/compute-engine`.

Lessons take turns through the three kinds. The first lesson of a course is still choose-one.

## What was not copied

`core/maths.ts`, the workbench, and the two authoring doors. The page does not draw the workbench's "what a program can read" panel. The player still keeps that reading; a program takes it through the same `read` the workbench uses.

The questions are the study's own. They are not the course's.

## Dependencies

`zod` 4.6.5 and `katex` 0.16.47, the versions the study used.
