# The goal

This is the standing goal for the rebuild, in the owner's terms. It was written on 2026-12-05 after the owner ended the earlier extension-system attempts and asked for a fresh start. The files beside it hold the current state.

---

Rebuild Syntax from the ground up on the `next` branch of the syntax repo, starting from the original app (tag `baseline-original`), until every milestone in plan/ROADMAP.md is marked done.

Every earlier extension system, including the docs/v1 attempt, is abandoned. Treat them only as a record of what not to repeat, and design the new one from a blank page.

How to work
- Start every session by reading plan/README.md, STATE.md, PROCESS.md, DECISIONS.md and ROADMAP.md on `next`, plus the recent git history. Those files, not this prompt, hold the current state. Keep STATE.md current, so a restart or a new session loses nothing.
- Work in this order: understand, design, prove, build.
  - Understand: study the original app, every earlier failure, everything I have said, and how the best real products and libraries solve each part. Check current versions and primary sources. Do not trust memory.
  - Design: decide what a learner and an author see and do first, then the system underneath. For each important decision, have many independent designers write competing plans (about fifty for the shape of the codebase), put the best before a council of about twenty critics who each attack from a different angle, and repeat until a round finds nothing serious. Keep the simplest one that fully works. Show me real screens I can open, not only documents.
  - Prove: test every risky idea with a small experiment before relying on it, and have small AI models try to build a course with the proposed tools.
  - Build: only after the design is recorded in plan/ and has survived critique. How the code is organised is decided before any of it is written: every part has a reviewed plan for its files, names and layout first, and every change passes the review stages in plan/PROCESS.md. Build in thin slices. Every slice ends with something I can open and judge: a live preview link and screenshots.
- A build milestone is done only when its check in ROADMAP.md passes on the exact build at the live preview. Show the commands and their output in the conversation, then record that evidence, the commit and the link under the milestone.
- Make small pull requests into `next`, never direct commits. Leave `main` and the live sites alone until `next` is ready to replace them. End every session with the work committed and STATE.md current.

What good looks like
- When choices compete, put what it can do first, then how reliably it works, then how simple it is, then how easy it is to extend.
- Extensions are real code that can change or add almost anything, the way mods do in a game. The one hard line: nothing an extension does may break core Syntax.
- Building on Syntax should feel as easy for an AI as building a React app does today. A small, cheap model should be able to make a good interactive course.
- The quality bar for every screen is Brilliant. My private captures are the reference for layout, hierarchy, spacing and states. Code, styles, artwork and wording are our own, and private material never enters a repo.
- Keep what is good in the original: the lesson experience, the graph system, the drawing workspace and Sema. Move tuned work instead of rewriting it, and prove it behaves the same before improving it.
- Keep the current Sema and polish it until it is truly beautiful: eyes perfectly steady at rest, a better tail, better shading, and a clean purple patch.
- Keep every part as simple as it can be. Use a well-tested library when a good one exists. Give every unusual situation a clear message, a next step and a useful log entry. Choose names with care. Write in plain English with no em dashes.

Decisions and help
- Usage is unlimited. Choose depth, checking and a better result over speed or saving effort, and take hours where that helps. The limit on how many agents run at once is never a reason to do less.
- You are the orchestrator and the judge. Use subagents heavily, hundreds over time where that helps, but run at most three at once so we stay under rate limits: Fable 5.2 at extra high effort in fast mode (Codex is also fine), each with one focused task and notes saved as it goes. Leave ultracode off until I say it works. Keep working while they run, and check everything they produce yourself.
- Do not ask me questions. Make the call a senior engineer and designer would make, write it in DECISIONS.md with the reason and what you rejected, and keep going. If I voice a doubt, check the facts before changing course.
- After each milestone, get independent reviews, fix what holds up, and check again.
- When the core work is waiting, use spare capacity on the repository's public face: clear, attractive READMEs, an issues page with colourful pinned rules, and instruction files and skills for AI agents written after studying how well-run projects do theirs.

Finish when every milestone in plan/ROADMAP.md is marked done with its evidence shown in this conversation. Also finish if a blocker that only I can remove is written at the top of plan/ROADMAP.md and stated here, and every other piece of work that could be done is already done.
