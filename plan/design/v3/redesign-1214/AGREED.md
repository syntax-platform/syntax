# v3 redesign, agreed design (2026-12-14)

This file binds. Two designers wrote a design each ([designer-o.md](designer-o.md), [designer-n.md](designer-n.md)), then critiqued each other ([critique-by-o.md](critique-by-o.md), [critique-by-n.md](critique-by-n.md)). The orchestrator settled every remaining disagreement below from the owner's own words.

**How to read it.** For each screen, build what [designer-o.md](designer-o.md) says in the named section. Where this file names a change, or takes a part from designer N, this file wins. Where this file and EXPERIENCE.md disagree, this file wins (the owner's 12-14 messages came later).

## 0. Rulings on the disagreements

| # | Question | Ruling | Why (owner's words) |
|---|---|---|---|
| R1 | Keep a "How Do You Want to Learn?" screen? | No. One screen, **Find Your School**: a big tile marked **Recommended** with the school search inside it (school name or class code), and **On My Own** as a smaller key under it. On a phone, On My Own stays visible above the keyboard, and the search never focuses on arrival. The tiles use N's small dioramas as art. | "'How do you want to learn?' text weird ... With My School should be Recommended." Morning list: "prompts 'Join a school' so you can search for a school." Both modes stay visible, so the two-modes ruling holds. |
| R2 | Phone bottom bar | Does not scroll. It holds Home and the school tab with its full name. **Installed** is its own pill after an 8 px gap. **Profile moves to the phone top bar's right.** With two or more schools, the school tabs show the crest and a short name that the school sets, never a cut. | "That's just not connected to tab nav directly." |
| R3 | Class codes | Shown: a small pill on the tile banner, on the invitation and in the class header (copyable there). | "classes like Math and English with a course code" |
| R4 | A class link and "Your Other Classes" | Skipped. A class link joins that class and lands in its Stream on the teacher's post. Other classes are added later from Add a Class. | "Depending on the link ... a wholly different flow." Nobody is asked what a link already says. |
| R5 | Welcome scenes | One unit circle that stays on stage for three beats. **Drag to 30°** (Exact on hit). **Find the Other One** (150°, where sine is also 1/2: the question that checks thinking). **Earn the Card** (the circle becomes the Unit Circle card and flips once to show its back). Built on `src/site/lesson/graph/`: same handle, spring and snap sounds. Next is visible from the start, and the arrow keys work. | "Why are we still using this shitty graphing thing and not the one I spent a long time on?" "Simplify down to the trigonometry." |
| R6 | Accolades button | **One icon key** (card glyph), with a dot when a card is new. No number and no word inside; the word shows on hover and to screen readers. The same key on the school bar, the On My Own library bar and Profile. | "Seeing Your Accolades, which is just an icon." "ONE button." |
| R7 | Bundles or Study Kits | **Bundles** on screen. A bundle's own name may be "Study Kit for Friday's Math Test". | "people may make a bundle of courses (e.g. a study kit for an upcoming math test)" |
| R8 | Finished lessons in Installed | A bundle keeps its numbered order, with finished rows shrunk to 58 px. A subject or Everything puts finished lessons in a closed **Finished** folder at the bottom. No Hide Done toggle. | "if I'm completing a course, I'm probably not re-completing it." |
| R9 | Card back and rarity | The back shows the lesson maker's three facts, the date earned, the class and teacher face, and the Official seal. Two looks only: **Earned**, and **Foil** when every answer was right first time. No tiers, serials or scores. The circuits card art is retired until it is redrawn. | "flipped card has no back design." |
| R10 | Lesson bubble after leaving the lesson | Stays in the tab bar until × is pressed or the lesson is finished. It grows out of the tab the lesson belongs to (the school tab or Installed). The × is always visible. The follower moves 1:1 with the tab, with no lag. | "The opening, of course, was the bubble attached to the installed." "smooth slide over, never a lag." |
| R11 | Home on day one after joining a school | No 0% rings. **Your Classes** rows instead, each opening its class. The per-class rings appear after the first finished step. "All" on Your Progress opens a sheet, never an in-place flip. | Home is Claude's: designer O's board with designer N's day-one fix. |
| R12 | Class pockets | Only inside the Accolades sheet: one pocket per class, plus Installed (school mode) or per subject (On My Own), and Past Classes last. Never on the school tab. | 06:15 "no card pouches" was overtaken by the later "the latest mockups of the class pockets in a very nice way". |
| R13 | Starter lessons | Only on the On My Own path. Three of them, Unit Circle first, none preselected. | "There wouldn't be starter lessons. That's only for the other onboarding flow." |
| R14 | Made With AI | Said in words, with no sparkle or any other glyph. An AI lesson opens on Preview, with **Start Lesson** and **Not What I Wanted** (Remove, or Change It in Create). After finishing, one "Was This Right?" question. | "remove these AI tells, like that weird sparkle icon" |
| R15 | Subtext | None by default. A second line appears only where a student would otherwise misread the screen, and it is never longer than one line. | "There is so much subtext." |

## 1. Onboarding (the most important design)

Rules for every step: [designer-o.md](designer-o.md) 2.0. The frame is one stage, with Back at the top left, a thin progress line at the top, and the main button pinned at the bottom (above the safe area on a phone). Steps slide into each other; the stage is never rebuilt.

- **Plain visit:** welcome (R5), then Find Your School (R1).
  - **School branch:** circle join, Grade keys (skipped if the school has one grade), then Your Classes. Your Classes uses N's bright class cards: 56 px teacher face, name, code pill, and a coloured ring plus tick when chosen, never a dark fill. Nothing is preselected, and the buttons are Skip for Now / Done. Then the ending.
  - **On My Own branch:** Pick a Few Lessons (R13), then the ending.
- **Teacher's class link:** [designer-o.md](designer-o.md) 2.2 with R3 and R4.
  - The sign-up screen shows a strip: crest, "Math · Teacher A", the code.
  - Then the invitation: 96 px crest with an Official School badge, the class tile with a 56 px teacher face, the teacher's newest post as one quote line, **Join Math**, and "Not Your School?" at the top right.
  - Circle join, then the ending, then Math's Stream with the post glowing for 2 s.
- **School-wide link:** the invitation with the school crest, then Grade, Your Classes, the ending.
- **Friend's link:** [critique-by-o.md](critique-by-o.md) section 3, "Friend link onboarding".
  - The lesson comes first, on a raised lesson tile (never a card) with a trust pill in words: Official Syntax Lesson, or Made With AI · Friend A.
  - After the lesson, if no school was joined, one Find Your School screen with a Not Now key.
  - An expired link gets N's recovery screen.
- **The ending, every path:** the Official seal stamps beside Sema: "Study Academy · Official School on Syntax", or "Official Syntax Lessons" on the On My Own path. The same seal is printed on official cards. The real tab bar then builds itself in place: down from the top on a desk, up from the bottom on a phone. It lands where the link pointed. There is no second choice.
- The Study Academy crest is redrawn as a clean shield with a monogram (N's crest), and the Official check sits beside the name. No town subtext.

## 2. Home (Claude's)

Build [designer-o.md](designer-o.md) section 3 with R11.

- **New account with nothing:** one calm centred tile, Join Your School (Recommended) and Pick Some Lessons. The picker has a Browse All Lessons link.
- **Everyday:** Next Up is the whole button, with due work first and no Continue button inside. Due Soon sits beside it with days left. Below are Your Progress per class and Try Next (only with real unstarted lessons).
- Everything fits one screen on a desk. On a phone, Next Up comes first.

## 3. School tab

[designer-o.md](designer-o.md) section 4 with R3, R6 and R12. Header row: N's crest, the full name, the Official check, the Accolades icon key, and Add a Class (N's sheet with school classes, a code field and Another School).

- **Class tiles:** three across. Banner with the name and a code pill, a 64 px teacher face, the teacher, one line of the latest post, and Due Friday when due.
- Community classes come after a divider. Past Classes is a closed folder at the bottom.
- **Class:** the banner collapses on scroll. On a phone it is N's banner in three rows, with nothing wrapping. Stream comes first, as now (the owner likes it).
  - Finished attachments are calm, with no Start button.
  - Classwork is grouped by topic in the teacher's order, with Sort as a second choice. Finished and Archived are closed folders.

## 4. Installed

[designer-o.md](designer-o.md) section 5 with R7, R8 and R14, at N's sizes.

- **Left rail:** 340 px, scrolling on its own, with arrows only when it overflows. Bundles come first, as 88 px separated tiles, each with a 48 px maker face and Official, Community or Made With AI in words. Then Subjects, then Everything.
- No page heading, and no repeated "Installed".
- **Top bar:** one row. On a phone, two chrome rows at most before the first lesson.
- **Right pane:** a group header with the maker, their standing, and Start or Continue, then the lessons.
- Browse All appears only in With My School mode.

## 5. Accolades and cards

[designer-o.md](designer-o.md) section 6 with R6, R9 and R12. A wide sheet with "2 of 8 Earned" and a bar.

- **Pockets:** in the class colour with the teacher's face. Hovering fans the card tops. Pressing opens a centred carousel, with arrows only past three cards.
- **Cards:** the middle card flips with a true back. A locked card offers Open Lesson; an earned card does not.
- **Keys:** the arrow keys move, Enter flips, Esc steps back.

## 6. Tab bar and lesson bubble

[designer-o.md](designer-o.md) section 7 with R2 and R10.

- **Desk:** on the left, Home and the school tab(s), then Installed after a gap. On the right, Search (hidden on Installed), Create, Menu and Profile.
- **Phone:** R2. The bar slides away inside the lesson player and while the keyboard is up.

## 7. Build order

1. Onboarding (section 1), including the unit circle welcome and the two-sided card component it ends on.
2. Home, and the tab bar with the lesson bubble.
3. School tab, Installed, Accolades.

Each part is checked on its PR preview in Chromium and Firefox, at 1440 by 900 and 390 by 844, in light and dark, before anyone shows it to the owner.
