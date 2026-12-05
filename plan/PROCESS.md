# How the work is done

This is the method for the rebuild. It exists because four earlier attempts were planned thinly and built fast. Usage is unlimited, so depth is never cut to save effort. Only one thing is limited: at most three agents run at the same moment, so the rest wait in a queue. The queue is kept long and the three slots are kept full.

## The principle

Nothing important is decided by one mind in one pass. Every important decision is researched, attempted several ways by independent designers, attacked by a council of critics, proved by experiment, and only then recorded and built. The orchestrator reads everything, checks the claims that matter, and makes the call.

## 1. Research

One agent, one focused question, one report with sources.

- Primary sources only where they exist: official documentation, source code, and the maintainers' own writing. Versions and project status are checked as of today, not from memory.
- Every claim carries a link that was opened or a file and line. Anything unchecked is marked "Unverified".
- A second agent then checks the report: it re-opens the sources behind the ten claims the design is most likely to depend on, and reports which hold.
- The orchestrator reads the report and the check before using either.

## 2. Many plans

For any decision that shapes the system or the product, independent designers each write a complete plan without seeing the others. Each is given a different starting stance, so the plans really differ. Stances include: the fewest possible concepts; the most capable possible; closest to the original app; what a small AI model would find easiest; what a learner would never notice; the most boring proven technology; what a named real system would do.

- The shape of the new codebase gets about 50 plans.
- Other major decisions get 5 to 12.
- Similar plans are grouped into families. The best of each family goes forward.

## 3. Councils

A council is about 20 independent critics judging one idea or one finalist. Each critic has a different seat and attacks from that seat only. No critic sees another's verdict.

The seats:

1. A learner on a phone who knows nothing about extensions.
2. A first-time author who has never seen Syntax.
3. A small, cheap AI model asked to build a course with this.
4. A large AI agent doing the same, at speed.
5. The author of a second extension that must work beside the first.
6. The maintainer who must change the core a year from now without breaking anyone.
7. Reliability: what breaks, and what the person sees when it does.
8. Simplicity: what can be deleted, and which concept is one too many.
9. Capability: what an extension still cannot do, and whether that matters.
10. Compatibility across versions and between extensions.
11. Performance on a mid-range phone.
12. Accessibility: keyboard, screen reader, reduced motion.
13. UI craft, judged against the private reference.
14. Teaching quality: does this produce lessons that actually teach.
15. Testing: can every part be checked automatically.
16. Naming: is every name clear, short and hard to confuse.
17. The owner's requirements register: which requirement does this break.
18. Earlier failures: which mistake from the four attempts does this repeat.
19. A sceptic who argues that we should do nothing, or far less.
20. A newcomer who reads only the documents and reports what they could not follow.

Each critic returns the same form: a verdict (keep, change, or reject), the single most serious problem, every other problem ranked, and the evidence for each. The orchestrator tallies the verdicts, reads every serious problem, and decides. A problem raised by one critic with good evidence outweighs twenty verdicts without any.

## 4. Break it until it stops breaking

The chosen design is revised to answer the council, then attacked again by fresh critics who have not seen it before. This repeats until a full round finds nothing serious. Problems that are accepted instead of fixed are written down with the reason.

## 5. Prove it

Every assumption the design depends on gets a small experiment before the design is accepted. The experiment's code and output are kept. Small AI models are given the proposed tools and asked to build a lesson; where they struggle, the design changes, not the instructions.

## 6. The organisation rule

How code is organised is decided before any of it is written. This is a rule of the codebase, not a preference.

- **The codebase.** Its packages, folders, layers, what may import what, and the naming rules are chosen through sections 2 to 5 and written in `plan/design/` before the first product commit.
- **Each part.** Before a part is implemented, a short organisation plan is written and reviewed: the files it adds and why each exists, what each file exports, the order of things inside each file, the names, what it depends on, and how it is tested. The plan is reviewed by at least three critics (simplicity, naming, and the maintainer) and merged before the code is started.
- **Each pull request.** It says which organisation plan it implements. A reviewer checks the code against the plan line by line. Code that departs from the plan either goes back or the plan is changed first, in its own pull request.
- **Nothing lands unplanned.** A file with no place in a plan is not added.

## 7. Review stages

Every piece of work passes these in order. Each stage is a different agent.

1. **Plan review.** The organisation plan, before code.
2. **Self-check.** The implementer runs the checks and shows the output.
3. **Correctness review.** A reviewer looks for bugs, with a failing test or a reproduction for each one found.
4. **Design review.** Does it match the plan, and is it as simple as it can be.
5. **Experience review.** For anything a person sees: screenshots in light and dark, on a desktop and a phone-sized screen, judged against the design standard.
6. **Fresh-eyes review.** An agent with no context reads the result and the documents and reports what it could not follow.

Findings are fixed or answered in writing. Then the stage runs again.

## 8. The two tracks

- **Core track.** Research, design, proof and build of the product. It always has first claim on the three slots.
- **Polish track.** The repository's public face: readable, attractive READMEs; the issues page with clear, colourful pinned rules and labels; instruction files and skills for AI agents, written after studying how well-run projects write theirs. It uses a slot only when the core track is waiting on something.

## 9. Keeping state

- Agents save notes to disk as they work, so an interruption costs little.
- The live queue, with what is running, done and next, is kept in the planning folder beside the repository because it changes every few minutes. `plan/STATE.md` holds the summary.
- Decisions go into `plan/DECISIONS.md` when they are made.
- The owner sees real things to open, not only documents: previews, screenshots and short reports in plain English.
