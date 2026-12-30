# First pilot rerun

Three fresh AIs made the pilot courses on this branch, with the baseline's prompts word for word, seeing only the MCP's text replies. Results and what they mean: [../PROGRESS.md](../PROGRESS.md).

## See the new Java course

- **Read it page by page:** [ticket-prices-in-java.md](ticket-prices-in-java.md). Every page as the learner meets it, with the right answers and the replies to wrong ones.
- **Play it:** open the PR's preview app, go to **Settings → Courses → Add a Course → Add from a Link**, and paste this link:

  `https://raw.githubusercontent.com/syntax-platform/syntax/authoring-rebuild/plan/authoring/rerun-1/ticket-prices-in-java.syntax`

It was written by a strong AI author (Claude Opus), before the fixes this rerun led to. No small model could be run from the build machine.

## Files

| File | What it is |
| --- | --- |
| `new-case{A,B,C}.course.json` | The three courses as the MCP reads them back: outline and every lesson |
| `ticket-prices-in-java.syntax` | The Java course as a course file, with its chapters and level |
| `ticket-prices-in-java.md` | The Java course, page by page |
| `measures.jsonl`, `measure.mjs` | Calls, refusals and reading per run, and the script that counts them |
| `blind-review.md`, `blind-key.md` | The blind scorecard, and which label is which course |
