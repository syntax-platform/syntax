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

## What was not copied

`core/maths.ts`, build-from-tiles, the keypad, and the workbench. Those need the maths library. They are not on the lesson page. The page does not draw the workbench's "what a program can read" panel. The player still keeps that reading; a program takes it through the same `read` the workbench uses.

The question on the page is one of the study's own choose-one examples. It is not a question of the course.

## Dependencies

`zod` 4.6.5 and `katex` 0.16.47, the versions the study used.
