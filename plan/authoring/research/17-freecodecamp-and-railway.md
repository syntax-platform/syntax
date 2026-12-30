# What freeCodeCamp and Railway teach Syntax

Read 30 December 2026. This note records decisions we can test in Syntax, not material to copy.

## freeCodeCamp: separate the learner's jobs

The complete `freeCodeCamp/freeCodeCamp` repository was checked out locally at `08edc915`. Its current curriculum structure is declared in data instead of being inferred from folder names:

```text
curriculum order
  superblock
    chapter
      module
        block (a type of learning work)
          ordered challenge pages
```

The contribution docs give different work different purposes. One current JS fundamentals/string sequence moves from introductory concepts into a small guided build, then independent bot tasks, then focused string concepts with more workshops; a review and quiz close each module. That is evidence that the learner's task can change within a chapter, not a rule that each concept must use every activity form.

| FCC work | What the learner does | Syntax lesson-design question |
|---|---|---|
| Theory lesson | Reads a concept with examples and an editor, then checks understanding | What should be explained and demonstrated before the first decision? |
| Workshop | Changes a program in guided steps; some steps introduce one change, others leave implementation open | Which part can the learner do now, and what support should be removed at this step? |
| Lab | Solves a less guided problem by combining prior concepts | What must be recalled or combined, and what test evidence proves the result? |
| Review | Brings a module's concepts back together | Which ideas need another encounter, and what distinctions should be compared? |
| Quiz | Checks knowledge of module material | Is recall or discrimination the actual goal, and has every answer been taught? |

The useful insight is the transition between jobs, not a fixed sequence to impose on every subject:

```text
see and understand an idea
          ↓
change one thing with support
          ↓
make a choice with less support
          ↓
combine ideas in a new task
          ↓
revisit or check only what matters
```

Syntax should choose the next form from the intended learner action. A course brief may need a short conceptual page, an interactive prediction, a guided code edit, a free practice problem, or a review. The authoring plan must say why that form fits the outcome and what evidence will show learning. It must not just cycle through page types for variety.

FCC's repository also shows that continuity is data: the ordered structure is declared separately from challenge files. In Syntax, the equivalent is the saved blueprint and its outcome ledger. Each unit brief should carry the course scope, class constraints, prerequisite knowledge, completed outcomes, remaining outcomes, and the current support level. A new chat must be able to reconstruct that state from the saved plan, not from conversational memory.

This is a reference, not an endorsement of every FCC page. Local samples show occasional long passages, repeated examples, or requirements whose test checks syntax as well as behavior. Syntax should judge each page in its learner-visible context and avoid inheriting these weaknesses.

## Railway: route intent, keep tools narrow, return the next move

The current [Railway CLI repository](https://github.com/railwayapp/cli) contains the in-process MCP implementation and the CLI bridge to Railway's hosted MCP. The separate [railway-skills repository](https://github.com/railwayapp/railway-skills) contains one route-first `use-railway` skill, split into action-specific reference files. The skill chooses the execution surface by the job (hosted MCP, local CLI, or GraphQL); it does not force one transport to handle every operation.

The CLI repository exposes the local server's code and the proxy to Railway's hosted MCP. The separate skill repository exposes the current routing instructions. The hosted MCP implementation and its product UI are not in these open repositories, so this inspection cannot explain how Railway built its entire UI. The strongest patterns visible in the public code and tool contracts are:

1. **Route by intent before preflight.** Do the small, direct operation directly; reserve broader planning for genuinely open-ended work. Syntax should identify whether Gemini is asking to plan a course, write the next unit, repair a refused lesson, review coverage, or resume after interruption before it provides instructions.
2. **Make each tool's scope legible.** A tool description says what it reads or changes, the required scope, and the next action. Syntax's tools should make the course ID, unit, page index, persistence, and refusal behavior explicit. This reduces reliance on a large generic instruction blob.
3. **Return state with the result.** Railway tools frequently return resolved IDs, environment, status, and the exact follow-up operation. Syntax should return the saved lesson count, current unit, outcomes practiced, outcomes remaining, refusal reasons, and the next call in one response. This is the mechanism that lets a new chat continue safely.
4. **Separate safe work from consequential work.** Railway distinguishes reads, staging, live changes, and destructive operations. Syntax should similarly separate authoring from publishing, and separate a content validation note from a save refusal. It already does part of this; preserve the distinction and make it visible in the response.
5. **Use supporting references without making them the runtime product.** Railway's top-level skill routes, while detailed references are loaded only for the relevant workflow. Syntax's browser MCP goal remains skill-free: put the route and course state in MCP instructions, tool schemas, and returned briefs. Do not transplant Railway's skill into the browser flow.

The connected Railway MCP exposes visual surfaces for some results, including boards, sandbox diagrams, and verifiers. Those are worth studying as examples of turning tool state into a visible review artifact, though their hosted UI implementation is not public. They do not solve Syntax's main problem: the learner must see a coherent, well-sequenced lesson. Syntax should use a visual result only when it makes authoring progress or course evidence easier to inspect; no UI change follows from this research alone.

## What to test in Syntax

For each sampled course, including a fresh Gemini course, capture:

- the learner's starting knowledge and class constraints;
- which idea each unit teaches and which earlier ideas it relies on;
- where the example first makes the distinction visible;
- what the learner is asked to do next and what help remains;
- which outcomes are covered, still waiting, or absent;
- whether a new chat can resume without losing that state;
- which Syntax checker rules are objective and which require learner-facing review.

Compare the saved result blind. Count rejected writes and authoring attempts separately from learner attempts. A course is not good because it is complete or valid: the start, middle and finish must each work for a learner who only sees the previous pages.

## Source and rights

- [freeCodeCamp curriculum structure](https://contribute.freecodecamp.org/curriculum-file-structure/)
- [freeCodeCamp coding challenge design](https://contribute.freecodecamp.org/how-to-work-on-coding-challenges/)
- [Theory lesson guide](https://contribute.freecodecamp.org/how-to-work-on-theory-lessons/)
- [Workshop guide](https://contribute.freecodecamp.org/how-to-work-on-workshops/)
- [Lab guide](https://contribute.freecodecamp.org/how-to-work-on-labs/)
- [Review guide](https://contribute.freecodecamp.org/how-to-work-on-review-pages/)
- [Quiz guide](https://contribute.freecodecamp.org/how-to-work-on-quizzes/)
- [Railway CLI MCP source](https://github.com/railwayapp/cli/tree/main/src/commands/mcp)
- [Railway agent instructions](https://github.com/railwayapp/railway-skills/tree/main/plugins/railway/skills/use-railway)
- [freeCodeCamp repository README and curriculum rights statement](https://github.com/freeCodeCamp/freeCodeCamp#license)
- [Railway Skills license](https://github.com/railwayapp/railway-skills/blob/main/LICENSE)

The FCC software has a BSD-3-Clause license, but its README says the curriculum directory's learning resources are copyrighted. This note contains only our own summaries and links. Railway's skills repo is MIT; Syntax may study its patterns but should not copy its skill text.
