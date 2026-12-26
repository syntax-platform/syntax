# Decisions

What still binds, why, and what was tried and refused, by number. Code and tests name these numbers, so a number is never used again. A new decision goes at the end of its part with the next free number, its date, the reason and what was rejected. When it replaces another, shorten the old one here and move its number to the list at the end.

The long versions, with every reason: `git show e9a837bc:plan/DECISIONS.md`. Plans and blueprints from before 22 December 2026 are whole at commit `dd9c9aea`.

"The owner" marks what they decided or said themselves. What their words mean is in [docs/words.md](../docs/words.md).

## How we work

- **N3. Understand, design, prove, build.** The owner sees something real early and often, and what runs is judged before what is written.
- **N5. Private material never enters a repository**: the owner's messages, captures of other products, studies.
- **N17. [VISION.md](VISION.md) wins over a single remark.** Read the owner's words for what they were after.
- **N21. One instruction file for agents**, `AGENTS.md`, which `CLAUDE.md` loads.
- **N26. A judgement of how something looks counts only if its maker saw it.** Name the pictures.
- **N36. The order of work, and how we write.** The owner's order is in VISION.md (item 5, on the original, is N12). Write to the owner in plain words: what a person would see, no inside names.
- **N72. A change that takes away a screen the owner approved** is never merged on a helper's word.
- **N76. Before a merge:** checks green on that exact commit, and every screen it touches looked at in Chromium and Firefox, light and dark, computer and phone. Also N76: a lesson stays locked until the one before it is finished.
- **N91. Folders are named for what they hold**, and code nothing uses is deleted. Also N91: courses are found on Community, the one place to look for them.
- **N156. Four skills came from T3 Code** (MIT): `test-syntax`, `test-syntax-phone`, `record-feature-clip`, `launch-video`. Credit in THIRD-PARTY-NOTICES.md.
- **N187. Finished plans leave the repository** (owner: "take out thousands of lines of old code. I don't care if we need it again"). What a plan taught becomes a decision here or a comment beside the code. Rejected: an archive, which agents read as if it were current.

## What may ship

- **N10. Only our own work, or openly licensed work with its notice kept.** The original's fonts, catalogue, lesson text, sounds and animations do not come back.
- **N11, N32. The private study of a leading learning product** may shape Syntax in our own words. Its code, styles, text, pictures, sounds, fonts and name never come in.
- **N12, N13. Nothing the owner tuned may get worse**, proved side by side with the original (tag `baseline-original`). The lesson page is the exception: it was rebuilt to a higher bar, keeping only the graph with its slider (N55).
- **N133. The course tool is on npm as `@syntax-platform/course`**, Apache 2.0 (the owner's choice), published by `publish-course.yml` when its version is raised, with no stored token. The licence of the rest of Syntax is still open. Rejected: an unscoped name; publishing on a tag.
- **N169. Create's workspace is built on Doop's canvas code, and only it is AGPL-3.0** (owner). `src/site/create/workspace/` has its own licence, and nothing imports it except the one route that mounts it, so the rest keeps its own. `workspace-boundary.test.ts` holds this. Rejected: growing the chat card from it, which would make the card AGPL.

## Speed and motion

- **N41. Smooth before fast.** Animate only `transform` and `opacity`. Nothing loops off screen. No blur behind something that scrolls (but for N223), no layout reads while scrolling or animating. A change to a page is measured scrolling at a 4x slower processor.
- **N223. One acrylic, on small things only** (owner: "visually it'll look mostly the same and that's intentional, but if you look closely there is a lot more polish"). A menu, the phone's row of places, the tools over the Library's list and the bar over code are made of the same few tokens, so they may blur what scrolls under them. Nothing larger may, and scrolling is measured with it. The page behind an open drop-down or sheet stays recognisable (owner: "only slightly blurred, just a little bit tuned to be tasteful, like a depth of field effect").
- **N45. Speed never removes motion the owner can see** without their yes.
- **N103. A wait looks like the page that is coming**, shows only after 120 ms, and the page settles in.
- **N192. What you have is on this device, and the account follows** (owner: "loading the statistics takes seconds, rewrite it"). Screens draw courses, progress and statistics from the device at once and never wait for the network. A device new to an account waits for the first answer; somebody else's copy never shows; signed out there is none. The account stays the truth, and what is not saved yet is never dropped. Rejected: hiding the copy until sign-in, progress and courses had all answered.

## Courses and lessons

- **N56. The course page and lesson screen follow the original's**, driven by course data, under Syntax's names.
- **N57, N60, N101. One course core** (`packages/course`). Every change to a course, from any door, is one of its named, checked edits. The server's actions are written once (`actions.ts`), run through one door (`server/src/door.ts`), and are the MCP's tools. Progress is never in the course document.
- **N58. A course file ends in `.syntax`.** `.syntaxcourse` and `.json` still open.
- **N67. One lesson loop.** One thing to do, Check, the answer with its reason, Continue, and a missed page comes back near the end. A kind of page supplies only how it is drawn and judged.
- **N70. An edited lesson keeps your place** on every page that did not change.
- **N124. Course is the word for the whole thing**, on screen and in addresses. Older `/lesson/<id>` links still open.
- **N128. Syntax's own courses live in the official course repository.** `courses/official.json` names one commit and each file's hash, and `npm ci` fetches and checks them. Rejected: a git submodule; loading them in the browser.
- **N182. On a phone the words keep one size and only what is pressed grows** (owner: "it also makes the text size inconsistent"). What is left over stays at the foot, where a verdict rises, so a check moves nothing. Rejected: words that grow to fill the page; answers at the foot of the screen.
- **N183. Code in a lesson is written in CodeMirror 6 and run in a sealed worker**: a sandboxed frame with no address, no network and a two second limit. The author's solution must pass the same tests first. Run is free; only Check judges. Rejected: Monaco (no phone support); running code on the server; running Python, for now (several megabytes).
- **N184. The showcase (`/showcase`) holds only real lesson components**, so what looks wrong there is wrong in a lesson.
- **N200. A lesson has one set of sizes, and they follow the screen** (owner: "we need a shared dynamic" system; `lesson/sizes.css`). No part has sizes of its own for a phone, and a test refuses one. No screen is laid out narrower than 360: a smaller phone shows that layout smaller.
- **N208. In two kinds of page Syntax works out what is true, and the author never does** (25 December 2026). In `change-and-see` the author gives controls, short formulas and a goal; in `solve-clues`, the things in their right order and clues. Syntax tries every setting or order when the page is checked, refuses a goal nobody can reach or a clue that is not true, adds the clues a puzzle lacks without changing one that was sent, and makes every reply and hint from what the learner did. Why: courses AIs made were weakest on what the learner does and on being right. A setting or order count is limited, so a page opens at once on an old phone. Rejected: an answer written by the author, which can be wrong; clues with no order beside them, because clues can agree with each other and still put Mars nearest the Sun (only in a course on puzzles, where the people are made up, do the clues decide the order); a random or running simulation, which nothing can check.
- **N209. A page of code has one button, and one place that shows what came of it** (owner: the code lesson "must be completely remade", "the most core important lesson type"; 25 December 2026). The lesson's own button says Run until the code is right, then Continue. The start may be run too, and is not judged. A run that does not pass costs nothing. What was got stands over what it should be, with only the difference marked, for one case at a time. Code put together from pieces (`put-in-order`, `fill-gaps`) runs too once it is checked, right or wrong, unless the author's own answer cannot run by itself. Behind the Lab `oneRunButton`, on for Beta.
- **N210. Python in a lesson is our own build of MicroPython** (`packages/course/python`), never the ready-made one: there `import js` reaches the page around it. Ours can say, ask, draw a random number and tell the time left, and nothing else. The same build checks the author's solution on the server.
- **N211. A web page the learner writes is read by our own small reader** (`packages/course/src/parts/code/web.ts`), the same on the server and in the lesson, so an author's solution is checked with no browser. It names the first mistake and its line, where a browser would hide it. The page itself is drawn in a frame that runs no scripts. Rejected: a whole browser on the server; asking the frame, which would need scripts.
- **N212. A Python program that asks is run again from the start with every answer so far.** Python cannot wait inside the sealed worker without a shared memory that would close Syntax to the pictures and frames it uses. The same seed keeps chance the same, so nobody can tell. Rejected: rewriting the program to pause; answers typed before it runs.
- **N213. A course's picture is one thing, sculpted by Syntax, and the AI only says which** (owner: "build a really reliable system that gives course covers", "NO EMOJIS"; 25 December 2026; off by default, Settings, Labs, Course Pictures; `packages/course/src/pictures.ts`, `src/site/pixelCards/sculpture.ts`). In its plan the AI names five things with their colours, "red guillotine", and the first that is one of 3,300 openly licensed drawings, collected once and kept here, is drawn as a solid object on the course's colour. A subject that is a thing itself shows that thing, and a word with two meanings (`VAGUE`) counts only when all of its words are known. The course's name says its subject by its own word, or the plan is refused (`names.ts`): a learner should know from the card alone what it teaches. The course keeps a name like `guillotine-in-red`, so its format did not change. Rejected: an AI drawing the pixels itself (4 of 12 could be recognised), searching image libraries while a course is made (half refused or stopped after a few questions, and photos turn to mud when small), and emoji.
- **N215. Every page of a lesson has one composition** (owner: "so many polish issues in our MOST important lesson types"; 25 December 2026). The question is a plain sentence at the left edge of what is handled. Nothing small ever stands over it or over a title (owner: "i dont like the subtext over the big bold titles"): its words keep the order they were written in, all in one size, with what is asked last; past 200 letters what is asked is a paragraph of its own (`Question`). Words have three sizes, `--say`, `--words` and `--read` (`lesson/sizes.css`). A page is one group: 16 px from the question to what it asks about, a little more from a picture to its answer, one width (720), and the room left over goes round the group, a little more under it than over it. Nothing moves when an answer is checked: what a program prints and the reply have their room from the start. The reply stands over the button and never repeats what the board shows. A verdict colours the foot and the answer, not the frame. Rejected: each kind with its own columns, edge and sizes.
- **N224. The learner chooses where a question stands to its picture: left, on top or right** (owner: "i like my question on the left in lessons but make it a toggle on applicable lessons in the three dot menu, frosted out in lessons when not applicable", and "you should be able to click a arrow on desktop or swipe on mobile to see the third option, on the right side"; 26 December 2026; `fitSides` in `lesson/screen/fit.ts`, `SideChoice`). Left from the start, saved with the account like Sounds. The menu draws the three as small pages and stays open, so the page is seen to change. A page gets a second column only where its picture stays as large as it is, and has its question on top only where a large picture still fits under it. Where nothing can change all three are grey and say why: a narrower screen, code (which stays on the left), or a page with no picture.
- **N216. A course says who it is for, and is taught at that level** (owner: "why am I learning grade school", "Every course should have a grade"; 25 December 2026; `packages/course/src/level.ts`, `directions/levels.md`). Elementary, Middle School, High School, University or Professional, and Beginner, Intermediate or Advanced for what nobody studies in a grade. The AI asks for it once, in a short list; in Claude it chooses and says so, and asks no grade, year or age. An AI is handed only the lines of the level chosen, with one explanation written at it. They try first, then one text page says what it is and why, about the case they just did and with its numbers: one thought, 30 to 90 words (110 from high school up), a line or two beside a picture, and three pages to do for each page to read (`TELLING` in `packages/course/src/said.ts`). At 40 words pages only named things; at 175 they gave a second and a third thought and read as generated. The level is kept in the document but travels beside it, and `read_course` gives it only to a caller that asks, because an older Syntax refuses a course with a field it does not know. Rejected: a grade in numbers, which means other things in other countries; the level inside `description`.
- **N217. A long text is a page kind of its own, `passage`, read in pages and open again from every question after it** (owner: "separating pages, with a back button, maybe like that for English passages", "auto convert and give a warning"; 25 December 2026; `packages/course/src/kinds/passage.ts`, `src/site/lesson/parts/passage`). The screen cuts the pages, at sentences and lines, so one text fits any screen and the letter size set in the browser; the place kept is the sentence, not the page number. On a computer it is an open book of two pages, and a question takes the right one while the left stays where it was read; on a phone it opens over the question. The words have one size and break at the same places in both, because a reader finds a line again by where it stood. A text page over 120 words (`TEXT_PAGE_HOLDS`) becomes one when an AI or a file sends it, with a notice and no refusal; what a person typed and what is saved are never changed. An AI whose tools have a card without the kind gets none and hears of none, told by the rules packed in that release (`server/src/tools.ts`). Rejected: a refusal; cutting when the course is made, which fits one screen only.
- **N218. A page kind is offered to an AI only when it is finished** (owner: "clean-room reimplement all", "making them all exceptional"; 25 December 2026; `packages/course/src/offered.ts`). One list; the plan's advice, the kinds, the examples, the refusals and `read_kind` follow from it, and a test reads all of them for other lists. What exists still opens and can be changed. While `change-and-see` is not on it, an idea is found out on two or three small questions about one thing, one thing changed each time, so the same question may come three times with other numbers. Rejected: a switch between few and all, because the kinds are finished one after another; hiding a kind in some answers only.
- **N221. A card in a chat leaves out no page** (25 December 2026; `packages/course/src/standIn.ts`, `server/src/tools.ts`). A released card skips a page it does not know, and the question after it then asks about something nobody saw. The page rules packed in each release say what its card can show, and the server sends the rest as a page of words that says where to play it. An AI cannot save those words over the page. Rejected: a list of what each release knows, kept by hand; refusing the course.
- **N219. Every way to answer that the best lessons use, rebuilt as our own, each perfect before it ships** (owner: "we are making way too many sloppy lesson types instead of having a few that are perfect", then "we need to clean-room reimplement all of them ... making them all exceptional"; 25 December 2026). The most used come first: tapping, tiles and typing carry two of every three questions, and pages of sliders are almost never used. One person describes what theirs does, in words; another, who has not seen its code, builds ours. An AI is offered only the kinds that are done; the others go on opening in saved courses. How: `.claude/skills/lesson-types`.

## Making courses with an AI

- **N220. A course has a type first, and only finished types can be made** (owner: "each course should have a type of course you have to define first, and course types we haven't perfected yet will be blocked from being made, so right now only cs or math"; 25 December 2026). The type is the course's subject. The server refuses an AI's new course of any other type and tells it what to say. Courses that exist open, change and can be finished; what a person adds from a file is theirs. A type opens in `packages/course/src/course-types.ts`. A course also has a subtype, such as Algebra or Python, only when one truly fits; left blank, it shows as Unknown (owner). There is no second field: the subject is the type or the subtype, and `packages/course/src/subjects.ts` knows which, so every released reader still opens every course.
- **N74. Create shows how to connect an AI** and writes no message to paste. The address shown is always `mcpAddress()`.
- **N81, N163. Only the person decides to publish** (owner). In the card they can allow their AI to publish that one course, once, within 30 minutes; the person can take it back. An AI never replaces their public name. Rejected: a lasting permission; an AI that can never publish.
- **N130. The MCP's tool list stays small**, because an AI reads all of it before it does anything. Rejected: every page kind's whole schema (77 KB).
- **N131, N139. The command line is for an AI**: the MCP's actions by the same names, `--json`, exit codes 0, 1 and 2, and no questions. The drawn view for people was taken out (the owner: a person will not use it).
- **N159. One home for each fact about a course on the server.** Publishing makes a numbered release; taking a course back hides it and loses nothing. Every change knows its account, its AI connection and its run. Disconnecting an AI ends its access at once.
- **N160. Create opens on your courses once an AI is connected** (owner): Your Courses, Your AI and Connect. Syntax writes no prompts. Drafts saved by the older editor still open.
- **N162. The chat card adapts `excalidraw-mcp` (MIT).** Rejected: a message bridge of our own.
- **N185. An MCP session lives in its id.** Each request stands alone, so a deploy never ends an AI's conversation.
- **N188. An AI's course is refused when it would teach little**, and the refusal says the fix (`craft.ts`). A person's own course is only warned: it is theirs. Why: the first two courses AIs made were 55% and 63% pages of text, and telling them to do better was not enough. Rejected: one long skill; a score.
- **N190. The card in a chat is the lesson** (owner): one real page to play, the course's name, which lesson it is, and one key. Nothing in the card edits a page. Only the newest card is a lesson. The card's old address still answers, because chats keep it.
- **N194. The MCP has a repository of its own, and the server runs two of its releases** (owner). Written in syntax-platform/syntax-mcp; the server holds one built file of each in `server/mcp/` and answers at one address. Beta's website gets Beta's, every other connection Stable's. The course rules stay here and are sent there. Rejected: fetching it during a deploy, because that repository is private.
- **N210. The MCP is written in Syntax again, in `packages/mcp`** (25 December, in place of the first half of N194; the owner: "the mcp ... and relation to the codebase" matters most). Its repository stays, as a copy a merge fills. Beta's website gets this code, and Stable's gets one packed file that is moved up on purpose. Why: 900 lines lived apart from the 17,000 lines of rules they speak for, so every change to a lesson had to be sent, packed by hand and joined again, and two fixes were nearly lost that way. Rejected: one MCP for everybody, because an AI should meet new tools on Beta first.
- **N196. An AI plans a course before it writes it, and learns to teach from the answers to its own calls** (owner: "word dense, not explaining any of these terms, not like a proper planning out system"). ChatGPT is never made to read a server's skills, but every AI reads the answer to its call. `plan_course` answers with how that subject is taught; `write_lesson` takes one lesson and answers with the next one's plan. Whether a change helps is measured (`server/bench`), not argued. Rejected: a longer guide; a whole course in one call.
- **N197. The command for an AI with a terminal is its own repository** (owner; syntax-platform/syntax-cli), with no rules of its own. `syntax-course` stays here, for a course that is a file.

## The server and saved work

- **N64. One small Node service** (`server/`): Hono, Postgres through Drizzle, PGlite in tests, Clerk for sign-in. Learners download none of the editor's code.
- **N116. The course core alone reads a course file**, and what an AI reads is small: a change answers only the change.
- **N147. Sign Out lets go of the account only once Clerk has signed out** (owner: signing out "signs me back in"). One that fails keeps the person signed in and says so.
- **N149. A signed-in person's Library is their account's**, on every device. A lesson of a course that is not in it offers Add It. Rejected: a device's courses joining the account. What shows before the account answers is N192.
- **N164, N176. One saved record, one account sync.** Courses and progress are in `syntax.course.state.v1`; signed-in progress is in Postgres. An empty list on the account never empties a device. Work an account could not send is put aside when someone else signs in there, and given back.
- **N186. Syntax reads what Stable 0.2.1 saved, and nothing older** (owner: "remove all legacy stuff, backwards compatibility"). `savedByStable-0.2.1.json` is what that build wrote; `olderShapes.test.ts` must keep opening it, and the next Stable replaces the file. Older keys stay in the browser, untouched and unread.
- **N191. One log, one id, and a report anyone can send** (owner). The site gives each call an id and both sides write it down. The log keeps ids, codes and times, never a name, an address or an answer (`packages/course/src/reports.ts`). Report a Problem sends the log on one press and asks for words after.
- **N193. One door runs Syntax, and an AI goes through it too** (owner; [admin.md](../docs/running/admin.md)). Owners are named in the hosting settings, admins in the database. The server, not the AI's instructions, decides what an AI may do now, must ask for, or never can. A change and its entry in the record are one transaction, and the record cannot be edited. What people wrote reaches an AI marked as theirs. A banned person can still learn, read their things and delete their account. Rejected: roles in Clerk; a password; approval by a sentence in the chat, which an AI can write itself.
- **N195. How Syntax is run is a system of its own** (owner: "admin should be a separate system in a private repo"). The portal, admin tools and record are in the private syntax-platform/syntax-admin, a service beside the course server with no public address. Syntax keeps the doorway (`server/src/admin.ts`): who has power, and handing their calls on. The portal opens in a whole window of its own, with a way out. Only Syntax changes its own tables. Rejected: a second website to sign in to.

## Dev and releases

- **N143. No made-up data and no demo** (owner: "slop"). States and tests use Syntax's real courses.
- **N148. States opens every state a builder needs, each one real** (owner). A test opens each one and fails if a screen's state has none.
- **N155. Dev has a home of its own** (owner: "why is dev using the same state as the real Syntax"). Any page that says Dev opens on Dev's own account and keeps everything under `syntax-dev/`, so it can never read or change a real account's saved work. Dev's account is in no Beta or Stable build; `scripts/check-build.mjs` proves it. Rejected: a prefix in each file that saves; a separate address for Dev.
- **N161. States stays open until its X is pressed** (owner: "not when I click a state").
- **N170, N172. One release workflow, numbered as T3 Code numbers** (owner; [releases.md](../docs/running/releases.md)). Which channels there are, and when each is made: N222. Beta and Stable sign in to `production`. `main` takes only pull requests, after one check, **CI**. Rejected: a branch per channel; deploying from a folder on somebody's computer, which once left the live server matching no commit.
- **N222. Alpha for every merge, Beta once a day, and Stable closed until 1.0** (owner: "close off ... stable for now. We actually have alpha, beta, and then stable"; 26 December 2026). Alpha has a server and courses of its own, so it can break without touching real work, and is opened by a small button after a warning. A robot plays each Alpha in three browser engines before it may become Beta. While Stable is closed Beta is what `app.syntax1.one` serves, so nobody's link or progress moves. One button goes back a release, which is why a migration only adds. Rejected: Alpha on the real server; a Beta for every merge, which gave people whatever was merged last.
- **N179. The middle number is a new look, a new part or a new database shape; the last is fixes.**
- **N180. A Lab has one stage**: `opt-in`, `beta` or `default` (`core/labs.ts`). The browser saves only what a person changed. Dev follows Beta's.
- **N82. Every pull request gets a preview link.**

## Every screen

- **N48. Clerk's screens wear Syntax's look** (`clerkTheme.ts`).
- **N68. A tab is where you are.** The address alone decides which is lit.
- **N77. Small words on colour have a contrast of 4.5 to 1 or more.**
- **N79. Every icon button is the shared `IconButton`**, and a press moves nothing round it.
- **N85. A lesson draws with the site's own colours**, from its tokens.
- **N86. One page shape**: every screen uses `Page` from `ui/page`. One raised key on a screen.
- **N93. Every pop-up closes with a swipe down on a phone.** Use `Sheet`, `MenuPanel`, `Dialog` or `ConfirmDialog`; `popups-swipe.test.ts` fails otherwise.
- **N98. One tab library** (`ui/tabs`).
- **N110. One on/off control**, the shared `Switch`.
- **N117, N171. A page that can fit the window does** (owner: "why can I scroll on my library page when it could fit all on my page"). Space gives way before words or controls, in CSS alone; past the least size it scrolls, and nothing is hidden to fit. A page with nothing to scroll stays still under a finger (`useStillPage.ts`). Rejected: a script that shrinks a page; shrinking words.
- **N134. A press answers at once**, and a quick flick off the bar picks nothing.
- **N137. Pop-ups keep Tab inside and fade out.**

## The bar, Home and the pictures

- **N178. Syntax is one full-screen place of our own.** A close conversion of osu! was "like a clone of osu, but worse" (owner). What stays from osu! is how things move, with ppy's notice where its code is used. A lesson has the window to itself.
- **N181. Between Home and a page the real page moves**, never the browser's held pictures of it, which iPhone browsers draw out of place. Pressing the S on an open Home closes it to the S alone.
- **N198. One picture by a real pixel artist stands behind everything, another each day** (owner: "just get art online", "going on home stretches it weirdly"; `shell/space/scenes.ts`). It stands in the same place behind Home and every page, in whole pixels, never stretched. Only art whose licence lets a public repository hold it, with its credit. Rejected: skies painted by our own script; a picture for each page.
- **N203. A phone has the same row as a computer, at its bottom edge** (owner: "you removed everything special about the UI", "revert to that and just make it a bit bigger and better"; `shell/row/`). Home shows the places between the halves of the S; a page has the house beside them. The place under the finger lights at once. Rejected: tabs with icons, a light behind a tab, one flat bar.
- **N206. Home is not a name in the bar** (owner: "why is Home now a tab, it's broken"). v0.2.30 kept the S open round Home, Library, Community and Create; on a page its halves read as brackets. It was undone the same night. A page has the house, and only Home has the S. A better move between them must keep both.
- **N207. Menu and Profile are one panel that slides in from the right, a sheet on a phone** (owner: "the quick settings menu I didn't want changed, just some improvements"; the Profile drop-down "is terrible"). Rejected: the bar's own ground coming down as a menu; settings as pictures to press.
- **N127, N154. The bar of a lesson on Dev and Beta is a sky**, a day in light mode and a night in dark: teal on Dev, violet on Beta. It changes no size and no control. The idea is T3 Code's (MIT); the drawing is ours, because their trademark policy keeps back their look. Rejected by the owner: a strip above the bar; outlines round its controls ("way too intense").

## Library, Community and Profile

- **N173. A course your AI just made is the first thing in the Library** (owner), until it is opened once, anywhere.
- **N106. A course has one picture**, its pixel picture, everywhere.
- **N89, N99, N102. Community is where courses are found and added.** A link to one opens at `/get/course/<id>`. A course in your Library is marked Added. Profile's tabs, Edit Profile and Account share one row.
- **N122. The official check belongs to an account**, and the server says who has it. Rejected: trusting the author's name in a file (owner: "a sign of a bad system").
- **N125, N158. Community has its own tabs, and they are the only bar held while scrolling** (owner). A subject has its own address, and a maker's name opens their profile. A pressed screen opens at its top; Back returns to where you were. Rejected: a dropdown of makers.
- **N46, N80. The planets on Profile only turn.** Pointing at one slows them and never stops them.
- **N96, N136. Edit Profile shows each change on the profile behind it** and saves nothing until Save. No figure is said twice.
- **N111, N112. Your picture is your choice** (`profilePicture.ts`). N112 also lights Sema as one solid body.

## Signing in and starting

- **N138, N140. Someone signed out never sees the inside of the app.** The sign-in screen shows at once, with Back to Landing. Rejected: waiting for Clerk before drawing anything.
- **N201. A new account sees one screen: four lessons, and pressing one opens it.** Nothing about Syntax is explained before a lesson. Back never leads to being welcomed again.

## What's New and the landing page

- **N199, N205. What's New has one entry for each version, with a banner made from its number** (owner: "every version should have a banner", "bigger ui updates are required to have a cool picture"). Git measures how much of the screen changed; if it is a lot, a Stable release is refused without a picture of the real app by day and by night, or a written reason ([how](../docs/running/releases.md#write-what-is-new)). Rejected: entries made from commit titles.
- **N204. What's New opens once with everything since the version you last saw** (owner: "sometimes I'm not seeing it"), and counts as seen after a second on screen.
- **N115, N126. The landing page and changelog are a small Astro app** in `website/`, begun from T3 Code's MIT code. Big headings, few words. One setting, `ADDRESS` in `address.ts`, decides every address. Signed in, its button opens Home, never a lesson (owner). `docs/` is read on GitHub.

## Sema, put away

- **N145. Sema is switched off, not deleted** (owner: "not to show Sema right now"). `SEMA_ON` in `semaSwitch.tsx`; off, none of it is in the build, and each person's look stays saved. Without a photo, your picture is your first letter. The saved choice is still called `sema`.
- **N28, N118, N119. If it comes back:** true pixel art that reads as a semicolon, each new version compared blind with the last. Its face is shapes on the turning head, not a stamp, which the owner called "cursed". Still at rest, moving by whole pixels, and a swipe that starts on it scrolls the page.

## Gone, and still named in code

- **N87, N108, N144. School, classes and the old canvas** (owner: reduce the codebase). Old addresses open Home, Settings or Profile. What was saved stays, never read.
- **N120. Agentation** (owner: "completely").

## Numbers with no rule left

- **Finished or only about their day:** N1, N2, N4, N6, N7, N8, N9, N14, N15, N18, N19, N20, N22, N23, N24, N25, N27, N29, N30, N31, N33, N34, N35, N37, N38, N39, N42, N43, N44, N47, N61, N62, N69, N83, N109. N84, N165 to N168 and N177 were never used. N40: extensions, never built.
- **The review service** (N16, N19, N23, N24, N25) was taken out on 25 December 2026.
- **The lesson and course page:** N49 to N54, N59, N63, N65, N66, by N55 and N67. N71, N73, layouts nobody could choose.
- **Home and the bar:** N75, N78, N88, N95, N104, N105, N107, N121, N135, N141, N152, N202, by N178, N203 and N207.
- **Library and page heads:** N100, N113, N114, N150, N151, N153, N157, N174, N175, by N173 and N178.
- **Community:** N92, N94, N123, N132, N142, by N158.
- **What's New:** N90, N97, by N199 and N204. **Dev and Beta:** N129, N146, by N172 and N155. **MCP:** N189, by N194, and where it is written, by N210.
- **N55** stands: the lesson's graph is the one that was designed, with its slider.
