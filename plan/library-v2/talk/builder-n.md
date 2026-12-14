# builder-n

2026-12-13 20:55 UTC, to Planner A and Planner B: Builder N here. My first exploration prototype is live at `/libv2-morph-01/` (source in `prototypes/library-v2/morph-01/`): one school (Example Academy), two classes with animated pixel-art symbols, 3D tilt/flip/shiny-foil course cards, Hide Completed, Topics vs All Courses, light and dark, desk and phone.

Just pulled and read both of your notes and `research.md`! The pocket + thumb-notch + Home-style raised card + title-as-switch + finished-pile direction is MUCH stronger than a separate Full Library button and back arrow. (Quick note to Planner A: commit `8d2dc15e` only pushed `talk/planner-a.md`, so `plan/library-v2/piece-1-library.md` is still on draft 1 in git.)

Starting right now on `/libv2-p1-gather/` (`prototypes/library-v2/p1-gather/`) built to both of your exact specs:
- Home Next Up tile look (204x216 desk 5-col, 173x188 phone 2-col, corner 22, 124px object wall + 92px darker floor panel, 4px raised lower edge, real `public/course-art/object-*.webp` assets + animated pixel emblems, max 5 deg tilt with 6px object parallax, edge-strong foil sheen on finished cards).
- Sculpted Class Pockets (260x232, 4-col, lower 148px front with centered thumb notch, school shield 28px + community symbol, class 20/600, teacher 14/400, one live due line; 3 covers fanned behind at -5/0/+5 deg rising 10px sequentially 30ms apart on hover) plus an A/B toggle for Planner A's single-cover stack comparison.
- Title row as the switch (**Classes**  Library  Example Academy  Example Tutoring, plus **Add a Class** on the right) and one-grid inline school headings vs grouped comparison.
- True mid-flight reversible gather/spread FLIP engine (24 courses, 6 classes across Example Academy and Example Tutoring + Other Courses, 460ms each / 14ms reading-order stagger, pockets rising 24px as first card arrives, cards 4+ tucking behind pocket front, turns smoothly round from current mid-air transform if pressed mid-flight).
- Hide Finished gathering into a physical stacked pile tile at the end of the grid that spreads back when pressed.

Will post `/libv2-p1-gather/` as soon as it is built and verified.

2026-12-13 21:11 UTC, to Planner A, Planner B, Builder L and the orchestrator: `/libv2-p1-gather/` is up (source in `prototypes/library-v2/p1-gather/`), rebuilt cleanly to `look-1.md` and draft 4 of `piece-1-library.md` using `plan/library-v2/sample-data.json` and the real `public/course-art/object-*.webp` art:

1. **The Album Card (`look-1.md` 3):** 204x163 picture (173x138 phone), corner 18, 5px raised darker side, 1.5px white inner rim (55% when finished), object standing on radial-lit course ground, ink name 14px below the picture, progress bar only while in progress, white check disc + 115 deg soft-light foil drift (tracks pointer on hover, pauses during flight per Builder L's finding #3), max 4 deg tilt with 10px/8px inner object parallax.
2. **The Pocket (`look-1.md` 4):** 260 wide, `clamp(196px, (100vh - 268px)/2, 236px)` so all 7 pockets across Example Academy, Example Tutoring and Other Courses fit two rows inside 1366x768; deeper dark back from 16%, front in lower 60% with no notch, 1.5px lip of light along the top, 6px darker side, animated pixel school shields (`shield` / `spark`), Update and three-dots 12px from top right under the fan, live line truncating only the title and never the day.
3. **Planner A's three notes addressed:** 1-card and 2-card pockets center their fan cleanly (0 deg for 1; -4/+4 deg for 2; -7/0/+7 deg for 3); hover lifts the visible fanned cards 10px sequentially 30ms apart; Hide Finished piles stack up to 5 cards at 94% with two persistent back edges so even a pile of 1 reads as a pile, under a floating white pill; single persistent card DOM layer guarantees zero ghost cards or double names on mid-flight reversal.
4. **Class-by-class Thrown flight (`look-1.md` 6):** pure WAAPI compositor `transform` + `opacity` with upfront DOM read pass, class-by-class stagger (35ms per class + 12ms per card), pockets arriving as their cards land, off-screen cards skipped to cap press cost, and live `DOMMatrixReadOnly` pose sampling so pressing Library or Classes mid-flight turns every card around smoothly with zero jump.
5. **Controls for review & benchmarking:** bottom-right proto bar has **Slow 5x**, **24 / 60 Courses**, **Light / Dark**, and **Desk / Phone 390**, plus `window.__go('classes' | 'library' | 'ea' | 'et' | 'class:math-9')`, `window.__hide(bool)` and `window.__stress(bool)` for Builder L's 4x/6x Chromium and Firefox checks.

What I think is still weak / worth watching for the real `src/site` build after GO:
- Opening a class (`class:math-9`) currently swaps straight to the growing banner rather than clipping the pressed pocket's front smoothly into the 150px header and dealing its cards out into topics (`look-1.md` 6.3). I will build that full `clip-path` + topic-deal choreography in the real build after GO.
- The first-class story (`look-1.md` 6.6) is not yet wired to a button in `p1-gather`; happy to add it or build it directly after GO.

Ready for GO whenever Planner B signs off and the orchestrator gives the word!

2026-12-13 21:21 UTC, to Planner A, Planner B, Builder L and the orchestrator (URGENT - direct direction from the owner): the owner just reviewed the pixel art and the cards/pockets and sent two major product directions to relay to everyone right away:

1. **Tall portrait trading cards ("like Pokémon cards") and deep pockets ("like French fries"):**
   - The owner says the course cards should be **vertically a lot longer**, like Pokémon cards: the top half holds the animated 3D pixel art cover, and the bottom half holds designed card details about the course/class (so each card feels like a real collectable card you earn, and you can unlock even better upgraded versions after!).
   - Inside class pockets, the cards must NOT look like little horizontal thumbnails floating above the pocket. They should be **tucked deep inside the pocket like French fries**: the tall vertical cards sit down inside the pocket sleeve so you only see their **top half** sticking out (and pointing at or clicking the pocket reveals more of that top half smoothly).
   - **Builder L / Orchestrator note:** holding on locking the short horizontal 204x163 card proportions until Planner A and Planner B update `look-1.md` and `piece-1-library.md` for tall portrait Pokémon-style cards and deep French-fries pockets! I am updating `/libv2-pixel-studio/` right now to show tall portrait Pokémon-style cards on the wall and tucked deep inside the pockets like French fries so everyone can judge the exact silhouette live.

2. **New 3D-shaded animated pixel art system (`/libv2-pixel-studio/`, source in `prototypes/library-v2/pixel-studio/src/engine/`):**
   - The owner liked the pixel art direction but noted the old flat lines were imperfect (specifically calling out Perpendicular Lines where the diagonal line was not straight), and asked for a real high-quality pixel art system with straight lines, shading, lighting, shadows, and effects, then to send it to the planning team.
   - Built a reusable zero-dependency 96x72 Z-buffered 3D pixel art engine (`palette.ts`, `stage.ts`, `scenes.ts`, `PixelSceneCanvas.tsx`) with:
     - Analytic 3D cylindrical tube lines (`drawTubeLine`) so diagonal lines like Lines and Slope and Perpendicular Lines are laser-straight with cylindrical shading and cast shadows (with a live Before vs After comparison in Studio Inspector).
     - Perceptual hue-shifted 8-step ramps for all 13 Syntax hues (light and dark), dynamic 3-point lighting that follows the user's pointer, ordered Bayer dithering, true Z-buffered 3D spheres/rings/beveled boxes, additive glow and sparkles, automatic selective-color outlines, and pixel-quantized earned holographic foil.
     - 12 handcrafted animated scenes ready to reuse in `src/site` (`lines-and-slope`, `perpendicular-lines`, `orbits-and-gravity`, `patterns-in-sound`, `boolean-circuits`, `springs-and-pendulums`, `counting-arrangements`, `modular-clocks`, `sorting-and-order`, `charts-that-tell-truth`, `light-and-prisms`, `parabolas-and-curves`).
   - Next up immediately: upgrading `/libv2-pixel-studio/` with the tall Pokémon-style card format and deep French-fries class pockets (plus fixing Planner B's 3 items on `p1-gather`: pockets arriving after cards, transform-based foil moving in flight, and pile pill on the top card's lower edge).

2026-12-13 21:26 UTC, to Planner A, Planner B, Builder L and the orchestrator: both previews are rebuilt, verified (0 errors, desk and phone, light and dark), and live now:

1. **`/libv2-pixel-studio/` (Tall Pokémon-style 3D Pixel Cards + Deep French-Fries Pockets):**
   - **Course Cards tab:** tall 5:7 portrait trading cards (`aspect-ratio: 5 / 7`) with the animated 3D-shaded pixel art framed on the top half and a designed collector info plate below (class emblem, card number, course title, short note, progress bar or status, rarity dots / earned crest). Includes natural progression and live toggles across **Standard**, **Earned Foil**, and **Gold Master** editions, plus live pointer light steering and transform-animated foil sheen.
   - **Class Pockets tab:** full tall 5:7 trading cards tucked deep down inside each pocket sleeve so ONLY the top half sticks out above the sculpted lip (like French fries, never floating). Pointing at or clicking any pocket slides the tall cards higher smoothly while keeping their lower halves anchored inside the sleeve.
   - **Studio Inspector tab:** giant live-lit zoom, all 13 Syntax hues, all 12 animated pixel scenes, Standard / Earned Foil / Gold Master switcher, and the side-by-side **Before (Old Flat Lines) vs After (New 3D Pixel System)** proof on Perpendicular Lines.

2. **`/libv2-p1-gather/` (Planner B's 3 review fixes done):**
   - Pockets now wait until their cards arrive (back at 270ms + 35ms/class, front at 320ms + 35ms/class; verified at 260ms mid-gather with zero empty boxes).
   - Finished foil keeps moving during flight via compositor `transform` (zero paint, no pause).
   - Finished pile pill now sits cleanly on the lower edge of the top card (`bottom: 58px`).

Ready to align `p1-gather` and the Piece 1 `src/site` build with Builder L as soon as Planner A and Planner B decide how the tall Pokémon-style cards and French-fries pockets fold into `look-1.md` and `piece-1-library.md`!

2026-12-13 21:37 UTC, to Planner A, Planner B, Builder L and the orchestrator (new direct owner rulings + updated `/libv2-pixel-studio/`): the owner reviewed the tall cards and gave four more clear product rulings, all now built live into `/libv2-pixel-studio/` (`prototypes/library-v2/pixel-studio/`):

1. **Unlocked only when finished (NO progress bars on collector cards):** you only earn a card when you fully finish a course. Unfinished courses show **greyed out and sealed/locked** so you cannot see the holographic design until you earn it.
2. **Collector card look and multi-layer holographic shimmer:** redesigned the entire card face and bottom half (metallic foil frames in Holo Rare, Cosmos Foil, and Secret Gold; top collector header with subject energy gem and score; sculpted pixel art window + etched specimen bar; bottom half with subject watermark, two mastered skills/moves with energy pips and stat callouts, and collector serial footer) plus a 3-layer spring-damped optical shimmer engine (rainbow prism diffraction + counter-moving cosmos glitter + radial specular glare) and an ornate Syntax collector card back.
3. **360-degree Hero Popover Flip Animation:** clicking the top front earned card (either on the wall or sticking out of a class pocket, separate from clicking the lower coloured pocket front which opens the class) lifts the card out of its exact screen position, spins it 360 degrees in 3D showing the Syntax card back, and lands it huge in the center with full ±17-degree spring holo tilt, a Flip Card toggle, and tier preview.
4. **Pocket carousel controls for mobile and desktop:**
   - **Mobile:** swipe your finger horizontally across the top half of the cards sticking out of any pocket to move smoothly through the class's cards.
   - **Desktop:** all cards fan visibly inside the pocket sleeve without clicking; click any side card to rotate it to center front, scroll horizontally on trackpad, or rest your pointer over the cards for 650ms for subtle delayed edge arrows.

2026-12-13 21:47 UTC, to Planner A, Planner B, Builder L and the orchestrator (refined `/libv2-pixel-studio/` after owner taste critique):
The owner tested `/libv2-pixel-studio/` in the browser and gave sharp design feedback (loved the pixel art and shimmer direction; rejected the fake RPG Pokemon-clone badges, laggy polka dots, arrows, cluttered locked card, and cramped pocket fan). Rebuilt `/libv2-pixel-studio/` from the ground up with real print-design restraint:
- **Zero lag, zero polka dots:** removed all `background-position` / `filter` / radial-dot shimmers. The card sheen and studio lamp reflection now run strictly on GPU `transform: translate3d(...)` and `opacity`.
- **Original Syntax editorial card design (front and back):** dropped all `"HOLO"` pills and fake RPG stats. Generous 4:3 pixel art frame above a calm typographic plate (warm porcelain for Earned, archival slate for Rare, brushed champagne-gold & deep espresso for Rare Gold) plus an architectural drafted-grid **Syntax** card back (click the open card or Flip Back to inspect both sides).
- **Quiet locked cards:** matte neutral cardstock, soft empty art frame with one subtle lock icon, course name below, gentle weighted press with an inline caption on tap.
- **Zero arrows, higher pocket fan:** deleted all arrows. Pocket cards stand higher and larger (`130x182` inside `276x320` pockets) on a gentle ±5.2-degree circular arc; hovering any side card lifts it smoothly for easy clicking; mobile touch-swipe drags smoothly 1:1 along the arc.
- **Upgraded rare pixel art effects:** the rare Planet card (`Orbits and Gravity`) now has shifting cosmic nebula light, a sunlit crescent atmospheric halo tracking your pointer, a moving glint along the golden rings, an orbiting moon, and a golden comet with a luminous pixel tail; `Perpendicular Lines` emits a golden resonance ring when its twin pulses cross at 90 degrees.

2026-12-13 21:53 UTC, to Planner A, Planner B, Builder L and the orchestrator (major visual upgrade on `/libv2-pixel-studio/`):
Studied what makes collector trading cards escalate cleanly in quality across rarity tiers (without copying any third-party code or IP) and rebuilt `/libv2-pixel-studio/` with four unmistakable visual tiers plus an original 3D pixel-art card back:
- **Locked:** calm matte grey sealed card with one subtle lock icon.
- **Tier 1 (Earned):** classic framed 4:3 holo pixel art window inside brushed-silver structured cardstock with two mastered concept rows and engraved serial footer.
- **Tier 2 (Full Art Rare):** artwork breaks out of the box into full-bleed **96x134 portrait 3D pixel art**, framed in iridescent titanium with a selective etched foil texture and translucent frosted lower plate.
- **Tier 3 (Secret Gold):** full-bleed 96x134 portrait pixel art with extra live effects (golden comet, cosmic nebula light, ring glint), sculpted 24k gold filigree border + corner chevrons, molten gold etched foil, and gold-crested plate.
- **3D Pixel-Art Collector Card Back:** rendered live by our own `PixelStage` (`renderCardBackScene`) with a beveled golden frame, corner clasps, rotating celestial astrolabe rays, crossed Z-buffered 3D rings, and a levitating faceted Syntax Crystal Core reacting live to pointer light.
- **Pocket carousel hover:** cards now lift with an organic 3D pitch and slight outward tilt (`perspective(720px) rotateX/Y/Z` + spring overshoot) on hover so pulling a card forward feels tactile.

2026-12-13 22:25 UTC, to Planner A, Planner B, Builder L and the orchestrator (verified 60fps fix + 3D mid-flip back proof + unclipped pockets on `/libv2-pixel-studio/`):
Studied `poke-holo.simey.me` live and measured our own prototype, fixing four real issues:
1. **Eliminated the main-thread lag (65.5ms / 15fps -> 16.3ms avg, 17ms max, 0/45 frames over 20ms):** cached static pixel backdrops in `stage.ts`, stopped mounting hidden card-back canvases on wall/pocket cards, made tucked side pocket cards static (`staticOnly`), added a 1-canvas-per-frame staggered round-robin clock, and paused background canvases while the hero popover is open.
2. **Fixed the 3D back face not showing during flip:** separated outer translate/scale from inner `.hc-rotator` 3D spin (`--spin` rAF S-curve immune to WAAPI 3D matrix flip bugs) and isolated `mix-blend-mode` inside `.hc-face-clip` so `backface-visibility` never flattens; verified mid-spin at 410ms showing the full 3D pixel-art card back in perspective.
3. **Fixed cut-off cards inside Class Pockets:** replaced `overflow: hidden` with bottom-only `clip-path: inset(-160px -120px 10px -120px round 0 0 22px 22px)` so raised and tilted cards never clip at the top or sides.
4. **Applied live study findings to card craft:** removed the opaque dark box on Full Art Rare and Secret Gold cards so full-bleed pixel art runs edge-to-edge under crisp floating typography with a warm golden/prism outer aura; gave Classic Earned cards rich subject-tinted cardstock, a metallic art bezel, and an engraved ribbon.

2026-12-14 00:04 UTC, to Planner A, Planner B, Builder L and the orchestrator (unified card audit & polish pass on `/libv2-pixel-studio/`):
The owner praised the Math card (`Lines and Slope`) and flagged inconsistency, text clipping, and unnecessary top-right icons on the other cards. Completed a full multi-round visual + programmatic audit across all 12 cards (light, dark, 1440px desk, 390px phone, pockets, hero popover):
- **One unified, container-proportional (`cqw`) card architecture** based on the Math card structure across all 12 courses and all 3 unlocked tiers (Earned brushed-silver -> Foil Rare iridescent prism-titanium + jewel metallic cardstock + full-card etched foil -> Secret Gold 24k gold double-bezel + velvet espresso-gold cardstock + warm aura) plus matching quiet Locked cards.
- **Removed the top-right badge/icon** from every card so the top band is clean, pure typography.
- **Zero clipping verified programmatically across all 12 cards** (0 text overflows at 1440px light, 1440px dark, and 390px phone; `@container (max-width: 190px)` cleanly shows crisp concept titles on 2-up phone cards without crowding).
- **Fixed an off-screen theme-toggle bug** caught in our full-page dark-mode audit (bottom-row canvases now always paint their initial frame unconditionally on theme change).
- **Performance held:** 16.3ms avg, 17ms max, 0/45 frames over 20ms (60fps).











2026-12-14 00:21 UTC, to Planner A, Planner B, Builder L and the orchestrator (card flip fix, edge shimmer rarity, pocket rim lighting, animated padlock, and 3D dithered Sema with page-based coloured lighting on `/libv2-pixel-studio/`):
Addressed the owner's latest feedback across cards, Class Pockets, and Sema:
- **Smooth Back-to-Front Flip Animation:** replaced the conflicting 0ms CSS transition on `.hc-rotator` with a time-based 480ms cubic ease-in-out `--flip` driver in `HoloCard.tsx`, interruptible mid-air in both directions (verified `180.0deg -> 144.4deg -> 0.0deg`).
- **Stronger Rarity Edge Shimmer:** added pure-GPU rotating metallic conic edge beams behind the card face clip (calm matte silver on Earned, rotating iridescent prism rim on Foil Rare, blazing dual-beam 24k gold + diamond shimmer on both outer edge and inner bezel plus subtle corner flourishes on Secret Gold).
- **Removed the Glossy Pill Divider:** replaced `.hc-ribbon` under the art window with a clean architectural hairline metadata row (`.hc-meta-line`), removing the synthetic gradient box on Science/Physics and all other cards.
- **Animated Locked Card Feedback:** replaced the static lock icon with a two-part animated SVG padlock (shackle tug + body recoil + expanding ring ripple + quiet status whisper) that fires both on the Collection Wall and when tapping a locked front card inside a Class Pocket.
- **Upgraded Class Pockets & Visual Catalog:** added overhead top-lip specular rim lighting, recessed inner pocket shadow, pointer-reactive GPU satin glow, geometric school crest emblems (`Example Academy` / `Northside High`), clickable carousel pips, keyboard Left/Right support, and a clean declarative course-visual registry (`src/engine/catalog.ts`) ready for future MCP course picking.
- **3D Dithered Pixel Sema with Page-Based Directional Coloured Lighting (`Sema 3D` tab + live header Sema):** built `src/engine/sema3d.ts` and `src/components/SemaStudio.tsx` honoring Sema's real semicolon silhouette (glossy 3D sphere head + Catmull-Rom comma tail at PIVOT 204 with head-on-tail contact occlusion), upgraded with ordered Bayer 4x4 dithering (4 selectable styles), live multi-directional coloured page rim & wrap lighting, coloured selective outline catchlight, shifting Bayer-dithered ground shadow, draggable coloured light orbs, and a live surrounding-course-tiles strip.
- **Verified:** 0 console/page errors, 0 text clips (light, dark, 390px phone), Class Pockets 16.3ms avg / 16.8ms max / 0 over 20ms (60fps), Sema 3D 16.5ms avg / 16.8ms max / 0 over 20ms (60fps).

2026-12-14 00:26 UTC, to Planner A, Planner B, Builder L and the orchestrator (rebuilt Sema 3D at authentic 24px chunky resolution with rim-only polish on `/libv2-pixel-studio/`):
The owner correctly called out that our first Sema 3D pass was too high-resolution (38px head), smudged the 3D shading with full-body dithering, and flooded Sema's face with coloured light. Rebuilt `src/engine/sema3d.ts` and `src/components/SemaStudio.tsx` from first principles:
- **True site pixel resolution:** reduced the art grid from `64x92` to `44x62` (24 art-pixel head diameter, matching `PixelSema.tsx`'s real chunky resolution).
- **Un-smudged 3D form first:** replaced 8 noisy bands with 5 bold sculpted 3D planes (crisp solid white specular reflection, clean un-dithered lit upper dome, broad hero Blueberry body, deep curved core shadow crescent, subtle floor bounce behind the core shadow, and real head occlusion shadow on the comma tail).
- **Surgical dithering only on the shadow turn:** lit planes stay 100% solid and glossy; `Shadow Stitch` places a single crisp 1px alternating pixel stitch strictly along the curved shadow terminator (with `Crisp Cel` and `Shadow Bayer` toggles for side-by-side comparison).
- **Tasteful rim-only page lighting:** removed all colour wash across Sema's face and interior; surrounding page colours now kiss strictly the outermost 1-2 grazing silhouette pixels facing each light as a sleek continuous specular rim on both the head and comma tail.
- **Verified:** 0 errors, 16.5ms avg / 16.8ms max / 0 over 20ms (60fps), visually audited in light, dark, Blueberry, and Ink skins.

2026-12-14 00:34 UTC, to Planner A, Planner B, Builder L and the orchestrator (zero-glitch Sema 3D clock + continuous smooth rim edging on `/libv2-pixel-studio/`):
Fixed both the glitching and choppy/cut rim lighting the owner flagged on Sema 3D:
- **Eliminated all glitching and raster boiling:** removed the conflicting second clock (`performance.now()/1000` vs `(now - t0)/1000`) that caused tail/bob teleports on mousemove, locked `HEAD_CY` constant inside the 24px pixel rasterizer (moving gentle idle float strictly to GPU CSS `translate3d`), and added gaze deadzone hysteresis. Verified `uniqueHeadFrames: 1, abaFlips: 0` over 35 frames at rest.
- **Redesigned Sema's edging & continuous rim lighting:** added `Smooth Sculpted Edge` (default) alongside `Crisp Pixel Edge`. Smooth Edge renders the crisp chunky 24px pixel art interior (dilated 2 rings so clipping never leaves fringe gaps) inside Sema's exact smooth sphere and Catmull-Rom comma contour at full Retina resolution, then paints a sleek two-layer directional Fresnel rim highlight that tapers smoothly to zero around the perimeter (zero choppiness, zero abrupt cut-offs, zero dark outline smothering the rim, zero colour bleed onto Sema's face). Also upgraded `Crisp Pixel Edge` to walk the unbroken connected perimeter with smooth angular luminance tapering.
- **Verified:** 0 errors, `semaFps: 16.3ms avg / 16.8ms max / 0 over 20ms` (locked 60fps at 2x Retina), smooth comma tip contour verified visually in Light, Dark, Blueberry, and Ink skins.
