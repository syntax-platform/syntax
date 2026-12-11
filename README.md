# Syntax Course

The course core for [Syntax](https://github.com/syntax-platform/syntax): one shared understanding of what a course is. Syntax, Syntax Canvas, this CLI and the coming Syntax MCP all read and change courses through it, so a course looks and behaves the same everywhere.

It is four small pieces:

| Piece | What it is |
|---|---|
| **The document** (`Course`) | Plain JSON: a course has lessons, a lesson has pages, a page is one component of a declared kind with its own input. Every part has a stable id. Levels are the lessons in groups of `levelSize` (4). |
| **The checker** (`checkCourse`) | Returns every problem at once, each with where it is and what to write instead. |
| **The edits** (`applyOp`, `listOps`) | Every change is a named operation (`lesson.add`, `lesson.move`, `page.set`, ...). Each checks its arguments, returns the call that undoes it, and is refused if it would add a problem. `listOps()` is the MCP's tool list. |
| **The store and views** (`CourseStore`, `ViewRegistry`) | One storage interface for every host, progress kept apart from the course, and a registry of views (course path, lesson player, outline) and page renderers. |

Page kinds are declared once (`KindRegistry`): input schema, one example, advice to the author. The JSON Schema (`courseJsonSchema`) and the reference (`kindReference`) come from those declarations. Courses and extensions are separate systems: a mod adds a kind by declaring it and registering its renderer.

## The CLI

```sh
npx syntax-course new slope "Slope of a Line" > slope.json
npx syntax-course check slope.json
npx syntax-course apply slope.json edits.json   # a JSON list of {"op", "args"}
npx syntax-course ops | schema | kinds
```

`check` and `apply` also open Syntax's first export format, and say what they upgraded.

## Working on it

```sh
npm install
npm run check   # types and tests
```

Plan and reasons: `plan/design/course-core-and-canvas.md` and decisions N56 and N57 in the Syntax repository. This repository replaces `syntax-sdks`.

## Licence

Not chosen yet. The Syntax owner picks one licence for the public repositories.
