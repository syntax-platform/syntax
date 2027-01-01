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
  "name": "PhET and Maths",
  "by": ["jacubDev"],
  "changes": [
    { "title": "PhET Simulations", "text": "Answer with PhET simulations in new courses.", "icon": "simulation" }
  ],
  "fixes": ["Lessons with two sides fill the whole window."]
}
```

## 1. Choose what to tell

Read the pull requests themselves, not only their titles: `gh pr view <number>`. Judge what came of each one for a learner or an author. How large it was, and what its title begins with, say nothing.

It is a **change**, with a row of its own, only when it does one of these:

- somebody can do something they could not do before
- something that really stopped people is gone
- a thing people do often takes clearly fewer steps, or less waiting

Everything else someone could notice is a **fix**: one sentence, in the plain list at the end. A new setting, a nicer look or one rare case is a fix. A fix is a change only when people lost work or could not finish a lesson.

Leave out what nobody outside would notice: tools, tests, documents, how it is built. Put pull requests together only when they give people the same thing. Three changes are plenty and none is fine: stop when there is nothing more that counts. Tell it as it is at the end, not each step on the way.

## 2. Write one change

It is read in this order: the icon, the title, the sentence, who made it. The title says **what it is**. The sentence says **what you can do with it**.

- **Title:** the name of the thing, in 1 to 4 words and 30 characters, as you would say it to a friend. Use the name it has on the screen. "PhET Simulations", not "Answer With a Simulation". Somebody who reads only the titles should know what came.
- **Text:** one short sentence, 5 to 10 words and **45 characters at most**, which is two lines of a phone with who made it. More is cut off with "…". People glance at this. **Name the real thing** people know, such as PhET, and say one thing about it. Leave the rest to be found. Too long: "New maths and science courses can use PhET simulations. Set one up to show your answer, and Syntax checks it." Too short to understand: "In new courses, you set one up."
- **Who gets it,** when it is not everybody, stands at the end: "... in new courses.".
- **Icon:** the part of Syntax it is about, by its name in [icons.ts](../../../src/site/whatsNew/icons.ts). They are signs of our own, never the picture of a course. When none fits, draw one there, in the same way: one colour, about 11 by 11, and clear at 44 pixels.
- **New course:** `"course": "its-id"` and no icon. It brings its own picture and opens when pressed.
- **by:** everybody who made the update, by their name on GitHub, without the @. It stands as a link at the end of each sentence. Never anyone who did not, for GitHub tells each of them. When somebody else made one change, give that change a `by` of its own.

Use the words on the screen. A learner does not know MCP, guidance, lesson type, refactor or a file's name. No praise ("amazing", "powerful"), no numbers of pull requests, no promises. Try it first, and say only what it does.

## 3. Name the version, and its fixes

- **Name:** what is in it, in 1 to 5 words. It is what people see in the list of older updates. No moods: "Holding Still" told nobody that the page stops jumping when you press Check.
- **Fix:** what works now, in one sentence of 60 characters. Fixes are plain words, folded under "2 Small Fixes": no icon and no name.
- **Intro:** leave it out, unless the changes need one sentence in common.

## 4. Before and after

| What the commit said | What we tell people |
| --- | --- |
| **Lesson.** Change a PhET simulation and have it checked. | **PhET Simulations.** Answer with PhET simulations in new courses. |
| **Create.** One card for each first question. | **Choose the Length.** Pick how long a course is with a slider. |
| **Mcp.** Keep the reason when an explanation is told again, and join short lines. | A fix: Short explanations still say why. |
| **Course.** Give maths and science a simulation type of their own. | Nothing. It is how the first one is built. |

## 5. Check it

1. `npm run whats-new -- check v1.0.0-beta.30` says what is missing.
2. Look at it in Dev: `/dev/states`, **After an Update**, on a phone and a computer.
3. Read it aloud to somebody who has never seen the code. If they would ask "so what is new?", write it again.

Pictures, banners and what Stable asks for: [releases.md](../../../docs/running/releases.md#write-what-is-new).
