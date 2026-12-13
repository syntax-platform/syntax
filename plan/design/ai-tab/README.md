# Create: the space for your AI

Mockups only, not yet judged. Open `index.html`. Nothing here is product code.

The owner, 2026-12-13: once at least one AI is connected, the Create button opens a Syntax space with a connect page, pages about your AI, the courses you made with a way to manage each one, and a short list of what Syntax supports ("these are the course components"). It starts from the old Syntax Canvas placeholder (the layer with Sema that came up from the Create button), uses a swipe-away from a proven library, and has settings where each one is its own card.

## What every direction has

- **Connect.** Before any AI is connected this is the only page: Sema alone in the middle, as on the old placeholder, then ChatGPT, Gemini and Claude with who each one lets connect. Picking one shows its four steps in that company's own button names (N74). Under them: These Are the Course Components.
- **Your AI.** Sema and the AI side by side, with a light running along the line between them while it is on screen. Then what it may do, one card for each switch, what it did with Undo on the last step, and Disconnect.
- **Your Courses.** Each course with its cover, its lessons and who can open it, and a menu: Manage, Open Course, Copy Link, Ask for Changes, Delete. Manage opens the course's own page: name, who can open it, in your Library, ask your AI to change it, its lessons, delete.
- **The course components**, drawn small: Read, Choose One, Choose Many, Keypad, Graph, Match Pairs, Put in Order, Build From Tiles. These are the page kinds the courses use today.
- **The phone menu.** On a phone the Create button leaves the bar and is the first item in the menu: the three AIs on white chips, Create, and whether yours is connected. A soft ring in the three AIs' colours sets it apart. It is the same height and type as the other rows.
- **The phone bar** (`bar.html`). The wordmark takes the room the buttons leave and says less as it runs out: Syntax Dev, then S Dev, then Dev, then nothing. Opening search is what takes the room, so search and the menu never sit on the wordmark, down to 320 wide. Stable does not change now; later its wordmark is only Syntax, with the rainbow.

## The three directions

- **A. The Layer** (`layer.html`). The old placeholder grown up: the whole window rises 24 pixels and fades in over 0.28 seconds, as it did, with the back arrow in the same place. The pages are listed down the side with one light that slides between them. On a phone the list is a row under the bar.
- **B. The Sheet** (`sheet.html`). A tall sheet with Sema sitting on its top edge. Its first page is three doors; each page slides in from the side, with a back arrow in the sheet. Drag the top down past a third, or flick it, and it goes; a short slow drag springs back. In the site the sheet is vaul (MIT), which Syntax already depends on; here a few lines stand in for it.
- **C. The Room** (`room.html`). Create is a place in the site, beside Home and Library. Everything is one page of separate cards, with the parts listed beside it and lit as you read. A course opens a page of its own.

## Checked

Every control in all three was pressed in Chromium and Firefox, at 1440 by 900 and 390 by 844, light and dark: each page, a course's menu and its page, both switches, picking an AI, Disconnect, Escape, closing and opening again from the bar or the phone menu. No page errors, nothing scrolls sideways. The sheet's drag was tried with a short slow drag and a long one in both browsers. The bar was looked at 430, 390, 360 and 320 wide, search shut and open, menu open, in both browsers.

## Open

- Which direction, or which parts of each.
- The name. The button says Create, so the space and the menu item say Create too. The owner and the plan also call it the AI tab.
- What an AI may be allowed to do. The four switches are a guess at the useful ones; the server decides what is real.
- The courses shown are invented, two of them on the owner's own subject, trigonometry.
- Sema's light along the line loops while it is on screen; the build must stop it off screen (N41).
