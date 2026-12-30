# The benchmark Java course

A beginner Java course written by hand, page for page against the W3Schools Java tutorial, so Syntax has something good to measure its own courses against. `COMPARISON.md` sets each lesson beside the W3Schools pages it covers and says what it does better, what W3Schools still does better, and what this means for Syntax's writing guidance.

- `java-benchmark.syntax`: the course. Every lesson is open (`freeOrder`), so any lesson can be opened to compare.
- `tools/java_course.py`: the course, written as Python, which builds the file: `python3 -I tools/java_course.py java-benchmark.syntax`.
- `tools/check_java.py`: compiles and runs every program, solution and starter with the local JDK, and checks each error the pages show.
- `tools/worked.ts`: writes each workspace's proof stamp after the check passes: `cd tools && node --experimental-strip-types worked.ts ../java-benchmark.syntax "OpenJDK 21 (javac), checked outside Syntax"`. Once the repo's packages are installed, `syntax-course work` should replace this step.

To play it, open the PR 741 preview, then Menu, Add a Course, From a Link, with the raw link to `java-benchmark.syntax` on the `authoring-rebuild` branch.
