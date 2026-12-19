# Blueprint: Community, its site and its tab in Settings

## Purpose

Where a learner finds lessons and bundles to add (DECISIONS N89, N94). The site is at `#/community`; the Community tab of Settings shows the same browser. It is not the Library, which shows only the learner's own lessons, and not Courses' Add screen, which imports files and adds tools.

## What the person sees

- **The site's bar.** Syntax Community, the way back to the screen the learner came from, and Discover, Lessons, Bundles, Makers. On a phone the places are a row under the title.
- **An item's page.** The picture, the name, its maker, what it is about, its facts, one main key (Add, then Start, Continue or Open Again) and Copy Link. Under it what is inside; beside it what a learner does there, the bundles it is in, and more like it. A maker's page lists their lessons and bundles. Nothing at an address: "not here", with See Community.
- **The bar** (left out when there is nothing to look through: failed or empty). A search field that filters as you type (Escape clears it), Made By ("Anyone", or one maker) and Sort (Name, Newest First, Most Lessons, Fewest Lessons). Sort is kept on the device; the rest lasts as long as the page.
- **The chips.** Everything, then each subject, each with how many things it holds. One chip is on at a time, drawn in ink. On a phone they slide sideways in one row and are 44px tall.
- **Featured and New.** While nothing is searched or chosen, the page opens on Featured (two wide cards: cover, name, what it is about, its facts) and New (rows that start with the day each arrived). Both are chosen by hand in `communityShelves.ts`; an id there that no longer exists is left out.
- **The lists.** Bundles as covers, then Lessons to Add and In Your Library as rows: a small cover, the name by its maker, one line on what it is about, its subject and size, and Added when it is in the Library. A row or a bundle opens its page.
- **Nothing matches.** One message, "Nothing Matches ...", and Show Everything, which clears the search and the filters.
- **Offline.** The lessons come with Syntax, so they can still be added, and the note under the lists says so.
- **In Settings.** A line saying what Community is and Open Community, above the browser.

## Files

All in `src/site/community/` but the last two.

| File | Why |
|---|---|
| `communityPath.ts` | The addresses, and `parseCommunityPath`, the only reader of them. |
| `CommunitySite.tsx` | The screen for an address: a place, an item's page, or not here. |
| `CommunityPlaces.tsx` | The four places as a capsule, in the bar on a desk and under the title on a phone. |
| `CommunityBrowser.tsx` | The bar of search and menus, the chips, the nothing-matches state and the lists under them. |
| `CommunityLists.tsx` | Featured cards, lesson rows, bundles, makers and the marks on them. |
| `ItemPage.tsx`, `CommunityItems.tsx` | The shape every item's page shares, and the lesson, bundle and maker that fill it. |
| `useCommunity.ts` | Reads Community once, adds lessons and bundles, starts a lesson. |
| `community.ts`, `communityShelves.ts`, `bundles.ts` | What is there, how it is arranged, what is Featured and New, and the bundles. |
| `settings/tabs/CommunitySection.tsx` | The tab in Settings. |
| `frame/routeState.ts`, `SiteApp.tsx` | The `community` area and its route. |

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
