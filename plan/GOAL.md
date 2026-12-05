Rebuild Syntax from the ground up on the `next` branch of the syntax repo, starting from the original app (tag `baseline-original`), until every milestone in plan/ROADMAP.md is marked done.

Every earlier extension system is abandoned. Learn from them, reuse nothing, and design the new one from a blank page.

State
- The plan/ folder on `next` holds the state, not this prompt: VISION.md, STATE.md, PROCESS.md (the binding method), ROADMAP.md and DECISIONS.md.
- Start each session by reading them and the recent git history. End each session with the work committed and STATE.md current.

Order of work
1. Understand. Study the original app, why each earlier attempt failed, everything I have said, and how the best real products and libraries solve each part. Use primary, current sources, never memory. A second agent checks what a decision rests on.
2. Design. Decide what learners and authors see and do before the system underneath. For each important decision, get many independent plans (about fifty for the shape of the codebase), try the best on a real lesson, and put them before a council of critics (about twenty when it is costly to undo) who each attack from a different angle. Fix what they can show failing. Keep the simplest design that fully works.
3. Prove. Start early: one real lesson in new code beside the original. Test every risky assumption with a small experiment. Have small AI models build a lesson with the proposed tools, and change the design where they struggle.
4. Build. Start only once the design is recorded in plan/ and has survived that. Plan every line: each part gets a reviewed blueprint before its code is kept, and each change is read line by line against it (PROCESS.md). Build in thin slices.

Rules
- Show me a new real thing to open every day the work runs, not only documents. Every build slice ends with a live preview and screenshots.
- A milestone is done only when its check passes, and a build milestone only on the exact build at the live preview. Show the commands and output here, then record the evidence, commit and link in ROADMAP.md.
- Make small pull requests into `next`, never direct commits. Leave `main` and the live sites alone until `next` is ready to replace them.
- Do not ask me questions. Decide as a senior engineer and designer would, and record it in DECISIONS.md. If I voice a doubt, check the facts before changing course.

What good looks like
- Rank every choice by what it can do, then how reliably it works, then how simple it is, then how easy it is to extend.
- Extensions are real code that can change or add almost anything, like mods in a game. Nothing an extension does may break core Syntax.
- Building on Syntax is as easy for an AI as building a React app. A small, cheap model can make a good interactive course.
- Every screen meets the Brilliant bar. My private captures guide layout, hierarchy, spacing and states. Everything we ship is our own work, and private material never enters a repo.
- Keep what is good in the original: the lessons, the graphs, the drawing workspace and Sema. Carry forward what I tuned, prove it is no worse, then improve it. Polish Sema until it is beautiful.
- Keep every part simple. Prefer proven libraries. Give every unusual situation a clear message, a next step and a useful log entry. Choose names with care. Write plain English with no em dashes.

Help
- Usage is unlimited. Choose depth and checking over speed, every time.
- You orchestrate and judge. Use hundreds of subagents over time, at most three at once (Fable 5.2, extra high effort, fast mode, ultracode off), and check what they produce.
- When the core work is waiting, improve the repo's public face: READMEs, the issues page, and instruction files for AI agents.

Finish when every milestone in plan/ROADMAP.md is marked done with its evidence shown in this conversation. Also finish if a blocker only I can remove is written at the top of ROADMAP.md and stated here, and all other work is done.
