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
| `plan_course` | Says how a subject is taught well, then keeps the AI's plan: the lessons, what each one teaches, and every new word. |
| `write_lesson` | Writes one planned lesson, and says what the next one needs. |
| `edit_course` | Adds or changes lessons and pages. All the edits are made, or none. |
| `list_courses` | Lists your courses and the ones shared with you. |
| `read_outline` | Reads the lessons and pages of a course, and what could be better. |
| `read_lesson` | Reads one lesson whole. |
| `read_kind` | Says what one kind of page takes, with an example. |
| `undo`, `undo_run` | Undo the AI's last change, or a whole run of them: this chat's, or in newer apps the course's changes of that day. |
| `publish_course` | Publishes the course after you allow it. |

A course is planned before it is written, and written a lesson at a time. Syntax refuses a lesson that would teach little, such as one that is mostly reading or uses a word nobody explained, and tells the AI what to fix.

Publishing is your decision. The AI can ask, but you press **Publish** yourself, in the course card or in Syntax.

## The skills

Skills are short guides that teach the AI to write good lessons. They are Markdown files, in `packages/course/skills` in Syntax and `course/skills` in syntax-mcp:

- `make-a-course` is where the AI starts. It names the others.
- `plan-a-course` chooses the lessons and their order.
- `write-a-page` picks the right kind of page for an idea.
- `answer-mistakes` writes what the learner is told for each wrong answer.
- `teach-code`, `teach-a-language`, `teach-maths`, `teach-science`, `teach-history`, `teach-writing` and `teach-a-skill` say how each subject is taught. The topics asked for most, such as Java, fractions or the Second World War, have a file in `references` with a good order of lessons.
- `review-a-course` finds what is weak and fixes it.
- `course-files` works on a course as a file, without a connection.

`plan_course` hands the AI the one it needs, so none has to be read first. The MCP also serves them through `guide`, as resources, as prompts, and through the MCP skills extension. Claude loads them by itself from an MCP that speaks revision 2026-07-28, as this one does.

## Run it yourself

Most people never need this. The address above runs this code already.

You need Node 22.18 or later. In a clone of Syntax, first run `npm ci` and `npm run build:mcp-app` at the top, which builds the course card, and go to `packages/mcp`. In syntax-mcp the card is there already. Then:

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

## Beta and Stable

Both are at the same address. Syntax gives each person the one for the website they connected from: `beta.syntax1.one` gets Beta's, which is this code as it is on Syntax's server, and `app.syntax1.one` gets Stable's, the last one that proved itself. To change, connect again from the other one. [api.syntax1.one/mcp/versions](https://api.syntax1.one/mcp/versions) says which versions run now.

`CONTRACT` in the course rules (`actions.ts`) is the number of the agreement between an MCP and a course server, now 1, so the two may be of different ages.

## Where the code lives

All of it is written in the [Syntax repository](https://github.com/syntax-platform/syntax), in `packages/mcp`, beside the course rules it uses. Every merge that changes it is tested and then copied to syntax-mcp, a repository of its own, with the rules in `course/` and the built card, so that it runs by itself. Change it in Syntax: the next copy writes over anything changed in syntax-mcp.

- `src/tools.ts` has one tool for each action a course server offers, listed in the course rules (`actions.ts`).
- `src/words.ts` is what the AI reads, and `src/card.ts` is what the course card is sent.
- `apps/` holds what only ChatGPT, Claude or Gemini is told.
- `src/connection.ts` is all the MCP needs from a course server. `src/remote.ts` supplies it over HTTP. Syntax's own server supplies it directly.
- `src/own.ts` says which version and channel this copy is.
- `src/http.ts` answers one request at a time and keeps nothing between them, so any copy can answer any request. It speaks MCP 2026-07-28 and the older revisions, which start with `initialize`.
- `src/session.ts` says which changes are one run, for `undo_run`.

## Licence

Apache-2.0, in `LICENSE`. `THIRD-PARTY-NOTICES.md` credits the work Syntax adapted.
