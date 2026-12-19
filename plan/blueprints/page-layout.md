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

## What is raised

A raised key means "press this, it is the main thing here", so a screen has one. Lists, filters, settings and posts are flat: rows with a hairline, covers with a name under them. This is what makes the one raised thing stand out.

## The tabs

`mainTabs.ts` works the tabs out once. The desktop bar and the phone bar draw the same list.

- On My Own: Home, Library.
- With My School: Home, each school by its letters (SA), Library. Inside a class the tab says SA/Math.
- The full name is always the tab's label for a screen reader and its tooltip.
- `shortNames.ts` works the letters out from the name, so nobody types them.

Installed is part of the Library. `/installed` and `/others` open `/library`, and a saved lesson bubble that belonged to Installed belongs to the Library.

## Rejected

- A side menu down the whole site, as in a desktop app. With two or three places to go it would be empty, and it takes width from the lesson pictures.
- Each screen choosing its own widths from shared tokens. That is what we had.
- Keeping Installed as a second capsule. Two names for one page is one to explain and one to look in by mistake.

## Proof

`v3-tabbar.test.tsx` (the tabs in both modes, the class name, the old address, the lesson bubble), `v3-home-tabbar.test.tsx` (the phone bar), `shortNames.test.ts`. Screens at 1440x900 and 390x844, light and dark, with no sideways scroll on any of them.
