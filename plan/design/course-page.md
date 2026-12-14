# The course page: One at a Time

Owner, 2026-12-13. The page you reach by pressing a course was "pretty ugly", and the first two redraws were rejected as clutter: a greeting, "Continue Here", progress said three times, and the same column of stops restyled. What the owner kept from them: the card growing into the page when pressed, and Continue joined to the bottom on a phone. What they asked for: a real swipe-up sheet for the next step, with a progress wheel, and a truly different, simple structure.

This file is that structure. It was chosen over two others (a poster beside a list, and tiles) because it has the fewest things, the lesson is centred by construction, and it fits every screen from a 320 phone to a desk with no scroll. It is built as a throwaway trial on the branch `trial/course-page-3`, which never merges. The owner has not judged it yet.

It wins over [in-course.md](in-course.md) section 3 where the two disagree, listed in section 9. Everything else there stands.

## 1. Who opens it, and what they see

| Who | Wants | In the middle | The button |
|---|---|---|---|
| First time | To start | Lesson 1 | Start |
| Coming back | To carry on | The lesson they were in | Continue |
| Looking for one lesson | To go back to it | The lesson they pressed or swiped to | Review if finished |
| Finished | The reward | The course card | Open |
| Presses a lesson not open yet | To see what it is | That lesson, grey, with a lock | Go to Lesson 3, which brings back the one they are on |

Nothing on the page is read before acting. There is no greeting, no "continue here", no sentence about how far you are, and no description. The course's description and facts belong on the back of its card (the course card work), not here.

## 2. What is on it, top to bottom

**Desk.**

1. The site bar, with Home and Library only, Library marked. No third item for the course.
2. One field of the course's colour, the whole screen below the bar, a soft gradient of its one hue (in-course.md 3, "One hue").
3. At its top left, a round back arrow and the course's name, 20 px bold.
4. The stage: the picked lesson's picture, large, standing on a round stand in the exact middle. The stand's rim fills as that lesson's pages are done, and a finished lesson wears a tick. The lessons before and after it peek in at the sides, smaller, higher and paler. A locked lesson is grey with a lock. The course card is the last stop.
5. The picked lesson's name, 46 px, and under it its one raised key (`Key`, the course tone, or quiet for Go to Lesson N).
6. The finder: one short bar per stop with the stop's name under it (section 3).

**Phone.** The frame's own top bar (back arrow and the course's name), the field and the stage as on a desk, the bars, then the sheet joined to the tabs (section 4). The name and key live in the sheet, not on the stage, so they are said once.

**Size.** The stage takes what the words leave and never more: the ring's scale is the smaller of 1.16 (1.12 on a phone) and the room left divided by the stand's height, 500 (350). Nothing scrolls at any size tried, from 320 by 568 to 1440 by 900, with 4 and with 8 lessons. A course of more than 12 stops on a desk shows bars without names, as a phone does.

## 3. Finding one lesson, never by scrolling

The weak spot of one-at-a-time is finding lesson 7 of 9. It is fixed this way:

- **Desk:** each stop's name sits under its bar, 14 px, two lines at most, balanced. The names are quiet and the picked one is strong (full ink, bold). Pressing a name turns that lesson to the middle. Names reach 4.5 : 1 on every course colour: the quiet ink is mixed 40% toward the full ink, and a locked name 22%, which measures 4.81 : 1 at worst over all eight sample courses, light and dark.
- **Phone:** the bars stay bars. Pressing or sliding along them shows a bubble above the finger with "Lesson 7" and the name of the lesson under it, before you let go. Letting go there picks it. Each bar is 44 tall.
- **Both:** swipe or drag the stage sideways, or press a lesson at the side, or use the left and right arrow keys. Pressing a lesson picks it; it does not open it. Pressing the picked one, or its key, opens it.

## 4. The Continue sheet (phone)

A sheet from the `vaul` library, joined to the tabs as one surface: square at the bottom, 30 px corners at the top, the tab bar flat inside it. It has two heights and cannot be closed.

- **Small (168 px):** a grab bar, the picked stop's name and its key.
- **Up (396 px, or half the screen on a short phone, at least 330):** adds a progress wheel (the shared `ProgressDonut`) and beside it what the wheel does not say: "Lesson 3 of 4" and "8 pages". A locked lesson says "Opens after Lesson 3". The card says how many lessons, and "All done" or "Finish every lesson to earn it".

The grab bar is a button too ("Show more about this lesson", "Show less"), so the sheet works without a swipe.

## 5. The opening

Pressing a course in the Library:

| When | What a person sees |
|---|---|
| The press | The pressed cover turns into the course's colour, and the lesson's picture appears in its middle |
| 0 to 520 ms | The colour grows to fill the screen and the picture flies to its place on the stand. The Library stays whole underneath, then fades |
| From 120 ms | The stands, the name, the key and the bars rise in, 35 ms apart |

How it stays smooth on a slow computer, measured at four times slower:

1. **It starts at the press, before the page exists.** A copy of the page's wall and of the picture is put over the Library and animated on the compositor. Only after that frame is painted does the Library give way and the page start to build. A slow computer takes 300 to 500 ms to build the page, and the colour and picture keep moving meanwhile.
2. **The page takes over the same motion.** Its wall and picture are animated from the same start time, so they continue from where the copy has reached, and the copy goes once the page's picture is decoded and painted. The flying picture lands 0 px from the page's own at every size tried.
3. **The picture is ready before the press.** It is fetched and decoded while the pointer rests on a card, and on pointer down. It fades in only once decoded.
4. **The site's own page fade is skipped** for this opening, or the course page would start half see-through.
5. A page that arrives after 160 ms lets its words settle in rather than fly.

Only `transform` and `opacity` move (N41). With reduced motion, the page simply appears. Arriving any other way (an address, Search, a reload) has no opening.

## 6. Turning between lessons

A spring (stiffness 260, damping 29) stepped in fixed 8 ms steps, so a slow screen shows fewer frames and not a slower move. At four times slower, frames are 17 ms and at worst 33 ms. A drag follows the finger with 6 px of slack, stretches at the ends, and lands by its speed. A press straight after a drag is ignored, and the browser is told not to treat the drag as a scroll, so the next tap is never lost. Only the picked lesson takes Tab; the arrow keys move. The stage clips rather than hides its overflow, so focus can never slide it sideways.

## 7. Words

| Where | Words |
|---|---|
| A lesson not started | Start |
| A lesson part done | Continue |
| A finished lesson | Review |
| A locked lesson | Go to Lesson N (quiet) |
| The card | Open |
| The finder's bubble | Lesson N, and the name; At the End for the card |
| The back arrow | Back to Library (spoken) |

Each label is said once on a screen.

## 8. Checked in the trial, and not

Checked, in Chromium and Firefox, at 1440 by 900, 390 by 844 and 320 by 568, light and dark, four rounds: each of the five people, the stage centred to the pixel, no scroll and no overlap, the sheet up and down, the finder on a desk and on a phone, the keys, Tab and Enter, the desk bar, the raised key going down, back to the Library, and opening the lesson. Round 4 passed 232 checks, and 116 more with Chromium four times slower. The opening was checked as real painted frames at normal speed and four times slower.

Not checked: a real phone with a finger, a screen reader, Firefox slowed down, and reduced motion by eye. On a phone tap at four times slower the picture appears at about 356 ms, because the test's tap gives the decode no time; a real finger is down about 80 ms. The card does not turn over yet; Open goes to the Library until the course card work lands.

## 9. What this changes in in-course.md section 3

- **3.1 The panel** is gone from this page. The name moves to the top left of the field (desk) or the frame's bar (phone); the one button is under the picked lesson (desk) or in the sheet (phone). The description, facts and steps are not on the page.
- **3.2 The layouts:** One at a Time is the course page. The Settings choice of four layouts (N71) stays exactly as it is, switched off (N78). Whether it stays, and what it would choose between, is for the owner to settle later.
- **"One press opens the lesson"** becomes: a press picks, a press on the picked lesson or its key opens.
- **Scroll:** the page does not scroll.
- **Keys and spoken words:** as in section 6 here.

## 10. The pull requests

Each is small, leaves the site whole, has its blueprint first (`write-a-blueprint`), and is checked as section 8 says. The trial's code is a guide, not a source: it is rewritten to the blueprint.

| # | Change | Check |
|---|---|---|
| CP1 | **The page and the stage:** the field, the stage with its spring, drag and keys, the stand, the five standings, the words. Replaces the Map on the course route; the old page's files are deleted | The five people, centred, no scroll from 320 by 568 to 1920 by 1080 |
| CP2 | **The finder:** names on a desk, the bubble on a phone | Lesson 7 of 9 in one press or one slide; contrast 4.5 : 1 on all 13 hues |
| CP3 | **The sheet**, joined to the tabs, with `vaul` | Small and up, by swipe and by button; tabs still work; no lost tap |
| CP4 | **The desk bar** keeps Home and Library on the course page; the back arrow and name on the field | Library marked; back returns to where the course was opened from |
| CP5 | **The opening**, owned by the site's page change, not a click watcher | Section 5, as painted frames at 1x and 4x, desk and phone; reduced motion |

CP1 goes first. The pictures move from `plan/design/in-course/art` into `public/course-art` with CP1, loaded only when near the screen.
