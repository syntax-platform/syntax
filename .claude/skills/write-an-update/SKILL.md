---
name: write-an-update
description: Write what is new in a version of Syntax, for the pop-up in the app, the release on GitHub and the website at once. Use when you make a release, when a change a learner or author would notice is about to be merged, when a release warns that nobody wrote what is new, or when asked to name or describe an update.
---

# Write an Update

You write it once, in [updates.json](../../../src/site/whatsNew/updates.json), newest first. The pop-up, `/whats-new`, the website's changelog and the release on GitHub all take their words from there. Without it they are made from the titles of commits, which nobody understands.

Write it in the same pull request as the change, under the next Beta's number (the newest Beta plus one: `gh release list --limit 5`). If that version has an entry already, add to it.

```json
{
  "id": "v1.0.0-beta.30",
  "version": "v1.0.0-beta.30",
  "date": "2027-01-01",
  "name": "Simulations and Working Out",
  "by": ["jacubDev"],
  "intro": "Two new ways to answer in new courses.",
  "changes": [
    { "title": "Answer With a Simulation", "text": "Move it until it shows the answer.", "art": { "shape": "beaker-in-blue", "on": "amber" } }
  ],
  "fixes": ["Lessons with two sides use the whole window, with one line between the sides."]
}
```

## 1. Choose what to tell

Read the pull requests themselves, not only their titles: `gh pr view <number>`. For each, ask **what can someone do now that they could not do before?**

- There is an answer: it is a **change**. One to three is usual. The one most people will meet comes first.
- It only works as it should again, or looks better: it is a **fix**, one sentence. Fixes are folded up.
- Nobody outside would notice (tools, tests, how we build): leave it out. If nothing is left, write one honest fix.

Two pull requests that do one thing for a learner are one change.

## 2. Name the version

Name it after what is in it, in 2 to 5 words, as you would say it to a friend. Somebody who reads only the name should know what it is about. No moods and no riddles: "Holding Still" told nobody that the page stops jumping when you press Check.

## 3. Write one change

- **Title:** 30 characters at most, so it stays on one line of a phone. What you can do now, starting with what you do: "See How Long a Course Will Be".
- **Text:** one short sentence, **40 characters at most**, which is one line of a phone. People glance at this, they do not read it. Say the one thing that matters and leave the rest to be found. What does not fit in two lines is cut off with "…".
- **Who gets it,** when it is not everybody, goes in the intro: "in new courses".
- **Art:** the thing itself, from `packages/course/src/shape-names.ts`, `-in-` red, green, blue, brown, gold or white, on a cover colour that sets it off.
- **Intro:** only when it says something the changes do not, in 60 characters. A fix takes 80.
- **New course:** `"course": "its-id"` instead of art. It brings its own picture and opens when pressed.
- **by:** everybody who made the update, by their name on GitHub, without the @. Never anyone else, for GitHub tells each of them. The names stand at every change. When somebody else made one of them, give that change a `by` of its own.

Use the words on the screen. A learner does not know MCP, guidance, lesson type, refactor or a file's name. Never promise more than it does: try it first.

## 4. Before and after

| What the commit said | What we tell people |
| --- | --- |
| **Lesson.** Change a PhET simulation and have it checked. | **Answer With a Simulation.** Move it until it shows the answer. |
| **Create.** One card for each first question. | **See How Long a Course Will Be.** A slider in your AI shows the minutes. |
| **Mcp.** Keep the reason when an explanation is told again, and join short lines. | A fix: A shorter explanation still says why something is true. |
| **Course.** Give maths and science a simulation type of their own. | Nothing. It is how the first one is built. |

Our own first try at Beta 30 said "Move the parts of a PhET simulation until it shows what the question asks for, then press Check. If it is not right yet, you are told what is off." Every word was true, and the owner called it far too long.

## 5. Check it

1. `npm run whats-new -- check v1.0.0-beta.30` says what is missing.
2. Look at it in Dev: `/dev/states`, **After an Update**, on a phone and a computer.
3. Read it aloud to somebody who has never seen the code. If they would ask "so what is new?", write it again.

Pictures, banners and what Stable asks for: [releases.md](../../../docs/running/releases.md#write-what-is-new).
