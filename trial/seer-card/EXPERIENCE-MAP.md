# Syntax MCP Card: Experience Map

**The one idea:** Complexity cannot be removed, only relocated to us or to the person. We carry it.
**The feel:** A small, beautiful player of the course, never a tool panel.

---

## 1. Core Principles

1. **Compact by default, zero scroll trap inline.** Inline cards default to the title row plus the horizontal page strip only (~190px tall), reporting their natural height (`size-changed`) with zero internal vertical scrollbar. The full page plays right below the strip only when the person presses a page or Follow, and closes back down cleanly.
2. **Follow starts OFF.** The card never moves by itself. A **Follow** toggle in the header starts off. While Claude writes, the arriving page shows quietly in the strip ("Writing"); pressing **Follow** opens the player and sweeps each finished page in left-to-right with the pixelize-in reveal.
3. **No edit form, no text boxes.** To change words, press the words directly on the page itself and type in place (`person_edit`). There is no prompt box inside the card (no duplicate of the chat's own reply box); for bigger changes, the person simply replies in the chat.
4. **Every version is visible.** Courses are living drafts (`v1`, `v2`, `v3`, `v4`). A compact version strip lets the person click back through every version, inspect what changed, or restore one, rather than overwriting a single square or collapsing old cards into dead grey bars.
5. **Show Preview & Publish work everywhere.** Inline, side panel, and full screen all offer **Show Preview** (play the whole course like a learner) and **Publish** (clean confirmation sheet sized to the container, never clipped in Claude's side panel).
6. **Skills are visible to the person.** The MCP's built-in skills (`make-a-course` and its guide topics) are surfaced cleanly so the person can see and inspect what craft rules their AI is using.

---

## 2. State Matrix: Every Tool Call

| Tool Call | Card State Name | Inline (Desk ~680px / Phone 390px) | Side Panel (~460px) & Full Screen (1440px) | Key Actions |
|---|---|---|---|---|
| `list_kinds` / `guide` / `read_kind` | **First Appearance & Skills** | Compact "Syntax Kit" card: interactive kind chips (Choose One, Keypad, Plot Slider, Order Tiles, Match Pairs) + visible **Skills** pill (`make-a-course · 4 topics`) that opens the readable skill sheet. | Expands into a clean 2-column Skills & Kinds reference drawer with live mini examples. | Open Skills, View Kind |
| `list_courses` | **Course Shelf** | Horizontal filmstrip of course covers (colour/pixel art, title, lesson & page count, Draft/Published pill, version `v4`). | Full grid of courses with filter chips (All, Drafts, Published). | Open Preview, Ask AI to edit |
| `read_outline` / `read_lesson` / `read_course` | **Course Map** | Compact lesson list with page kind pills and any check warnings highlighted softly. | Full Lesson Rail + active page preview. | Jump to Page, Show Preview |
| `create_course` (streaming `tool-input-partial`) | **Pages Arriving (Pixelize-In)** | Horizontal page filmstrip where new page tiles pixelize in as they stream + playable Mini Player on the current page. **Follow** starts OFF; quiet badge shows AI's current page. | Same calm pixelize-in reveal at full player scale; turning Follow ON glides smoothly to each new page as it resolves. | Follow (Off/On), Click any page tile |
| `create_course` / `edit_course` (settled `tool-result`) | **Mini Player + Versions** | Compact default (~190px): header (title, version, Show Preview, Publish) + horizontal page strip. Pressing any page opens the playable Syntax page right below (choices / slider / keypad / tiles + Check + Close); pressing words edits in place (`person_edit`). Zero text boxes in the card. | Side panel: full 1:1 playable course with working Publish sheet. Full screen (1440): collapsible Lesson Rail + centered player stage. | Press page to play/close, Click text to edit in place, Switch Version, Show Preview, Publish |
| `undo` / `redo` / `undo_run` / `read_session` | **Version Timeline** | Compact version strip highlighting the restored or active version (`v4 Undid v3`), diff chips (`+2 pages`, `~1 wording`), and one-tap inspection of any prior version. | Full version history sidebar alongside the playable stage, with `Restore this version` banner when inspecting an older version. | Inspect Version, Restore, Redo |
| `check_course` | **Course Check** | Green "Ready to Play · 0 problems" card, OR itemized issue rows naming Lesson + Page + plain-English fix. | Jumps directly to the flagged page in the player with the issue highlighted. | Ask AI to Fix, Show Preview, Publish |
| `allow_publish` (user clicks Publish) | **Asking to Publish** | Clean confirmation sheet inside the card (and swipe-down sheet on phone): course summary, check status ("All 8 pages passed"), maker name, **Allow Claude to Publish** raised ink key + Cancel. | Works identically inside Claude's narrow side panel (no clipped modal, no broken portal). | Allow Claude to Publish, Cancel |
| `publish_course` (in flight) | **Publishing** | Calm 3-step progress bar (Description & subject -> Cover -> Publishing release 1). | Same progress bar anchored cleanly in the player header/sheet. | Wait (Cancel not destructive) |
| `publish_course` (done) | **Published** | Crisp green confirmation card: `Release 1 · v4`, live URL, **Open in Syntax** raised key, and quiet **Take Back** button. | Same header badge (`Published · Release 1`) + Open in Syntax + Take Back. | Open in Syntax, Take Back |
| Any tool refusal / `stale_version` | **Error State** | Calm amber/red notice strip inside the card: plain-English reason, reassurance ("Your draft v3 is safe"), and one clear recovery button (`Ask Claude to fix` / `Reload latest`). | Same notice strip without losing the player stage below. | Ask AI to Fix, Reload Latest |
| Session closed / offline / revoked | **Disconnected State** | Muted status dot, plain explanation ("Claude disconnected from Syntax" or "Offline — draft saved here"), cached mini player stays readable/playable, **Reconnect in Syntax** key. | Same calm offline banner; local preview still works. | Reconnect, Retry |

---

## 3. Host Modes & Responsive Geometry

| Host Mode | Viewport | Layout Rules |
|---|---|---|
| **Inline (Desk)** | ~680px wide, natural height (~390-460px) | Rounded 20px card, 2px `--sx-border` outline, zero internal vertical scroll. Horizontal filmstrip for pages/versions. 1-line AI bar at foot. |
| **Inline (Phone)** | 390px wide, natural height (~420-480px) | Compact 2-row header (title + version; Show Preview + Publish keys), swipeable horizontal page strip, full-width raised `.sx-key` button. |
| **Side Panel (Claude Desk)** | 420-560px wide, full height (`100dvh`) | `border-radius: 0`, single-column playable course with sticky compact top bar (`Back`, `Follow`, `Preview/Play`, `Publish`). Publish and Skills sheets slide up cleanly inside the panel bounds. |
| **Full Screen (Desk)** | 1440x900 | Calm 260px collapsible left **Lesson Rail** (lessons, pages, version selector, skills button) + generous centered **640px player stage** with Syntax `.sx-key-pieces` progress bar and raised keys. Zero zoom/pan/hand toolbars. |
| **Full Screen (Phone)** | 390x844 | Full-bleed 1:1 Syntax player, compact top bar, bottom `104px` safe-area padding to clear the phone chat Reply bar. All sheets (Publish, Versions, Skills) use swipe-down sheet geometry with grabber handle. |

---

## 4. Motion & Pixelize-In Specification

- **Compositor-only (N41):** Animate only `transform` and `opacity` (plus lightweight offscreen pixel canvas for the arrival dissolve). Zero layout reads in scroll/animation loops. Zero backdrop blur over scrolling content.
- **Pixelize-In Arrival (650ms total):**
  1. When a page starts streaming (`tool-input-partial`), its tile and stage show a crisp stepped pixel mosaic (8px blocks in soft Syntax cobalt/neutral tints, `image-rendering: pixelated`) — unmistakably Syntax.
  2. As the page completes (`tool-input` / `tool-result`), the pixel grid steps sharply (`8px -> 4px -> 2px -> clear`) over 480ms while the real typography and raised keys fade in (`opacity: 0 -> 1`, `translateY(4px -> 0)`).
  3. Under `prefers-reduced-motion: reduce`, the pixel step animation is skipped and replaced by a gentle 140ms opacity crossfade.
- **Follow Transitions:**
  - Follow OFF (default): zero automatic movement. The AI badge pulses gently once when a new page finishes.
  - Follow ON: smoothly crossfades the active page (220ms `cubic-bezier(0.2, 0.8, 0.2, 1)`) and plays the pixelize-in reveal on the incoming page. Never scrolls the parent chat.
