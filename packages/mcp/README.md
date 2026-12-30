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
| `blueprint_course` | Plans or resumes the course with its goal, required outcomes, class requirements and chapters. |
| `write_lesson` | Saves a lesson in the current chapter and returns the next writing step. |
| `edit_course` | Adds or changes lessons and pages. All the edits are made, or none. |
| `list_courses` | Lists your courses and the ones shared with you. |
| `read_outline` | Reads the lessons and pages of a course, and what could be better. |
| `read_lesson` | Reads one lesson whole. |
| `read_lesson_types` | Says what one lesson type takes, with an example. |
| `undo`, `undo_run` | Undo the AI's last change, or a whole run of them: this chat's, or in newer apps the course's changes of that day. |
| `publish_course` | Publishes the course after you allow it. |

For now an AI makes new courses in maths, computer science and SNC2D science only. A course is planned before it is written, and written a lesson at a time. A worked example and a first exercise can be the entire opening lesson. Syntax refuses pages it cannot play or check. It reports possible teaching and writing problems as notes for review.

Publishing is your decision. The AI can ask, but you press **Publish** yourself, in the course card or in Syntax.

## How a course continues

The AI calls `blueprint_course` with the topic, subject and learner. Syntax returns teaching guidance and a key. The AI sends a blueprint with that key, the class requirements, numbered outcomes and the chapters that cover them.

| What comes back | What the AI does |
| --- | --- |
| A chapter number | Call `write_lesson` with the course ID, chapter number, lesson name, what it taught and its pages. |
| A refusal | Follow the correction. For a page repair, send the changed fields with the zero-based page number in `at`. |
| Practice still needed | Link each remaining outcome to a practice page with `assesses`, then close the chapter with `endsChapter`. |
| `chapter: null` | Review the saved course against the requested outcomes. |

A new chat resumes with `blueprint_course` and the `courseId`. The server keeps the blueprint and retained draft. The lesson brief uses the saved class requirements and what earlier lessons taught.

## Where the teaching advice lives

The browser MCP delivers teaching advice in tool replies. Use `read_lesson_types` for the fields a page takes. The authoring instructions are in [directions](directions/) and the app-specific instructions are in [apps](apps/).

## Run it yourself

The hosted service runs its released version. Use a local server to test changes to course planning and saving.

You need Node 22.18 or later. In a clone of Syntax, first run `npm run setup` and `npm run build:mcp-app` at the top, which builds the course card, and go to `packages/mcp`. In syntax-mcp the card is there already. Then:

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

All of it is written in the [Syntax repository](https://github.com/syntax-platform/syntax), in `packages/mcp`, beside the course rules it uses. Every merge that changes it is tested and then copied to syntax-mcp, a repository of its own, with the rules in `course/` and the built card, so that it runs by itself. Change it in Syntax: the next copy writes over anything changed in syntax-mcp.

- `src/tools.ts` has one tool for each action a course server offers, listed in the course rules (`actions.ts`), and described in `directions/tools.md`.
- `src/teach.ts` is what the AI is told while it makes a course, from the words in `directions/`.
- `src/words.ts` is what the AI reads after a call, and `src/card.ts` is what the course card is sent.
- `apps/` holds what only ChatGPT, Claude or Gemini is told: its instructions, tool descriptions and tips for continuing a plan. `src/apps.ts` knows the app by the name it gives when it connects, or else the name it signed in with (Gemini's web app connects only as "mcp" and signs in as "Google"). Any other app gets the shared answers, as from any MCP.
- `src/connection.ts` is all the MCP needs from a course server. `src/remote.ts` supplies it over HTTP. Syntax's own server supplies it directly.
- `src/own.ts` says which version and channel this copy is.
- `src/http.ts` answers one request at a time and keeps nothing between them, so any copy can answer any request. It speaks MCP 2026-07-28 and the older revisions, which start with `initialize`.
- `src/session.ts` says which changes are one run, for `undo_run`.

## Licence

Apache-2.0, in `LICENSE`. `THIRD-PARTY-NOTICES.md` credits the work Syntax adapted.
