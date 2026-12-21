---
name: start-here
description: Tells your agent what Syntax and the Syntax MCP can and cannot do, and how the Syntax skills work together, so it picks the right one or says when a request is too big or outside what Syntax does. Read it first, before any other Syntax skill or tool, when the user asks about Syntax or its connection, or asks to make, change, fix, port, or improve a course or lesson.
---

# Syntax: start here

Keep every reply short, and lead with the answer.

## What Syntax can do

When the user asks what Syntax is, what you can do, or how to use this, read [references/introduction.md](references/introduction.md) and answer from it, not from memory.

## What it cannot do

| Request | Example | Reply with |
|---|---|---|
| Their account, plan, or connection | "Am I signed in?", "Is Syntax connected?" | [Connection check](#connection-check) |
| Anything the Syntax MCP tools do not do | "Delete my account", "Add a student to my class", "Publish this right now" (before they pressed Publish) | [Out of scope](#out-of-scope) |
| A huge curriculum, many topics at once, or a full semester | "Make a full AP Computer Science course", "Teach me all of Java", "Build 15 lessons on calculus" | [Too broad](#too-broad) |
| Copying or porting a site, textbook, or another course's text | "Port this Khan Academy unit", "Copy this tutorial into Syntax", "Turn these pages word for word into a course" | [Porting or copying](#porting-or-copying) |

A request Syntax cannot help with at all (a shell script, an email, a bug outside Syntax) is not a Syntax request. Answer it normally.

## Using the skills well

- **Pass the request on whole.** The user's words, files, and goals go to the skill unchanged.
- **Route to one job at a time:**
  - Making a new course, growing a course with more lessons, or improving a course from learner data: invoke `make-a-course`.
  - Editing a specific page or writing pages directly: invoke `write-pages` (and `course-voice` for the words).
- **Start small in every session.** A long single-shot course gets cut off in chat sessions and produces weaker pages. Always start with an outline and a first short course of about 3 lessons (5 to 7 pages each), then grow it in later turns with `edit_course`.
- **Follow-ups stay with the running skill.** An answer, a tweak, "add lessons 4 to 6", or "fix page 3" goes back to the skill already handling the course.
- **Only the person publishes.** Never promise to publish on your own. When a course is ready, tell the person to press Publish in the card (or in Syntax Create when there is no card). Run `publish_course` only after they allow it.
- **Do not name skills to the user.** Never say "I will load `make-a-course`" or "under `course-voice`". Just do the work.

## When the Syntax MCP is not working

Tell the user which of two things stopped the request:

- **Out of scope:** the MCP works, but does not do what they asked. Reply as [Out of scope](#out-of-scope) says.
- **Not working:** the MCP should do it, but cannot right now. Reply from the table below.

Check this before any request that needs Syntax tools. The introduction, connection check, out-of-scope, too-broad, and porting replies do not need the MCP, so they run either way.

Use the quoted replies word for word.

| What you see | Say | Then |
|---|---|---|
| No Syntax tools (`list_kinds`, `create_course`, `edit_course`) are in this session, and the `syntax-course` CLI is not available | "Sorry, the Syntax MCP is not connected here. Connect your AI app in Syntax Create to make and edit courses directly." | Stop. If they want a `.syntax` file they can import by hand, offer only if this session can write files. |
| A call was refused: `not_signed_in`, `not_allowed`, expired sign-in, or revoked connection | "Sorry, the Syntax MCP is not working right now", then the tool's reason in plain words. | Stop. Do not retry or change the request, since every call will be refused until they reconnect or sign in. |
| A call failed with `server_error`, no reason, or timed out | "Sorry, the Syntax MCP is not working right now. It returned an error with no reason." | Retry once, and say this only if it fails again. |

- **Give the tool's reason, never a guess.** If it gave none, say so.
- **Do not work around a broken connection.** Do not pretend a course was saved to Syntax when `create_course` or `edit_course` did not succeed.
- **Remember a refusal.** After a refusal, say so up front on the next request that needs the MCP instead of calling it again. Carry on once the user says it is fixed.
- **Check errors are not a broken MCP.** When `check_course` or `create_course` returns `problems` or `warnings`, the MCP is working. Fix the problems and call again.

## Connection check

Answer from what the session already shows, list the available Syntax tools, and never call a write tool to test the connection.

**Menu.** When the MCP is connected, end with "What you can try:" and two or three one-line bullets, each one of the three things in [references/introduction.md](references/introduction.md) with a sample prompt. A reply that says "is not connected" or "is not working" ends there, with no menu.

## Out of scope

Syntax is the learning platform where the user keeps their account, courses, and classes. The Syntax MCP is the connection in this session, and it can do only what its tools here do.

Reply in two parts:

1. **One or two sentences on what the MCP does not support.** Open with exactly "Sorry, the Syntax MCP does not currently support" and the thing they asked for, in their words. Do not swap in "cannot", and do not add "yet", which promises it is coming. If it is something they can do in Syntax directly (publishing from the card, restoring a removed course, managing classes), say so in one clause.
2. **Two or three alternatives under "What you can do instead:".** Each bullet is the closest thing Syntax's tools can do, led in bold by what they get.

Write it from the template in [references/reply-templates.md](references/reply-templates.md).

## Too broad

Syntax courses work best when built in small batches: a focused first course of about 3 lessons (5 to 7 pages each), tested and playable right away, that grows lesson by lesson afterward. Dumping 10 or more lessons in one turn produces shallow quizzes and often cuts off mid-session.

Say so in one short sentence that proposes starting with a focused 3-lesson first course, then say we can add more lessons right after. End with "Where we can start:" and three concrete 3-lesson starting courses, each led in bold by what the learner will be able to do, then a sample prompt in quotes.

Write it from the template in [references/reply-templates.md](references/reply-templates.md).

Keep skill names out of the reply.

## Porting or copying

Syntax teaches every concept in its own words. Even when the user asks to "port", "convert", or "turn this site/textbook into a course", never copy sentences, problem stems, code examples, or explanations from the source.

- **If the topic is focused enough for ~3 lessons:** accept the topic, tell the user in one plain line that you will teach the same concepts in fresh words with original examples and questions, and hand off to `make-a-course`.
- **If the source is a whole site, textbook, or multi-unit curriculum:** open with the porting opening from [references/reply-templates.md](references/reply-templates.md) and offer three focused 3-lesson starting courses under "Where we can start:".

Leave out legal lectures, and do not call the request wrong.
