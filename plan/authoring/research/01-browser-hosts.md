# How browser AIs read Syntax's tool replies

Read on 30 December 2026. Primary sources only. Each finding ends with what it means for Syntax.

## Gemini (Connected Apps, the web app T'jae used)

Source: [Google, MCP server optimization standards](https://developers.google.com/connected-apps/mcp/server-optimization).

- "`structuredContent` is not yet supported in the Connected Apps Platform, manually serialize your data." Gemini's model only reads the text of a reply.
  - **Syntax:** everything the model needs to take its next step must be in the text: state, next tool, exact arguments, the lesson brief. Structured data is a copy for other hosts, never the only place.
- "The response is the next prompt." A successful result should say what happened.
  - **Syntax:** each reply is written as the prompt for the next call. It opens with what happened and what to call next, before any teaching.
- "Assume this text [server instructions] will be added directly to the model's system prompt. Keep it clear, directive, and token-efficient." Describe what the server does, not how to use its tools.
  - **Syntax:** instructions stay a few lines. The workflow lives in the replies.
- "The description is the only context the model has to decide if your tool can solve the current problem." Name where each input comes from ("from the `order_search` tool"). Avoid "best judgment".
  - **Syntax:** every argument description names its source: "lessonId: the nextLessonId from plan_course or write_lesson".
- Recoverable errors are text the model can act on; crashes stop the conversation. "Don't return empty strings for side-effect tools."
  - **Syntax:** a refusal is a normal tool result with `isError: true`, one line on what is wrong and the exact call to make.
- Keep the tool count small; omit internal or meta tools. "Granular tools allow the model to chain steps logically."
  - **Syntax:** the browser list keeps plan_course, write_lesson, read_outline, read_lesson, edit_course, read_lesson_types, list_courses, undo, undo_run, publish_course. guide goes: its content moves into the replies.
- Keep IDs as strings and URLs short.
  - **Syntax:** courseId and lessonId are strings. Lesson IDs are readable slugs.

Earlier note in the repo (apps/gemini.md, read 24 to 26 December 2026): free and school Gemini chats hold about 32,000 tokens ([Google help](https://support.google.com/gemini/answer/16275805)). A course of eight lessons with 4 KB of guidance per reply uses a large share of that, which is a second reason replies must be short.

## ChatGPT (Apps SDK)

Source: [OpenAI, Build your MCP server](https://developers.openai.com/plugins/build/mcp-server), [Apps SDK reference](https://developers.openai.com/apps-sdk/reference).

- `structuredContent` is "concise data the model can inspect and use in later calls". `content` is "text or other MCP content that helps the model answer the user". `_meta` is "client-specific data hidden from the model". "Keep fields concise; the model reads them verbatim."
- "Include enough information for the model to complete the workflow without a component." "Use stable identifiers in structured results so later tools can refer to the same records."
  - **Syntax:** ChatGPT reads both, so the structured copy holds only state, IDs and the next call, never the prose a second time. The card's data stays in `_meta`, which the model never sees, so nothing the model needs can live there.
- A developer report says that when `structuredContent` is present, the model seemed to use it and ignore `content` ([community thread](https://community.openai.com/t/how-content-and-structuredcontent-in-the-tool-response-is-handed-to-the-model/1369519), no staff answer). Unconfirmed.
  - **Syntax:** keep `next` (the tool and its arguments) and a short `brief` field in structured data too, so the next call is right even if that report is true.

## Claude and the MCP specification

Source: [MCP specification 2025-11-25, Tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools.md).

- "For backwards compatibility, a tool that returns structured content SHOULD also return the serialized JSON in a TextContent block."
- Tool execution errors "contain actionable feedback that language models can use to self-correct and retry". Protocol errors are "less likely to result in successful recovery".
  - **Syntax:** a refused lesson is a tool execution error, never a JSON-RPC error.
- Cursor drops results that hold only `structuredContent`; Claude Code, Claude desktop and ChatGPT forward it ([Cursor forum](https://forum.cursor.com/t/mcp-tool-results-containing-only-structuredcontent-are-silently-dropped/167346)).
  - **Syntax:** never send structured data without the same facts in text.

## Anthropic, Writing effective tools for agents

Source: [Anthropic engineering](https://www.anthropic.com/engineering/writing-tools-for-agents).

- "Return only high signal information back to agents." Resolving cryptic IDs to readable names reduced hallucinations.
- "More tools don't always lead to better outcomes." Consolidate chained calls. Avoid overlapping tools.
- Errors should communicate specific fixes, with an example of the corrected input.
- Evaluate with realistic multi-call tasks, track calls, tokens and tool errors, and read transcripts. Many invalid-parameter errors mean the descriptions or examples are unclear.
  - **Syntax:** measure refusals per lesson and calls per course. The Gemini course from Beta took 17 writes for 8 lessons (9 refused), which this source reads as a tool design problem, not a model problem.

## What this settles

1. Text carries everything. One reply format for every host.
2. The first lines of every reply are the state and the exact next call. Teaching comes after.
3. Structured data mirrors state, IDs and the next call. It never holds teaching only.
4. A refusal is short, names the page by its id and number, and shows the exact field to change.
5. The guide tool and skill files are not part of the browser workflow.
