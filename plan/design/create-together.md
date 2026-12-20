# The three parts as one thing

The server, the chat card and Create were built side by side and first met on 2026-12-20. Each worked alone, and they did not fit. This page holds what their holders have agreed. It says what is true now; when an agreement changes, its line is rewritten.

## Where they did not fit

| # | Between | What was wrong | Who leads |
|---|---|---|---|
| 1 | Server and card | The card draws `structuredContent.show.window`, a whole `AiWindowJob` with its pages. The server sends `_meta.syntax`, which is ids only. With a real AI the card would be empty. | Server |
| 2 | Server and card | The server names no `ui://` resource and no tool points at one, so no chat would open the card at all. | Server, with the bundle from the card |
| 3 | All three | Three sets of words for how a job stands: the server's `working`, `finished`, `stopped`; Create's `working`, `done`, `stopped`; the card's nine phases. | Server |
| 4 | Card and server | Words a person changes in the card are kept in the chat's own storage and told to the AI. They are never saved to the course, so closing the chat or the AI's next edit loses them. Saved through the AI's connection they would count as the AI's, and undoing the AI's run would take the person's words back too. | Card and server together |
| 5 | Card and Create | The card's Publish opens `#/course/<id>#publish`. Create has no such address, and its Publish window opens only from inside the page. | Create |
| 6 | Card and Create | Two editors for a page's words, two sets of names for the page kinds, and two small drawings of a page, which will drift apart. | Create and card together |
| 7 | Card and server | The card knows three AIs by a fixed word. A connection has whatever name its app gave. | Server |
| 8 | Server and Create | A chat rarely closes its session, so a job can say Working long after the AI stopped. Create and the card must both show Stopped from the same fact. | Server |
| 9 | Server and card | Two blueprints for one thing: `blueprints/mcp.md` and `blueprints/mcp-server.md`. | Card |

## Agreed

Nothing yet. One line each: what holds, where it is in the code, and who agreed.

## Done together

| | What is shown working, with no pretend part between | Passed |
|---|---|---|
| A | One type for what the card and Create are told, in `packages/course`, imported by the server, the card and Create, so a mismatch fails the build | |
| B | A real MCP client makes a course on the real server, and the real card draws it from those answers alone, while Create, open beside it, shows the same course and the same status | |
| C | A person changes words in the card while the AI works: saved at once, seen in Create, kept by the AI's next edit, and still there after the AI's run is undone | |
| D | Publish in the card opens Create's Publish window on that course, one press publishes, and it is on the profile | |
| E | Disconnect in Create, and the card says so; stop the AI, and both say Stopped; go offline, and both say so and recover | |
| F | Each holder has used the other two parts as a learner's teacher would and found nothing serious left | |
