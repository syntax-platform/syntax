# Syntax MCP

Connect ChatGPT, Claude or another AI app to [Syntax](https://syntax1.one), and it can make courses for you. A Syntax course is a set of short lessons that you play: you answer, you get something wrong, and the page tells you why.

Say "teach me how loops work". The AI writes the lessons, Syntax checks them, and the course appears in your chat, ready to play.

## Connect your AI

You need one address and a Syntax account:

```
https://api.syntax1.one/mcp
```

The AI app opens Syntax in your browser the first time, and you press **Continue**. You can disconnect it at any time in Syntax, under **Create**.

**Claude.** Open [Connectors](https://claude.ai/customize/connectors), add a custom connector, name it Syntax and paste the address. Free and paid accounts both work. In a chat, press the plus and turn Syntax on.

**Claude Code.** Run this, then type `/mcp` in Claude Code to sign in:

```sh
claude mcp add --transport http syntax https://api.syntax1.one/mcp
```

**ChatGPT.** Open [Plugins](https://chatgpt.com/plugins) on a computer, press the plus, then **Add custom MCP server**. Name it Syntax and paste the address. OpenAI documents this for Business, Enterprise and Edu accounts only. In a chat, type `@` and choose Syntax.

## What the AI can do

| Tool | What it does |
| --- | --- |
| `guide` | Reads the skills below. |
| `start_course` | Asks what the person knows and how long the course should be, in a card. Only in apps that draw cards. |
| `plan_course` | Says how a subject is taught well, then keeps the AI's plan: the lessons, what each one teaches, and every new word. |
| `write_lesson` | Writes one planned lesson, and says what the next one needs. |
| `edit_course` | Adds or changes lessons and pages. All the edits are made, or none. |
| `list_courses` | Lists your courses and the ones shared with you. |
| `read_outline` | Reads the lessons and pages of a course, and what could be better. |
| `read_lesson` | Reads one lesson whole. |
| `read_lesson_types` | Says what one lesson type takes, with an example. |
| `undo`, `undo_run` | Undo the AI's last change, or a whole run of them: this chat's, or in newer apps the course's changes of that day. |
| `publish_course` | Publishes the course after you allow it. |

For now an AI makes new courses in maths, computer science and SNC2D science only. A course is planned before it is written, and written a lesson at a time. A worked example and a first exercise can be the entire opening lesson. Syntax refuses a lesson that would teach little, such as one that is mostly reading after that opening, or uses a word nobody explained, and tells the AI what to fix.

Publishing is your decision. The AI can ask, but you press **Publish** yourself, in the course card or in Syntax.

## How a course continues

A new course starts with two questions: how well the person knows the topic, and how long the course should be. An app that draws cards calls `start_course` and shows them as one. In any other app `plan_course` answers with them as one short message. What the person already said goes in `experience` and `length` and is not asked again, and "just start" means Medium.

| Length | About | Parts | Lessons in each |
| --- | --- | --- | --- |
| Short | 5 minutes | 1 | 1 to 2 |
| Medium | 15 minutes | 1 | 3 to 5 |
| Long | 30 minutes | 2 | 3 to 4 |
| Very Long | 45 minutes | 3 | 3 to 4 |
| Extreme | 60 minutes | 4 | 4 to 5 |

Extreme asks the person if they are sure. A plan of another size is refused, with what to add or take out. The minutes are an estimate: about four for a lesson.

The AI then calls `plan_course` with the topic, subject, learner and the two answers. Syntax returns teaching guidance and a key. The AI sends the plan with that key, one unit in detail and the remaining required outcomes in `units`. Optional extensions go in `later`.

| What comes back | What the AI does |
| --- | --- |
| `nextLessonId` with a lesson ID | Call `write_lesson` with the course ID, lesson ID and pages. |
| A refusal | Follow the correction. For a retained draft, send the changed fields with the zero-based page number in `at`. |
| `nextUnit` | Call `plan_course` with `courseId`, the returned name in `unit` and the new `lessons`. |
| `nextLessonId: null` without a next unit | Review the course against the goal. |

A new chat can resume with `plan_course` and just `courseId`. The server keeps the plan and draft. Having written a lesson says nothing about whether the learner has completed it.

## Where the teaching advice lives

Tool replies carry the advice needed for the current step. Recognised ChatGPT, Claude and Gemini clients see tools and the playable course card. Standalone clients also get the optional skill files, prompts and skills extension. For more detail call `guide` with a specific topic such as `systems`, `python` or `write-code`.

- [Making a course](skills/start/making-a-course/SKILL.md) covers the workflow.
- [Structuring a course](skills/plan/structuring-a-course/SKILL.md) explains how to choose the progression.
- [Structuring a lesson](skills/lesson/structuring-a-lesson/SKILL.md) covers explanations, practice and feedback.
- [Choosing lesson types](skills/lesson/choosing-lesson-types/SKILL.md) describes what each page lets the learner do.
- [Working with course files](skills/start/working-with-course-files/SKILL.md) covers offline editing.

## Run it yourself

The hosted service runs its released version. Use a local server to test changes to course planning and saving.

You need Node 22.18 or later. In a clone of Syntax, first run `npm run setup` and `npm run build:mcp-app` at the top, which builds the two cards, and go to `packages/mcp`. In syntax-mcp they are there already. Then:

```sh
npm ci
npm start
```

This prints `http://localhost:8790/mcp`. Point an AI app on the same computer at it. It holds no courses and no secrets: each call goes to a Syntax server with the sign-in the person gave their AI app.

An AI app that starts its own MCP uses Syntax's command instead: `syntax mcp`.

These settings are environment variables:

| Name | What it sets | Default |
| --- | --- | --- |
| `SYNTAX_SERVER` | The Syntax server it speaks to, such as `https://api.syntax1.one` or `http://localhost:8787` | `https://api.syntax1.one`, which Beta and Stable share |
| `SYNTAX_SITE` | The website its links open | Beta's for a Beta version, Stable's for a Stable one |
| `PORT` | The port `npm start` listens on | `8790` |
| `HOST` | The network address it listens on | `127.0.0.1` |
| `SYNTAX_MCP_URL` | Its own public address, when it is behind another server | `http://localhost:8790` |

Run this way, it cannot publish, take a course back or save an edit you make in the card. Syntax cannot tell your press from the AI's call here, so the MCP refuses and links to the place in Syntax where you do it.

`npm test` runs the tests, and `npm run typecheck` checks the types.

## Where the code lives

All of it is written in the [Syntax repository](https://github.com/syntax-platform/syntax), in `packages/mcp`, beside the course rules it uses. Every merge that changes it is tested and then copied to syntax-mcp, a repository of its own, with the rules in `course/` and the built cards, so that it runs by itself. Change it in Syntax: the next copy writes over anything changed in syntax-mcp.

- `src/tools.ts` has one tool for each action a course server offers, listed in the course rules (`actions.ts`), and described in `directions/tools.md`.
- `src/teach.ts` is what the AI is told while it makes a course, from the words in `skills/` and `directions/`.
- `src/first-questions.ts` is what is asked before a new course, for every app: the card, the message in its place, and what is said about a length. The questions, the lengths and the size of each are in the course rules (`first-questions.ts`).
- `src/words.ts` is what the AI reads after a call, and `src/card.ts` is what the course card is sent.
- `apps/` holds what only ChatGPT, Claude or Gemini is told: its instructions, tool descriptions and tips for continuing a plan. `src/apps.ts` knows the app by the name it gives when it connects, or else the name it signed in with (Gemini's web app connects only as "mcp" and signs in as "Google"). Any other app gets the shared answers, as from any MCP.
- `src/connection.ts` is all the MCP needs from a course server. `src/remote.ts` supplies it over HTTP. Syntax's own server supplies it directly.
- `src/own.ts` says which version and channel this copy is.
- `src/http.ts` answers one request at a time and keeps nothing between them, so any copy can answer any request. It speaks MCP 2026-07-28 and the older revisions, which start with `initialize`.
- `src/session.ts` says which changes are one run, for `undo_run`.

## Licence

Apache-2.0, in `LICENSE`. `THIRD-PARTY-NOTICES.md` credits the work Syntax adapted.
