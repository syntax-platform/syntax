# Profile

Written 2026-12-13 from every message the owner has sent about Profile, and from a trial in the site's own code on the branch `trial/profile` (never merged). The trial is published privately for the owner, not yet judged. This file says what Profile becomes and ends in small pull requests for a Codex builder.

## 1. What is wrong today

Measured on `next` with the demo account:

- **One long scroll of nine boxes.** 2,693 px tall on a desk, 3,594 px on a phone.
- **The same numbers three or four times.** Lessons finished is in the name's line, the progress box, the summary and the charts.
- **An empty right half** below the first screen on a desk.
- **Delete Account Data sits beside your progress,** halfway down, as loud as anything else.
- **Nowhere for classes,** which `classes.md` (archived in `../syntax-next-planning/plan-archive-2026-12-19/design/`) section 3 puts in Profile, and no place for statistics of their own.

## 2. The idea in four lines

1. **Four tabs, always in the same place at the top:** Overview, Classes, Statistics, Account.
2. **Each tab answers one question.** Who am I here and how is it going. Which classes. What have I done. What is kept and where.
3. **Each number once per tab,** and only numbers the site really records.
4. **The parts the owner liked stay:** the orbit with Sema in the middle, the data in a right-hand column on a desk, the activity grid, Lessons Over Time, thick tabs and raised keys.

## 3. The tabs

The tabs are the site's own capsule control, centred on a desk and four equal parts across a phone. Each tab has its own address, so a link opens it, a reload keeps it and the browser's Back steps through them. Changing tab moves the page to the top and slides the new tab in by 18 px (only `transform` and `opacity`; nothing moves with reduced motion). The tabs stick under the site bar while the page scrolls, on a phone too, with a hairline under them once they are held there. A marker just above them, watched without reading the layout while scrolling, says when.

The trial wrote the tab as `#/profile?tab=classes`. The site's router moves `?tab=` in front of the `#` when such a link is opened, so the kept code uses real addresses instead: `#/profile`, `#/profile/statistics`, `#/profile/account`, and `#/profile/classes` once the Classes tab comes (PF5). Each tab has one address: `#/profile/overview` is not one. Until PF5 there are three tabs, because the trial's classes are placeholders that would show made-up teachers as if they were real.

### Overview

- **Left, on a desk:** the orbit, the name, and one small line saying where things are kept (On This Device, Saved to Your Account). The three numbers under the name go: they are in the column beside it.
- **Right, on a desk:** Your Progress (the ring, with no number grid under it) and **This Week**: seven squares for the last seven days, today last, each saying what that day added ("+3"), and a line saying the week's total ("+7 lessons in the last 7 days"). The squares are made like the site's keys, a face on a darker side; a day with no lessons is the same square, quiet, and says "0" (owner, 2026-12-13). No flame and no streak tile, as the owner asked.
- **Below, full width:** Courses You Finished, as course cards in a row. With none: one quiet line.
- **On a phone** it is one column in the same order.

### Classes

The page `classes.md` (archived in `../syntax-next-planning/plan-archive-2026-12-19/design/`) section 3 asks for. It works signed out, because classes need no account.

- **Your Classes:** the school and grade, one **Add or Change** key, then one row per class: picture, subject with the official check mark, teacher, who made it and whether it is official, and what is due. Where a class has an update, its **Update** key is at the top right of the row, beside the name, on a phone too. While it runs it says Updating; when it lands the key goes, a notice says the progress is kept, and the keyboard moves to the class itself.
- **Add or Change** opens the same Your Grade and Teachers page as the classes mockup, in the site's pop-up (a sheet from the bottom on a phone). Ticks are kept for each grade, so pressing the wrong grade loses nothing. Leaving is offered only when every tick of the saved grade is taken away. The Save key stays at the foot while the teachers scroll.
- **Made by You:** one line and a **Make a Class** key, which hands over to Syntax Create as `agent-guide.md` (archived in `../syntax-next-planning/plan-archive-2026-12-19/design/`) says.
- **Past Classes:** a closed folder at the bottom that names its school year and says it is over ("2025 to 2026, school year over"). This matches the closed folder the classes page will use.
- **No classes:** one box with three subject pictures and one **Add Your Classes** key.

### Statistics

One row of four large numbers: Lessons Finished, Courses Finished, Days You Learned, Most Days in a Row. Then the activity grid at full width; Lessons Over Time beside Lessons by Weekday; and **Progress by Course**, each course's lessons finished out of its total ("2 of 4"), furthest first. That last one replaces Lessons by Course, which repeated the donut.

### Account

- **Your Account** and **This Device** side by side on a desk. Your Account: where things are kept, the email, then Manage Account, Save Now and Sign Out. This Device: how much this browser holds, then Download a Backup and Restore a Backup.
- **Saved Progress:** one row per course with progress, each with its own **Delete**. Removing a course from the Library keeps its progress; this is where it is deleted. A row to **Courses and Tools**.
- **Delete Everything:** alone at the very end, with its red key. Nothing else is in that box.
- Every button on the tab is a small raised key; Delete Account Data is the danger tone. Restore a Backup is the same key on the signed-out page too, with Download a Backup and Settings beside it.
- Your Courses and Tools, the row of course cards the old page had, leaves Profile: the Library shows the courses, and Courses and Tools in Settings turns them on and off.

## 3a. Your picture

Everywhere you appear (the top bar on a desk and a phone, the phone's menu, Profile's head, the account window) shows one picture, decided in one place, `src/site/profile/profilePicture.ts`. It is your Sema unless you chose **Your Photo** under **Picture** in Edit Profile and your account has a photo. A demo learner and a signed-in learner follow the same rule; signed out, the bar shows the plain person outline. The choice is kept with the banner and the line about you (N111). On Profile's head the picture is 156 pixels on a desk (92 on a phone) and overlaps the banner so its bottom meets the bottom of the Accolades row beside it (the owner, N157).

## 4. Signed out

The signed-out page stays as it is (grey planets, a smaller orbit, Sign Up and Sign In), with only two tabs: Overview and Classes. Until the Classes tab comes (PF5) it has no tabs at all. No statistics and no account tab, as the owner ruled: nothing about learning activity, progress or days in a row is shown signed out.

## 5. What the site records, so what may be shown

One record per finished lesson: the course, the lesson and the local day. From it: lessons finished per course, days, weekdays, months, runs of days. The site also knows when a course was last opened. It records **no time spent and no scores**. Answers inside a lesson are kept on the device and only for the last run, so they are not a statistic. Nothing on Profile may claim more than this.

## 6. The ring

Your Progress on Profile and on Home is one shared part, `ProgressDonut`, so a fix lands in both. The owner's rules, 2026-12-13, in two rounds:

- **By subject.** One slice per subject (Math, Science, Computing), never per course name.
- **The percent lives in the middle, the lessons in the list.** The list beside the ring says each subject's lessons ("Math, 8 lessons") and never a percent. Where the list is narrow, the lessons sit under the name, so no name is cut short. At rest the middle shows the share of every lesson you have finished, out of all the lessons in the courses you added ("46%, Finished"); a page that does not give that number (Home today) shows the count of lessons finished instead. With a subject selected, the middle shows its share of what you finished and its name ("62%, Math"), nothing more.
- **Resting on a slice only hints.** The slice turns a touch lighter and a hair larger. Nothing else changes: no slice or row greys out. Only the keyboard's focus hints; a press does not leave a hint behind.
- **Pressing selects, and the selection holds.** A click, a tap, or Enter on a row selects a subject, and the other slices step back to 62% opacity, still clearly there. It holds wherever the pointer goes: while one is selected nothing else hints, and the page around the ring (the planets) is told only about the selection. Pressing it again, pressing elsewhere, or Escape clears it. Before this, passing the pointer over the ring's edge or the list turned the planets to another subject while the middle still named the first.
- **The words in the middle always fit.** A name may take two lines, broken between words. The ring grows to fit its longest name, up to 1.3 times the size the page gives it. A name longer than that is shortened with an ellipsis on purpose, and the browser's console says so in development, so nobody finds out by looking.

No charting library is needed for one ring: the shared part already draws it in a few lines of SVG and has its tests, and a library would add a second way to draw charts.

## 7. Planets

The planets only turn (DECISIONS N80). Every grab, pull and keyboard ring handle is deleted, with the hand cursor, so the whole orbit scrolls the page on a phone. Pointing at a planet still shows its name, slows the orbit (never stops it) and hints at its subject in the ring. Like the ring, it never greys out the other planets. A highlighted planet keeps its depth: in front of Sema it is drawn over Sema; behind Sema, Sema turns see-through in a soft circle just where the planet is (80%, a 7 px soft edge, easing over about a tenth of a second, at once with reduced motion). It is a mask on Sema alone, so nothing else repaints.

## 8. The build

Each is one small pull request into `next`, in this order, each with pictures at 1440 and 390, light and dark.

| | What | Done when |
|---|---|---|
| PF1 | The raised key's quiet and danger tones and small size, if Create's work has not brought them | `#/dev/ui` shows them, light and dark. Merged (#406) |
| PF2 | Tabs with their own addresses, and Overview (since N102 the tabs share one sticky row with Edit Profile and Account) | A link to each tab opens it; reload and Back work; the tabs stay under the bar while scrolling; Overview has no repeated numbers; This Week's squares are raised and say "+3". Merged (#415) |
| PF2a | The ring, section 6, in the shared part for Home and Profile | The percent in the middle and lessons in the list; hover only hints; a selection holds until cleared; the longest name fits at 1440 and 390, light and dark. Merged (#401) |
| PF3 | Statistics | Four numbers, the grid, the two charts, Progress by Course; nothing else. Merged (#417) |
| PF4 | Account | Delete Everything alone at the end; each course's progress deletable; every button a raised key. Merged (#420) |
| PF5 | Classes tab | After classes stage 1 (classes.md section 11), with real classes and the same change page |

PF2 moved the rest of the old page into the other two tabs unchanged, so nothing was lost between steps. PF3 replaces Statistics' number grid, Study Rhythm and Lessons by Course with the four numbers and Progress by Course, and the shared activity parts lose Study Rhythm and Lessons by Course, which nothing else used. Until PF4, Account holds the account's buttons, which leave the hero, with the courses and tools and Account and This Device until PF4. Signed out with two tabs goes with PF5. The trial's code is a guide only: its classes are placeholders, and in the demo it shows made-up saved progress so the list can be seen.

## 9. Checked in the trial, and not

Checked in Chromium and Firefox, on the local site and on the published copy: each tab at 1440x900 and 390x844, light and dark, and 360x640; no sideways scroll except the activity grid, which scrolls on purpose and opens on the newest weeks; no console errors. With the keyboard: Tab and Enter change tabs, Update and the change page work, Escape closes it, and the keyboard returns to the key that opened it. Chromium at 390 ran with touch turned on, but its presses were clicks, so real taps are not proved. Reduced motion at 390. The bottom of every tab ends 32 px above the phone's bar. A pull on the orbit moves nothing, and no hand cursor shows. Lengths: Overview 1,130 px on a desk (was 2,693 for the whole page), Statistics 1,405, Account 1,069, Classes 900.

The ring and the tabs were checked again on 2026-12-13, 84 checks in each run, locally and on the published copy: Chromium and Firefox, 1440x900 and 390x844, light and dark; the list in percent by subject; hover hints at one slice and dims nothing; each subject selected with the keyboard, its words whole and inside the hole; Escape clears; the tabs held under the bar on every tab that scrolls; the day squares raised.

Not checked: a real phone, a screen reader, Safari, a signed-in account with Clerk (the demo stood in for it), and a scroll trace at 4x CPU slowdown.

## 10. Rejected

- **Tabs on the side** like Settings. Four short tabs fit across a phone, and a side list makes Profile feel like Settings, which the owner did not want inside Profile.
- **Keeping one long page with jump links.** The repeated numbers and the empty half stay.
- **A streak tile or flame.** The owner disliked it; This Week shows the same days without the pressure.
- **Time spent or scores.** Not recorded, so not shown.
- **Statistics signed out.** Ruled out by the owner.
