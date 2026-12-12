# Screen rules

Fifteen rules for judging a Syntax screen, and one candidate (rule 16) that is not yet tried. They stand most important first, except rules 14 and 15, which were added last and rank with rules 1 to 3. Six of them can send a screen back on their own: rules 1, 2, 3, 5, 14 and 15. Rule 5 joined them on 2026-12-06, because it is counted and not judged, and it tells a screen that reads as made by a person from one that reads as generated. Each rule can be applied to a written description of a page (the screen's text file) and to a picture or a running build of it.

Rule 15 and part of rule 6 were rewritten on 2026-12-06 after the owner's ruling of about 00:42. Later the same day rules 1, 2, 3 and 14 were reworded after a check of the rules (`reviews/rules-check.md`), and rules 1, 3, 6, 12, 14 and 15 were touched after the judge's record of the first two screens (`reviews/judge-home-library.md`). Each says so under its text.

## How to use them

- Score each rule 0 (broken), 1 (partly kept) or 2 (kept), and quote the line of the description, or the part of the picture, that decides the score.
- **What a 1 is.** 2: every count passes at both widths. 1: exactly one fault, or clean at one width only. 0: two or more faults, or a fault the rule names as a 0.
- A 0 on any of rules 1 to 3, or on rule 5, 14 or 15, means the screen goes back to be rewritten, whatever else scores well. No other rule has that power, and the candidate rule 16 does not.
- **Does not apply.** Rules 14 and 15 may be marked "does not apply", with the reason. Rules 1, 2 and 3 always apply, and so does rule 5, because every screen has type.
- **Which state.** Score a screen with its ordinary content: for a collection, six things or more. Score an empty state on its own.
- **By eye or by measure.** A fault in a picture is one a person can point to at the picture's real size. A shadow nobody can see is not a fault.
- **A view** is what fits on the first screen without scrolling, at 1440 by 900 on a desk and at 390 by 844 on a phone.
- **The owner's rulings outrank these rules.** Where the owner has ruled on a point, the rule was rewritten to say what the owner said, and a line under it says so. A reviewer who thinks a ruling is wrong says so in a note; the screen still follows the ruling.
- A description that does not say enough to apply a rule scores 0 on that rule. Silence is not a pass: a page description has to say what is first, what is coloured, what each control says and what every state shows.
- Judge the desk layout and the phone layout separately. A rule kept on one and broken on the other scores 1.
- Numbers below are Syntax's own targets. Where a rule gives a count, count; do not estimate.
- **What may be taken from elsewhere** (`METHOD.md` has the full rule): no file from the original app or from any other product (a font, a picture, an icon, a sound, an animation) goes into any page that is shown, until the audit lists it as ours or openly licensed. Until then a page draws its own covers and icons in code and uses the device's system typeface, or an openly licensed one with its licence named.

## 1. Colour belongs to the content, and the content brings it

**Rule.** The frame of the page (bars, panels, buttons, headings, labels, icons) is neutral: ink and a few tints of it on one background. Colour is carried by the things the learner came for: course covers, the lesson's own figures, a course's progress. Those things must be there, and must be pictures. On a screen that offers things to open, each one has a cover filled edge to edge with its artwork in colour. A small drawing in a plain tile, or an icon beside a title, is not a cover. One accent colour is kept for four things and nothing else: the one filled primary action, the keyboard focus ring, the product's mark, and one stroke in the drawing of a message state (nothing found, an empty Library, offline). That stroke is a line, never a fill. A course's own colour appears only on that course's own things (its cover, a mark on its cover, its progress). Light and dark are both designed, with the same hierarchy in each.

**Test on a description.** List every coloured thing the description names. Each is the accent on the primary action, the focus ring, the mark or the one stroke of a message state's drawing, or it belongs to one named piece of content. For each thing that can be opened, the description says what its cover shows, that the artwork fills the cover, and what a thing with no artwork shows instead. Both themes are described, or the description says they share one hierarchy.

**Test on a picture.** Two counts, at each width, on the screen with its ordinary content (not an empty state).
1. Cover every cover, figure and other picture (a person's photo, another service's logo). List every coloured thing left. Allowed: the accent on one control, and the mark. Each other thing is one fault. On a message state, scored on its own, one accent stroke in its drawing is allowed as well.
2. Uncover them. For each cover: the artwork reaches the frame on all four sides, and at least half of the cover's area is colour, not white, black or grey.

**Score.** 2: no fault in count 1 and every cover passes count 2, at both widths. 1: one fault in count 1, or a pass at one width only. 0: count 2 fails (no covers, or drawings in tiles), or two or more faults in count 1.

**Reworded 12-06 after the rules check.** The old wording said only what must be absent (colour on the frame), so a white page with grey text and one blue button passed it. It now says what must be present: covers that are pictures, filled edge to edge in colour. The picture test is two counts in place of "grey out the artwork in your head", and the score is written out. The accent may now be on the mark. The fourth use of the accent, one stroke in a message state's drawing, was added the same day from the judge's record: a state with nothing in it is the one place a page has no covers to carry colour, and one stroke keeps it from reading as a blank grey page.

**Broken looks like.** Coloured section headings, gradient buttons, a second accent for "secondary" actions, green toggles beside blue buttons beside purple chips, a header in a different colour from the page, a dark theme that is an afterthought, a pale tile with a small line drawing where a cover should be.

## 2. One surface, depth from tints, and few things float

**Rule.** The page and the bars fixed to its edges share one background. Depth comes from up to three slightly darker or lighter tints of that background and from hairlines. Nothing that rests on the page casts a shadow a person can see: not a card, not a button, not the top bar. Only a thing that sits above the page may carry a shadow or frosted glass, and the list is closed: the tab bar that floats at the bottom of a phone; the raised pill inside a capsule of tabs or of a strip; the arrows at the ends of a strip; a menu, sheet or dialog while it is open; a small mark laid on a picture. No box is there only to group. A box never holds whole items (cards, rows, other panels): a group is a heading and space. A thing may hold its own small parts (a cover and its mark, a field and its key hint, a capsule and its pill, a bar and its controls).

**Test on a description.** The description asks for no panel that holds cards, no card inside a card, and no shadow on anything outside the list. Groups are named by headings. Anything that floats is named, with the reason it floats.

**Test on a picture.** Two lists, at each width, with the picture at its real size.
1. Everything with a shadow, a glow or a darker lower edge that a person can point to. Each one that is not on the list of things that float is a fault. On a build: a shadow counts when it is one tenth dark or more, or is a hard edge of 2 pixels or more.
2. Every box that holds one or more whole items. Each is a fault, except a bar holding its controls and an open menu, sheet or dialog. A button, a chip, a field or a cover is not a box for this count.

**Score.** 2: both lists empty at both widths. 1: one fault in all, or clean at one width only. 0: two or more faults, or any box that holds a single card.

**Reworded 12-06 after the rules check.** "Box" is now defined and both counts have a starting point: two readers used to get different scores for one picture. The things that may float are a closed list. It names three things the owner asked for that the old wording forbade by accident: the raised pill in the tabs, the bar that floats on a phone, and the arrows on frosted glass. "No item has both a border and a shadow" is dropped: it is not needed once nothing at rest has a shadow, and the tabs the owner chose have both.

**Open, and the owner's to decide.** Raised buttons with a hard lower edge are on both of the owner's own versions of Syntax. This rule forbids them, in its old wording and its new. The owner has not ruled. Until they do, the wording stands as it is and a screen file does not draw them.

**Broken looks like.** A large grey panel per section holding one white card; a top bar with a shadow line under it; every row wrapped in a bordered card; floating chips with three kinds of shadow.

## 3. One job, one first look, and the thing itself is what you press

**Rule.** The screen does one job, which its description states in one sentence. It names what the eye should land on first and what a person would press first. Both are the learner's own content or their next step: never the chrome, a banner, a sign-in prompt or a way to somewhere else. A thing that opens (a course, a lesson, a tool) is pressed as a whole: its whole card is the control, and it carries no control that only repeats what pressing the card does. A card may carry one small control without words that does something else (add, remove), and no more. A view is what fits on the first screen without scrolling, at 1440 by 900 and at 390 by 844. A view has at most one filled control, whatever colour fills it. A view that is a collection of things to open has none: the first thing in the collection is the first look.

**The lead is not a card.** The lead is the one large thing that opens a lesson (on Home, on Welcome, at the top of a Course page). It may carry one filled word as its label, when the whole lead is the control and the word has no press of its own. That word is then the view's one filled control. *Under review in round 1.*

**Rewritten 12-05 after the owner's ruling.** This rule used to ask for exactly one filled primary action in every view, and allowed a quiet "Continue" on every card. The owner, on the Library page built that way: "Why put the Continue button before you could just click on the thing?" So the card is the button.

**Test on a description.** The first lines say what the screen is for, what is seen first and what is pressed first. Count the filled controls in the first view: one or none. For every card, the description says the whole card is pressed and names where it goes; a control on a card that goes to the same place scores 0.

**Test on a picture.** Show the picture, at each width, to a viewer who has not read the description (a person, or the seeing tool) and ask exactly this, without naming the rule: "What does the eye land on first? What would a person press first?" Write the answers down. Each must name what the description names. Then count the filled controls in the view (one or none; black counts) and the controls on a card that repeat the card (none).

**Score.** 2: both answers match and both counts pass, at both widths. 1: one answer or one count misses, or it holds at one width only. 0: both answers miss; or a control repeats its card; or there are two or more filled controls.

**Reworded 12-06 after the rules check.** The old counts caught nothing: screens whose first look was a button to somewhere else passed them. The picture test now fixes the two questions and who is asked, so any fresh viewer gives an answer that can be compared. A filled control counts whatever its colour (a black button used to slip through as "not accented"). "A view" is defined. A card may carry one small wordless control that does something else, which settles a clash with rule 14. The sentence on the lead was added the same day from the judge's record.

**Broken looks like.** Three buttons of equal weight; a "Continue" or "Open" button on every card; the eye landing on a sign-in button, a mascot or empty space; a screen that is half dashboard, half shop.

## 4. Few numbers, used again and again

**Rule.** Spacing comes from a short fixed scale. On one screen there are at most six different gaps and at most four different corner radii. There is one content width per screen, and repeated items in a row have the same size and shape. Edges line up: the title, the first card and the first poster start on the same vertical line.

**Test on a description.** Repeated items are described as identical in shape and size, and the description does not invent a one-off size for one item. Where a size matters, it is one of the scale's values.

**Test on a picture or build.** Measure and list every distinct gap and radius on the screen. Six gaps or fewer, four radii or fewer. Draw the left edge: everything that starts a block starts on it.

**Broken looks like.** Nine radii on one screen, from square to fully round; a 13 px gap beside a 27 px gap; cards in a row of different heights; a heading that starts a few pixels right of the cards below it.

## 5. Quiet type

**Rule.** One type family. At most five text sizes on a screen. Bold (or semibold) is for the page title and the titles of items, and little else: section headings can be regular weight at a larger size. Secondary text is one step lighter than body text and still reads at a contrast of at least 4.5 to 1 against its background, in both themes. Text on the accent colour also reaches 4.5 to 1.

**Test on a description.** The description gives each text a role (page title, section heading, item title, body, secondary) and uses no more than five roles per screen. Nothing is described as "bold" outside titles.

**Test on a picture or build.** Count sizes and bold runs. Measure the contrast of the faintest text and of the label on the primary button.

**Score, and its new weight.** Three counts, each one fault when it fails: the text sizes on the screen (five or fewer); the runs of bold or semibold that are not the page title, the mark or the title of an item (none); the pieces of text under 4.5 to 1 (none). 2: all three pass at both widths. 1: one fault. 0: two or more. **Since 12-06 a 0 on this rule sends a screen back**, as a 0 on rules 1 to 3, 14 and 15 does. The reason is in the rules check: this rule is counted and not judged, and it separates well. On the site these rules were learned from, a section heading is regular weight and only the mark and the smallest labels are heavy. On the original's Library, 17 of 22 pieces of text are semibold or bold, in ten sizes.

**Broken looks like.** Every heading heavy; five greys of text; meta text at half strength that disappears on dark; small capitals, italics and colour all used for emphasis on one screen.

## 6. Designed for the thumb

**Rule.** The phone layout is its own design, not the desk layout squeezed. Main navigation sits at the bottom as three to five labelled tabs within reach of the thumb, on one rounded bar that floats above the page. The bar runs from gutter to gutter, as wide as the page's content, with its tabs spread evenly across it, and a pill that fills its tab, less a small inset, slides to the current one. Search never takes the bar's place and never replaces the page a person is on: its field stays where it is, at the top of the screen, and on a list it narrows that list where it stands. The top bar shrinks to the mark or the page's name and at most two things beside it. A row of many items becomes a sideways row that runs to the screen edge with the next item visibly cut, so it reads as "there is more". The one sideways row that does not run to the screen edge is the Library's strip: it stays inside its capsule (rule 15). The primary action is reachable without scrolling, or stays at the bottom. Every touch target is at least 40 pixels, 44 where there is room. Controls that stand apart keep 8 pixels between them. The parts of one bar (the tabs in their capsule, the words of the Library's strip, the three tabs of the bottom bar) need no gap: each part's press area is at least 44 high and 44 wide, the areas meet and never overlap, and a press anywhere in the bar lands on exactly one part. Nothing scrolls sideways except rows meant to.

**The floating bar is the owner's ruling of 12-06:** "The bottom nav thing could be massively improved for mobile, like on Maps". **Its width, and the sentence about search, are the owner's ruling of 12-06 at about 00:42, which replaces what was written here an hour before it** (a narrow capsule, and search opening in the capsule's place at the bottom): the bar was "better but pretty squished horizontally ... Could be spread out a bit more", and "the search thing is probably the worst. It just breaks your whole flow". **"From gutter to gutter" replaced "a little in from its edges" later on 12-06, from the judge's record:** the bar, the Library's strip and the covers then share one width, which is the plainest answer to "squished". The strip was named as the exception in the same change. **The sentence on the parts of one bar was added on 12-06 by the orchestrator's ruling**, after a tester measured two words of the strip 2 pixels apart: a gap matters where a press between two things is lost or lands on the wrong one, and inside one bar no press is lost.

**Test on a description.** There is a separate phone section that says where each region goes on a phone and what is dropped, not "it stacks". It names the bottom tabs and their words.

**Test on a picture.** At about 360 to 390 wide: the tabs are at the bottom with words under the icons; the first thing worth pressing is above the fold; one sideways row shows a cut item at the edge.

**Test on a build, for the parts of one bar.** Measure each part's press area: 44 by 44 or more. Then press once on each line where two parts meet: the press lands on one side or the other, never on nothing and never on both.

**Broken looks like.** A menu button as the only navigation; a six-column grid crushed into two narrow columns; icons with no words; the main button below three screens of scrolling; a sticky card that covers the content it belongs to.

## 7. Navigation is short, labelled, and says where you are

**Rule.** At most five destinations are offered at once in any bar. Every navigation marks the current place. On a desk the main tabs sit together in one outlined capsule, and the current tab is marked by a raised pill behind its word, which slides to the tab that is chosen. A line under the word is not used. A control shows a word unless its icon is universal (close, back, search, more), and an icon-only control still has a spoken label. A longer list of places is grouped under short headings, at most seven items to a group, and leaves out what does not apply to this person (no account items for someone signed out). The same destinations stay in the same place on every screen.

**The outlined tabs are the owner's ruling of 12-05:** "I told you I didn't like the underline thing for the Home Library. I told you I like the outlined version."

**Test on a description.** List every navigation item and every icon-only control. Count per bar (five or fewer), check each icon-only control is universal, and check the description says how the current place is marked: on a desk, the capsule and its pill.

**Test on a picture.** Cover the page title: can you still tell where you are from the navigation alone?

**Broken looks like.** A two-column wall of thirty links with repeated icons; a top bar whose tabs change from page to page; tabs marked by a line under the word; seven unlabelled icons floating over a lesson; three "Sign in" buttons on one screen.

## 8. Hover and focus look alike and sit on the item

**Rule.** Keyboard focus is always visible, drawn the same way across the product (one ring style). Hover is drawn on the item itself and reads as a lighter version of focus, never as a lift, a glow or a moving shadow. Hover exists only for a mouse; on touch, a press gives a short shrink or tint and nothing stays highlighted afterwards. Every interactive item has a pressed look.

**Test on a description.** The description states, once for the product, the focus, hover and pressed look, and for each screen names any item that differs. A description silent on focus scores 0.

**Test on a build.** Tab through the screen: every stop shows the ring. Hover the same item: the change is on the item. On a touch device, tap and lift: nothing stays lit.

**Broken looks like.** Focus left to the browser's default on some controls and custom on others; cards that jump up on hover; hover states stuck on after a tap.

## 9. Motion is short and says where you went

**Rule.** A press answers within about 100 milliseconds. Small things (a menu, a toggle, a tick) take 150 to 220 milliseconds. A change of page or tab takes at most 300 milliseconds and slides a short way in the direction of travel. Movement eases out (fast start, soft stop). Nothing loops except a spinner while waiting. When the person asks for reduced motion, movement is removed and only instant changes remain.

**Test on a description.** Each moving thing is named with its reason and its direction. Anything over 300 milliseconds needs a written reason.

**Test on a build.** Time the transitions. Switch tabs left and right: the motion follows the direction. Turn on reduced motion: nothing slides.

**Broken looks like.** Long fades; springs that bounce on every press; a slide that goes the same way whether you go forward or back; animation that ignores reduced motion.

## 10. Numbers and long words are set by hand

**Rule.** Counts are short and carry their unit in words ("4 of 16 lessons", "1.2K learners"), never a bare fraction. Numbers that sit in a column line up. Titles are cut at a fixed number of lines with an ellipsis, and the row keeps its height whatever the title. A long description fades or cuts, and the way to read the rest sits below the cut, never on top of faded text. Dates read as people say them ("2 days ago", "Tue 24 Nov").

**Test on a description.** Every number is written with its words. For every title and description, the description says how many lines it may take and what happens past that.

**Test on a picture or build.** Replace a title with one three times as long: the grid holds.

**Broken looks like.** "0/20"; "241,512"; cards in a row of different heights because one title wrapped; "Read more" printed over half-faded text.

## 11. Every state is written down

**Rule.** For every region the description says what it shows when there is nothing yet, while loading, when the content is very long, when something fails, and when the person is signed out or offline. An empty state says why it is empty and offers the one next step. Loading keeps the layout: placeholders take the shapes of what is coming, so nothing jumps when it arrives. A failure says what failed in plain words and offers more than one way on (try again, go back, go home), with the navigation still there.

**Test on a description.** Each region lists its empty, loading, long, failed and signed-out states, with the exact words. A missing state is a 0 for the region.

**Test on a build.** Throttle the network, search for nothing, open a broken address, sign out: each case matches its description.

**Broken looks like.** A blank area while loading, then a jump; a "not found" page with no navigation and one button; an empty list with no explanation.

## 12. Every list knows its edge

**Rule.** A list or row shows where it ends or how to get more: a count, a "See all", or a visible end. A sideways row shows the next item cut at the edge. On the Library's strip the next word shows under the glass of the arrow, dimmed or frosted, in place of an item cut at the edge (rule 15; added 12-06 from the judge's record). Groups are labelled. A list never ends in silence.

**Test on a description.** Each list says how many items it shows, what it does with more, and what the way to the rest is called.

**Test on a picture.** For each list, can you tell whether there is more?

**Broken looks like.** A shelf that stops after four items with no way on; a sideways row whose last item lines up exactly with the screen edge so nobody knows it scrolls.

## 13. A few touches someone had to think of, and no decoration that means nothing

**Rule.** Each screen has at least three details that serve this exact content and that a template would not have: a hint for the keyboard shortcut in the search field, a progress line in the course's own colour, a pill that slides to the chosen tab. A touch is something drawn or something that moves; it is never one more line of text on a card (rule 14). Nothing on the screen is decoration that serves nothing: no glows, sparkles, gradients or blobs added for "life".

**Test on a description.** Name the three touches and what each one is for. Name any decoration and its reason; a decoration with no reason is removed.

**Test on a picture.** Point at three things a person must have decided on purpose. Point at anything that is there only to look busy.

**Broken looks like.** A page made only of stock cards and buttons; or the opposite, an off-centre glow, a faded placeholder picture and a mascot competing with the content.

## 14. A card is its picture, and says little

**Rule.** A card for a course, a lesson or a tool is its picture first: the picture fills the card's frame and takes at least two thirds of the card's height. Under it are its name and at most one short quiet line. The line is a fact about this learner or this thing ("4 of 16 lessons"). It never wraps, and it is never a sentence that describes or sells. Nothing else is printed under the picture: no description, no "Next:" line, no control that repeats the card. On the picture itself there are no words, only marks of state (a progress line, a tick). Everything more belongs on the page the card opens: a course's subject and who made it are there, not on the card. A thing with no artwork is not shown as a card of text: it gets a drawn cover.

**The lead is not a card.** The lead is the one large thing that opens a lesson (on Home, on Welcome, at the top of a Course page). It may carry one filled word as its label, when the whole lead is the control and the word has no press of its own. That word is not counted as a piece of text under this rule. *Under review in round 1.*

**This is the owner's ruling of 12-05:** "I hate how much text you add on actual courses." "It was so much better, with so much less information."

**Test on a description.** For each kind of card, write three lists: what the picture is, every piece of text under it, and every mark or word on it. It passes with a picture that fills the frame, a name, at most one line of 24 characters or fewer, and no words on the picture.

**Test on a picture.** Measure one card of each kind. The picture's height is two thirds or more of the card's height (picture, name and line together), and its artwork reaches the frame on all sides. Count the pieces of text under the picture: two or fewer. A piece is one run of text in one style (a name, a count, a link, a label). Count the words on the picture: none.

**Score.** 2: all of it passes at both widths. 1: the picture leads, with one thing too many (a third piece of text, or words on the picture). 0: no picture, or one that does not fill its frame; a sentence; a control that repeats the card; or two things too many.

**Reworded 12-06 after the rules check.** The old wording counted only text, so a tile with an icon and a sentence passed it and a full picture with three small marks failed. It now starts from the picture: it fills the frame and is two thirds of the card. "A piece of text" is defined, the one line has a length, and a score of 1 exists. Words on the picture are ruled out, which is stricter than the site these rules were learned from, on purpose: the card the owner preferred had none. Where a course's subject and its maker go was decided the same day (the Course page), and the sentence on the lead was added from the judge's record.

**Broken looks like.** A card with a subject label, a name, a description, a "Next:" line, a count and a button; a list where every row explains itself; a tile of text with a small icon in its corner.

## 15. A collection is even, and is sorted through. Hierarchy belongs on Home

**Rule.** A screen that holds all of a person's things (the Library) shows them as one even collection: every cover the same size and the same shape, in one grid, with no groups, no headings between them and no item drawn larger than another. What a person is in the middle of, and what they have finished, show as a quiet mark on the cover (a progress line, a tick), never through size or grouping. The collection is sorted through, not ranked by the page: one strip above it narrows it, and one control sets its order. The strip is drawn like the main tabs (one outlined capsule, a raised pill that slides to the chosen item), scrolls sideways, and has an arrow floating on frosted glass at each end that has more. A word changes as a whole when any part of it passes under the glass (it dims or frosts over), and is never cut by a hard edge. The strip and the order control appear only when the collection is long enough to need them (five things or more). Search on such a screen narrows the same grid where it stands.

Hierarchy among a learner's courses (the next lesson first and largest, the rest smaller) belongs on Home, and only there.

**Where it applies.** This rule covers the Library and any screen that shows everything of one kind in one place. On every other screen write "does not apply", with the reason.

**The first order.** The order a person first sees is the one they most likely want: what they opened last comes first and finished things come last, inside the one grid, with no heading and no gap. This is the owner's wish of 12-06, about 00:12 ("grouped at the bottom", and first the ones "you may be interested in, to resume"), which the 00:42 ruling did not withdraw. An order does it without groups.

**This is the owner's ruling of 12-06, about 00:42, and it replaces the rule written here an hour before it** ("A shelf has an order and a hierarchy": in progress largest, not started smaller, finished smallest). The owner was shown that rule built and said: "This is more like how the homepage would be ... this is more like a homepage than a library. The library shows you albums. You can easily sort through it." On the strip: "more like a thing that you can scroll through, has arrows on the side, looks super polished, has the acrylic glass thing on the arrows like they're floating on the side ... It should have the background things like the Home and Library". The earlier words ("it's just all the same ... no hierarchy") are answered on Home, and in the Library by sorting and narrowing.

**Test on a description.** The description gives one size for every cover and says so. It lists what is in the strip and in what order, what the order control offers, and when both are left out. Test it with two things and with forty: with two there is no strip and no order control; with forty there is still one grid, and the description says how a person gets from forty to the one they want in two presses or fewer.

**Test on a picture.** Squint: one even grid, no item larger than its neighbours, no headings inside it. Measure two covers from different rows: they are the same.

**Test on a build.** Scroll the strip to each place it rests. An arrow shows only at an end that has more. Every word is one of three things: whole and in the clear; under the glass as a whole word, dimmed or frosted; or not shown. No word has some letters sharp and the rest hidden. **The glass is glass:** bring the raised pill or a word under an arrow, and it must show through, blurred. An arrow that reads as a solid button fails.

**Reworded 12-06 after the rules check and the judge's record.** Three small additions from the check: where the rule applies, the first order, and that the strip's test needs a build. Two changes from the judge. "The words fading out before they reach it" is gone: a fade drawn across the edge cut through letters when it was built and showed as a grey smudge, so a word now changes as a whole. And the glass has a test, because the first arrows built read as solid buttons. The judge's words were "a word dims as a whole". The rule says "dims or frosts over", because a word dimmed under glass measured 2.13 to 1 against its background on the trial and was reported by a tester as text too faint to read; blurring the whole word past reading does the same job without leaving a word that looks readable and is not.

**Broken looks like.** Three sizes of card on one screen; headings "In progress", "Not started", "Finished" over separate groups; a large "continue" card on top of the collection; a strip of loose chips that looks nothing like the tabs; an arrow that slices a word in half; a grey smudge beside an arrow; an arrow that is a solid button; a filter shown for three items.

## 16. The first view is filled by the content (candidate, not yet tried)

**Candidate, not yet tried. It cannot send a screen back, whatever it scores.** Added 12-06 from the rules check, which found about three quarters of both Syntax desk screens blank, against under half on the site these rules were learned from, and no rule that covers it.

**Rule.** On a screen with its ordinary content, at least half of the first view is covered by the things the learner came for and the controls that act on them. The room is taken by the content itself: wider covers, and a grid that uses the whole width between the gutters. It is never taken by adding things. No extra line of text, no decoration and no panel is excused by this rule (rules 2, 13 and 14 still hold). Even space between things is not the fault. The fault is a large field of bare background that nothing uses.

**Where it applies.** Home, the Library, a Course page, and any other screen whose job is to show things to open. It is scored with ordinary content: for a collection, six things or more. A message state (an empty Library, nothing found, offline), a form, a dialog and a page of settings are marked "does not apply", with the reason.

**Test on a description.** The description says how wide the content is on a desk and on a phone, how many covers stand in a row at each width, and what is in the first view when there are six things. A reader can then work out roughly how much of the view is covered.

**Test on a picture.** Take the first view at 1440 by 900. Lay a grid of 12 columns and 8 rows over it: 96 squares. A square is filled when half of it or more is covered by a picture, a line of text or a control. Bare background is empty, on the page and on a bar alike. Count the empty squares. Do the same at 390 by 844 with 6 columns and 12 rows: 72 squares.

**Score.** At each width the view is one of three things.
- Filled: 48 empty squares or fewer of 96 on a desk; 29 or fewer of 72 on a phone.
- Thin: 49 to 62 on a desk; 30 to 43 on a phone.
- Bare: 63 or more on a desk; 44 or more on a phone.

2: filled at both widths. 1: thin at one or both, and bare at neither. 0: bare at either.

**Where the numbers come from.** The check's figures, taken by eye on a desk: 40 to 50 parts in a hundred blank on the site these rules were learned from (38 to 48 squares of 96), and 70 to 75 on both Syntax screens (67 to 72 squares). The desk lines sit between the two. The phone lines are a guess: the check gave no figures for a phone. A share judged by eye and a count of squares are not the same measure, so the lines mean nothing until they are tried.

**What trying it means.** A second person counts the squares on the pictures the check used and on the first trial pages. Two people should agree within three squares on any one picture. Then the lines are moved to where the pictures put them, or the rule is dropped.

**Broken looks like.** Two small tiles in the top left corner of a wide page; a narrow column down the middle of a desk, with bare background on each side wider than the column; a first view that ends in half a screen of nothing. And the opposite fault, which this rule does not excuse: room filled with a banner, a mascot or a paragraph.
