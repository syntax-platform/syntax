# Blueprint: Community, its website and its tab in Settings

## Purpose

Where a learner finds lessons and bundles to add (DECISIONS N89, N94, N99). Community is a website of its own, `community.html`, built beside Syntax; its main key hands a lesson to Syntax, which adds it on its arrival screen ([community-website.md](community-website.md)). Inside Syntax the Community tab of Settings shows the same screens and adds straight to the Library. It is not the Library, which shows only the learner's own lessons, and not Courses' Add screen, which imports files and adds tools.

## What the person sees

- **The website's bar.** Syntax Community, Discover, Lessons, Bundles, Makers, and Open Syntax. On a phone the places are a row under the mark. Inside Settings there is no bar: the tab's line and Open Community stand above the screens.
- **An item's page.** The picture, the name, its maker, what it is about, its facts, one main key (Add, then Start, Continue or Open Again) and Copy Link. Under it what is inside; beside it what a learner does there, the bundles it is in, and more like it. A maker's page lists their lessons and bundles. Nothing at an address: "not here", with See Community.
- **The bar** (left out when there is nothing to look through: failed or empty). A search field that filters as you type (Escape clears it), Made By ("Anyone", or one maker) and Sort (Name, Newest First, Most Lessons, Fewest Lessons). Sort is kept on the device; the rest lasts as long as the page.
- **The chips.** Everything, then each subject, each with how many things it holds. One chip is on at a time, drawn in ink. On a phone they slide sideways in one row and are 44px tall.
- **Featured.** While nothing is searched or chosen, Discover opens on Featured (two wide cards: cover, name, what it is about, its facts), chosen by hand in `communityShelves.ts`; an id there that no longer exists is left out. The day each lesson arrived is kept there too, for Newest First and the item's page.
- **The lists.** Bundles as covers (on a phone, on Discover, a row you swipe along), then All Lessons: every lesson once, as lesson buttons ([lesson-tile.md](lesson-tile.md)): the picture, the name, "by" its maker and its subject, and Added on the picture when it is in the Library. Inside Syntax, All Lessons has a switch, All, To Add and Added, each with its count, so what you have is one press away (the website cannot see the Library, so it has none). Makers are their own place, not on Discover. A lesson or a bundle opens its page.
- **Nothing matches.** One message, "Nothing Matches ...", and Show Everything, which clears the search and the filters.
- **Offline.** The lessons come with Syntax, so they can still be added, and the note under the lists says so.
- **In Settings.** A line saying what Community is and Open Community, above the browser.

## Files

All in `src/site/community/` but the last two.

| File | Why |
|---|---|
| `communityPath.ts` | The addresses, from a base: `''` on the website, `/settings/community` in Settings (`communityPaths`), and `parse`, the only reader of them. |
| `communityHost.ts` | What the screens need from where they stand (`CommunityHost`): the lessons, what is in the Library, the addresses, and what the main key says and does. |
| `CommunityScreens.tsx`, `CommunityStates.tsx` | The screen for an address: a place, an item's page, or not here; and the failed and missing states. |
| `CommunityPlaces.tsx` | The four places as a capsule, in the bar on a desk and under the title on a phone. |
| `CommunityBrowser.tsx` | The bar of search and menus, the chips, the nothing-matches state and the lists under them. |
| `CommunityLists.tsx` | Featured cards, lesson rows, bundles, makers and the marks on them. |
| `ItemPage.tsx`, `CommunityItems.tsx` | The shape every item's page shares, and the lesson, bundle and maker that fill it. |
| `useLibraryHost.ts` | The host inside Syntax: reads Community once, adds lessons and bundles to the Library, starts a lesson. The website's host is `src/communitySite/useWebsiteHost.ts`. |
| `community.ts`, `communityShelves.ts`, `bundles.ts` | What is there, how it is arranged, what is Featured and when each arrived, and the bundles. |
| `settings/tabs/CommunitySection.tsx` | The tab in Settings. |
| `frame/routeState.ts`, `SiteApp.tsx` | `/settings/community/...` opens the tab; an old `/community...` address goes there too. |

## Key lines

- `arrangeCommunity` is called once per change with `{ lessons, inLibrary, choice, query, order, of }`; its first group is the subjects (chips) and its second the makers. `of` says which place is asking, so a chip's number always matches what pressing it shows.
- `?bundle=id` opens the Library on a bundle, which See in Library uses.

## Edge cases

- A saved order that is not one of the four: Name.
- A maker or subject from an old visit that no longer exists: ignored by `arrangeCommunity`.
- Storage refused: the order holds until the page is left.
- Adding fails (a full device): a notice says so and `library.community_add_failed` is logged.

## Tests

`community-states.test.tsx`: failed, empty, not here; a lesson's page adds it with one key and then starts it; every address reads back to its screen. `library.test.tsx`: Browse All and the empty state lead to `/settings/community`; an old `?view=community` link opens the tab; the browser narrows by a chip, clears, and opens a lesson's page.

## Other ways

1. **A side list of filters, as before.** The goal forbids it, and in the narrower Settings column it took a third of the width.
2. **Community as a view of the Library, with a gliding switch.** The owner asked for it out of the Library.
3. **An iframe of the community website.** There is none yet.
4. **A sheet for an item.** It could not be linked to, and had no room for what is inside.

## From the product study

Nothing. The layout follows the public Modrinth and Atsumaru browse pages only in idea: search first, chips or menus for filters, then results.

## Against the references (read, not copied)

Both sites were opened again on 2026-12-19, at desk and phone size (Atsumaru's home and Explore; Modrinth's discover, a search, and a project page). That visit added Newest First, since both order by what is recent, and changed New's line to "New on 18 December", because "Added" already means it is in the Library. Each requirement of the goal's step C and where Syntax stands:

| What the goal asks | Atsumaru or Modrinth | Syntax |
|---|---|---|
| Search as you type | Modrinth's search field narrows the list on each key | The bar's search, Escape clears, a screen reader hears the count |
| Filter chips, not a side list | Modrinth filters in a side column; Atsumaru in a row of menus above the covers | Subject chips with counts, Made By as a menu (the goal forbids the side list) |
| Sort | Modrinth's Sort By menu (Relevance first); Atsumaru's Popularity with Daily to All Time | Name, Newest First, Most Lessons, Fewest Lessons, kept on the device |
| Featured and new | Atsumaru's home shelves open on picked and recently added titles | Featured (two wide cards) and New (rows with the day each arrived), only while browsing |
| Detail view with one Add | Modrinth's project page has one main key, Download | The lesson's page has one Add key, then Start once added (tested in `community-states.test.tsx`) |
| Every state | Both show loading, empty and failed states | Failed (Try Again, logged), empty, nothing matches (Show Everything), offline note; no loading state, because the lessons come with Syntax and are read at once |
| A proper phone layout | Atsumaru's shelves slide sideways; Modrinth's filters move into a sheet | Chips slide sideways in one row, menus become 44px icons, the Settings line is left out |
