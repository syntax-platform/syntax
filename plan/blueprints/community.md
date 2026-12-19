# Blueprint: Community, in Settings and in its own window

## Purpose

Where a learner finds lessons and bundles to add (DECISIONS N89). It is one browser, shown in two places: the Community tab of Settings, and a full window of its own. It is not the Library, which shows only the learner's own lessons, and not Courses' Add screen, which also imports files and adds tools.

## What the person sees

- **The bar** (left out when there is nothing to look through: failed or empty). A search field that filters as you type (Escape clears it), Made By ("Anyone", or one maker) and Sort (Name, Newest First, Most Lessons, Fewest Lessons). Sort is kept on the device; the rest lasts as long as the page.
- **The chips.** Everything, then each subject, each with how many things it holds. One chip is on at a time, drawn in ink. On a phone they slide sideways in one row and are 44px tall.
- **Featured and New.** While nothing is searched or chosen, the page opens on Featured (two wide cards: cover, name, what it is about, its facts) and New (rows that start with the day each arrived). Both are chosen by hand in `communityShelves.ts`; an id there that no longer exists is left out.
- **The lists.** Bundles as covers, then Lessons to Add and In Your Library as rows: a small cover, the name by its maker, one line on what it is about, its subject and size, and Added when it is in the Library. A row or a bundle opens its sheet, which has one Add button (or Start, once added).
- **Nothing matches.** One message, "Nothing Matches ...", and Show Everything, which clears the search and the filters.
- **Offline.** The lessons come with Syntax, so they can still be added, and the note under the lists says so.
- **In Settings.** A line saying what Community is and Open Full Window, above the browser. On a phone the line and the button are left out.
- **The full window** (`#/community`). No site bar: Back to Syntax, the title, the line, and the browser up to 1200px wide. Notices still show.

## Files

| File | Why |
|---|---|
| `src/site/library/CommunityBrowser.tsx` | The bar, the chips, the nothing-matches state, and `CommunityView` under them. Holds the search, the choice and the order. |
| `src/site/library/CommunityWindow.tsx` | The full window, and `openCommunityWindow(onNavigate)`. |
| `src/site/settings/v3/CommunitySection.tsx` | The Settings tab: the line, Open Full Window, the browser. |
| `src/site/library/community.ts`, `CommunityView.tsx`, `communityShelves.ts` | What is shown and how it is arranged (with `featured` and `newest` while browsing), and the lists with their sheets. |
| `src/site/library/library.css` | The Community styles, under the comment that names N89. |
| `SettingsV3.tsx`, `routeState.ts`, `SiteApp.tsx` | The `community` section, its address, and the frameless route. |
| `LibraryPage.tsx`, `LibraryToolbar.tsx`, `useLibraryVisit.ts`, `yours.ts`, `LibraryStates.tsx` | The view switch and the maker filter leave the Library; Browse All and the old-link redirect come in. `?bundle=id` opens the Library on a bundle, which Community's See in Library uses. |

## Key lines

- `arrangeCommunity` is called once per change with `{ lessons, inLibrary, choice, query, order }`; its first group is the subjects (chips) and its second the makers (the Made By menu). The chips read `item.count` from it, so a chip's number always matches what pressing it shows.
- `openCommunityWindow` calls `window.open(address, '_blank')` and clears `opener`. `noopener` is not passed, because with it the browser returns nothing and a refused tab could not be told from an opened one. When nothing opens, it logs `community.window_blocked` and navigates to `/community` in the same tab.
- `SiteAppInner` returns `CommunityWindow` for `/community` before the site frame, beside the onboarding return, after every hook.

## Edge cases

- A saved order that is not one of the four: Name.
- A maker or subject from an old visit that no longer exists: ignored by `arrangeCommunity`.
- Storage refused: the order holds until the page is left.
- Adding fails (a full device): a notice says so and `library.community_add_failed` is logged.

## Tests

`library.test.tsx`: Browse All and the empty state lead to `/settings/community`; an old `?view=community` link opens the Settings tab; the browser narrows by a chip, shows the nothing-matches state and clears it, and adds a lesson from its sheet. `settings-area.test.tsx` and `ua2-nav-audit.test.tsx` check the tabs General, Courses, Community.

## Other ways

1. **A side list of filters, as before.** The goal forbids it, and in the narrower Settings column it took a third of the width.
2. **Community as a view of the Library, with a gliding switch.** The owner asked for it out of the Library.
3. **An iframe of the community website.** There is none yet.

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
| Detail view with one Add | Modrinth's project page has one main key, Download | The lesson sheet has one Add key, then Start once added (tested in `community-states.test.tsx`) |
| Every state | Both show loading, empty and failed states | Failed (Try Again, logged), empty, nothing matches (Show Everything), offline note; no loading state, because the lessons come with Syntax and are read at once |
| A proper phone layout | Atsumaru's shelves slide sideways; Modrinth's filters move into a sheet | Chips slide sideways in one row, menus become 44px icons, the Settings line is left out |
