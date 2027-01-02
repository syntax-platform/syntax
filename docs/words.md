---
title: Words
description: What the owner's words mean on screen, and how to read a complaint.
---

The owner speaks their messages, so a word can arrive misheard and still mean one exact thing. Find it here before you build.
The last column is what it does not mean.

![Five views of the bar in the app, with its parts named](./pictures/the-bar.webp)

## Round the Edge of the Screen

| Word | On screen | Not |
|---|---|---|
| **the S**, "syntax icon", "logo" | Syntax's mark, two halves. Alone on a closed Home. Pressed, it opens and the places stand between its halves. On a computer's pages it is in the corner. [TheS.tsx](../src/site/shell/TheS.tsx) | A raised 3D key: the old look |
| **home page** | Home once open: the S in halves, your next lesson, courses. "Back to the S" means Home closed. [HomePage](../src/site/home) | The landing page |
| **the bar**, "top nav" | The strip along the top of a computer and the bottom of a phone. [ShellBar.tsx](../src/site/shell/ShellBar.tsx) | One solid strip: the world shows between its pieces |
| **tab nav**, "bottom tab nav" | Library and Create, with a line under the one you are in. [Row.tsx](../src/site/shell/row/Row.tsx) | Home is never a tab |
| **the house**, "home button" | The way Home, on pages only, close beside the places. [House.tsx](../src/site/shell/row/House.tsx) | A fourth name in the row |
| **notch**, "island", "the background it's on" | One dark piece of the bar with curved corners (`sx-notch`). | `ui/island`, a plain box on a page |
| **highlighting**, "dim underline" | The faint line under a place you point at. [line.css](../src/site/ui/line/line.css) | On a phone, where the press itself must show |
| **the world**, "pixel art" | The moving picture behind Home and the bar, by real artists, a new one each day. [World.tsx](../src/site/shell/World.tsx) | Skies painted by our code: refused |

## What Opens Over a Page

| Word | On screen | Not |
|---|---|---|
| **swipe down**, "wipe down" | A phone's pop-up, which rises from the bottom and closes when pulled down. The thing as well as the move. [Sheet.tsx](../src/site/ui/sheet/Sheet.tsx) | Only a gesture |
| **stack** | A pop-up opened from another stands in front, the last one's edge showing. Press it to swap. [pile.ts](../src/site/ui/sheet/pile.ts) | Tilted or scattered: "it was very uniform" |
| **windows** | The same pop-ups on a computer. | The Windows system |
| **drop down**, in the Library | Recent, Older and Finished, which open and shut in the list. Recent starts open. [Fold.tsx](../src/site/library/Fold.tsx) | The menu below |
| **show all courses** | Every course as a large icon over the whole Library, turned on in its … menu. [LibraryPage.tsx](../src/site/library/LibraryPage.tsx) | The list with everything opened |
| **drop down**, "drop out" | Menu, or Profile under your picture: one panel from the right, a sheet on a phone. [ShellMenu.tsx](../src/site/shell/ShellMenu.tsx), [ProfileMenu.tsx](../src/site/frame/ProfileMenu.tsx) | A menu made of the bar itself: tried, "terrible" |
| **quick settings** | Theme and Sounds, inside that panel. | The Settings page |
| **full page**, "full window" | A screen with its own address and the whole window. | A large pop-up |

## Places and Things

| Word | On screen | Not |
|---|---|---|
| **landing** | The public front page, syntax1.one. [index.astro](../website/src/pages/index.astro) | Home |
| **the website** | Often the app. Read what else the message names. | Always the landing page |
| **the arch**, "the curve", "the edge" | The round top of the sheet that slides over the landing page. | |
| **cracking**, "slingshot" | Stone letters on the landing page that broke in three hits. Taken out 24 December. | Something to repair |
| **maker's profile**, "profile pop-up" | The pop-up a maker's name opens. [MakerWindow.tsx](../src/site/maker/MakerWindow.tsx) | Profile, the whole page |
| **banner** | The pixel picture each version has in What's New. [choose.ts](../src/site/whatsNew/banner/choose.ts) | "Picture", a screenshot of the app |
| **intro** | The S saying welcome, once. [intro.ts](../src/site/welcome/intro/intro.ts) | **Onboarding**: there is none, a new account opens on Home |
| **the card** | A course inside a chat with an AI. [CourseCard.tsx](../src/site/create/aiWindow/CourseCard.tsx) | A course's tile in the Library |
| **orbit**, "planets" | Your courses going round on Profile. [ProfileOrbit.tsx](../src/site/profile/ProfileOrbit.tsx) | |
| **Sema** | The semicolon character, [switched off](../src/site/semaSwitch.tsx). | Something to bring back unasked |
| **course, lesson, page** | The whole thing, one sitting, one step. | Each other |
| **Dev** | The page at `/dev`, only on this computer, with States, Courses, Setup and Logs. [DevPage.tsx](../src/site/core/dev/page/DevPage.tsx) | The admin portal |
| **States** | The Dev page's list that opens any screen as it can be. [devStates.ts](../src/site/core/dev/devStates.ts) | |
| **Dev, Alpha, Beta, Stable** | This computer, the newest merge, what everyone uses until 1.0, what everyone uses from 1.0. [Releases](./running/releases.md) | |
| **a link** | An address that opens on the owner's phone too. | `localhost` |

Our own word: **the door**, a course's colour opening from your press to fill the screen on the way into a lesson ([lessonDoor.ts](../src/site/shell/lessonDoor.ts)).

**Misheard:** "nab nav" is tab nav, "ask animation" is the S animation, "MCB" is MCP, "banger" is banner, "teach code" is T3 Code. "Atmatsu" is Atsumaru (atsu.moe) and "Oss", "Usu" or "PSU" is osu!: two products to learn from, never to copy.

**Not sure:** "the player" (perhaps the course beside the Library's list) and "crown" (only a banner's place in our code). Show a picture and ask which.

## How to Read a Complaint

| They say | It has meant |
|---|---|
| **glitchy**, "buggy" | Something jumps, flashes, is cut off or shows twice, mostly between Home and a page |
| **laggy**, "hitches" | It answers late or moves in steps |
| **weird** | It works, but sits in the wrong place, or two things look chosen at once |
| **slop** | Gimmicks, made-up content, words that explain too much; in code, layers nobody uses |
| **give it weight** | You can see what turns into what. |
| **ugly**, "terrible" | Often something we just changed: look at the version before |
| **make it better** | Keep the design and polish it: "revert to that and just make it a bit bigger and better" |
| **completely redesign** | Start again, on that part only |
| **think hard** | Said nearly every time. Care, not more scope |

1. **See it first.** Phone: Safari at an iPhone XR's size, 414 by 896. Computer: a Firefox browser. Some faults show only there.
2. **Take a picture first**, and find when it last looked right.
3. **Change what was named, nothing that is liked.** On 24 December new phone menus and a new bar "removed everything special about the UI", and both were undone.
4. **Look again on what the owner opens.** "Still not there" can mean it never reached their link.
