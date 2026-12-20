# Page heads

Written 2026-12-20 (N1xx, after N151). The owner liked the pixel pictures over Library, Settings and What's New, then asked for "just as good compact art", the full size "only on big screens", a head that does not change size "as you scroll" in Settings, the empty Library moved up, and, on their own Profile, a picture "a little larger so it can line up the bottom with the accolades".

## What a person sees

- Each of these pages opens with a wide pixel picture on a wooden surface, the page's own pixel icon on a tile overlapping its lower left corner, and the page's name beside the tile.
- **Two sizes, each drawn on purpose.** The full picture (204 pixels tall, a 112 tile) shows only on a big screen: at least 1200 wide and 860 tall. Everywhere else, laptops, tablets and phones, the compact one (120 tall, an 84 tile) shows. 860 is the height at which the full head still leaves the page's real content starting in the top half of the window (Library's first row at 391 of 900).
- **The compact picture is its own drawing,** not the big one cropped or shrunk: fewer things on the surface, each a little closer together (Library A drops the plant and lays two books flat; Settings' pegboard holds 4 tools, not 24, and B loses a cog and the spanner; the gift throws less confetti; the telescope's star and the ringed star are smaller). The art is plotted in whole pixels of 3 screen pixels on the full size and 2 on the compact one, so nothing is blurred by scaling.
- **A different picture each visit.** Every page has two or three versions (Library and Settings two, What's New three) and each visit shows the next one, starting from a random one.
- **One size per visit.** The head never changes size while you scroll. It scrolls away with the page. In Settings only the tab row stays at the top, at one fixed height, centred, and nothing under it moves when it sticks (measured at five scroll positions: the head is 268 at 1440x900 and 128 on a phone at every one).
- **On a phone** the top bar already names Settings and What's New, so their heads show the picture alone; Library keeps its name, with Browse beside it.
- **Empty Library.** "No Courses Yet" and Browse All sit just under the head (the heading at 460 of 900 on a desk, 356 of 844 on a phone), with no empty band.
- **A narrow window with a mouse** (under 640 wide) always shows the Library's tools, as a phone does, instead of hiding them in a row that left an empty band.
- **Own Profile, desk.** The picture is 156 tall, not 132, and overlaps the banner by 66, so its bottom (418) meets the bottom of the Accolades row (417.6). Nothing else on Profile changed. The waiting shapes (`loading.css`, `index.html`) match.

## How it is built

- `headScenes.ts` draws every picture and icon on the pixel stage; `HEAD_VERSIONS` lists the versions of each page. A drawing receives `compact` and chooses its own composition.
- `PageArt` (in `ui/page/Page.tsx`) measures its box, picks the pixel size from its height (`headPx`), keeps the drawing clear of the tile that overlaps it, and draws. `PageTitle` with a `scene` lays out picture, tile, name and actions; `centred` puts them in one column (Settings).
- The two sizes are a CSS media query on `.sx-page-head[data-scene]` (`page.css`); the JS only follows the height it is given.
- **For Community:** `import { PageArt } from '../ui/page'`, then `<PageArt scene="news" compact />` draws the 120 pixel compact strip alone; `<PageTitle title=… icon=… hue=… scene=… />` draws the whole head.

## Rejected

- The trial looks (a game style head, a key style tile, a split picture): built and shown, the wooden surface won.
- A sticky head that shrinks as you scroll: the owner saw it change size and did not want it.
- Cropping or scaling the big picture for small screens: cropping cut things in half and scaling broke the whole pixels.
- The full picture on any wide screen: at 1280x720 it pushed the Library's first row below the middle.
