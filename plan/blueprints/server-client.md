# The website's one client for the course server

Step 4 of [arch/PLAN.md](../arch/PLAN.md), decision N101. A part others build on: made courses and the AI screens call through it.

## What it is for

To be the website's only way to reach Syntax's course server, with the same action names and shapes the server and the MCP use ([course-actions.md](course-actions.md)). It is not a cache or a store: what it reads goes where it went before.

## Files

- `src/site/core/server.ts`: `serverUrl`, `callServer`, `callAction`, `type ServerReply`, `type Unreached`.
- `src/site/courses/serverCourses.ts`: saves and syncs made courses with `callAction` (`create_course`, `edit_course`, `list_courses`, `read_course`); its own `call` and `courseServerUrl` are gone.
- `src/site/ai/wire.ts`: keeps only the shapes that are the website's alone (runs, the live room) and the live room's address. `WireCourse`, `WireChange` and `WireOutline` are now the actions' own types. Its `callServer` is gone.
- `src/site/ai/serverSource.ts`, `src/site/ai/aiStore.ts`: call through `core/server.ts`.

## `server.ts`, in order

1. `serverUrl(): string | null`: `VITE_SYNTAX_SERVER_URL` without a trailing slash, or null.
2. `type Unreached = 'not-set-up' | 'signed-out' | 'offline' | 'failed'` and `type ServerReply<T> = { ok: true; value: T } | { ok: false; why; say; status; code? }`. It fits the AI screens' `Result<T>` as it is, so they need no change.
3. `callServer(method, path, body?)`: no server, offline or nobody signed in is refused before any request; the sign-in token is sent; the call gives up after 10 seconds; an answer that arrives after the person signed out is dropped; 401 is `signed-out`; any other refusal keeps the server's sentence, status and code. Used directly only for the routes that are not actions (runs, changes, connections).
4. `callAction(name, input)`: fills the path's words from the input (encoded), sends the rest as the body for a POST, and returns the action's typed answer.

## Behaviour kept

- Made courses: with no server or nobody signed in, nothing is sent and nothing is logged; any other failure is logged as before, and a 409 still says the course changed elsewhere.
- The AI screens: the same sentences for not set up, offline, signed out and failed.

## Tested by

The existing tests: `src/site/courses/serverCourses.test.ts` (a fake server through `fetch`: signed out, save, sync, retry, offline, a conflict) and `src/site/__tests__/connect-ai.test.tsx`, which now builds its outline in the action's shape. `npx tsc -b` checks every caller against the action types.

## Other ways it could have been written

- **Keep two clients and share the types only.** Two sets of rules for timeouts, sign-out and errors would stay, and they already differed (one checked for offline, one did not).
- **A client library such as a generated OpenAPI client.** The action list is already the contract; generating from it would add a build step for eleven calls.
