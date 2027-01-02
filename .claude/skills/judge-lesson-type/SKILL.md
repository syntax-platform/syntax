---
name: judge-lesson-type
description: Judge a lesson type as it runs, new or old, and say whether it is finished. Use before you call any lesson type done, before you offer one, when asked whether one is good enough, or to find what is wrong with one we have.
---

# Judge a lesson type

Be a stranger to it. A type is not good because it was liked once, or because it is better than last week.

## 1. Measure it

Start Dev, then:

```
node scripts/judge-lesson-type.mjs http://localhost:5189 <id> --pictures /tmp/judge
```

An `<id>` is one from `/dev/parts`. Two at a time at most. It opens the type on a computer and three sizes of phone, answers it,
presses the button, and lists what breaks [lay-out-lesson](../lay-out-lesson/SKILL.md) in numbers. Run it again with `--dark`.

It cannot see inside a PhET frame, and it cannot tell ugly from good. An empty list is the start, not the end.

## 2. Open every picture

Look at all of them, also the ones with no fault. For each, answer in a few words:

- What do I look at first? It must be the question, then the thing to handle.
- What is the ugliest thing? There is always one.
- What could be taken away?
- What is hidden, cut off or under the button?
- After a wrong answer: do I know where I went wrong, and was I told the answer? I must not be.

## 3. Do it as a learner

1. **Try to cheat.** Drag, tap and guess for one minute without thinking. If you pass, stop here: it must not be offered (N240).
   Watch for the wanted number on the screen: our own laser page asked for 30° and showed the angle while it was dragged.
2. **Work it out**, on paper, with only what the page says. Note each thing you had to know from outside.
3. **Be right in another way**: `0.5` for `1/2`, a space, `y=2x+1` for `y = 2x + 1`. A right answer marked wrong is the worst
   fault there is.
4. **Be wrong in two ways.** The reply speaks about what you did, not about another mistake, and does not say what to write. Ours
   said "multiply by 2 instead of adding 2" to somebody who had added 4.
5. **Only the keyboard**, from opening to Continue.
6. **Be rough with it.** Drag fast, slowly, off the edge, and let go outside the window. Press Check twice. Turn the phone.

## 4. On the real thing

- A phone's Safari with its bars and keyboard: [test-syntax-phone](../test-syntax-phone/SKILL.md). Chrome made narrow does not
  show what the keyboard covers.
- Firefox on a computer, because the owner's browser is built on it. Watch the movement there.
- Reduced motion on, and sound off: everything still makes sense.

## 5. Beside the best

Read how the best lesson on this idea is built, from its code and text
([plan-lesson-type](../plan-lesson-type/SKILL.md), step 5). Say in one line what theirs makes the learner do that ours does not. If
there is such a line, ours is not finished.

## Finished means all of these

- [ ] The measure finds nothing, in light and in dark.
- [ ] Nobody can pass it without working.
- [ ] A learner needs nothing that is not on the page or before it.
- [ ] Right answers in other forms are right. The usual wrong one has its own reply, which does not give the answer.
- [ ] It was done once with only keys, once with a finger in Safari, and once in Firefox.
- [ ] The example is high school or real code, in 14 words or fewer.
- [ ] Both lists in the tests of [lesson-types](../lesson-types/SKILL.md) are no longer than before.
- [ ] You would show it next to the workspace and not explain anything first.

One box open? It stays `gated` in `packages/course/src/lesson-types/subjects.ts`, with the reason in one line. That is no failure. A rough one
that is offered is.

## Write down what you found

Worst first, one line each: what a learner sees, at which size, and the file to mend. Name what you did **not** look at. "Looks
good" is not a finding, and neither is "could be polished".

- Good: "414 x 714: the keys 1 to 9 are under Check, so an answer cannot be typed without scrolling. `KeypadView.tsx`."
- Useless: "The spacing could be improved on mobile."

If the owner complains of something this page does not catch, add it here or to the script the same day.
