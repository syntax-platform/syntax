# How other products build lessons

Research for the course maker rewrite. Public sources only: product docs, help centres, public blogs and repos. Each product lists its sources. Where a detail comes from general public use of the product rather than a page, it says so.

A course here is a list of lessons; a lesson is a sequence of phone-sized pages of kinds such as text, choose one, graph, keypad and build from tiles (see `plan/design/lesson-player.md`).

## 1. The products

### Articulate Rise 360

- Layout: course outline first (a list of lessons with drag handles), then a lesson opens as one long vertical column of blocks. No separate inspector; each block has a hover toolbar (Edit, Format, Settings, duplicate, delete). Edit opens a side drawer for the block's fields.
- Selecting and editing: text is edited inline in place; structured blocks (knowledge check, tabs, process) open the side drawer. A "+" between blocks opens a block library grouped by kind, with saved templates.
- Questions: knowledge check blocks (multiple choice, multiple response, fill in the blank, matching). The drawer lists choices with a radio or checkbox to mark correct, one feedback text for correct and one for incorrect, or feedback per choice. Feedback always shows after submit. Formatting toolbar appears when feedback text is selected.
- Preview: a Preview button opens the learner view with a desktop, tablet and phone switch. Publishing exports SCORM, xAPI, web or Review 360.
- People: Review 360 gives a link where reviewers leave comments pinned to a block; collaborators can co-edit a course in Teams. AI Assistant drafts blocks and questions from a prompt inside the same drawer.
- Sources: https://community.articulate.com/discussions/rise-360/knowledge-check-in-rise , https://community.articulate.com/discussions/rise-360/how-can-we-edit-quiz-feedback-labels , https://community.articulate.com/discussions/rise/new-rise-feature-knowledge-check-block , https://articulate.com/360/rise

### Articulate Storyline

- Layout: PowerPoint-like. Story View shows scenes and slides as a map of thumbnails with arrows; Slide View has a slide list on the left, the stage in the middle, and on the right a Triggers panel and a States panel. A timeline sits under the stage.
- Questions: question slides use a Form View (a table of choices with correct marks, feedback per choice, points, attempts) and a Slide View to style the same slide. Feedback layers (correct, incorrect, try again) are separate small slides.
- Preview: Preview the slide, scene or whole project in a player window. Publishing to Review 360, web, LMS.
- Lesson: the Form View, a plain form for the question's meaning beside a free stage for its look, is the clearest split in the category. Triggers are powerful but are the main thing authors find hard.
- Sources: https://articulate.com/360/storyline , https://community.articulate.com/series/getting-started-with-storyline-360

### Genially

- Layout: slide strip on the left, free canvas in the middle, top toolbar of inserts (text, image, interactive element, question). Interactivity is a small panel when an element is selected: "on click show window / go to page".
- Questions: quiz pages from templates; choices with correct marks, a score, and gamified templates (escape rooms). Feedback is designed as separate pages.
- Preview and publishing: Preview button, then a share dialog with link, embed and teams. Real-time co-editing in team plans; an AI generator drafts a whole creation from a topic.
- Sources: https://genially.com/features/ , https://help.genially.com

### H5P

- Layout: a single long form per content type, generated from the type's semantics (a JSON schema). No canvas for most types. Question Set has a list of questions on top, each opening a nested form, and a "Textual" tab to type many questions at once.
- Questions: each choice has text, a correct box, and "tips and feedback" (a hint before answering, feedback when chosen, feedback when not chosen). Overall feedback is a list of score ranges with a message each. Behaviour settings: enable retry, show solution, randomise order, require an answer.
- Preview: the editor's form and the rendered result are separate; save then view.
- Lesson: the editor is generated from the type's schema, so every new type gets an editor for free. That is exactly the shape Syntax extensions need. The cost is a form that feels like admin, not like making.
- Sources: https://h5p.org/question-set , https://h5p.org/tutorial-question-set , https://educationexpress.uts.edu.au/collections/creating-interactivity-with-h5p/resources/use-h5p-for-feedback/ , https://blogs.ubc.ca/h5pflo/question-set/ , https://h5p.org/semantics

### Khan Academy (Perseus)

- Layout: a question editor beside a live rendered preview. The question is Markdown with TeX and widget placeholders like `[[☃ radio 1]]`; each placeholder gets its own small editor panel below. Hints are a list of separate Markdown blocks, each with its own preview.
- Questions: widgets (radio, numeric input, expression, interactive graph, number line, sorter, matcher) each with their own answer settings: accepted forms, tolerance, simplification rules for expressions, correct points on a graph.
- Habits: copy and paste of widgets between questions was popular with content creators; the editor package is separate from the renderer.
- Lesson: worked hints as a list of steps, answer checking by meaning (equivalent expressions, tolerance), and a preview that is always live.
- Sources: https://github.com/Khan/perseus , https://blog.khanacademy.org/?p=381 , https://johnresig.com/blog/khan-exercise-rewrite/

### Duolingo

- Public talks describe four stages (curriculum design by people, then AI-assisted drafting, review and testing), internal tools that colour a course tree by metrics, NLP checks of vocabulary and grammar, and an Incubator that syncs content to production.
- Experts keep editorial control; the AI drafts within a fixed exercise template and the human picks and edits.
- Lesson: the AI works inside the exercise kinds, never around them, and quality tools show a whole course at once.
- Sources: https://blog.duolingo.com/how-duolingo-experts-work-with-ai , https://blog.duolingo.com/how-were-improving-duolingos-course-creation-process , https://blog.duolingo.com/large-language-model-duolingo-lessons , https://blog.duolingo.com/developing-math/ , https://increment.com/testing/launching-duolingos-arabic-language-course/

### Desmos Activity Builder (interactive maths)

- Layout: a left strip of screens, the selected screen in the middle built from stacked components (Note, Graph, Math Input, Multiple Choice, Table, Sketch, Card Sort), and a teacher preview / student preview toggle.
- Questions: each component has its own small settings (correct choices, show work). Logic is written in a small language (Computation Layer) attached to a component.
- Authors start by copying screens from existing activities or a set of starter screens. Desmos advises short text screens.
- Sources: https://blog.desmos.com/articles/activity-builder/ , https://my.amplify.com/help/en/articles/6797997-getting-started-activity-builder , https://openpress.universityofgalway.ie/techtoolsforteaching/chapter/26-using-activity-builder-by-desmos-to-engage-students-during-class/

### GeoGebra Classroom

- Activity editor is a vertical list of elements (text, applet, question) with copy-and-edit templates. Sources: https://www.geogebra.org/m/y6edyzgx , https://geogebra.org/m/rkhby6uw

### Typeform

- Layout: question list on the left, one question at a time big in the middle exactly as the respondent sees it, settings panel on the right (type, required, options), Logic in the right panel and a visual Logic Map.
- Selecting and editing: click a question in the list; type directly on the big preview. Adding is "+" with a searchable type picker.
- Lesson: the middle IS the preview. One item per screen matches Syntax pages exactly.
- Sources: https://help.typeform.com/hc/en-us/articles/360029116392-What-is-Logic- , https://www.typeform.com/developers/create/logic-jumps/ , https://community.typeform.com/typeform-updates-24/under-the-hood-a-closer-look-at-our-new-visual-logic-map-5544

### Notion

- Blocks with a "/" command menu, a six-dot drag handle on hover, and a block menu (turn into, duplicate, delete). Notion AI appears inline at the cursor and in a side chat. Comments, presence avatars, page history.
- Sources: https://www.notion.com/help/what-is-a-block , https://www.notion.so/help/comments-mentions-and-reminders

### Figma and FigJam

- Layers on the left, canvas in the middle, a context-sensitive properties panel on the right that only shows what applies to the selection. Prototype tab and Present for preview. Multiplayer cursors, comments pinned to the canvas, version history, branching. Component instances with exposed properties.
- FigJam is the lighter sibling: fewer panels, a bottom toolbar, stickies.
- Sources: https://help.figma.com/hc/en-us/articles/360039832014 , https://help.figma.com/hc/en-us/articles/5579474826519 , https://help.figma.com/hc/en-us/articles/360040328273

### Framer

- Figma-like layout plus a CMS; preview runs the real site in-editor, Publish is one button with a staging URL. AI generates and rewrites sections in place.
- Sources: https://www.framer.com/help/ , https://www.framer.com/features/

### tldraw and Excalidraw

- Minimal chrome: a floating toolbar, a style panel only when something is selected, keyboard shortcuts for every tool, instant multiplayer via a link. tldraw is an SDK with custom shapes, the model for Syntax page kinds on a board.
- Sources: https://tldraw.dev/docs/editor , https://tldraw.dev/docs/shapes , https://docs.excalidraw.com/ , https://plus.excalidraw.com/

### Canva

- Page strip at the bottom or a grid view, templates panel on the left, a contextual toolbar above the canvas. Magic Design and Magic Write for AI. Share dialog with roles (can edit, can comment, can view).
- Sources: https://www.canva.com/help/ , https://www.canva.com/designschool/

### Pitch

- Slide list on the left, slide in middle, right inspector; per-slide status (to do, in progress, done) and assignees, comments, live presence. AI generates a first draft deck.
- Sources: https://help.pitch.com/ , https://pitch.com/product

### Gamma

- Write an outline, AI generates cards; the editor is a vertical document of cards, edit inline, "/" inserts, AI edit on a selected card. Share by link, analytics.
- Sources: https://help.gamma.app/ , https://gamma.app/

## 2. Patterns that recur in the best ones

1. Three columns: an ordered list of the units (slides, screens, questions) on the left, the unit itself big in the middle, a contextual inspector on the right that shows only what the selection needs (Figma, Typeform, Pitch, Desmos).
2. The middle is the real render. Typeform and Perseus show the item exactly as the learner sees it while you edit; Rise and H5P separate them and feel slower.
3. Meaning in a form, look on a stage. Storyline's Form View and Perseus's widget panels keep answers, feedback and hints in plain fields, not hidden in triggers.
4. Feedback structure is the same everywhere: correct marks, feedback per choice, a general correct and incorrect message, ordered hints, a retry setting.
5. One add gesture: "+" between items or "/" opens a searchable picker of kinds (Notion, Rise, Typeform).
6. Every item is copyable: duplicate, copy between lessons, start from starter screens (Desmos, Perseus).
7. Preview in one keystroke from the current item, with a phone frame.
8. People are light: avatars and cursors, comments pinned to an item, a share dialog with edit, comment, view.
9. AI drafts inside the fixed kinds and the human accepts or edits (Duolingo, Gamma, Rise). It never invents a format.
10. Speed comes from: no modal dialogs, autosave, keyboard shortcuts for add, move, duplicate and preview, undo for everything, and the inspector updating as you type.
11. Editors generated from a schema (H5P) scale to new kinds; the best feel comes when that generated form sits beside a live render.

## 3. Recommended author experience for Syntax

Keep it to what a course needs. No free canvas tools, no animation timeline, no triggers.

Screen layout
- Left: the outline. Course name, then lessons, each opening to a list of its pages shown as small phone thumbnails with the kind's icon.
- Middle: the selected page at phone size, rendered by the real lesson player, editable in place (text and choices typed directly).
- Right: the page inspector for the selected page.
- Top bar: course name, save state ("Saved"), people avatars, Preview, Share.

Outline
- Drag to reorder pages and lessons. "+" between pages opens a picker of page kinds with search, plus "Duplicate" and "Paste page". Keyboard: up and down move selection, Ctrl+D duplicate, Delete removes with undo.
- Each page shows a small problem marker when it fails a check (no correct answer, empty text).

Selecting and editing a page
- Click a page in the outline or the middle. Text edits inline with maths typed as TeX and shown rendered. Everything else is in the inspector. Autosave and full undo.

Page inspector per kind (generated from each kind's declaration, so extensions get one for free)
- Text: body, an optional figure.
- Choose one: prompt, choices with a correct mark, feedback per choice, a general incorrect message, ordered hints, shuffle on or off.
- Graph: the function or points, axes and range, what the learner does (plot a point, drag a line), the accepted answer and tolerance, hints.
- Keypad: prompt, accepted answers checked by meaning (equivalent forms, tolerance, simplified or not), keys shown, hints, feedback for common wrong answers.
- Build from tiles: the target, the tiles including distractors, accepted orders, hints.
- Every question kind shares the same lower section: hints, feedback, and a "test this page" box where the author types an answer and sees what the checker says.

Preview as a learner
- P previews from the current page in the real player at phone size; Esc returns to the same page. A "whole lesson" preview plays from the start with progress.

The AI's steps
- 1. Author gives a topic or pastes notes. 2. AI proposes a lesson outline (page list with kinds), author edits. 3. AI fills pages one at a time inside the kinds' declarations, each checked by the same checker. 4. Author reviews pages marked "drafted by AI" and accepts. AI also works on a selection: "rewrite this hint", "add two wrong answers". The same steps are exposed over MCP.

Sharing and people
- Share dialog with three roles: can edit, can comment, can view. Presence avatars and the page each person is on. Comments pinned to a page. Version history per course. Publish is one button that runs all checks first and lists any problems.

Not needed: free layout, layers panel, timeline, triggers, themes per page, branching logic beyond what a lesson already does.

## 4. The editor lives inside the Syntax site (owner ruling, 2026-12-11)

The course maker is part of the learning app, not a separate app. That changes the recommendation above in these ways:
- One route family: a course page shows "Edit" to people who can edit it; editing opens the three-column layout at the lesson and page the author was on, and "Done" returns to learning at the same place.
- Preview is not a separate window: it is the site's own lesson page playing the draft, so what the author sees is exactly what learners get. A small "Draft" bar on top offers "Back to editing".
- The outline mirrors the course page the learner sees (same lesson order, same names), so authors move between the two without relearning.
- Sign-in, people, sharing and comments use the site's account, not a separate one. The site's header stays; the editor takes the space under it.
- On a phone the site stays a learning app; editing asks for a wider screen except for small fixes (typo in a page, a hint).

## Link check (2026-12-11)

Every source link above was fetched by script on 2026-12-11. Two dead links were replaced (Notion's block guide, Pitch's features page). Articulate, Canva, Gamma, Typeform's help centre and one university page answered 403 to the script: those sites refuse automated fetches, so the links are kept, and their summaries come from general knowledge as noted above.
