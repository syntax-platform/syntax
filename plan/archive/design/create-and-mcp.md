# Syntax Create and the MCP, step by step

Written 2026-12-20, when the owner asked for the prototype to start. It orders the work and says what must be true before the next step begins. What the server offers is in [../arch/MCP.md](../arch/MCP.md); the older, larger plans are in git (`git show a983b1e8^:plan/design/create-system.md`, `create-build-order.md`, `mcp-data-layer.md`, `agent-guide.md`) and lose to this page where they disagree. Classes and School are gone from all of them.

## What a person goes through

1. **No AI connected.** Create opens on the onboarding as it is today. The owner loves it: only small fixes.
2. **Connecting.** They pick Claude, ChatGPT or Gemini and follow short steps. The MCP address is behind one small button, never shown by itself. Syntax never writes a prompt for them to paste (N74).
3. **Connected.** Create now opens on one calm place: which AI is connected with its mark, whether it is working, Disconnect, and the courses in their account, each a draft or published.
4. **They ask in their own AI's chat.** A card appears in the chat and the course builds itself in it. The work is the indicator, as in Paper: an outline on the page being changed, the page filling in, and nothing said three times. They can click any page while it works, play it, and open it full screen.
5. **They press Publish.** Only a person can (N81). The card's button opens Syntax's own Publish window, where one press publishes.
6. **It is on their profile,** under their account's name, with the maker read from the account and never from the course file. The check mark belongs to Syntax's account alone.
7. **They can manage it:** rename, unpublish, take back everything one AI run did, remove, and disconnect an AI without losing what it made.

## The designs to start from

The owner prefers the older designs to the ones drawn on 2026-12-19. Both are whole and run:

- **Syntax Create once an AI is connected**, branch `trial/create-space` (`src/site/create/space/`): Your Courses, Your AI with Disconnect and What Claude Did, and Connect; a layer on a desk, a sheet on a phone. Open it with `?createPreview=connected` and press Create.
- **The AI window**, branch `feat/ai-window` (`src/site/create/aiWindow/`, `plan/blueprints/ai-window.md`): the card in the chat, built as a real MCP App, with pages arriving, checks ticking and Publish. Open `#/dev/ai-window`.
- `feat/create-runs` holds a server that takes back one AI job across courses.

They are the base, brought up to today's app and made better. A part that still writes a prompt, or belongs to School or Canvas, stays behind.

## Layers, and the gate after each

A layer starts only when the one it stands on has passed. The orchestrator checks each gate by running it, not by reading a report.

| Layer | What it is | It passes when |
|---|---|---|
| 1. The owner's words and the study | The owner's past messages about Create, Doop, Paper and the MCP, read in full; Paper, Doop, Excalidraw's and tldraw's MCP studied; one page of what we take and what we refuse | Every wish of the owner's is listed with the step above that answers it, or a reason it waits |
| 2. The data | A course belongs to one account; every change knows its account, connection and run; a run says it is working or ended; a page that is open hears each change at once; publishing and the maker come from the account | Two accounts, two connections and a repeated request cannot mix up or lose a change, proved over HTTP against a real server; nothing in it is there for a feature we removed |
| 3. The MCP's tools | `/mcp` on the course server, one tool per action | A real MCP client signs in, makes a course with every page kind, edits, is refused usefully, undoes its run; the tool list stays about 6 KB |
| 4. The picture of it | A clickable prototype of steps 2 to 7, on a desk and a phone, light and dark | The owner has opened it and likes it |
| 5. The live card | The card in the chat and its full screen view, fed by real changes | A real AI makes a course while it is watched, and a page is clicked and played while the AI works |
| 6. Create once connected, and the profile | Steps 3, 6 and 7 in the app, on real data | Every state is reachable from States: none, connecting, connected and quiet, working, stopped partway, offline, disconnected |
| 7. All of it together | A course asked for in Claude, watched, published, and opened from the profile on a second device signed in to nothing | Done once from start to finish, and recorded |

Layers 2 and 4 run side by side, because the picture needs no data. Layers 3 and 5 wait for 2; layer 6's look waits for 4.

## Who holds what

| Part | Holds |
|---|---|
| Data | `server/` except `mcp.ts`, `packages/course/src/actions.ts`, and the app's calls to the server |
| The MCP | `server/src/mcp.ts`, the card, the study and the prototype of steps 4 and 5 |
| Create | `src/site/create/`, `src/site/ai/`, and where made courses show on a profile; the prototype of steps 2, 3, 6 and 7 |

They work on one branch and talk to each other while they work: [create-together.md](create-together.md) holds what they have agreed.

## Studying other products

Paper is closed: we use it, read its public documentation and watch its public videos, and never open up its app's code. Doop is open under the AGPL: its code may be read to understand how it works, and none of it comes in (N64). The MCP Apps examples and Excalidraw's MCP are openly licensed; a piece taken from them keeps its notice.
