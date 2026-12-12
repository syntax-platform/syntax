# One lesson in every host

The first test is simple. Start a lesson in a terminal, type half an
answer, close it, and open the same save in a drawing of the lesson.
The cursor should be in the same place. A teacher should be able to
move that page without changing the result.

## Follow a file before the change

Take sample-sorting-and-order.syntax. The file names pages by id.
The course checker looks each kind up, checks its input and reports a
path. Import upgrades old files. The site keeps the document on the
device and builds a course for the Library and path from it.
CourseRemakePage records an open and sends the lesson id to the player.
LessonLoop describes the pages again, asks pages.tsx to draw the one
at the cursor, and sends the result of Check to reduce.ts. Continue
on the last page marks a finish. Closing and reopening reads a different
record to find the page. Here is where those steps can disagree.

* doc.ts and courses/types.ts describe the same page. fromDoc.ts
  copies its fields, so a new field can disappear on the way to a view.
* kinds.ts knows the schema. The site selects the registry in kinds.ts
  (that line is already shared), then repeats input types and readers in
  the drawings. A parsed default can be missing from the raw file.
* pages.tsx has a drawing list, a DRAWN list, a JUDGES list and an
  exception for a plot with no goal. The package already knows how to
  mark most of those answers. The site works out hints and retries again.
* A graph id selects one of eight scenes. The same names turn up in
  the author message reader, lesson fallback and scene drawing.
  An author cannot move a point in one of these files.
* PageAnswer reserves a field per kind. Changing a mod changes core.
  It also stores an evaluation beside the loop phase, and readiness
  beside the current work. An effect copies readiness back to the loop.
* Parts have a second list of names and tasks, a map of views and a
  second player. That player has its own standing, tries and note.
  A driver asks it to check, reads the result back and translates it.
  The saved answer can say correct without the keys or tiles that earned it.
* The loop keeps state and answers both in React and in refs. A check
  saves twice, once before the answer catches up. Leaving the page
  saves again without the fingerprints. A timestamp comparison guesses
  whether a save was kept. A repeat can inherit a locked answer.
* persist.ts parses the same map twice. deviceStore tracks opens and
  finishes separately, the timeline records finish dates, and sync
  merges summaries. The package progress store knows nothing about
  the current work. Opening a course, finishing a lesson and saving
  a draft have different callers. A replay must never erase a finish.
* The CLI checks and edits the file but cannot exercise any of this.

## What to keep

The product study shows a useful split across many different controls.
The component knows when work is ready and what the learner got wrong.
The player decides what a miss means. A graph can just be a figure.
A machine can do the same work without clicking. We can use plain
function calls here. Running a second program and passing messages
to it would make a half typed answer harder to save.

The original gave one button four useful situations. Wait for work,
check it, try again, or move on. Keep three attempts, free mistakes in
typing, hints on individual choices and an exact return. Keep the
new player's practice at the end. Leave the original's page record
with a field for every possible activity behind.

[H5P semantics](https://h5p.org/semantics) lets an editor and a validator
use the same field definitions. Do that with the Zod schemas already
in use. A second file describing the fields would drift. A form alone
cannot say which pairs stay linked after a mistake.

## The choice

Keep the small page people already write. Its kind and input are the
one main thing to read, explore or answer. An optional ordered list
before it holds text, pictures and plots without goals. There is no
nesting and no second Check. Use **bold**, $x^2$, backticks and
[[slope|rise divided by run]] in text. Keep stable ids and older
files. Upgrade old graph references at the edge. Keep the original
scene available as a figure where a formula would lose its behaviour.

Register one declaration and one drawing. A declaration without
answer rules is reading. Otherwise it describes the answer as data,
the starting value, readiness, verdict with a specific note, answer
in words, reason and retry. Reuse the existing typed maths and tile
rules. The drawing sees the parsed input, the current value and the
phase. It sends edits. It cannot award a point. A host can list the
same examples, advice and schemas before making a page.

Run a lesson in the course package. Give it pages, installed kinds,
a clock and optionally a save. Ask for the current page, work, button,
feedback, progress and time. Send one action at a time. On a bad
entry give a reason and leave the work editable. On the third miss
show the answer. Queue the page once at the back and start its next
visit clean. First try means no prior miss or reveal on any visit.
Practice lasts until a right answer. Random tests must give every
question a chance of a right answer.

Keep one snapshot per lesson, separate from the course. Validate
version, ids, position, phase and answer before use. Match unchanged
pages by id and content. Remember completed reading as well as solved
questions. Ask new or changed pages, drop deleted ones and keep the
rest, including work interrupted by a new page. Count time while
playing, excluding the gap before reopening. Read the old device
format at the boundary. Keep completion history across Start Over.
The site supplies device storage and sync. The terminal can use a
file. Neither decides how a try is counted.

## Failure tests and delivery

A broken save starts safely. A missing drawing skips a page with a
notice. A bad answer names its page and a next step. Check every kind
three ways, play all supplied courses, change a lesson during play,
and register an outside question without editing the site. Test the
same lesson on a phone and desk in both browsers.

For this change the requested review order puts this design and the
package in the first pull request together. The site follows in a
second one. Screen changes have their own plan.
