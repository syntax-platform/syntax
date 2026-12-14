# Syntax, version 3: the whole experience

Written 2026-12-14 from the owner's message of that morning and every earlier ruling still standing. This file binds. A builder who finds it unclear writes the question in `plan/design/v3/QUESTIONS.md` and goes on with the reading that is simplest for a student; nobody invents a screen it does not describe.

School names here are examples: **Example Academy** is "your school", **Teacher A** and **Teacher B** are teachers.

## 1. Principles

These decide every case the screens below do not.

1. **A student's day comes first.** Every screen answers one question a student actually has: "what do I do now?", "where is my class?", "what did I finish?". If a screen answers none, it goes.
2. **One thing per screen.** One main action, said in one short line. Everything else is quieter or behind one press.
3. **Everything you press is a 3D button.** The site's raised tile (thick bottom edge, presses in) is the only button look. Nothing is a flat link pretending to be a button, and nothing raised is not pressable, except the one labelled bar in Create (section 8).
4. **Courses are buttons, cards are rewards.** A course or lesson opens from its 3D button. Collector cards with pixel art are accolades you earn by finishing a course; they live in the card carousel, the class pockets and your collection, never as the way into a lesson.
5. **Calm, not dense.** Fewer things, more space, bigger type. A page that needs a legend is wrong. No counts beside titles, nothing stacked twice.
6. **Motion explains.** Things move to show where they went: a school joins with a circle, a pocket opens into its class, the tab bar changes when you change places. Motion is never cut for speed.
7. **Ask only what a person knows.** Never ask a question someone might not know the answer to. Search beats typing codes; picking beats filling in.
8. **The way in decides the path.** A link someone arrived on (a school's link, a friend's link) chooses their first minutes. Nobody is asked what a link already says.
9. **Plain words.** Title Case labels, no technical words on screens, no em dashes.

## 2. Modes and places

Syntax has two **modes**. A person picks one in onboarding (4.1, step 2) and can change it any time in Settings (9.2). The mode decides the tab bar.

| Mode | For | Tab bar |
|---|---|---|
| **With My School** | A student whose school uses Syntax | **Home**, **Example Academy** (the school's own name and mark), Profile on the right, and a small **Others** bubble beside the tabs |
| **On My Own** | Anyone learning by themselves | **Home**, **Library**, and Profile on the right |

- The two modes are shown, never hidden: in onboarding as two big 3D tiles, each with a small moving preview of its own tab bar and first page; in Settings as one wide tile showing the current mode, with a left and a right arrow to step to the other mode. Changing mode animates the tab bar into its new tabs, and nothing is lost: a school's classes wait in Settings, your own courses stay in Others or Library.
- **Others** is a small round bubble next to the tab bar, not a tab. Pressing it moves you to Others with a smooth slide, and the tab bar shows that you are in Others. Pressing the school's tab slides you back.
- A person in two schools gets one tab per school.
- **Signing in with your school** (later, once a school allows it): the sign-in screen offers "Sign In With Example Academy" with the school's mark. Signing in that way picks With My School and that school, and skips both questions.
- Create stays where it is (top right on a desk, the phone menu on a phone).
- **Every page fits one screen within limits** (as Home does on a desk): sizes and gaps shrink within set limits so the page fits, and only past those limits does it scroll.

## 3. Before you are in: signing in

Syntax is only for people with an account. Nobody sees any other page signed out.

- **The sign-in screen is full screen**, nothing of the app behind it, with the CRT switch-on when it opens.
- **The words do the work.** The big headline stays ("Learn by doing", with Sema as its semicolon), but the screen loses Sema's speech pop-ups and the small "Try one" question. Instead, the words below the headline move: a short line that rewrites itself through what Syntax is for ("Graph a line.", "Sort a list.", "Prove a pattern.") in the site's own type, under the form.
- **One session everywhere.** Signed in on one page means signed in on every page and every tab. No pop-up tells you so.
- **When sign-in is not available** (a build without the account service): the screen says "Sign In Is Not Available Here" and one line, "This copy of Syntax cannot sign anyone in. Open the demo instead.", with an **Open the Demo** button. No Sign Up or Sign In buttons on that build anywhere, and no words about how it was deployed.
- **The signed-out Profile page does not exist** any more.

## 4. The first minutes: onboarding

Onboarding is its own full-screen space, nothing of the app behind it, with Sema beside each step. It starts right after the first sign-up. Which path runs depends only on how the person arrived:

| Arrived by | Path |
|---|---|
| A school's link (for example from a teacher) | **School path**: that school is already chosen; go straight to the circle join, then grade and classes |
| A friend's link | **Friend path**: who invited you, with their name and picture, then the course they shared, ready to start |
| Anything else | **General path** |

### 4.1 The general path

1. **Welcome to Syntax.** Three short scenes, each one moving picture and one line, that show what Syntax is: a graph you drag ("Move it and see"), a question that checks your thinking ("Work it out yourself"), a finished course turning into a card ("Earn your cards"). Sema reacts in each. A **Next** button, and **Skip** quietly in a corner. This is the most carefully made screen in Syntax: drawings are real, animations are smooth, and there are three scenes, no more.
2. **How Do You Want to Learn?** The two modes (section 2) as two big 3D tiles side by side (stacked on a phone), each with a small moving preview of what Syntax will look like in that mode: **With My School** (your school's tab, class pockets with teachers' pictures) and **On My Own** (the Library's shelves). One line under each. Nothing is preselected on the general path. Under them, quietly: "You can change this any time in Settings." On My Own goes to step 6.
3. **Join Your School.** A big search field, "Find Your School", and Sema beside it. Typing shows matching schools as large 3D buttons with the school's mark big and its name and town under it. Pressing one plays the **circle join**: the school's mark grows into a ring that closes around Sema with a soft click, and the screen moves on. A school that is not found: "Can't find it? Ask your teacher for your class link." and **Learn On My Own Instead**. No forms.
4. **Your Grade.** The grades the school has, as a row of big 3D buttons. One press.
5. **Your Classes.** The school's classes for that grade, each a 3D button with the **teacher's picture** and name, the class name, and its colour. Tick as many as apply; a **Done** button. Official classes first, each with the small check mark; classes made by students after them, each with the small community symbol.
6. **All Set.** The tab bar animates in with the mode's tabs, and the first thing to do is ready on Home.

Every step is the same full-screen space, with one main 3D button at the bottom (a swipe between steps on a phone) and a quiet **Back**.

### 4.2 After onboarding, a new account is empty

Home's **Try Next** is empty until something is installed (it is not filled with sample courses). A new account with no school sees one required first step on Home: **Add a Course** or **Join Your School**, both 3D buttons, and nothing else.

## 5. The school tab

This is the page a student uses every day. It is based on the Classes view the owner called "beautifully made" and "literally what I wanted": the pockets built on the real site in PR #475 (branch `feat/library-v2-cards`, preview `pr-475/#/classes`), including its Other Courses pocket and its gather animation. Keep that look and code, and add three things: the pixel card art on every card, the carousel inside each pocket, and 3D buttons for every press. Drop what #475 put around it (the title-row switch between Classes, Library and schools, counts, the wall).

### 5.1 What it shows

- **The top:** the school's mark and name, large, as a bar that stays stuck to the top while you scroll the page. At its right: **Add a Class** (a 3D button) and beside it the **Accolades** icon (a 3D icon button that opens your card collection). Nothing else up there, and nothing stacked in two layers.
- **Pinned classes first.** Any pocket can be pinned (from its three dots); pinned ones lead, the rest follow in the order you added them. Pockets never reorder themselves.
- **Past Classes** is a closed folder at the bottom ("Past Classes", a 3D button that opens downward). When a school year ends its classes move there by themselves. A class its maker marked as no longer current moves there too, labelled "No Longer Used".
- **Your classes as pockets.** One pocket per class: its front in the class's colour with the class name and the **teacher's picture** and name; the tops of its courses' cards standing up behind the front. A pocket's cards move as a **carousel**: swipe across them on a phone, point at them on a desk and they fan and lift (Builder N's pocket carousel, the newest version in `prototypes/library-v2/pixel-studio/`).
- **The Others pocket** is last: the courses you installed yourself. Pressing it opens Others (section 6), with the same pocket-opening motion, and the tab bar shows Others.
- No grade selector, no "full library", no filters on this page. It is your classes, that is all.

### 5.2 Inside a class

Pressing a pocket opens it: its front grows into the top of the class page and its contents arrive below. The class header (stuck to the top while you scroll) says, in this order: the class name with its mark (the **check mark** if official, the **community symbol** if made by a student, either explaining itself when pointed at or pressed: "Official. Made by Teacher A." or "Unofficial. Made by Student A."), the **teacher** with picture, and the **course creator** when that is someone else. At the header's right: **Update** (only when the maker changed the class since you last opened it; a 3D button with a small dot) and the three dots (Pin, Edit This Class, Leave).

- **Two views, a small centred switch** (the same small centred tabs as Profile): **Classwork** and **Stream**.
  - **Classwork** (the default): the class's work **by topic**, in the teacher's order. Each topic is a heading and a shelf of **3D buttons**, one per course or lesson, with its pixel picture small on the button. A finished one shows a check and stays in its place in calmer colour. The first unfinished one is the **Next Up** button, larger, at the top of the page.
  - **Stream:** new things in the class, newest first, one line each ("Teacher A added Slopes, Lesson 2"), each opening the thing. No posts, no comments, no counts.
- Nothing on a course button is a card. Cards appear only when earned.

### 5.3 Adding a class

**Add a Class** opens the same Join Your School steps (search, circle join, grade, classes) as a pop-up, a swipe-up sheet on a phone, starting at classes when you are already in that school, with a quiet **Another School** at the top. To have a class you must have a school. Changing a class (another teacher, another grade) is never done here: it is **Edit This Class** on that class.

**Making your own class** is not on this page: it belongs to Syntax Create (section 8), where your AI makes it and you publish it; until then it is private to you.

## 6. Others and the Library

- **Others** (with a school) and **Library** (no school) are the same page.
- **At the top:** the small centred switch: **Installed** and **All Courses**.
  - **Installed:** courses you added yourself.
  - **All Courses:** every official Syntax course, laid out as **shelves by topic** (Math, Science, Computing, ...), each shelf a row of course 3D buttons with their pixel pictures, with an **Add** on each course you do not have.
- **Search** is an icon at the top right that opens, in place, into a compact field that says **Search Library**. It closes back into the icon. No big gap, no blue outline when pressed.
- **Filters:** one quiet **Filter** button (Topic, Finished or Not), never a wall of chips.
- **Hide Finished** is one choice in Filter.

## 7. Home

Home is the start of every day, and it stays the Board the owner approved (raised tiles, fits the screen on a desk).

- **Welcome Back** with your name, Sema larger and higher, arriving with a small hop.
- **Next Up:** the one thing to do next, from your classes first, then your own courses.
- **Try Next:** empty until there is something installed that you have not started. Never filled with samples.
- **A new account** sees only the required first step (section 4.2).

## 7b. Profile

Profile keeps the look the owner approved (the ring, the planets that only spin). It gains: your **classes** and schools, a **Statistics** tab, and the **account window** (name, picture, sign-in details, Sign Out, which closes with the circle effect: a line runs round the Sema-shaped picture and completes the circle). Your card collection (Accolades) opens from Profile too.

## 8. Create

- The **Create** button stays as it is (Create at rest, the larger AI icons on hover, the shimmer).
- **Before an AI is connected**, Create opens a pop-up of two pages, the same size:
  1. **Make Your Own Course.** One moving picture of a course being made, one line ("Your AI writes it, Syntax checks it, you publish it."), and **Next**.
  2. **Connect Your AI.** The AI choices as 3D buttons (ChatGPT, Claude, Gemini) with their marks. Under them a full-width bar: **Back** on the left as a 3D button, and filling the rest of the bar a raised, labelled strip that reads **Choose Your AI** and is not a button. Choosing an AI shows its one step in place. No extra numbered steps.
- **Once an AI is connected**, Create opens Syntax Create (tabs; a sheet on a phone), which shows the courses your AI made and lets you manage what is installed, and shows the AI's work live as it makes a course (the AI window of #477).

## 9. Settings

Much simpler than today, and Settings and Courses and Tools (and the Add page) become one place.

### 9.1 How Settings opens

- Opening Settings **swaps the tab bar** for Settings' own sections, with a clean animation (the tabs slide out, the sections slide in); **Back** swaps them back. Nothing else on screen changes place.
- The sections: **General**, **Classes** (only in With My School mode), **Courses**. Your account (name, picture, sign-in details, Sign Out) is in Profile, in the account window, not in Settings.
- Each section is a short list of rows, each a 3D button showing its current value ("Colour Mode: Match Device"). **Pressing a row slides up a sheet** with that one setting's choices (the way Cursor's settings do, a bottom sheet on a phone, a centred sheet on a desk); choosing closes it and the row shows the new value.

### 9.2 What is in each section

- **General:** **Mode** (the wide tile with the current mode's preview and a left and right arrow, section 2), **Colour Mode** (three preview tiles), **Sound**, **Sema** (show, shape and tail in its sheet), **Where the Syntax Mark Goes**, **Show the Welcome Again**.
- **Classes:** your schools, each with its classes; each class a row that opens its sheet (Pin, Change Teacher or Grade, Leave); **Add a Class**; **Past Classes**.
- **Courses:** what you installed (each with Remove and, when the maker changed it, Update); **Add a Course** (search and the official shelves, in a sheet); tools you added. This replaces the separate Add page and Courses and Tools.
- **Reset** is one quiet row at the bottom of General, with a confirm.

## 10. The community site

A separate website on its own address, for courses people make and share. It is part of the same account and the same Create.

- **Home of the site:** the best community courses this week, as shelves by topic, each course a 3D button with its pixel picture, maker's name and picture.
- **A course's page:** what it teaches, its lessons, the maker, **Add to My Syntax** (installs it in your Library or Others), and **Try the First Lesson**.
- **Your page:** the courses you made, their installs, and **Publish** for anything your AI finished.
- **Live with Create:** while your AI makes a course, its page on the community site shows it being built, the same view as the AI window.
- Plain, calm, the same 3D buttons and type as Syntax.

## 11. For people who make courses

- Connecting an AI is the whole setup. The AI reads, checks and edits through the Syntax MCP (the data layer is in the private `syntax-mcp` repository).
- While it works, the AI window shows the course being made inside the AI's own site; the person presses **Publish**.
- Only a person publishes.

## 12. Build order

Each step is one clickable preview the owner opens, built by Neon (Gemini 4 Neon, High) on the review machine, reviewed by the orchestrator before the owner sees it.

1. **Mockup of the whole journey**, one clickable prototype: sign-in, the three onboarding paths, the school tab with pockets and carousel, inside a class, Others and Library, Home empty and full, Create's two pages, Settings, the community site's three pages. Desk and phone, light and dark.
2. The owner's word on the mockup.
3. Build into the site in this order: sign-in and onboarding; the school tab and inside a class; Others and Library; Home's empty states; Create's pop-up; Settings; then the community site as its own app.
