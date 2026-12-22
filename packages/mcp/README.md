# Syntax's MCP

How an AI app such as ChatGPT or Claude makes a Syntax course: the tools, the skills, and what the course card is sent.

- `src/connection.ts` is all it needs from a course server. `server/src/mcp.ts` supplies it, in process.
- `src/http.ts` turns one request into one answer. Nothing is kept between requests: a session is its id (`src/session.ts`), so any server can answer any request.
- `src/tools.ts` has one tool per action in `packages/course/src/actions.ts`. `src/words.ts` is what the AI reads; `src/card.ts` is what the card gets.

`npm ci && npm test` here tests the package alone. `server/test/mcp` tests it with the real server and a real MCP client.
