# A Reference an AI Can Write From, and a Whole-Course Check

Follow [step 10](../design/create-build-order.md) and [mcp-data-layer PR 7](../design/mcp-data-layer.md).

- Since N116 (`data-second-pass.md`), `GET /api/reference` answers each kind and edit in a line, and `GET /api/reference/:kind` one kind whole; the course schema and guide left it. What follows is the first version.
- `GET /api/reference` keeps `ops` and `kinds`. Each kind gains its usual `task` and, for a question, its `answer` shape. The reply gains `courseSchema` (from `courseJsonSchema`), `guide` (from `kindReference`) and `version`, a 12-character hash of the rest, so a client can keep a copy and notice a change.
- `POST /api/check-course` with `{ course }` upgrades the course, works out its keypad and tiles answers, and checks it, exactly as a save would, and writes nothing. It returns `{ ok, problems, warnings, notes }`.
- `POST /api/check-page` now works out keypad and tiles answers first, the same way, so a kind's own example passes.
- Test: every installed kind is in the reference with a task; question kinds carry an answer shape; the version is stable; every kind's example passes the page check; the physics sample passes the course check with no problems; an empty lesson is refused with its code; nothing is saved.
