# The AI Window

Written 2026-12-13. The owner asked for a small window inside the AI's own website (ChatGPT, Claude) that shows a Syntax course being made, page by page, while the AI works, with a button to put it live. On screen that button says **Publish**.

The window is built and can be tried on Dev at `#/dev/ai-window`, where a pretend AI makes a six page course. This file says how it plugs into the Syntax MCP when that is built.

## 1. What the person sees

1. They ask their AI for a course. The AI answers in words, and under its answer a window appears inside the chat. It is a card as wide as the chat column, about 480 pixels tall, never full screen.
2. The top row holds the semicolon mark, the course name, one status line ("Making Page 3 of 6", "Checking Every Page", "Ready to Publish") and the **Publish** key. Publish stays down and grey until the course passes its check.
3. The middle shows the newest page, drawn with the same lesson pieces as the real course page, shrunk to fit. A new page slides in as the old one leaves.
4. The bottom row holds one small raised key per page, with waiting outlines for the pages still to come. Pressing a key shows that page; pressing the newest one again follows the AI again.
5. When the last page arrives, three checks tick one by one. Publish rises. Pressing it puts the course in the person's Library, and the key becomes **Open in Syntax**.

## 2. What we learned from Doop's chat card

Studied as a product, not copied (Doop is AGPL, and none of its code is used).

- **One card, the chat's own colours.** It reads the host's colour names with fallbacks, so it looks at home. Ours does the same through Syntax's own colours, which the host page sets once from its theme.
- **The card says its height.** After each change it tells the host how tall it is, so the chat never shows a scroll bar inside a scroll bar. Ours must do this after every page arrives.
- **One main button.** Doop's card has one Open button; everything else is quiet. Ours has one Publish key.
- **Missing pieces keep their place.** A frame still being drawn keeps its slot with a quiet line. Ours shows waiting outlines for pages still to come.
- **Links open through the host.** A card cannot open a tab on its own; it asks the host. Ours uses that for Open in Syntax.

## 3. How it plugs into the MCP later

The window is one React part, `src/site/create/aiWindow/AiWindow.tsx`. It draws only what it is handed (an `AiWindowJob`: name, phase, pages, checks) and calls back on Publish and Open. Nothing in it knows about a chat.

1. **The window page.** The MCP server offers one resource, `ui://syntax/ai-window-1.html`, of the kind the MCP Apps standard names for windows (`text/html;profile=mcp-app`). It is a small build of the site holding only `AiWindow`, the lesson pieces and the colours. A change to it bumps the number; old numbers stay served, because chats keep the address they first saw.
2. **Tools point at it.** The tools that make a course (start, add page, check, publish) declare that resource as their window. The host opens the window under the first call and keeps it.
3. **Updates arrive as tool results.** Each tool result carries the whole job as its structured content. The window listens for the host's tool result message (and for ChatGPT's older global, which carries the same thing) and redraws. Nothing is fetched from inside the window, so nothing waits on the network.
4. **Publish is a tool call.** Pressing Publish asks the host to call the publish tool. The host shows its own approval if it has one. The result comes back as the next job, with the phase "published".
5. **Open in Syntax** asks the host to open the course address on the Syntax site.
6. **Size and theme.** The window reports its height after every redraw, and follows the theme the host sends.

## 4. Rules it keeps

- No technical words on the window. No codes, file names or addresses.
- Never full screen. The chat stays readable above and below it.
- Motion is never cut for speed. With reduced motion, things fade instead of moving.
- A failed check says what to fix in plain words, and Publish stays down.
- The person's work is never sent anywhere until they press Publish.

## 5. Next steps

1. The MCP tools that make a course (separate plan).
2. A small build entry that serves the window page from the MCP server.
3. The bridge: about 60 lines that turn host messages into an `AiWindowJob` and Publish into a tool call.
4. Try it in ChatGPT and Claude with a real AI, on a phone and a desk.
