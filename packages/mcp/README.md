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
| `guide` | Reads the skills below. The AI calls it first. |
| `create_course` | Makes a course from its first lesson. |
| `edit_course` | Adds or changes lessons and pages. All the edits are made, or none. |
| `list_courses` | Lists your courses and the ones shared with you. |
| `read_outline` | Reads the lessons and pages of a course, and what could be better. |
| `read_lesson` | Reads one lesson whole. |
| `list_kinds`, `read_kind` | Say which kinds of page there are, and what each one takes. |
| `undo`, `undo_run` | Undo the AI's last change, or everything it changed in this chat. |
| `publish_course` | Publishes the course after you allow it. |

Syntax refuses a course that would teach little, such as one that is mostly reading, and tells the AI what to fix.

Publishing is your decision. The AI can ask, but you press **Publish** yourself, in the course card or in Syntax.

## The skills

Skills are short guides that teach the AI to write good lessons. They are Markdown files in [`course/skills`](course/skills):

- `make-a-course` is where the AI starts. It names the others.
- `plan-a-course` chooses the lessons and their order.
- `write-a-page` picks the right kind of page for an idea.
- `answer-mistakes` writes what the learner is told for each wrong answer.
- `teach-code` covers lessons with code in them.
- `review-a-course` finds what is weak and fixes it.
- `course-files` works on a course as a file, without a connection.

The MCP serves them through `guide`, as resources, as prompts, and through the MCP skills extension.

## Run it yourself

Most people never need this. The address above runs this code already.

You need Node 22.18 or later.

```sh
git clone https://github.com/syntax-platform/syntax-mcp.git
cd syntax-mcp
npm ci
npm start
```

This prints `http://localhost:8790/mcp`. Point an AI app on the same computer at it. It holds no courses and no secrets: each call goes to a Syntax server with the sign-in the person gave their AI app.

An AI app that starts its own MCP can use the command form instead. For Claude Code, inside the clone:

```sh
claude mcp add syntax -- node "$PWD/src/stdio.ts"
```

It opens Syntax in your browser once, then keeps your sign-in in `~/.config/syntax-mcp`, in a file only you can read.

These settings are environment variables:

| Name | What it sets | Default |
| --- | --- | --- |
| `SYNTAX_SERVER` | The Syntax server it speaks to, such as `https://api.syntax1.one` or `http://localhost:8787` | Beta's on `main`, Stable's on `stable` |
| `SYNTAX_SITE` | The website its links open | The website of that server |
| `PORT` | The port `npm start` listens on | `8790` |
| `HOST` | The network address it listens on | `127.0.0.1` |
| `SYNTAX_MCP_URL` | Its own public address, when it is behind another server | `http://localhost:8790` |

Run this way, it cannot publish, take a course back or save an edit you make in the card. Syntax cannot tell your press from the AI's call here, so the MCP refuses and links to the place in Syntax where you do it.

`npm test` runs the tests, and `npm run typecheck` checks the types.

## Beta and Stable

| | Stable | Beta |
| --- | --- | --- |
| Branch | `stable`, from the next Stable release | `main` |
| Address | `https://api.syntax1.one/mcp` | `https://api-beta.syntax1.one/mcp` |
| Changes | With each Stable release, which has a version | With each merge |

Use Stable for courses you want to keep. Beta's server is for trying what comes next. Its courses are kept apart, and the Syntax website does not show them.

The two may be of different ages and still work together. `CONTRACT` in `course/src/actions.ts` is the number of the agreement between them, now 1. Before a change is merged, a check proves that Stable's calls still work on the new server and that the new MCP makes a course on Stable's server.

## Where the code lives

This repository is written by a workflow. The code is `packages/mcp` and `packages/course` in `syntax-platform/syntax`, so a change made here would be replaced by the next one. Each commit ends with `Syntax-Commit`, the commit it came from.

- `src/tools.ts` has one tool for each action a course server offers, listed in `course/src/actions.ts`.
- `src/words.ts` is what the AI reads, and `src/card.ts` is what the course card is sent.
- `src/connection.ts` is all the MCP needs from a course server. `src/remote.ts` supplies it over HTTP. Syntax's own server supplies it directly.
- `src/http.ts` answers one request at a time and keeps nothing between them, so any copy can answer any request.
- `card.html` is the course card, built from the Syntax website.

## Licence

Apache-2.0, in `LICENSE`. `THIRD-PARTY-NOTICES.md` credits the work Syntax adapted.
