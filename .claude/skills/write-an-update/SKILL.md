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
    { "title": "PhET Simulations", "text": "Some new questions have you set up a PhET simulation.", "icon": "simulation" }
  ],
  "fixes": ["Lessons with code or paper now fill the whole window."]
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

## 2. Write the sentence

Do it in this order. Most bad sentences come from starting at the last step, by making the commit's title shorter.

1. **See it.** Open the change in Dev and use it. If you cannot, read the pull request until you can say what is on the screen.
2. **Finish this, in your head:** "Before, you ... . Now, you ... ." Say what a hand does and what the eye sees: drag, press, type, open, move. If the two halves sound alike, it is a fix or nothing.
3. **Write the second half** as you would say it to a friend beside you who uses Syntax and has never seen its code.
4. **Write it three ways,** each beginning with a different word, and keep the one a stranger could draw a picture of.
5. **Ask the five questions.** One no, and you write it again:
   - Could they **picture it**? There is a thing in it (a slider, a pen, PhET) and something done with it.
   - Is it **only true of this**? "Lessons are clearer now" fits any update ever made, so it says nothing.
   - Does it **say more than its title**? Cover the title, then cover the sentence. Each has to tell something.
   - Is it **true for the person reading**? When only new courses have it, or only coding lessons, the sentence says so.
   - Does it **promise no more than the change does**? Count where it happens. If it is some questions, write "some", and never words that sound like all of them or always.

It is one sentence of 7 to 12 words and **60 characters at most**, which with who made it is two lines of a phone. It has one idea. Too long means a second idea got in: leave it to be found, and never squeeze the words until they stop being how people talk. "Answer with PhET simulations in new courses." is short and nobody knows what they would do. "Some new questions have you set up a PhET simulation." is hardly longer, and they do.

**Shapes that work.** Take the one that fits, and do not begin every sentence of an update the same way:

| When | Shape | Like |
| --- | --- | --- |
| They do something new | Do this to get that | Drag a slider to choose how long your next course will be. |
| There are two ways to do it | Do it so, or so | Use a pen or type each step in new, longer maths questions. |
| It is only in some places | Some of these do this | Some new questions have you set up a PhET simulation. |
| Something is done for them | Who does what, and when | Your AI rewrites hard sentences before it saves a lesson. |
| What they read or see is different | It now starts, shows or stays so | New explanations start from real numbers or a line of code. |
| Something was broken | It no longer does that, or can again | Smaller AIs can finish a coding course again. |

**What makes a sentence bad,** each one written here before and sent back:

| Written | What is wrong | Better |
| --- | --- | --- |
| Hard sentences are found and written again. | Nobody does it, and nobody knows when. | Your AI rewrites hard sentences before it saves a lesson. |
| In new courses, you set one up. | One what? It leans on the title. | Some new questions have you set up a PhET simulation. |
| In new courses, you answer by setting up a PhET simulation. | It sounds as if every question is one. | Some new questions have you set up a PhET simulation. |
| Your AI gets stuck less often. | How often? Stuck at what? | Smaller AIs can finish a coding course again. |
| Lessons with two sides fill the whole window. | "Two sides" is how it is built. People know code and paper. | Lessons with code or paper now fill the whole window. |
| New maths and science courses can use PhET simulations. Set one up to show your answer, and Syntax checks it. | Three ideas. | Some new questions have you set up a PhET simulation. |

**Words.** Use the ones on the screen, and name the real thing people know, such as PhET. A learner does not know MCP, guidance, lesson type, refactor or a file's name. Nothing that praises or could be said of anything: improved, better, easier, smoother, powerful, various, experience. No "we", no promises, no numbers of pull requests.

## 3. Write what stands round it

- **Title:** the name of the thing, in 1 to 4 words and 30 characters. "PhET Simulations", not "Answer With a Simulation". Somebody who reads only the titles knows what came.
- **Name of the version:** what is in it, in 1 to 5 words. It is what people see in the list of older updates. No moods: "Holding Still" told nobody that the page stops jumping when you press Check.
- **Fix:** what works now, in one sentence of 60 characters, by the same five questions. Each stands by itself, for it is read without the one above it. Fixes are plain words, folded under "2 Small Fixes": no icon and no name.
- **Icon:** the part of Syntax it is about, by its name in [icons.ts](../../../src/site/whatsNew/icons.ts). They are signs of our own, never the picture of a course. When none fits, draw one there, in the same way: one colour, about 11 by 11, and clear at 44 pixels.
- **Picture:** `"art": "graph"` in place of an icon, for the one change in a version that is worth a large picture. Each is drawn by us from the real thing in Syntax ([art](../../../src/site/whatsNew/art/names.ts)), moves once when it is seen, and is looked at on a phone and a computer, by day and by night, before it ships.
- **New course:** `"course": "its-id"` and no icon. It brings its own picture and opens when pressed.
- **by:** everybody who made the update, by their name on GitHub, without the @. It stands as a link at the end of each sentence. Never anyone who did not, for GitHub tells each of them. When somebody else made one change, give that change a `by` of its own.
- **Intro:** leave it out, unless the changes need one sentence in common.

## 4. From a commit to a sentence

The commit said: **feat(create): one card for each first question.**

1. Seen: before a course is made, a card asks how long it should be, with a slider of five stops.
2. Before, you wrote the length and hoped. Now, you drag to it.
3. Three ways: "Choose the length of a course with a slider." "Your AI asks how long a course should be." "Drag a slider to choose how long your next course will be."
4. The last: a hand, a slider, and what comes of it. Title: **Choose the Length**.

The commit said: **feat(course): give maths and science a simulation type of their own.** Seen: nothing is different. So nothing is written.

## 5. Check it

1. `npm run whats-new -- check v1.0.0-beta.30` says what is missing.
2. Look at it in Dev: `/dev/states`, **After an Update**, on a phone and a computer.
3. Read only the sentences, aloud, with the titles covered. Each one has to make sense to somebody who has never seen the code. If they would ask "so what is new?" or "what does that mean?", go back to step 2. The check counts characters and catches empty words. It cannot tell whether anyone understands.

Pictures, banners and what Stable asks for: [releases.md](../../../docs/running/releases.md#write-what-is-new).
