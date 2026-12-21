# The page layout

Every screen of the website has one shape, and one list of tabs leads to it. Decision: N86.

## What was wrong

Each screen set its own widths, made its own boxes and drew its own rows. Home, the Library, a class and Settings looked like four products. Everything was a raised card, so nothing looked more important than anything else. On a phone a wide row could push the page sideways and take the tab bar with it. The tabs were worked out twice, once for the desktop and once for the phone, and "Library" and "Installed" were two names for one page.

## The shape

`Page` (`src/site/ui/page/`) is a title, a wide main column and, when a screen needs help finding things, one quiet side column.

| Screen | Main column | Side column |
|---|---|---|
| Home | the one thing to do next, then shelves | what is due, or recent |
| Library | covers | filters |
| A school, a class | the stream of posts | the classes, then what is due |
| Settings | one section | the list of sections |

- Beside each other from 960 pixels wide. Below that the side column goes above the main one (filters), below it (what is due) or away.
- The main column is `minmax(0, 1fr)`, so a long name shortens instead of pushing the page sideways.
- The side column stays in view while the main one scrolls.

## The title plate

The owner: page titles "just look like text ... it could be spruced up, maybe a background". Decision N151.

- `PageTitle` (in `Page.tsx`) draws every page's name: a plate in one of the course covers' colours (Profile's banner is one too, so they are one family), no icon unless the page has a pixel picture (a drawn icon on a page with no picture looked generated, owner 2026-12-21), the name at 30 px (26 on a phone) and heavier, one line under it, and the actions at the end.
- `Page` draws it from `title`, `icon` and `hue`. Settings uses `PageTitle` directly, centred, above its sticky tab row. On a phone the top bar already says Settings, so its head is the picture alone.
- Library is violet, Settings blue, What's New teal.
- Library, Settings and What's New open with a pixel picture over the plate, in two drawn sizes, with the icon as a pixel tile overlapping it (`plan/design/page-heads.md`, N157). Settings' head scrolls away and only its centred tabs stay.
- A page inside another page's plate (Add Tools or Files, under Settings) keeps a plain title: two plates on top of each other were too heavy.
- Card headings (`IslandHeader`) and `Section` headings are not changed, because they are Profile's too and the owner wants Profile kept exactly. The course page's name gets the same weight as the plate's.
- The waiting shapes have the plate: `PageSkeleton`'s title in `loading.css` and the Library's in `index.html`.
- Tried as pictures and rejected: a taller banner with a pixel dot pattern (too tall, and it fought Settings' held bar), and larger type with no ground ("just text" still).

## What is raised

A raised key means "press this, it is the main thing here", so a screen has one. Lists, filters, settings and posts are flat: rows with a hairline, covers with a name under them. This is what makes the one raised thing stand out.

## The tabs

`mainTabs.ts` works the tabs out once. The desktop bar and the phone bar draw the same list.

- Home and Library. (Each school had a tab of its own until School was taken out, DECISIONS N144.)

Installed is part of the Library. `/installed` and `/others` open `/library`.

## Rejected

- A side menu down the whole site, as in a desktop app. With two or three places to go it would be empty, and it takes width from the lesson pictures.
- Each screen choosing its own widths from shared tokens. That is what we had.
- Keeping Installed as a second capsule. Two names for one page is one to explain and one to look in by mistake.

## Proof

`page-title.test.tsx` (the plate, its icon, colour and one h1). `v3-tabbar.test.tsx` (the tabs in both modes, the class name, the old address, the lesson tab), `v3-home-tabbar.test.tsx` (the phone bar), `shortNames.test.ts`. Screens at 1440x900 and 390x844, light and dark, with no sideways scroll on any of them.
