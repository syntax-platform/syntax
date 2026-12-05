# State

Last updated 2026-12-05, about 03:55 Eastern.

## Where we are

Milestone M1, Understand. Research is running. No design or product code exists yet, by intent (see DECISIONS N3).

## Running now

At most three agents run at once (DECISIONS N6). The working queue, with which agents are running, done and next, is kept in the planning folder beside the repository, because it changes every few minutes:

- `../syntax-next-planning/scratch/orchestrator/QUEUE.md`: the order, and the status of each question.
- `../syntax-next-planning/scratch/orchestrator/threads.json`: the thread of each research agent, so it can be resumed.
- `../syntax-next-planning/scratch/<id>/`: each agent's own notes.
- `../syntax-next-planning/research/` and `private/`: finished reports.

Done so far: the study of the original lesson system (2026-12-05). Its main findings: the lesson experience is the asset and should be kept exactly; the code is three separate lesson systems, not an engine; "Why?" shows filler in place of the authored explanations; no graded page lets the learner answer by acting on the figure; there are no tests. A provenance audit of the original was added to the queue after this report.

The register of the owner's requirements is also done (2026-12-05): 199 requirements, 23 conflicts, 37 asks never delivered. What it changed: the rebuild is a remake under one fixed rule, that nothing the owner tuned may get worse (N13); the original needs a keep, remake, drop list before design, because it already contains an earlier plugin layer the owner attacked (N14); and several working assumptions were AI wording, now open for design (N15).

## The reference study

A private comparative study of how one leading learning product builds its lessons runs alongside, in its own private repository (DECISIONS N11). It has seven stages: inventory, the runtime, lesson format and storyboards, building blocks, the player and screens, authoring, and a synthesis. Only its written findings inform Syntax's design.

## The research questions

Forty-one questions in seven groups. Each gets one report, and a second agent then checks it.

- **A. The original app:** the whole app mapped; the lesson system; graphs and math; drawing and video walkthroughs; its screens compared with the owner's private reference; a quality audit; a provenance audit of every asset and piece of content.
- **B. What went wrong before:** the register of everything the owner asked for; the first three attempts; the fourth attempt; how the work was run.
- **C. How others build extension systems:** Obsidian; VS Code; Minecraft mod loaders; other game mod systems; web apps with plugins; loading outside code in a browser; hooks and patching; keeping the core alive when an extension breaks; staying compatible across versions; sharing and installing.
- **D. Authoring:** what makes the best developer tools easy; designing for AI authors; today's AI building tools.
- **E. Lessons:** open systems for interactive content; the anatomy of lessons in the private reference; libraries for interactivity; learning science; testing lesson content automatically.
- **F. Foundations:** app framework; UI foundation; data, sync and accounts; repository, tooling and release; messages and logs; speed, offline use, phones and accessibility.
- **G. Product:** the best learning products; how products present extensions to ordinary people; what makes UI excellent; what exists today in the repositories and live sites; names and licences.

## Next

1. Keep the queue moving, three at a time, until every report exists. The slots stay full: the limit is on how many run together, not on how much is done.
2. Have a second agent check each report's key claims, then read both.
3. Write the keep, remake, drop list for the original (N14).
4. Write `plan/research/SYNTHESIS.md` and close M1.
5. Start M2 with the experience, not the system. From here every important decision follows [PROCESS.md](PROCESS.md): many plans, a council of critics, attack until nothing serious is found, then proof.
6. When the core queue is waiting, use the spare slot on the repository's public face (milestone R).

## Waiting on the owner

Nothing blocks work. Two open matters are the owner's:

- Which of Sema's three colours becomes the real one.
- What to do about material from another product that is already in the public repository (see "For the owner" in ROADMAP.md).

## Review of pull requests

Every pull request into `next` is reviewed before it is merged, against `REVIEW.md` (DECISIONS N19). The service that does this automatically is being added in two pull requests: first its blueprint (`plan/blueprints/review-service.md`), then the code. Until the code is merged, each review is started by hand on the review machine.

## What happened so far in this restart

- 2026-12-04: the owner ended the earlier attempts and asked for a rebuild from the original. `next` was created, the fourth attempt was removed, and research began.
- 2026-12-04, evening: about forty agents were started at once. The server restarted twice and every agent stopped. The count was cut to seven, then usage limits stopped those too.
- 2026-12-05: the owner set the count at three. Research restarted from the agents' saved notes.
- 2026-12-05: the vision, the rule that every line is planned and reviewed, and the instruction file for agents were written. That pull request was reviewed several times by the new reviewer, each review started by hand. The review service was taken out to be redone with a blueprint.
