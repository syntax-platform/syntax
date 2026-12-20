# The Profile Menu

Written 2026-12-13. The menu that opens from the round profile button at the top right, signed in or in the demo, on a desk. The owner: "Completely remake the dropdown for the profile. I hate the hovering thing. It's so distracting and annoying. Completely remake it to actually look really good." Three directions were shown side by side in a private preview. The owner chose **B, Sema Card**, and kept **A, Quiet List** as the compact form.

**Changed 2026-12-20 (N135):** the owner found both menus "looks terrible". There is now one form everywhere and one look for both desk menus and the phone sheet: a plain list of rows, each group on its own rounded plate (the owner: "instead of flat lines ... they should be curved"), the plates nesting inside the menu's corner. The card and the two large numbers are gone. Section 3 says what is there now; the card and the compact form below are history.

## 1. What was wrong

Seen in Chromium and Firefox, light and dark, with the demo account:

- **The hover moved.** One blue-tinted light slid between rows after the pointer (180 ms), faded in when the pointer arrived and out when it left.
- **The hover flashed colour.** The icon's grey tile turned white with a blue icon, and a blue arrow slid in 4 px from the left.
- **Sema reacted to every row.** The header Sema looked at each row the pointer reached and turned sad on Sign Out or Leave the Demo, so the face changed with every small movement.
- **The opening bounced.** The panel sprang up from 82 percent size and the rows rippled in one after another.
- **Its own copy of a menu.** It had its own panel, rows, keyboard code and motion beside the shared menu (`src/site/ui/menu`), so it looked unlike the Menu button's menu next to it.

## 2. What the best menus do

Read on public pages only: Primer's ActionMenu and ActionList guidelines, the WAI-ARIA menu button pattern, Radix Dropdown Menu (whose live example was measured in a browser), and Linear's write-up of its redesign. Apple's and Material's pages did not load and are not relied on.

- **The highlight is there at once and stays put.** Radix's example has no hover transition at all (measured: `0s`).
- **Trailing marks mean something.** Primer keeps a trailing arrow for a submenu or a shortcut and warns against using it for anything else, so a chevron on a plain link adds noise.
- **Icons on every row or on none** (Primer).
- **Leaving goes last, on its own** (Primer, Raycast's "Danger zone" sections).
- **The keyboard is the menu button pattern:** Enter, Space or Down open on the first row, Up on the last, arrows move, a letter jumps to a row, Escape closes and focus returns to the button (WAI-ARIA, Radix).
- **Less noise is the point** (Linear: "to reduce visual noise").

## 3. The menu now

- **The shared menu.** The panel, edge, shadow, corner, rows, hover, keyboard and motion are `MenuPanel` and `MenuItem` from `ui/menu`, the same as the Menu button beside it. The profile menu adds only its width (300 px) and its header.
- **The head.** Your chosen picture (your photo, or the full Sema at 56 px), your name, the account line (your email, or Demo Account) and one line, "13 lessons finished" or "No lessons finished yet", counted as Profile counts them. The same on every page.
- **Groups on plates.** Each group of rows sits on a soft rounded plate (`--sx-tint-1`, 14 px corner, 4 px inset); the menu's corner is 20 px, the plate's plus the 6 px gap, and a row's is 10 px, so every curve runs parallel to the one around it. Air, not a line, parts the groups. A row under the pointer turns one step darker than its plate.
- **The header** in either form cannot be chosen and never lights up.
- **Rows.** Your Profile and Settings on one plate, then Sign Out or Leave the Demo on its own. Each has an 18 px icon in the muted ink. No chevrons. Nothing was removed or merged. Light, dark and sounds stay in the Menu button's menu, as before.
- **Hover.** The row turns a soft grey (`--sx-tint-1`) at once: no fade, no movement, no colour. A press darkens it one step.
- **Keyboard.** A row reached by keyboard is the same grey with the site's focus ring drawn inside it, so touching rows never overlap. A pointer opening focuses the menu itself, so no row lights until the pointer or a key chooses one. A letter moves to the next row that starts with it (S, then S again, goes from Settings to Sign Out); this now works in every shared menu.
- **Sema.** It greets you once when the menu opens (a blink and a happy look, then your chosen expression) and does not react to the rows. The button's Sema looks toward the open menu, as before.
- **Motion.** Opening is the shared 160 ms fade with a 4 px drop; closing is 120 ms. Only `opacity` and `transform`. With reduced motion it simply appears and goes.
- **Leaving.** Sign Out and Leave the Demo still draw the accent circle around the button (DesktopBar), skipped with reduced motion.
- **Zoom.** At 200 percent the rows keep their words on one line, and the shared menu caps its height to the window and scrolls.

## 4. Decided

- **On a phone, one menu.** The owner merged the two on 2026-12-19 (DECISIONS N104): the phone's top bar has no menu button, and your picture opens the site menu's sheet, which is your profile menu too. It starts with you as a card (picture, name, Demo Account and lessons finished; press it for Profile), or Sign In when signed out, and ends with Leave the Demo or Sign Out. Settings is not in it: it has its own gear in the bar (N107). Home and Library are not in it either, since the tab bar holds them. It is the desk's site menu, larger: you first on your own plate (the sheet's X beside you, so it needs no title), then Create, Community and What's New, then Your Courses, Add Tools or Files and Edit Home, then Theme, Sounds and Show Sema, then Leave the Demo or Sign Out, each group on its own rounded plate (N135, replacing the stack of cards and tiles of N105).
- **No raised key inside the menu.** A menu holds only menu rows, so focus always stays on rows (Primer); a key there would be a second kind of control.
- **No library.** The shared menu already does the work. Radix Dropdown Menu was checked before (#384) and would need its own handling for the modifier-click that opens Profile in a new tab.
- **Sign Out is not red.** Signing out loses nothing and can be undone by signing in, so it is not a destructive action.
- **Fewer Sema reactions.** The engine's row, farewell and attend reactions were deleted with the hover that used them.

## 5. Not proven

- A real signed-in account was not opened in a browser; the signed-in menu is covered by the tests with a sample account.
- The grey of the hover on white (`#f4f5f7`) is soft by request; whether it is too faint for some screens is untested.
