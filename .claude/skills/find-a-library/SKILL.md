---
name: find-a-library
description: Find the open library, simulation, picture or text that already does what a lesson needs, check that we may use it, and wrap it so it looks like Syntax. Use before anything is drawn or built for a school subject (science, maths, law, history, coding), and when somebody asks for "something for" a topic.
---

# Find a library first

Almost everything a school topic needs was made already, by people who spent years on it. We spent a day drawing a lens by hand
while PhET's lens was in the app: it was smaller, had faults, and was thrown away. Looking takes ten minutes.

**Nothing is drawn by us until this skill came back with nothing.**

## 1. Look, in this order

1. [shelf.md](shelf.md): what was found already, for each subject, with its licence. Most searches end here.
2. What the app has: `packages/course/src/lesson-types/science/simulation/index.ts` and its neighbour in `maths`.
3. PhET's list of simulations. If PhET has it, take theirs.
4. GitHub and npm, for the thing and not the lesson: "ray optics", "court", "molecule viewer".
5. For pictures, sounds and texts: museums, governments and universities. Much of it is free by law.

Three words in a search are enough. After five searches with nothing, say so and write what you searched for on the shelf.

## 2. May we use it?

Open the licence file itself. GitHub's own label is often wrong or missing.

| It says | Then |
| --- | --- |
| MIT, BSD, ISC, Apache-2.0, CC0, Public Domain | yes, with its credit in `THIRD-PARTY-NOTICES.md` |
| CC BY | yes, with a faint "Maker · CC" on the picture that leads to both, and what we changed in `THIRD-PARTY-NOTICES.md` |
| Open Government Licence | yes, with its credit |
| MPL-2.0 | yes, as a package. A file of theirs that we change stays open |
| LGPL | only if it offers another licence as well |
| GPL, AGPL, NC, ND, or nothing at all | no |

Nothing said is not permission. A site that answers our program with a refusal is left alone.

## 3. Is it good enough to wrap?

Open it and use it for two minutes. Take it when all four are so:

- it can be **set from code**, so it opens ready for the question;
- it can be **read from code**, so Check knows what stands there;
- its **panels can be left out**, so the drawing stands alone;
- its **colours can be changed**, or it can be drawn over, so it is right in light and in dark.

It changed this year, and somebody other than its maker uses it. Large is allowed: it is loaded ahead.

## 4. Wrap it

Theirs stays as it is, and one small file of ours says what it is to a lesson. The question, the steps, Check, the reply, the
hint and the room on a phone are shared already. Write none of them again.

**A simulation of PhET's** is one file, about 40 lines. Copy
`packages/course/src/lesson-types/science/simulation/physics/geometric-optics.ts`. It says:

| | |
| --- | --- |
| `file` | the version and its SHA-256, from `node scripts/simulations.mjs look <name> <version>` |
| `set` | what a lesson can set, in words a person would use: "distance", "lens" |
| `tells` | what can only be read: "magnification" |
| `stage` | the drawing by itself: which parts stay, which piece of it fills the picture, which of our colours each thing wears. Where PhET has a button or a tap for it, `pulls` lets a hand move the thing itself (`chemistry/ph-scale.ts`). `lacks` names what is on PhET's whole screen and not in the drawing: a saved page that speaks of it opens the whole screen, and keeps what a learner did |

Always give it a `stage`. PhET's whole screen, with its panels and its bar, is a fifth the size on a phone: the buttons were
larger than the picture, and the owner said so.

**Any other library** is a part in `src/site/lesson/parts`, and no lesson type knows its name. The lesson type keeps plain values
(`{ "distance": 120 }`), never the library's own, so the library can be changed without breaking a course.

**A text**, such as a law, is kept exactly as it was published, with where it is from and its date. Shorten it with "..." and never
in other words.

## 5. Look at it

- At 414 by 714 the picture is larger than everything that is pressed, together.
- What is changed stands right under the picture, so both are seen at once.
- In dark it is dark, and nothing of theirs flashes past while it opens.
- Its credit is one quiet line, and there is no logo of theirs.
- The keyboard alone can answer.

`node scripts/try-simulations.mjs <folder> <name>` sets everything a file says can be set, and photographs it.

## What to show first

Before the wrapping is perfect, show the real thing in a real question on a phone. One line with it: what it is, who made it, its
licence, and what it cannot do.
