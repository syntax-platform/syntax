# The course page, opened from its card

Owner, 2026-12-13. The page you reach by pressing a course is "pretty ugly", and it is where to focus. Pressing a course should feel like pressing a button that then "goes out" into the page, and the page should welcome you. On a phone, Continue must stay attached to the bottom.

The mockup is [course-page/index.html](course-page/index.html): open it and press a course. The owner has not judged it yet. This file changes [in-course.md](in-course.md) section 3 only where it says so. Everything else there stands: the six standings, the words on the button, locked lessons, scrolling, keys and spoken words.

## 1. What was wrong

| On the page today | Why it looks bad |
|---|---|
| Lessons are pale circles with a number | Nothing to look at, though the plan always asked for a picture on each |
| The next lesson is a large dark play button | It shouts, and says nothing about the lesson |
| The road ahead is a thick grey line | It looks broken, not waiting |
| Continue floats over the lessons and hides them | On a desk it covers the next lesson, while the space under the course card is empty |
| At the end of the page Continue rides up | It is held inside the list of lessons, so it leaves the bottom when the list ends |
| The page appears at once | Nothing joins it to the card that was pressed |

## 2. What changes

**On a desk there are two choices for the owner,** on one switch in the mockup:

- **Wide Map (recommended).** The course card lies across the top. Under it the road runs left to right over the whole screen, on quiet hills in the course's colour, with lesson buttons about 150 wide and their names under them. The road leaves each button sideways, so it never meets a name. After five or six lessons it turns and comes back on a second row.
- **Column Map.** The course card stands on the left and the road runs down beside it, as today, with everything below applied.

The owner called today's page ugly, and restyling a structure they dislike is not a change. That is why the wide one exists and why it is recommended: the column leaves most of a desk empty. A phone has room for one column only, so there the road runs down the page in both.

The course card is still the last stop (N71). The Board, the Shelf and the Next Lesson stay switched off (N78) and unchanged.

1. **Every lesson shows its picture** on a round raised button. Raised means it can be pressed; a locked lesson lies flat, grey, with a small lock.
2. **The next lesson** is larger, with a soft ring and a small tag: "Start Here" or "Continue Here". The tag stands above it, and beside it on the Column Map.
3. **The road behind is solid, the road ahead is dotted.**
4. **A greeting** under the course's name, in the course's colour. Words are in section 4.
5. **On a desk the next lesson and its button are on the course card.** There is no dock. This replaces the Map's dock in in-course.md 3.2.
6. **On a phone the next lesson and its button are joined to the tabs** as one sheet, flush with the bottom of the screen.
7. **A four lesson course fits one desk screen.** From 1280 by 720 up nothing scrolls on the Wide Map, and at 1440 by 900 on the Column Map. Lesson buttons, gaps and the card shrink together within limits; words never shrink. Past that it scrolls.
8. **The earned card turns over** when pressed, in place, and See Your Card does the same. Today both lead to the Library.

Sema is not on this page.

## 3. The opening

| When | What a person sees |
|---|---|
| Finger down | The card presses in, the same press as Home's tiles |
| 0 to 440 ms | The card grows and moves to where the course card stands. Its picture and name travel with it. The Library fades behind it |
| From 170 ms | The lessons rise one after another, 60 ms apart, and the road draws itself as far as you have come |
| 440 ms | The greeting and the rest of the card appear, top to bottom |
| Last | The ring opens around the next lesson and its tag pops out |

- **Nothing waits for it.** Every button works from the first moment. Pressing Back halfway turns it round from where it is.
- **Back** sends the card into its own place in the Library, at the scroll position it was pressed from. If that card is no longer on the screen, the page fades instead.
- **Arriving another way** (an address, Search, a reload, coming back from a lesson): no card grows. Coming back from a lesson keeps its own arrival (in-course.md 3.2).
- **Reduced motion:** a short fade.
- **How it moves:** only `transform` and `opacity` (N41). The mockup moves widths and heights because it is a drawing; the built page must not copy that.

## 4. The greeting

| Where you are | The line |
|---|---|
| Not started, or not in the Library | Good pick. Start whenever you are ready. |
| Part way | Nice going. 1 down, 3 to go. |
| Exactly half | Welcome back. You are halfway there. |
| One lesson left | Welcome back. Just one lesson left. |
| Finished | You finished every lesson. Well done. |
| Turned off, no lessons | No greeting |

One lesson left wins over exactly half. The owner's word could be "compliment" or "complement", so both are here: the page says something kind, and the card carries over into it.

## 5. The pull requests

Each is small and leaves the site whole. Each is checked in Chromium and Firefox, light and dark, at 1440 by 900, 390 and 320, by keyboard, and with reduced motion.

| # | Change | Check |
|---|---|---|
| CP1 | **Continue joined to the bottom on a phone.** The frame offers a place above the tabs (`PhoneFrame.tsx`); the Map puts its next lesson there. Delete the phone dock and its overlap rules from `lessonMap.css` | The gap under it is 0 at the top, middle and end of the page. The card at the end clears it. Other pages keep their floating tabs. At 320 the button is whole |
| CP2 | **The desk card holds the next lesson,** in the place the owner picks: across the top, or on the left. The desk dock goes | One button to the next lesson on the page at every width. All six standings |
| CP3 | **The stops:** pictures, raised, flat and locked, the ring, the tag, the dotted road, and the Wide Map's road if it is picked. The 32 lesson pictures move from `in-course/art` to `public/course-art`, loaded only when near the screen. A lesson with no picture shows its number | No name touches a stop or the card with 1, 4, 8 and 24 lessons and 80 letter names. No sideways scroll. Size of the pictures reported |
| CP4 | **The fit and the greeting** | No scroll with four lessons at the sizes in section 2, in three standings. Every line in section 4 |
| CP5 | **The earned card turns over** | Press, Enter and See Your Card all turn it. A locked card says what earns it |
| CP6 | **The opening and the way back,** from the Library and from Home. The press is the shared `PressFace` (#403) | Section 3, row by row. Pressing three cards quickly opens the last one. Back halfway. A trace at 4x slowdown with no layout work while it moves |

CP1 goes first: it fixes what the owner asked for and stands alone.

## 6. Checked in the mockup, and not

Checked in Chromium and Firefox: every button, both desk Maps and the phone, three standings, 4 and 8 lessons, no sideways scroll, no name touching a stop or the wide road, the desk fit, and the phone row at four scroll positions.

Not checked: a real phone, 320 wide, long names, reduced motion by eye, a screen reader, and smoothness on a slow computer. The mockup blocks a second press while the card moves; section 3 asks for better.

## 7. Next, not planned here yet

The Library page, and a teacher's own courses beside the official ones.
