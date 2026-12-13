# The unit circle component

Written 2026-12-13. Design only. A Codex builder follows the pull requests at the end, each with its own blueprint (the `write-a-blueprint` skill) before its code.

Open [unit-circle.html](unit-circle.html) in a browser to try it. It is a mockup, not yet judged. It has four example pages inside the lesson's own frame, with switches for light and dark and for sound, and it works with a mouse, a finger and the keyboard.

## Why this one

The owner has a trigonometry test coming, and wants the first new component to be for it. The topics are not named yet, so this is the default from [open-questions.md](../open-questions.md), question 2: the unit circle, the idea the rest of trigonometry rests on. If the test turns out to be about something else, such as right triangles only, the parts below still carry over: the drag, the readouts, the goals and the feedback.

The owner's words on components (`OWNER-2026-12-13.md` in the planning folder): "The actual course pieces themselves lack interaction and gamification." And for this test: "design a course piece specifically for trigonometry and what I have coming up from my upcoming test."

## What the first graph taught

Two things in Syntax already do part of this job, and the unit circle takes from both.

- **The graph the owner designed** (`src/site/lesson/graph/`, the Curves in Motion graphs). This is the feel the owner tuned, and it must not get worse (AGENTS.md, rule 2):
  - you grab the thing itself, and the handle grows under your finger (`HANDLE_METRICS`: a 5 px dot in a 20 px disc that swells when pressed);
  - it moves on a spring that settles and then stops (`useHandlePhysics`, with no frame drawn once it is still);
  - it snaps to a grid with a sound on each snap (`drag-started`, `grid-snap`, `drag-released`).
  The unit circle uses the same handle sizes, the same kind of spring and the same three sounds.
- **The plot kind** (`packages/course/src/kinds/plot.ts`). This is what an AI can write. A page is plain data, and a goal is a short formula that must equal a number. The checker refuses a goal that is already met at the start, or that no setting can reach, so no learner ever meets an impossible page. Without a goal, the page is for exploring. The unit circle's goals use the same small calculator and the same refusals.

What neither has, and the owner asked for, is play. The plot is a correct tool, but moving sliders until a line fits reads as a worksheet. The unit circle is built around moments: a click you can feel at every special angle, an exact value that appears when you land on one, a rim that fills with stamps, a hunt for every answer, and a wave that draws itself as you turn.

## What the learner sees and touches

One circle, the point on its rim, and the numbers beside it. That is all.

- **The circle**:
  - the two axes;
  - a tick at every stop, with the special angles (multiples of 30° and 45°) drawn stronger;
  - the angle θ as a small arc from the right-hand axis;
  - the radius out to the point.
- **The triangle**, which is the idea itself:
  - a teal leg along the axis, which is the cosine;
  - an orange leg up to the point, which is the sine.
  These two colours are used for these two words everywhere: the legs, the readouts, the wave and the hint line.
- **The readouts**, beside the circle on a desk and under it on a phone:
  - the angle, large;
  - then sin and cos, each in its colour.
  On a special angle the values are written exactly (√3/2, not 0.87) and a small "Exact" badge pops in. Anywhere else they have two decimals.
- **Dragging.** You can drag anywhere around the circle, not only on the point: the angle follows the direction of your finger from the centre. That matters on a phone, where a 10 px point is hard to hit. The point snaps to the page's stops (15° unless the author says otherwise) and springs to each one, with a short tick. A special angle gives a brighter, two-note tick, so you can feel the exact angles without looking.
- **The keyboard.** The circle is one control, a slider, that you reach with Tab:
  - the arrow keys turn it one stop;
  - Page Up and Page Down turn it a quarter turn;
  - Home goes back to 0;
  - Space pins an angle on a page that asks for every answer;
  - Enter stays the lesson's own key for Check.
  A screen reader hears, for example, "30 degrees, sine one half, cosine root 3 over 2".
- **Sound off** loses nothing: every sound has a visible twin, the snap, the badge or the stamp.
- **Reduced motion:** the point jumps to each stop instead of springing, and nothing pops or bursts. Everything else stays.

The page has the lesson's usual frame: the task line, the question, the component, then the shelf with Check. A desk shows the circle and readouts side by side. On a phone, the circle sizes itself by the screen's height so that the readouts, the pins and the Check button stay on screen without scrolling. The mockup was looked at in both browsers, at 1440 by 900 and 390 by 844.

## The four kinds of page

| Page | The learner | Checked |
|---|---|---|
| Explore (no goal) | turns the point freely. Each special angle they land on is stamped on the rim, "Exact angles found: 6 of 16". All 16 gives a short chime and a ring around the point. | Not checked; Continue appears after the first move |
| Find one | turns to an angle that fits ("where sine is 1/2"), then presses Check | Any angle that fits is right: 30° and 150° both are |
| Find all | turns and pins every angle that fits ("cosine is −1/2 at two angles; pin both"), then presses Check | The pins must be exactly the angles that fit |
| With the wave | turns while the sine or cosine wave draws itself beside the circle, up to the current angle | Any of the three above |

## The declaration (what an author or an AI writes)

```json
{
  "id": "half-height",
  "kind": "unit-circle",
  "input": {
    "prompt": "Drag the point to an angle where sine is 1/2.",
    "units": "degrees",
    "step": 15,
    "start": 90,
    "show": { "sin": true, "cos": true, "tan": false, "wave": "none" },
    "goal": {
      "say": "Sine is 1/2 at 30° and at 150°.",
      "find": "one",
      "all": [{ "value": "sin", "equals": "1/2" }]
    },
    "why": "Sine is the height of the point. The point is 1/2 high at 30°, and again at 150° on the other side.",
    "hint": "Sine is how high the point is. Look for a height of one half."
  }
}
```

| Field | Meaning | Default |
|---|---|---|
| `prompt` | The question, up to 400 characters | required |
| `units` | `degrees` or `radians`. Radians are written as multiples of π (π/6, 7π/6) | `degrees` |
| `step` | The stop size in degrees. It must divide 360. Use 15 so every special angle can be reached | 15 |
| `start` | Where the point starts, in the page's units, on a stop | 0 |
| `show` | Which of `sin`, `cos` and `tan` are drawn and read out, and `wave`: `none`, `sin` or `cos`. Hiding one is how a page asks for it | sin and cos shown |
| `goal` | Left out, the page is for exploring | none |
| `goal.say` | The answer in words, shown when it is shown | required with a goal |
| `goal.find` | `one`: any angle that fits. `all`: pin every angle that fits | `one` |
| `goal.all` | One to three conditions that must all hold. `value` names `angle`, `sin`, `cos` or `tan` (or a formula of them, such as `sin + cos`). `equals` is a number or an exact form the calculator reads: `"1/2"`, `"-sqrt(3)/2"`, `"pi/3"`. `within` is optional, default 0.005 | required with a goal |
| `why`, `hint` | As on every question page. A missing `why` is a warning, as for the plot | optional |

The learner's answer is always one shape, `{ "angle": 30, "pins": [] }`, so a saved lesson resumes exactly where it was.

### What the checker refuses, each with what to write instead

Each rule is one sentence an AI can act on, written the way the plot kind writes its own:
- `step` that does not divide 360;
- `start` that is not on a stop;
- a formula the calculator cannot read, or a name other than `angle`, `sin`, `cos` and `tan`;
- a goal already met at the start ("Start the point somewhere else");
- a goal no stop can reach ("Check the number and the step. With step 15, sine can be 0, ±1/2, ±√2/2, ±√3/2 or ±1");
- `find: "all"` with only one angle that fits ("Use find one");
- `find: "all"` with more than 8 angles that fit;
- a condition on `tan` that can only hold where tangent is undefined.

Because there are at most 360 stops, the checker simply tries every one. That gives both the refusals and the answer it shows when the learner asks for it.

### The rules of the answer (the `Question` the player drives)

| Rule | Find one | Find all |
|---|---|---|
| `begin` | at `start`, no pins | at `start`, no pins |
| `canCheck` | the point has moved | at least one pin |
| `judge` right | every condition holds at the angle | the pins are exactly the angles that fit |
| `judge` wrong, its note | "Here sine is √2/2. You want 1/2." It names the first condition that fails, with the value the learner is on | "You found 1 of 2. One pin is not where cosine is −1/2." |
| `retry` | keeps the angle, so they adjust from where they are | keeps the right pins and lifts the wrong ones |
| `reveal` | glides to the angle that fits nearest the learner's | pins every angle that fits |
| `rightWords`, `why` | `goal.say`, `why` | the same |

Kinds that work their answer out list `answer` in `noPlaceFor`: "The checker works the answers out from the goal; never write them."

## Feedback for a wrong answer

What the player already does stays the same: the shelf turns amber, the note is shown, then Try Again. On a page with a goal, the component adds one thing of its own, the hint line, drawn only after a wrong try:
- for a condition on sine, a dashed horizontal line at that height ("sine = 1/2");
- for cosine, a dashed vertical line.

The line crosses the circle exactly where the answers are, so the learner sees that there are two without being told where. It teaches more than a number would: "every point on this line has that sine". On a find-all page, the line comes after the second wrong try, and each pin is marked green or amber at once, on the rim and in its chip.

A right answer: the shelf turns green with `why`, a ring bursts once from the point, and the chime plays. When the learner asks for the answer, the point glides there on its spring (or jumps, with reduced motion), with the hint line drawn.

## What makes it play, not a worksheet

1. **You can feel the special angles.** The brighter two-note tick and the "Exact" badge make 30°, 45° and 60° feel like notches in a dial. You learn them with your hands before you learn them as a table.
2. **The rim collects.** On an explore page, every exact angle you land on leaves a stamp, and the counter says how many of 16 you have. Finding all 16 is a small, optional win, and it is the whole exact-value table, earned.
3. **Hunts, not blanks.** "Pin both" turns solving sin θ = k into finding things, and the count, "1 of 2", tells you a second answer exists before you would think to look.
4. **The wave draws itself.** Turning the point draws the sine wave behind it, so the graph of sine is something you made, not a picture you were shown.
5. **Fair feedback.** The hint line shows where the answers live without handing one over.

Not included, on purpose: timers, points, lives and streaks. The player and Home own progress and rewards, and a timer on a test-revision page punishes the people who need it most.

## How it grows into the next topics

Each step is a field on this component or one small sibling. All of them keep the same circle, colours, drag and goals.

| Topic | How |
|---|---|
| Radians | `units: "radians"`, in the mockup. Next: a "one radian" moment, where the radius bends onto the rim and shows one radius of arc. That is a figure for a text page, not a new kind |
| Exact values | Already here: the detents, the badge and the stamps. Then quiz pages using choose one, match and order, with a still unit circle as the page's figure. That still circle is a `before` figure, as the plot has, and comes in pull request 5 |
| Graphs of sine and cosine | `show.wave`, in the mockup. Then the plot kind takes over for `A sin(Bx + C) + D` with sliders, which it can already do |
| Tangent | `show.tan`: the tangent segment at x = 1, in violet, with "undefined" at 90° and 270° |
| Solving equations | `find: "all"`, in the mockup. Later, a range larger than one turn, for general solutions |
| Reference angles and signs | `show.mirrors`: the three mirror points in the other quadrants, faint, and a quadrant shaded by sign |
| sin² + cos² = 1 | A page with `value: "sin^2 + cos^2"`, explore only, where the learner sees it stay 1 |
| Right-triangle trigonometry | A sibling component, the triangle with draggable corners, reusing the readouts and the goal calculator |

## Unusual situations

| Situation | What happens |
|---|---|
| The course file has a mistake | The checker refuses it with where and what to write, like every kind |
| A goal on tan at 90° | Refused by the checker. While turning, the readout shows "undefined" |
| A drag goes past 360° | The angle wraps. It is stored between 0 and 360 and shown the same way |
| A reload halfway | The answer `{ angle, pins }` is saved like any page's and comes back where it was |
| A wrong try, then a move | The hint line stays until the next check. The shelf returns to Check |
| A press in the centre, or far outside | Ignored, so a tap near the middle does not fling the point |
| An older Syntax that does not know the kind | The lesson's fallback for a page kind it cannot draw (`renderPage` in `views.ts`) |

Every refusal and every check is logged with the page id, like the other kinds.

## Smoothness (N41)

The point's spring and the "Exact" badge move with transform only. The legs, the arc and the wave are redrawn as the finger moves, which is the drag itself, the same as the original graph. Nothing animates on its own, and nothing runs once the point is still.

## Where the code goes

- `packages/course/src/kinds/unit-circle.ts`: the input, the checker's refusals, `solve`, `judge`, and the declaration with its example and advice. It is registered in `builtInKinds()`.
- `packages/course/src/kinds/formula.ts`: the small calculator, moved out of `plot.ts` so both kinds share one copy.
- `src/site/lesson/parts/unit-circle/`: the drawing, with the graph's `HANDLE_METRICS`, the lesson's `sound.ts` cues and the site's tokens. A `--sx-sin` and `--sx-cos` colour pair is added to `tokens.css` for light and dark.
- `#/dev/parts` gains the four example pages.

## Pull requests for a Codex builder

Each one goes into `next` with its blueprint, in order. Each ends with `npx tsc -b`, `npm test` and `npm run build`, and anything that is drawn is looked at in Chromium and Firefox, light and dark, at 1440 and 390, with a mouse, a touch drag and the keyboard.

1. **One calculator.** Move the calculator from `plot.ts` to `formula.ts`, with no change in behaviour. Check: every plot test passes unchanged.
2. **The kind, in the core.** `unit-circle.ts` with its input, refusals, `solve`, `judge`, `retry` and `reveal`, registered with the built-in kinds. Check: core tests for the example page, each refusal above with its message, find one with two right angles, find all with a missing pin and with an extra pin, radians, and a goal written as `"sqrt(3)/2"`. `GET /api/reference` lists the kind.
3. **Explore and find one, in the lesson.** The drawing, the drag, the keyboard, the readouts with exact values, the sounds, reduced motion and the hint line, on the lesson screen and `#/dev/parts`. Check: a touch drag script (Chromium touch events) lands on 30°, the page does not scroll, Check gives right. A keyboard-only run finishes the page. Compare the handle's feel with the original graph side by side.
4. **Find all and the wave.** Pins and chips, retry keeping the right pins, reveal pinning all, and `show.wave`. Check: the find-all page in both browsers at 390 with the Pin button and Check on screen, and the wave drawn to the current angle after a full turn.
5. **The still circle as a figure.** `before: [{ unitCircle: { angle: 60 } }]` for quiz pages of exact values. Check: a choose-one page with the figure, light and dark.
6. **The lesson.** A short trigonometry course file in `courses/`, with the topics the owner names, or else the unit circle. It has one explore page, three find-one pages, two find-all pages, one wave page and exact-value quizzes. Check: the course passes `syntax-course check`, and the lesson plays start to finish in both browsers.
7. **Teach it to an AI.** The Create message and the kind reference gain the kind's lines and advice. Check: a small model writes a valid unit circle page from the reference on its first or second try, kept as a test fixture.

## Not decided here

- The test's topics and date (open question 2), which set pull request 6.
- Whether "Exact angles found" stamps should count toward the course card's shine. That belongs with the course cards, later.
