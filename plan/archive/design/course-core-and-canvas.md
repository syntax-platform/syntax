# The course core, and Syntax Canvas beside Syntax

Written 2026-12-11 from the owner's message of that morning (DECISIONS N56). It replaces nothing in VISION.md. It sets the order of the next stretch of work and the shape of the parts that connect Syntax and Syntax Canvas.

## What the owner said, in short

1. Inside a course, `next` is worse than the original. The original's course page (a path of lessons in levels, a course card, a Start card) and its lesson screen were designed with the owner and approved. They come back, as code taken from the original, driven by course data.
2. A course is made only through a schema and the tools strong authors make. With the schema, its advice and a CLI, a weak model (a teacher's AI) makes a good course in one go.
3. Syntax Canvas, the course maker built on Doop, is part of Syntax for the person using it: the same sign-in, the same profile menu, opened over Syntax in the same window with "Loading Syntax Canvas", and a back arrow that returns smoothly. It is built and shipped on its own.
4. The most important system is one shared understanding of what a course is, used by both.
5. `syntax-sdks` is retired into a new, stricter repository without losing its work.
6. Mods are separate from courses. A strong author writes a mod that adds a capability (for example a reference sheet) and its schema; a weak model then uses that schema.
7. The site has many bugs: signed-out Profile, rings cut off on phones, the tab bar, icons.

## The parts

### 1. The course core (`syntax-course`, a new repository)

One package that both Syntax and Canvas import, so a course looks and behaves the same wherever it is shown.

- **The schema.** A course document is plain data: course, levels, lessons, pages, and on each page one component with its own declared fields. Each component kind is declared once (zod), and its JSON Schema, its reference page and its advice to an author are produced from that one declaration (N35, item 7). Answers are worked out from givens wherever possible, never typed (the kit trial, `course-cli-plan.md`).
- **The checker.** Reads a document and returns every problem at once, each one saying what to write instead. It is the same code in the site, in Canvas and in the CLI.
- **The renderers.** The course path (the original's, see slice 1) and the lesson player with its components. Syntax and Canvas both render a course with these, so Canvas's preview is the real thing.
- **The CLI.** `syntax course new | check | preview | pack`. Later the same commands are what the MCP server offers (milestone 13).
- **Licence.** Permissive, so the AGPL Canvas and Syntax can both use it. The owner chooses the exact one (ROADMAP, "For the owner").
- **`syntax-sdks`.** Archived with a README pointing at `syntax-course`. Whatever still earns its place (the draw and maths pieces) moves across with its history noted; the loose v3 authoring layer does not.

### 1a. The primitives under it (owner, 2026-12-11, later the same day)

Courses and extensions are two separate systems. The course core does not import the extension runtime; it only reads the schemas that installed mods declare. The core is a small set of primitives that Syntax, Canvas, the CLI and later the MCP all use the same way, so nothing has to be rebuilt when the MCP comes.

- **The document.** `CourseDoc` (course, levels, lessons, pages, components), plain JSON, versioned, with a stable id on every part so an edit or a progress mark can point at it.
- **The store.** One interface, `CourseStore`: `list`, `get`, `save`, `remove`, `subscribe`. Syntax backs it with local storage and cloud sync; Canvas with its server; the CLI with files; tests with memory. Progress is a second store of the same shape, keyed by those ids, so it never lives inside the course.
- **The edits.** Every change is a named, typed operation (`course.create`, `level.add`, `lesson.add`, `lesson.move`, `lesson.rename`, `page.add`, `component.set`, and so on), checked before it is applied, logged, and undoable. Canvas's editor, the CLI and the MCP all call the same operations, so the MCP's tools are this list and nothing else. A weak model cannot write a broken course because every step is checked.
- **The views.** Rendering is a registry, not one page. A view takes a `CourseDoc` plus progress and returns UI: the path (slice 1), the lesson player, and for managing courses an outline, a table and a card. Each page component kind registers its renderer once, beside its schema; a mod adds a kind by registering both. Syntax, Canvas's preview and a future MCP preview all render through the registry.
- **Slice 1 already follows this.** `LevelPath` takes plain lessons, a state function and two callbacks, and knows nothing about where the course came from. Slice 3 moves it into the core unchanged.

### 2. Syntax Canvas (`syntax-canvas`, a new repository)

The Doop fork now on branch `cursor/syntax-canvas-ffa8` on the owner's laptop.

- **Why its own repository.** Doop is AGPL-3.0 and is a full server (Express, Postgres, realtime). Its code cannot be merged into Syntax's repository without putting Syntax under the AGPL, and a static site cannot host it anyway. It stays a separate program that Syntax opens, which is also what the owner asked for: "not in the normal compilation process".
- **Keeps:** the Doop credit and licence, upstream history for later merges.
- **Changes, in order:** sign-in moves to the same Clerk application; the profile menu becomes Syntax's (with Canvas settings under "Your Account"); the agents feature is removed; motion and settings are redone to Syntax's standard; a course opens in the Doop menu as a Syntax course, page by page, rendered by the course core, not by Doop's HTML frames.

### 3. The connection layer

How the person moves between the two, and why it feels like one site.

- **One sign-in.** Both use the same Clerk application. In production both live under one domain (for example the site and `canvas.` beside it), so Clerk's session covers both; the Canvas server verifies Clerk's token and maps the Clerk user to its own user row. In development both run on localhost, where Clerk's development instance already shares the session.
- **One window.** "Make a course" (Library, the profile menu, the AI button) opens a full-window layer over Syntax: "Loading Syntax Canvas" with Sema, then Canvas inside it. Syntax stays alive underneath, so the back arrow at the top (the back arrow kept in code since #202) closes the layer with one smooth move and the person is exactly where they were. A direct link to Canvas still works on its own.
- **One message channel.** The layer and Canvas talk through `postMessage` with a small, typed, versioned set of messages: `canvas.ready`, `canvas.back`, `course.saved` (with the course document), `theme.changed`. Each message is checked; anything else is logged and ignored.
- **One course.** A course saved in Canvas is a course document the core checks. Syntax adds it to the Library through the same path as any other course, and shows it with the same renderers.

### 4. Extensions, remade

A blank page, written after slice 3 so it builds on the real core. The line the owner drew: a **mod** is code by a strong author, installed into Syntax, that adds a capability and declares its schema; a **course** is data that a weak model writes against the declared schemas. The checker knows every installed mod's declarations. Core Syntax keeps working whatever a mod does (VISION, item 5). `plan/design/extension-system.md` is rewritten to this.

## The order

Each slice ends in something the owner opens.

1. **The course page is the original's path.** Port `DivergingLevelPath` and the course card from the original's course stage, under Syntax's names, onto `next`'s course data (lessons grouped into levels). Keep `next`'s routes, progress and Library. Fix the border that flashes on every click.
2. **The lesson screen is the original's.** The same, for the screen inside a lesson, around the graph and players already on `next`.
3. **The course core.** Create `syntax-course` with the primitives of part 1a: the document, the store interface, the checked operations and the view registry, with the schema for the kinds already built, the checker and the path view. Syntax reads and changes its courses only through it. Archive `syntax-sdks`.
4. **`syntax-canvas`.** Push the fork (licence and credit kept), commit the work in progress, then Clerk and the shared profile menu.
5. **The connection layer.** The Canvas layer in Syntax, the messages, "Make a course" in the Library and the AI button (three AIs and a plus) in the frame.
6. **Canvas's UI.** Remove agents; settings; motion; a course opens page by page in the Doop menu.
7. **The tab bar.** One control that measures its room; when the tabs do not fit, acrylic arrows move between them.
8. **Site bugs.** Signed-out Profile, the rings on phones, planet dragging, icons, and the bugs list.
9. **Extensions, remade** (part 4), then the MCP that shows a course being made inside Canvas.

## What this rests on, and what is not settled

- The path and course card are the original's own code, written for Syntax with the owner. The original's course content (the MPM2D unit, its text and pictures) does not come back with them (AGENTS.md, way 3).
- Whether production gets a domain of its own is the owner's (ROADMAP, "For the owner"). Until then the layer is proved on the preview machine and on localhost.
- The schema research the owner paid for is not yet in this repository or the planning folder. Slice 3 starts by bringing its final format in; where it and this note disagree, the research wins.
