# What an AI Is Told

Plain files. The server reads them when it starts, and hands each part out in the answer that comes just before it is needed ([teach.ts](../src/teach.ts)). Nobody has to open them, and no word of them is copied into code.

What the guide asks for, and why each thing is there: [WHY.md](WHY.md). No AI is sent that page.

| File | When it is sent |
| --- | --- |
| [general.md](general.md), The Core | With the plan, before every lesson, and with a lesson that is read to be changed |
| general.md, How a Course Climbs | With the plan |
| general.md, How a Course Opens | Before the first lesson of a new course |
| general.md, The Second Look | When the first lesson of a course is right, before it is saved: each page is asked whether it makes one move, and needs nothing no page showed. The sentences and replies Syntax is sure about are marked, and fixed in place |
| general.md, everything else | Once, before the first lesson that is written in a chat |
| [subjects](subjects/), the first part | With the plan |
| subjects, a whole example lesson | Before the first lesson, when every lesson type in it is offered |
| subjects, the second part and any others | Once, before the first lesson |
| subjects, `## Topic:` | With the plan, when the course is about it |
| [levels.md](levels.md) | With the plan, only the level of the course |
| [providers](providers/) | With the first answer about a plan, only the file of that app |
| [tools.md](tools.md) | When an AI connects, and when the person lets it publish |

## Add a Subject

Add one file to `subjects/`, for example `history.md`. New History courses can then be made. What a subject is stands in the one list, [lesson-types/subjects.ts](../../course/src/lesson-types/subjects.ts): its name, its topics, which of them a course can be about (`only`), and its lesson types. History is in it already. A subject that is not gets one entry there first.

```
# History

## How a History Idea Climbs

- what they meet first, then next

## Rules for History

- what is different from every other subject

## Topic: The First World War, Versailles

- sent only when the course is about one of these
```

1. Copy [science.md](subjects/science.md). The title is the name of the file.
2. Under the first heading, write the order a beginner should meet things in, and what they should see or do first.
3. Under the second, write only what is different from `general.md`: the words, the traps and the mistakes of this subject.
4. For each rule, add one weak line and one better line, about a different topic each time, so nothing can be copied.
5. Delete anything `general.md` already says, then read it aloud once.

`## Topic:` can be left out. What stands in brackets are other words for the same topic. A subject that no lesson type names gets the types that serve every subject.

`cd packages/mcp && npm test` reads every file and says in plain words what is wrong with it.

## The Apps

Each file in `providers/` says what that AI gets wrong and what to do instead, in bullets, at most 1,300 characters. The AI itself reads it, so notes for us stand here. What we know about the apps themselves:

- **ChatGPT** is not made to read a server's skills. It reads the first 512 characters of the instructions for certain, and both the words and the data of an answer. A free chat holds 27,000 tokens with everything in it, Go and Plus 54,000. Choosing an app counts for one message, so the person's reply names it again. Read on 24 December 2026: [server](https://developers.openai.com/plugins/build/mcp-server.md), [tool descriptions](https://developers.openai.com/apps-sdk/guides/optimize-metadata.md), [apps](https://help.openai.com/en/articles/12584461), [sizes](https://chatgpt.com/pricing/).
- **Claude** turns away tool descriptions that tell it how to behave: [review criteria](https://claude.com/docs/connectors/building/review-criteria.md).
- **Gemini** reads only the words of an answer. A free or school chat holds 32,000 tokens. It wants to know what a server is for, and where each value comes from. Whether it reads an attached file while an app is on is not known. Read on 24 December 2026: [server](https://developers.google.com/connected-apps/mcp/server-optimization), [@](https://support.google.com/gemini/answer/17209137), [sizes](https://support.google.com/gemini/answer/16275805).
- **Grok** has not made a course with Syntax yet, and the name it connects with is not known. Its bullets are what it is known for elsewhere. Check each one on its first real course and delete the rest. The server logs the name of every app that connects (`mcp.session_started`).
