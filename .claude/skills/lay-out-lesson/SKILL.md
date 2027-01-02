---
name: lay-out-lesson
description: Place and size everything on a lesson page, on a computer and a phone, with numbers to check. Use when a lesson looks small, cramped, empty, off centre or unfinished, or when you set where the question, picture, answers, output or button go.
---

# Lay out a lesson page

`src/site/lesson/screen/fit.ts` sizes every page, and `src/site/lesson/sizes.css` has every size. Give a part no size of its own:
types that did were right only on the screen they were made on.

## The question

- One line that says what to do now, in **4 to 12 words**, 14 at most. A paragraph over the picture was the fault the owner
  named most on question pages. The reason goes in the reply.
- At most **30 words** on the page before the first thing to do. Only the page that opens a course says more.
- The largest writing on the page (`--ask`), and bold. Nothing over it, and no small line under it.
- A question that needs its numbers explained is two pages, or a figure with the numbers on it.

## On a computer, 1440 by 900

- **Question left, the thing to handle right.** The learner can change it in the menu. The rover alone stands upright, its
  picture over its code.
- **Words, then code, then what the code does**, from the left. Output is beside code only where the learner types it, and
  under it everywhere else.
- **The picture, graph or program has at least half the height** between the bar and the button. Four lines of code in a small
  box with the page empty under it is the fault to look for.
- **Each side is in the middle of its own half.** Numbered steps are in the middle of the screen, not of the question.
- Two sides go out to the edges of the window (N250).

## On a phone

Judge at **414 by 714** and **375 by 553**: what Safari leaves on the owner's phone and on a small one. 390 by 844 flatters.

- **Use the whole page.** Answers stand one under the other and grow to fill it. Side by side only when each is a number or a
  word.
- **One step at a time.** Show what this step needs, and the rest when it is pressed for. The page that held a whole problem
  was refused three times in a day for being dense.
- **The picture is larger than everything that is pressed, together**, and has at least 30% of the height. What changes it
  stands right under it.
- **Everything pressed is 44 by 44 px or more**, with 8 px between. A hole in a program counts, and so does a small round
  button.
- **Nothing to press is under the button.** A page that is read may scroll, but the keys or answers must be in view. We had a
  page whose number keys were hidden under Check.
- **A handle never touches another**, at any value.
- **Maths is typed on our own keys**, only those the question needs. The phone's own keyboard is for code and words.

## Words and labels

- Nothing under **14 px**. The numbers of a graph may be 11, because they are quiet on purpose.
- No label for what is plainly seen. One that is needed is grey and **under** the picture.
- Each thought on its own line, a list as a list, an equation on a line of its own. Maths is set as maths.
- A button with only a picture shows its name when pointed at (`src/site/ui/tip/useTip.tsx`).

## The frame

- Back is a plain arrow at the head of the progress bar. Nothing stands beside the lesson's button.
- The button stands on a bar across the whole foot, slightly see-through, with no line over it. Never an island.
- A reply is in the middle over the button. Too long, it ends in "..." and a button opens it: a window on a computer, a sheet
  that swipes down on a phone.

## What it must not look like

Look at it for ten seconds and name the ugliest thing. Usually it is one of these:

- a small thing in the middle of a large empty page;
- a diagram with a caption on every part;
- a box in a box in a box;
- a colour that means nothing. One accent, for what can be handled or what was answered;
- something cut off, squashed or stretched;
- a headline of seven lines.

Mend that one before you look for the next.

## Pages that do it right

Open them in Dev at `/dev/parts?lesson=`: `order` for answers on a phone, `science-simulation` for a picture that fills its room
on a computer, `workspace` for words, code and output. Hold yours beside the nearest one.

## Check it

`node scripts/judge-lesson-type.mjs <address of Dev> <id> --pictures <folder>` measures nearly every number here. Then
[judge-lesson-type](../judge-lesson-type/SKILL.md).

Left out: colours and icons of the rest of the app (`src/site/ui/README.md`), and how sentences are written
(`packages/mcp/guidance`).
