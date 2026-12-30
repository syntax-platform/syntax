# The benchmark Java course

A beginner Java course written by hand, page for page against the W3Schools Java tutorial, so Syntax has something good to measure its own courses against. `COMPARISON.md` sets each lesson beside the W3Schools pages it covers and says what it does better, what W3Schools still does better, and what this means for Syntax's writing guidance.

For the current authoring work, freeCodeCamp is the course-structure reference: its curriculum data and contributor guidance show how concept, guided work, independent work and review serve different learner jobs. It does not contain a comparable Java course, so this handwritten benchmark remains Syntax's Java quality bar; it is not presented as a freeCodeCamp course. See the [learner-view audit](learner-audit.md) and the [full source study](../research/17-freecodecamp-and-railway.md). W3Schools notes below are historical research, not a source corpus to import into the browser MCP.

- `java-benchmark.syntax`: the course. Every lesson is open (`"order": "open"`), so any lesson can be opened to compare.
- `tools/java_course.py`: the course, written as Python, which builds the file: `python3 -I tools/java_course.py java-benchmark.syntax`.
- `tools/check_java.py`: compiles and runs every program, solution and starter with the local JDK, and checks each error the pages show.
- `syntax-course work java-benchmark.syntax` (from the repo root: `node packages/course/dist/cli.js work plan/authoring/benchmark/java-benchmark.syntax`): runs every solution in Syntax's own Java, the one the app uses, and writes each proof stamp. Then `node packages/course/dist/cli.js check plan/authoring/benchmark/java-benchmark.syntax` must say "no problems".
- `tools/worked.ts`: the older stamp, from before the repo's packages were installed. Not needed now.

Build order: `java_course.py`, then `work`, then `check`, then `check_java.py`.

To play it, open the PR 741 preview, then Menu, Add a Course, From a Link, with the raw link to `java-benchmark.syntax` on the `authoring-rebuild` branch.
