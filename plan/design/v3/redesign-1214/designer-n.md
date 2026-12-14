# Syntax v3 Student Site Redesign (Designer N)

Date: 2026-12-14
Branch: `design/v3-redesign-1214-n`
Live preview walked: `https://i-am-drunk.github.io/syntax-infra/pr-482/` (desktop `1440x900` and phone `390x844`)

This is a ground-up redesign of the Syntax v3 student experience, built around real Grade 10 student use on both desktop and phone. Every student-facing label uses Title Case, says "lessons" instead of "courses", avoids technical jargon, uses zero em dashes, and cuts decorative subtext everywhere.

---

## 1. Live Preview Walkthrough as a Grade 10 Student Before Friday's Trig Test

Persona: 15 years old, Grade 10 at Study Academy. Teacher A just posted a trigonometry practice assignment for Friday's test. I open Syntax first on my laptop (`1440x900`) and then on my phone (`390x844`) on the bus home.

### 1A. Arriving From Teacher A's Class Link (`#/join/study-academy`)

1. **Blind sign-up wall (immediate hesitation and lost trust).** Opening the link drops me onto a generic Clerk "Create Your Account" page ("Secured by clerk / Development mode", rotating line "Graph a line."). Nothing on screen says Study Academy or Teacher A. My first thought is that the link failed and sent me to a plain homepage.
2. **Abrupt, bare-bones Circle Join (`#/join/study-academy`).** Once past sign-up, a blue ring draws around Sema with "Study Academy" and "Riverside" underneath, then auto-advances after 2.1 seconds before I can even click or read it.
   - The Study Academy icon is a tiny blue spiderweb/constellation box that looks like a generic network logo, not a real school crest.
   - Nothing shows that Study Academy is an official school.
   - "Riverside" is useless subtext. I already know where my school is.
3. **Unnecessary Grade step on a direct class link.** If Teacher A linked directly to Grade 10 Math, asking me to pick Grade 9, 10, 11, or 12 wastes a step.
4. **Your Classes looks awful and is barely readable.**
   - Selected classes turn into heavy dark-slate horizontal bars with a narrow 8px left stripe.
   - **Tiny teacher avatars:** button CSS shrinks the 48px teacher SVGs down to about 16px, turning Teacher A, Teacher B, and Teacher C into tiny specks.
   - **Unreadable text contrast:** on selected dark-slate bars (`Math`, `Science`, `English`), the teacher names stay dark grey on dark grey and practically vanish.
   - **No class codes:** without `MTH-10A` shown on the tile, I cannot tell if I am joining the right Grade 10 Math section.
5. **Forced starter lessons inside the school flow.** Clicking Done on Your Classes interrupts me with "Start With a Few Lessons?" (Counting Arrangements, Orbits and Gravity, Circuits That Decide) and the subtext "Remove them any time in Settings." I clicked my teacher's link for Friday's trig test, not three random lessons. The dark primary button ("Add Starter Lessons") makes me afraid one fast click will clutter my account.
6. **Weak ending screen with wrong tab name.** Clicking Not Now shows "All Set" with a static green Sema and a dead fake pill reading `Home | Study Academy | Others`, even though the real app renamed "Others" to `Installed`. Nothing confirms this is an official Syntax experience. Clicking "Start Learning" dumps me on Home instead of my school or Math class.
7. **Extra detour to reach Friday's assignment.** On Home, Next Up shows "Charts That Fool You" instead of Teacher A's Friday post. I have to tap Study Academy, then Math, before I finally reach the assignment.

### 1B. Arriving From a Friend's Link (`#/invite/friend-a`)

1. **Same blind sign-up wall.** No mention of Friend A or the shared lesson before creating an account.
2. **Repetitive, low-trust invite card.**
   - "Friend A" is printed twice in a row (blue kicker "Friend A", then headline "Friend A Shared a Lesson Set").
   - "Lesson Set" reads awkwardly.
   - The preview shows `Circuits That Decide` with "Computing" and "4 Lessons", giving zero indication of whether it is an Official Syntax lesson, made by a teacher, or made with AI.
3. **Silent mode lock-in.** Clicking "Start First Lesson" silently sets my account to On My Own (`solo`) mode. If my school also uses Syntax, there is no option here to connect my school alongside Friend A's lesson.
4. **Cold drop into the lesson.** Clicking "Start First Lesson" jumps straight into a lesson with no official launch confirmation and no clue where the lesson is stored (`Installed` / `Library`).

### 1C. Arriving by Typing the Address (`pr-482/`, `#/welcome`)

1. **Scene 1 uses the wrong graph.** "Move It and See" shows a basic hand-coded `y = 1.2x` linear graph with `-` and `+` buttons inside a plain rounded box. It does not use the spring-physics `LessonGraph` handle or the unit circle trigonometry piece. Dragging feels stiff and flat.
2. **Scene 2 changes subject abruptly.** "Work It Out Yourself" jumps to a static `2 x 2 x 2 = 8` branching tree question with zero connection to Scene 1.
3. **Scene 3 card flip is visibly broken.** The Circuits That Decide card looks flat and plain, and clicking it rotates the single face 180 degrees to show **backwards mirrored text** (`gnitupmoC`, `ediceD tahT stiucriC`, `snosseL 4 fo 4`). There is no back design at all. That single click destroys trust in the entire product.
4. **"How Do You Want to Learn?" is unrefined and broken on phone.**
   - The question phrasing feels unnatural.
   - Neither tile marks `With My School` as **Recommended**.
   - The miniature preview inside `With My School` still reads **`Others`** instead of **`Installed`** and shows flat horizontal strips instead of real classes.
   - On a `390x844` phone, the two stacked mode tiles push the `Continue` button completely off the bottom of the screen.
5. **School Search feels unfinished.** Study Academy and Example Tutoring sit as empty white rectangles with town names underneath, no official school badge, and the weak spiderweb icon.

### 1D. Severe Failures Across Desktop and Mobile (Home, School, Installed, Accolades, Taskbar)

- **Mobile bottom taskbar is broken by the separated `Installed` button (`390x844`).**
  - Putting `Installed` as a giant separate floating pill beside the bottom dock (`[Home | Study Acad... | Profile] [Installed]`) crushes the main dock down to ~260px, truncates `Study Academy` into **`Study Acad...`**, feels lopsided and cramped under the thumb, and breaks completely as soon as a student joins a second school or opens a lesson. The taskbar on mobile should be **one unified, horizontally scrollable glass dock** with zero separated orphan button beside it.
- **Mobile Installed stacks seven chrome rows before the first lesson.**
  - Top bar -> `Installed` + Search -> `Installed | All Lessons` -> horizontal group chips -> `Everything` + `+ Add a Lesson` -> `All | In Progress | Not Started | Finished` -> `In Progress First`. More than half the phone screen (~450px) is pure UI chrome before the very first lesson tile appears.
- **Mobile Class Banner breaks into unreadable wraps.**
  - Inside Math on `390x844`, `MTH-10A` wraps onto two lines (`MTH-` / `10A`), `Teacher A` wraps onto two lines (`Teacher` / `A`), and `Grade 10` floats underneath because `Update` eats half the banner width.
- **Mobile School Header truncates the school name.**
  - On `390x844`, `Study Academy` gets chopped to **`Study A...`** and `Riverside · Grade` wraps `10` onto a second line.
- **Desktop Home empty states are broken and identical.**
  - First Visit and No Lessons render the exact same cluttered page: a useless empty `0 lessons` grey donut eating the left side, huge blank white space above "Start Learning by Doing", and five unrequested sample lessons ("Start With a Lesson") dumped across the bottom.
- **Desktop School tab stacks controls in the top-right corner.**
  - Beneath the top bar's four right-side buttons (`Search`, `Create`, `Menu`, `Profile`), the sticky school bar stacks `Accolades [2/8]` (a count pill trapped inside a button) right beside `+ Add a Class`, with card `...` buttons right below that.
- **Desktop Installed left rail and Bundles feel unrefined and hard to use.**
  - "Installed" is repeated three times in 100 pixels (top tab bar, H1 heading, and `Installed | All Lessons` switch).
  - The left rail (`278px`) is cramped with tiny 16px icons, small uppercase headings (`SUBJECTS`, `BUNDLES`), and weak separation instead of wide, prominent, scrollable swap cards.
  - Finished lessons stay mixed into the active grid even though students do not redo finished lessons.
  - Bundles strand a tiny `22px` teacher avatar alone in the top-right corner of an empty white box with no official verification badge and no clear next-step focus.
- **Accolades has no Class Pockets and no Card Backs.**
  - Opens a flat sheet of plain rows instead of the tactile Class Pockets with peeking carousels. Clicking a card flips from a dark preview into the `HoloCard` front face with zero back design and none of the three custom facts stored in every `.syntax` file.
- **Lesson page wording slip.**
  - Opening a finished lesson from Installed shows a bottom bar reading **`Course Finished`** instead of **`Lesson Finished`**.

---

## 2. Complete Screen-by-Screen Redesign Specification

### Global Visual and Interaction Standards (Apply to Every Screen)

- **Plain student language:** Always say **Lesson** / **Lessons** (and **Study Kit** for bundles). Never display "Course" or "Courses" on any student screen. Title Case labels everywhere. No technical jargon. No em dashes.
- **One tactile button language:** Every pressable element uses Syntax's raised 3D key/tile surface (`2px` crisp border, solid bottom lip that translates down `2px` on active press). Never trap a count pill that looks like a button inside another button.
- **Atmosphere and depth:** Replace sterile stark-white voids with a warm alabaster canvas (`#F7F8FC` light, `#0E1117` dark) paired with pure elevated tile surfaces (`#FFFFFF` light, `#171B24` dark), so raised 3D cards read with crisp physical lift.
- **Consistent Trust Marks:**
  - **Official Syntax:** `16px` cobalt shield with white check + `Official Syntax`.
  - **Official School / Teacher:** `16px` cobalt verified circle-check beside school or teacher name (`Official · Study Academy`).
  - **Student / Community:** `14px` neutral people glyph + maker name (`Student A`).
  - **Made With AI:** `14px` warm violet spark-frame glyph + `Made With AI` (plus maker name when shared).
- **Redesigned Study Academy Crest (replaces the spiderweb icon):** A bold deep-cobalt (`#1D5FD6` to `#2B74F5`) geometric rounded shield (`border-radius: 24%`) containing a crisp white open-book double-arc silhouette with a sky-blue (`#7DD3FC`) inner highlight ridge. Instant recognition from `18px` in the taskbar up to `84px` in onboarding.
- **Motion discipline (N41):** Animate `transform` and `opacity` only. Nothing loops off-screen. No backdrop blur over scrolling content. Every spring or slide falls back to a `120ms` opacity fade or instant snap under `prefers-reduced-motion: reduce`.

---

### 2.1 Onboarding: Three Wholly Different Flows + Official Ending

**Shared Full-Screen Stage Architecture:**
- Occupies `100dvh` fixed full viewport with zero app chrome leaking behind it until the final tab-bar handoff.
- Subtle radial ambient glow matching the active step's focus (soft cobalt for school/unit circle, warm gold-cobalt for collector card), giving the screen studio polish instead of a blank white form.
- **Top Bar (`56px` height, `max-width: 1120px`, `padding: 0 28px` desk / `0 16px` phone):**
  - Left: Quiet `Back` 3D key (`36px` tall) on steps 2+, or `Syntax` wordmark (`20px` bold) on step 1.
  - Center: Sleek progress track (`max-width: 280px`, `6px` height, `scaleX` fill in Syntax cobalt).
  - Right: Context quiet action (`Skip` on intro scenes, `Not Your School?` on school link, `Go to Home` on friend link, empty spacer otherwise).
- **Middle Stage (`flex: 1; min-height: 0; overflow-y: auto`):** Vertically centered on desktop; scrolls cleanly inside itself on short phones without ever hiding the bottom action bar.
- **Pinned Bottom Action Bar (`76px + env(safe-area-inset-bottom)`):** Always visible and thumb-reachable on `390x844` phones, crisp `1px` top hairline, primary 3D action button (`50px` tall).

#### 2.1A. Arrival (a): Teacher's School Link (`#/join/study-academy`) or Direct Class Link (`#/join/study-academy/ea-math-10`)

- **Single job:** Carry a student from Teacher A's link into Study Academy and Friday's trig assignment in under 20 seconds, pushing school join confidently with zero intro filler and zero starter lessons.
- **Sign-Up Gate Bridge (before onboarding):** Directly above "Create Your Account", show a raised `44px` context pill: `[24px Study Academy Crest] Joining Study Academy [✓]` (for a direct class link: `[26px Teacher A Avatar] Teacher A · Math (MTH-10A)`). The student knows immediately the link worked.
- **Step 1: Confirm and Join School (or Direct Class)**
  - Centered stage (`max-width: 500px`), top to bottom:
    1. **Hero Emblem Cluster:** `84px` Study Academy Crest inside a soft glowing cobalt ring, with Sema (`64px`, happy) tucked warmly beside its lower-right rim.
    2. **Official School Seal Pill:** `[15px Cobalt Check] Official School` (`13px` bold, cobalt tint surface).
    3. **Headline (`38px` bold desk / `28px` phone):** `Join Study Academy` (or on direct class link: `Join Math`).
    4. **Direct Class Link Only (omitted on school-wide link):** Clean raised teacher strip (`padding: 12px 16px`, `border-radius: 16px`) showing `48px` Teacher A Avatar + `Teacher A` (`16px` bold) + `MTH-10A` monospace pill + `Study Academy`. **Zero town subtext ("Riverside" is deleted everywhere).**
  - Top-right quiet action: `Not Your School?` (opens General Mode/School Search).
  - Bottom bar: Single prominent primary 3D button (`min-width: 240px`, `52px` tall): **`Join Study Academy`** (or **`Join Math`**).
  - **Every click:**
    - Pressing **`Join Study Academy`** runs the **Circle Join Choreography** right in place (`850ms` total; tapping anywhere skips instantly): the button fades (`140ms`), the crest glides to center while a `216px` luminous cobalt ring traces 360 degrees around Sema (`540ms`, ease `[0.22, 1, 0.36, 1]`), a crisp two-part lock chime (`grid-snap` + `correct`) plays, Sema hops happily, and the screen slides into Step 2 (or directly to Step 4 Ending if it was a direct class link).
- **Step 2: Your Grade** *(skipped on direct class link)*
  - Top to bottom (`max-width: 720px`):
    1. Header: Sema (`68px`) + inline kicker `[18px Crest] Study Academy [✓]` + Headline **`Your Grade`** (`34px` bold desk / `26px` phone).
    2. Four big square tactile 3D keys (`4 columns` desk, `2x2` phone, `gap: 16px`, `min-height: 148px` desk / `112px` phone): quiet `Grade` (`13px` semibold muted) above oversized bold numeral (`9`, `10`, `11`, `12`, `48px` extrabold).
  - Bottom bar: Hidden (single tap selects grade, pre-selects official classes for that grade, and advances immediately).
- **Step 3: Your Classes (Complete Redesign, Zero Dark Bars, Zero Tiny Avatars)** *(skipped on direct class link)*
  - Top to bottom (`max-width: 820px`):
    1. Header: Sema (`68px`) + kicker `Study Academy · Grade 10` + Headline **`Your Classes`** (`34px` bold desk / `26px` phone).
    2. **Official Classes Grid** (`2 columns` desk `gap: 18px`; `1 column` phone `gap: 14px`):
       - Every class is a **bright, crisp mini-classroom 3D card** (`border-radius: 20px`, `overflow: hidden`, white/elevated surface, **NEVER dark charcoal when selected!**):
         - **Top Coloured Cap (`38px` tall):** Rich class gradient (`Math` cobalt, `Science` amber, `English` rose) with subtle subject pattern, top-left monospace code pill **`MTH-10A`** (`11.5px` bold white on translucent dark tint), and top-right **`26px` Selection Circle** (white outline when unchecked; solid white fill with crisp coloured checkmark when checked).
         - **Card Body (`padding: 16px 18px`, flex row, `gap: 14px`, center-aligned):**
           - **`56px` Circular Teacher Portrait** (`width: 56px; height: 56px; flex: none`, explicitly isolated from generic button icon sizing so it is NEVER shrunk!).
           - Text stack: **`Math`** (`20px` bold, `--sx-ink`) on line 1; **`Teacher A`** (`15px` medium, `--sx-ink-muted`) + **`15px` Blue Official Check** on line 2.
       - **Selected state:** Crisp `2.5px` outer border in the class's colour + soft `4%` tinted body wash + solid filled checkmark in the top cap. Contrast stays AAA in both light and dark themes.
       - **Unselected state:** Clean neutral `2px` border, slightly softer top cap (`opacity: 0.78`), open checkmark circle.
    3. **Clubs and Study Groups** (separated by `18px` gap + quiet `13px` heading `Clubs and Study Groups`): student-made classes (`Computing Club · CS-10C · Student A` with community glyph), unchecked by default so students opt in intentionally.
  - Bottom bar: Left shows **`3 Selected`** (`14.5px` semibold); right shows primary 3D button **`Join 3 Classes`** (or **`Continue`** if 0 selected). **Zero starter lessons step after this!**
- **Step 4: Official School Ending (Live Bar Reveal + Official Seal)**
  - **Single job:** Visually hand over the real navigation bar, confirm official Syntax status, and drop the student straight into their school or class.
  - Top to bottom:
    1. **Live Bar Assembly:** On desktop, the **real Syntax Top Bar** (`Home | [Crest] Study Academy | Installed`) slides cleanly down at the top of the screen (`translateY(-100%) -> 0`, `380ms`) with a gentle cobalt shimmer over `Study Academy`. On phone, the **real unified scrollable bottom taskbar** glides up cleanly from the bottom. (Completely replaces the dead fake pill that said `Others`.)
    2. **Center Official Credential Card (`max-width: 480px`, raised 3D tile, `padding: 28px`, centered):**
       - Sema (`96px`, celebratory hop) perched right above the card.
       - Top Official Ribbon: **`[16px Cobalt Shield] Official Syntax School`** (`13px` bold, crisp cobalt pill).
       - School Identity Row: `52px` Study Academy Crest + **`Study Academy`** (`26px` bold) + blue Official check.
       - Joined Classes Row: Vibrant coloured class chips (`Math`, `Science`, `English`) with `8px` class colour dots. (On a direct class link: shows `Math · Teacher A` + `Friday Practice Ready` + quiet `Add More Classes` link below the card.)
  - Bottom bar: Primary 3D button **`Open Study Academy`** (or **`Open Math`** for a direct class link) + quiet secondary 3D button **`Go to Home`**.
- **Empty state:** If a school has 0 classes listed for that grade, Step 3 displays `No Classes Listed Yet` with a single `Enter Class Code` field + `Join` 3D button, and the bottom bar reads `Continue to Study Academy`.
- **Phone layout (`390x844`):** `52px` top bar, `56px` Sema, `2x2` Grade keys, 1-column Class cards with `48px` teacher avatars, bottom action bar permanently pinned above safe area.
- **How it moves:** Steps slide horizontally (`x: ±36px`, `opacity: 0 -> 1`, `260ms`, `[0.22, 1, 0.36, 1]`). Circle Join traces the SVG ring (`stroke-dashoffset`) while Sema scales (`0.88 -> 1.08 -> 1`).

#### 2.1B. Arrival (b): Friend's Link (`#/invite/friend-a`)

- **Single job:** Show who invited you, clearly label whether the shared lesson is Official Syntax or Made With AI, and launch you straight into Page 1 while offering a clean side door to connect your school.
- **Sign-Up Gate Bridge:** Raised `44px` context pill above the form: `[24px Friend A Avatar] Friend A Sent You a Lesson`.
- **Step 1: Friend Invite Stage (Single Focused Screen)**
  - Top bar: `Syntax` wordmark left; quiet `Go to Home` 3D key right.
  - Center Stage (`max-width: 540px`, centered):
    1. **Sender Header:** `56px` Friend A Avatar + **`Friend A Sent You This`** (`28px` bold desk / `22px` phone; Friend A's name appears ONCE!) + Sema (`64px`) beside them. If Friend A left a note, show one short quote line (`15px` muted): `"This helped me with Friday's trig test."`
    2. **Lesson Preview Card** (raised 3D tile, `padding: 20px`, horizontal flex, `gap: 18px`):
       - Left: `96x96px` rounded (`16px`) lesson artwork (real 3D/pixel art for the shared lesson).
       - Right stack:
         - **Trust Pill:** `[Cobalt Shield] Official Syntax Lesson` (when official) OR `[AI Spark] Made With AI · Friend A` (when AI-made, so expectations are honest before starting).
         - **Lesson Title (`21px` bold):** e.g., `Unit Circle Basics`.
         - **Meta (`14px` muted):** `Math · 4 Steps`.
  - Bottom bar:
    - Primary 3D button (`52px` tall): **`Start Lesson ->`**
    - Quiet secondary 3D button (`52px` tall): **`Join My School First`** (runs School Search -> Grade -> Classes, keeps Friend A's lesson queued in `Installed`, and finishes with **`Start Friend A's Lesson`**).
- **Official Launch Transition (Ending):** Clicking **`Start Lesson ->`** installs the lesson and plays a crisp `750ms` full-screen Official Launch card (lesson artwork + **`Official Syntax Lesson`** seal + Sema cheering), then glides straight into Page 1 of the lesson.
- **Empty / expired invite state:** Sema (curious), `This Invite Link Expired`, and two 3D buttons: **`Join Your School`** and **`Browse All Lessons`**.
- **Phone layout (`390x844`):** `80x80px` lesson art beside title; bottom bar stacks **`Start Lesson ->`** (full width) above quiet **`Join My School First`** so both stay completely visible with zero scrolling.

#### 2.1C. Arrival (c): Plain Visit (Typing the Address, `#/welcome`)

- **Single job:** Let a newcomer feel Syntax's real spring-physics trigonometry graph and two-sided collector card in two tight scenes, choose their mode (with School clearly Recommended), and finish with an official setup.
- **Step 1: Scene 1 of 2, "Touch It. See Why." (Real Unit Circle on `LessonGraph` Physics)**
  - Layout: Two-column open stage (`1.3fr / 0.8fr`, `gap: 48px` desk; stacked vertically on phone). No bulky boxy card trapping the graph!
  - Left Interactive Stage:
    - **Built directly on `useHandlePhysics` + `HANDLE_METRICS` (`5px` dot in `20px` swelling disc) + `unit-circle.md`:** A crisp `310px` diameter **Unit Circle** (`232px` on phone) with clean axes, 15-degree rim ticks (bold ticks at 30°, 45°, 60°, 90°), translucent right triangle with **teal cosine leg** along x-axis and **orange sine leg** vertically to the handle, starting at `0°` with a soft glowing target tick at **`30°`**.
    - Dragging anywhere around the rim swings the point smoothly on a spring with real `drag-started`, `grid-snap`, and `drag-released` sounds; landing on a special angle plays the brighter two-note chime.
    - Right-side (or compact below on phone) live readouts: Angle (`30°`, `34px` bold tabular), `sin` (orange, `1/2` exact), `cos` (teal, `√3/2` exact), and a green **`Exact`** badge that springs in on special angles.
    - Clean prompt above circle (`15.5px` semibold): **`Drag to 30°`** (flips to green **`Exact · sin 30° = 1/2`** the instant 30° is reached!).
  - Right Copy Column: Sema (`116px` desk / `64px` phone, gazes at the handle while dragging and hops when 30° snaps!) + Headline **`Touch It. See Why.`** (`44px` bold desk / `28px` phone). Zero extra subtext!
  - Top-right quiet action: `Skip` (jumps straight to Step 3 Mode).
  - Bottom bar: 2 progress dots (`1 of 2`) left; primary 3D **`Next ->`** right (always enabled; gains a soft energetic pulse once 30° is hit).
- **Step 2: Scene 2 of 2, "Earn the Card." (Real Collector Card, Front AND Back)**
  - Layout: Same open two-column stage. Card floats freely with soft ambient ground shadow (zero outer white container box).
  - Left Interactive Stage:
    - Real **`HoloCard`** (`272x380px` desk / `216x302px` phone) for **`Unit Circle`** (`Math`, cobalt & gold edition, animated pixel-art unit circle + sine wave, spring pointer tilt, live foil sheen). **Completely replaces the Circuits card.**
    - Below card: One quiet 3D pill **`Flip Card`** (clicking either the card OR the pill triggers the flip).
    - **Designed Card Back (`rotateY(180deg)`, `backface-visibility: hidden` on both faces, zero mirrored text!):** Deep obsidian-cobalt engraved backplate with **`[Shield] Official Syntax`** header, `Unit Circle · Math`, and **three real trigonometry facts**:
      1. *"At 30 degrees, sine is always exactly half the radius."*
      2. *"Every point on the circle obeys sin²θ + cos²θ = 1."*
      3. *"One full turn around the rim measures 2π radians."*
      Footer: `Official Syntax · 01 / 12`.
  - Right Copy Column: Sema (`116px`, excited on flip) + Headline **`Earn the Card.`** (`44px` bold desk / `28px` phone).
  - Bottom bar: 2 progress dots (`2 of 2`) left; primary 3D **`Get Started ->`** right.
- **Step 3: Mode Choice ("Where Are You Learning?")**
  - Header: Sema (`76px` desk / `52px` phone) + Headline **`Where Are You Learning?`** (`38px` bold desk / `25px` phone). Zero subtext under the heading.
  - Two sculpted raised 3D mode cards (`max-width: 840px`, 2 columns `gap: 24px` desk; stacked `gap: 12px` phone):
    1. **`With My School`** (Left / Top):
       - Floating cobalt **`Recommended`** badge (`12px` bold white on cobalt) pinned top-right of the card.
       - **Tactile Mini-Diorama Preview (`156px` tall desk / `78px` phone):** Soft cobalt studio ground showing the redesigned Study Academy Crest + two overlapping miniature coloured class tiles (`Math · Teacher A`, `Science · Teacher B`) with real miniature teacher portraits and a tiny `Due Friday` tag (NO wireframe bars, NEVER says `Others`!).
       - Title: **`With My School`** (`22px` bold desk / `19px` phone) + 4 words: `Classes, teachers, study kits.` (`14px` muted).
    2. **`On My Own`** (Right / Bottom):
       - **Tactile Mini-Diorama Preview (`156px` tall desk / `78px` phone):** Calm warm studio ground showing three crisp 3D Syntax lesson objects (Unit Circle ring, Saturn Orbit, Dice) resting on a clean floating shelf.
       - Title: **`On My Own`** (`22px` bold desk / `19px` phone) + 4 words: `Learn at your pace.` (`14px` muted).
  - Selection: Clicking either tile selects it with a crisp `2.5px` cobalt border + corner check and enables **`Continue ->`**. On `390x844` phones, the `78px` diorama height ensures **both cards and the pinned bottom `Continue ->` bar fit 100% on screen with zero scrolling!**
  - Bottom bar: Quiet left note `Change anytime in Settings.` + primary 3D **`Continue ->`**.
- **Step 4A (With My School branch):**
  - **Find Your School:**
    - Header: Sema (`68px`) + **`Find Your School`** (`36px` bold).
    - Large 3D search box (`56px` tall): placeholder `Search school name or class code` (typing `MTH-10A` or `MATH-10A` matches Study Academy + Math directly!).
    - School Grid (`2 columns` desk / `1 column` phone, `gap: 18px`):
      - Each school is an authoritative horizontal 3D card (`padding: 20px 22px`, `min-height: 100px`):
        - Left: **`60px` School Crest** (Study Academy wears its redesigned cobalt book-shield crest!).
        - Right stack: **`Study Academy`** (`21px` bold) + unmistakable **`[✓] Official`** cobalt pill right beside it! Line 2: `Grades 9 to 12 · 4 Classes` (**NO town subtext like "Riverside"**).
        - `Example Tutoring` shows a clean `Tutoring` tag beside its name so official schools stand apart immediately.
    - Bottom bar: Quiet 3D button **`Learn On My Own Instead`**.
  - Clicking a school runs **Circle Join (`850ms`)** -> **Your Grade** -> **Your Classes** (**NO starter lessons!**) -> **Official School Ending** (same as 2.1A Step 4).
- **Step 4B (On My Own branch): Pick a Starter Lesson (ONLY in On My Own flow!)**
  - Header: Sema (`68px`) + **`Pick a Starter Lesson`** (`36px` bold). Zero subtext.
  - 3 selectable raised 3D lesson cards (`3 columns` desk / compact vertical list on phone, `gap: 16px`):
    1. **`Unit Circle`** (`Math · Official Syntax`, pre-checked with cobalt border + `Recommended` tag)
    2. **`Orbits and Gravity`** (`Science · Official Syntax`)
    3. **`Counting Arrangements`** (`Math · Official Syntax`)
    - Each shows its 3D/pixel art, `Official Syntax` shield, title (`18px` bold), `4 Steps`, and corner check toggle.
  - Top-right quiet action: `Skip`.
  - Bottom bar: Primary 3D button **`Add Selected`** (or **`Continue`** if 0 selected).
- **Step 5B (On My Own Ending): Official Syntax Ending**
  - Live real tab bar (`Home | Library` on desktop; unified bottom taskbar on phone) glides into place.
  - Center stage: Sema (`96px`, celebratory hop) + **Official Syntax Lesson Card** showing the chosen starter lesson's art, **`[Shield] Official Syntax Lesson`** badge, and `Ready on Your Device`.
  - Bottom bar: Primary 3D button **`Start Unit Circle`** (or **`Open Library`** if skipped all starters) + quiet **`Go to Home`**.

---

### 2.2 Home (First Visit, No Lessons, With Lessons)

- **Single job:** Point the student to the single best thing to do right now in under two seconds, with zero empty donut charts and zero unrequested sample walls.
- **Desktop Layout:** 12-column Board (`max-width: 1120px`, `gap: 20px`), engineered to fit one `1440x900` desktop viewport without vertical scrolling.

#### State A: First Visit (Brand-New Account, 0 Lessons Finished)
- **A1. With My School (just joined Study Academy):**
  - Left column (`5 cols`):
    - **Welcome Island (`padding: 24px`):** Sema (`92px`, hops once on arrival) + **`Welcome, [Name]`** (`30px` bold). Shows ONE urgent cue only when applicable (`Math due Friday`), otherwise zero subtext.
    - **Your Classes Quick Island (replaces the depressing empty `0 lessons` donut!):** Heading `Your Classes` (`16px` bold) + 3 compact raised 3D class rows (`Math · MTH-10A`, `Science · SCI-10B`, `English · ENG-10A`), each with a `10px` class colour dot and right arrow jumping directly into that class's Stream.
  - Right column (`7 cols`):
    - **Next Up Lead Tile** (tall coloured 3D PressFace card, `min-height: 336px`): immediately populated with Teacher A's soonest due assignment (`Unit Circle Basics`).
      - Top badges: `Next Up` + `Math · Teacher A` + warm amber `Due Friday`.
      - Verb: `Start`
      - Big Title (`34px` bold white): `Unit Circle Basics`
      - Bottom: `Step 1 of 4` + 4 step bars.
      - Right: crisp 3D object artwork.
  - Bottom row (`12 cols`): Shows **`More From Your Classes`** (up to 3 other unfinished class assignments from Science/English). Never shows unrequested non-class samples!
- **A2. On My Own (skipped starters, 0 lessons installed):**
  - **Calm centered architectural stage (`max-width: 780px`, centered vertically inside the viewport, with NO empty `0 lessons` donut and NO 5-card sample shelf!):**
    - Row 1: Sema (`100px`) + **`Welcome, [Name]`** (`36px` bold).
    - Row 2 (`2 columns`, `gap: 20px`):
      1. **`Join Your School`** (tall `188px` raised 3D tile, subtle cobalt border + `Recommended` tag, Study Academy crest visual, `Classes, teachers, study kits`, `->`; opens Join School sheet).
      2. **`Browse Official Lessons`** (tall `188px` raised 3D tile, 3D lesson objects visual, `Math, science, computing`, `->`; opens Library -> Browse All).

#### State B: No Lessons (Returning Student With 0 Active Lessons)
- **B1. Finished everything (`completedLessons > 0`):**
  - Left column (`5 cols`): `Welcome Back, [Name]` + real **Your Progress** donut (`13 lessons`, `Profile >`).
  - Right column (`7 cols`): Raised **`All Caught Up`** Hero Island (`min-height: 320px`): Sema celebrating, **`All Caught Up`** (`32px` bold), one line `Every lesson on your list is done.`, and two 3D buttons: **`Open Accolades`** (primary) + **`Browse All Lessons`** (quiet).
- **B2. Removed all lessons / left all classes (`completedLessons === 0`):**
  - Uses the clean centered A2 layout with heading **`Welcome Back, [Name]`**.

#### State C: With Lessons (Daily Active Student)
- Left column (`5 cols`):
  - **Welcome Island:** Sema (`88px`) + **`Welcome Back, [Name]`** (`30px` bold) + urgent due line only if due within 48 hours (`Math due Friday`).
  - **Your Progress Island:** Real donut (`13 lessons`) + subject list + `Profile >` 3D pill. (Hidden whenever `completedLessons === 0`; shows `Your Classes` quick list in school mode instead.)
- Right column (`7 cols`):
  - **Next Up Lead Tile** (coloured PressFace): Ranks **upcoming due class assignments first**, then in-progress Installed lessons. Clicking opens the exact next unfinished lesson page immediately.
- Bottom row (`12 cols`):
  - **Try Next** (shown ONLY when 1+ other unfinished lessons exist in Classes or Installed): Header `Try Next` (`19px` bold) + `See All` quiet link, grid of up to 4 unfinished 3D lesson tiles (`3D art`, title, `Step 2 of 4` or `4 Steps`). **Finished lessons never appear in Try Next.**
- **Phone layout (`390x844`):** Clean single column (`padding: 12px 16px 96px`, `gap: 16px`): compact Welcome Island (`64px` Sema) -> full-width Next Up Lead Tile (art centered above bold title + step bars, `min-height: 280px`) -> Try Next horizontal snap-scroll strip (with soft right peek) -> Your Progress (or Your Classes) below.
- **How it moves:** Sema performs one subtle welcome hop (`translateY(8 -> -4 -> 0)`, `400ms`). Returning from a finished lesson smoothly rolls out the old Next Up title and rolls in the new one (`360ms`).

---

### 2.3 School Tab (School Page, Class Stream, Classwork, Past Classes)

#### 2.3A. School Page (`#/school/study-academy`)
- **Single job:** Show your official school identity cleanly, let you enter any class in one tap, and give ONE crisp button to open Accolades.
- **Top to bottom:**
  1. **Sticky School Header Bar (`height: 68px` desk / `56px` phone, single horizontal row, zero stacked second layer!):**
     - Left: **`44px` Redesigned Study Academy Crest** (`36px` phone) + **`Study Academy`** (`30px` bold desk / `21px` bold phone; **FULL name always visible on 390px phone, never truncated to `Study A...`**!) + **`18px` Cobalt Official Check** (click/hover: `"Official School on Syntax"`). **Town subtext ("Riverside") deleted!** On desktop only, a quiet `Grade 10` chip sits beside the check.
     - Right (strictly **2 buttons**, `gap: 10px`):
       1. **`Accolades`:** ONE single clean raised 3D button (`40px` tall: `[18px Card-Fan Glyph] Accolades` on desktop; `40x40px` square 3D icon key on phone). **ZERO nested `2/8` pill inside the button!**
       2. **`+ Add a Class`:** Primary dark 3D button (`40px` tall on desktop; `40x40px` `+` 3D key on phone).
  2. **Class Tiles Grid (Google Classroom style, 3 columns at 1440px, 2 at 960px, 1 on phone, `gap: 20px` desk / `16px` phone):**
     - Pinned classes first, then order added. Never reorders automatically.
     - Each tile is a tactile raised 3D PressFace card (`border-radius: 22px`, `min-height: 236px`):
       - **Coloured Banner (`104px` tall):** Subtle geometric subject pattern, top-left monospace **`MTH-10A`** pill (`11.5px` bold), optional pin badge, top-right `32x32px` `...` menu button, bold **`Math`** (`22px` bold white).
       - **Overlapping `54px` Teacher Portrait** on the right banner seam.
       - **Body (`padding: 14px 18px 16px`):**
         - Row 1: `Teacher A` (`15px` bold) + `15px` Official Check (or `Student A` community tag).
         - Row 2 (latest Stream snippet): `Today, 9:15 AM` (`12px` subtle) + 2-line preview of Teacher A's post (`13.5px` muted).
         - Row 3 (footer): `5px` progress bar + `2 of 3 Done` (`12.5px` semibold), plus warm amber **`Due Friday`** pill (when an unfinished item is due soon) OR blue **`Updated`** dot (when teacher posted new work).
  3. **Past Classes Folder (bottom, collapsed by default):**
     - One raised 3D folder button (`height: 46px`, `padding: 0 18px`): `[Archive Icon] Past Classes` + quiet count `2` + chevron.
     - Expanding reveals a 2-column grid (1-column phone) of muted read-only past class rows (`Grade 9 Math · MTH-9A · Teacher A · Last Year`, `Sound Workshop · SND-10R · No Longer Used`), each opening that past class.
- **Every click:** Class tile opens that class's **Stream**; `...` opens menu (`Pin to Top`, `Edit This Class`, `Leave Class`); `Accolades` opens the Class Pockets Accolades sheet; `+ Add a Class` opens the Add Class sheet (lists school classes + class code entry + quiet `Another School` option); Past Classes toggles past rows.
- **Empty state:** Centered calm card: `No Classes Yet` + single **`+ Add a Class`** primary 3D button.
- **How it moves:** PressFace depresses `3px` on click, transitions cleanly into the class page (`opacity` + `y: 10 -> 0`, `220ms`).

#### 2.3B. Inside a Class: Stream & Classwork (`#/school/study-academy/class/ea-math-10`)
- **Single job:** Open on Teacher A's Stream first (keeping the clean Stream layout the owner likes), and provide clean sortable Classwork with old units archived in a dropdown.
- **Top to bottom:**
  1. **Class Header Banner (`border-radius: 22px`, coloured gradient + subtle geometric pattern):**
     - **Desktop (`min-height: 108px`, single horizontal flex row):**
       - Left: `38px` `←` Back button -> Stack: Line 1 **`Math`** (`26px` bold white) + copyable **`MTH-10A [copy]`** pill + **Official Check** button (tap shows `"Official. Made by Teacher A."`); Line 2 `26px` Teacher A Avatar + `Teacher A · Grade 10` (plus `Lessons by Student A` only when creator differs).
       - Right: **`Update`** 3D pill button (ONLY shown when teacher updated the class; clicking updates with toast) + `38px` `...` menu (`Pin`, `Edit This Class`, `Leave Class`).
     - **Phone (`390x844`, clean 3-row layout that fixes all broken text wrapping!):**
       - Row 1: `←` Back (`36px`) on left; compact `Update` pill (only if pending) + `...` menu (`36px`) on right.
       - Row 2: **`Math`** (`24px` bold white) + **`MTH-10A`** code pill (`white-space: nowrap`) + Official Check.
       - Row 3: `24px` Teacher A Avatar + `Teacher A · Grade 10` (`white-space: nowrap`, single crisp line!).
  2. **Centered Switcher:** `Stream | Classwork` sliding capsule (`margin: 4px auto`). **Defaults to `Stream`.**
  3. **Stream View (`max-width: 760px` centered, `gap: 16px`):**
     - Preserves the owner-approved Stream card layout!
     - Each Teacher Post card (`padding: 20px`, `border-radius: 20px`, `1.5px` border, elevated surface):
       - Header: `40px` Teacher Avatar + `Teacher A` (`15.5px` bold) + Official Check + `Today, 9:15 AM` (`12.5px` subtle). Right corner shows calm green `✓ Done` badge only when every attachment is finished.
       - Body (`15px`, line-height `1.5`): Teacher A's note (`"This assignment lets you practise for Friday's test..."`).
       - **Attached Lessons** (`2 columns` when 2+ attachments on desk; `1 column` on phone or single attachment): raised 3D buttons (`padding: 12px 14px`, `border-radius: 16px`) with `52x52px` pixel art thumb (green check corner if done), Title (`15.5px` bold), due/progress line (`Due Friday · 4 Steps` or `Step 2 of 4` bar or calm green `Done`), and **`Start ->`** / **`Continue ->`** pill on unfinished lessons only (omitted on finished lessons so unfinished work owns the eye!).
  4. **Classwork View (`max-width: 760px` centered, `gap: 20px`):**
     - **Toolbar row:** Left has scrollable topic filter 3D chips (`All Topics`, `Trigonometry`, `Counting and Patterns`, `Reading Data`); right has compact **Sort** dropdown (`Teacher's Order`, `Due Soonest`, `Newest`) + **`Hide Done`** toggle button.
     - **Topic Sections:** Heading (`19px` bold) + quiet `2 of 3 Done` on right + `2px` class-coloured divider + vertical list of raised 3D lesson rows (`52x52px` thumb, title, `Due Friday · Posted Today`, progress bar if in progress, `Start ->` / `Continue ->` or calm `✓ Done` badge).
     - **Archived Work Dropdown (bottom, collapsed by default):** Full-width `48px` raised 3D toggle (`[Archive Icon] Archived Work · 2` + chevron) expanding smoothly to show muted archived items (`September Warm-Up · Archived September`).
- **Empty states:** Stream with 0 posts shows `No Posts Yet` + `View Classwork` button. Classwork with all hidden shows `Every Lesson Here Is Done` + `Show Done` button.
- **How it moves:** Capsule pill glides (`200ms`), tab content cross-fades (`160ms`), code copy swaps copy icon to checkmark (`1800ms`).

---

### 2.4 Installed (and Solo Library)

- **Single job:** Provide a wide, prominent, independently scrollable rail of Study Kits and Subjects on the left, and a calm active workspace on the right where finished lessons move neatly out of the way, Bundle makers and official status are unmistakable, and AI-made lessons are honest and easy to edit or discard.
- **Applies to:** `/installed` (With My School mode) and `/library` (On My Own mode).

#### Top Bar (ONE clean `48px` row, deleting the triple "Installed" repetition!)
- Left: Clean segmented capsule **`My Lessons | Browse All`** (top tab bar already says `Installed`, so never repeat `Installed` as an H1 or tab label!).
- Right (`gap: 10px`):
  - Expandable compact **Search** 3D icon (`40x40px`, opens in place into a `220px` field `Search Lessons`, `Esc` closes).
  - ONE **`+ Add`** raised 3D button (`40px` tall; opens Add / Import / Create).
  - *(In On My Own mode ONLY: the single **`Accolades`** 3D button sits beside `+ Add`. Zero second stacked toolbar!)*

#### Desktop Split Layout (`>= 768px`, viewport-locked `height: calc(100dvh - 140px)`, left and right scroll independently)
- Grid: `grid-template-columns: 340px minmax(0, 1fr); gap: 32px;` (clean open breathing gutter, no harsh grey vertical wall).

1. **Left Scroll Rail (`340px` wide: wide, prominent, separated 3D swap cards!):**
   - Independently scrollable (`overflow-y: auto; overscroll-behavior: contain; padding: 4px 6px 48px 2px`), soft top/bottom edge fades, acrylic up/down scroll arrows ONLY when overflowed.
   - Generous **`14px` vertical separation** between prominent full-width raised 3D swap cards (zero cramped pill lists, zero tiny uppercase headings!):
     1. **`All Active`** (`height: 64px`, `border-radius: 18px`, `padding: 0 16px`): `40x40px` cobalt grid well + **`All Active`** (`17px` bold) + quiet subtitle `4 left` (active lessons only!).
     2. **Study Kits / Bundles (Promoted right to the top below `All Active`!):**
        - Quiet section title (`13px` semibold, Title Case, `--sx-ink-muted`): `Study Kits`.
        - Each Bundle is a **prominent `88px`-tall wide 3D swap card** (`border-radius: 20px`, `padding: 14px 16px`, subtle `5%` bundle-hue wash):
          - Left: **`48px` Maker Avatar** (Teacher A or Student A) wearing a crisp `18px` corner badge (cobalt Official Check for Teacher A, neutral people badge for Student A, violet AI spark for AI-made).
          - Middle: Bold **`16.5px` Title** (`Study Kit for Friday's Math Test`, up to 2 lines) + clean line **`Teacher A · Official`** (or `Student A · Community`) + thin `4px` coloured progress bar along the bottom (`2 of 3 Done`).
     3. **Subjects (`margin-top: 8px`):**
        - Quiet section title: `Subjects`.
        - Prominent `64px`-tall wide 3D swap cards (`Math`, `Science`, `Computing`, `Data`), each with `40x40px` coloured subject art well, bold `16.5px` label, and quiet `2 left` subtitle.
     4. **`Made With AI`** *(shown ONLY when 1+ AI-created lessons exist)*:
        - `64px`-tall wide 3D swap card with `40x40px` violet AI-spark well + **`Made With AI`** + quiet count.
     5. **`Finished`** (`margin-top: 14px`, subtle `1px` top divider above it):
        - `64px`-tall calm 3D swap card with `40x40px` green checkmark well + **`Finished`** + quiet `2 done`.
        - **Real-use rule:** Finishing a lesson automatically moves it out of `All Active` and Subjects into **`Finished`** so active shelves stay focused on what you still have to do!
   - **Selected state on Left Rail:** Crisp `2.5px` accent border + soft `7%` tint wash + subtle pressed-in 3D lip. **Never turns dark charcoal with low-contrast text!**

2. **Right Content Pane (`overflow-y: auto`, independent scroll with soft edge fades):**
   - **View 1: `All Active`, a Subject, or `Made With AI`:**
     - Clean single header (`margin-bottom: 16px`): Title (`All Active`, `Math`, or `Made With AI`, `24px` bold) on left + ONE compact Sort dropdown (`Recent`, `A to Z`) on right. **No second status filter strip (`All | In Progress | Not Started | Finished` is completely deleted because Finished lives in `Finished` on the left rail!), and no duplicate `+ Add a Lesson` button!**
     - **Lessons Grid (`2 columns`, `minmax(300px, 1fr)`, `gap: 14px`):**
       - Each lesson is a raised 3D tile (`padding: 14px 16px`, `border-radius: 18px`, `min-height: 94px`):
         - Left: `64x64px` rounded (`12px`) crisp pixel/3D artwork.
         - Middle stack:
           - **Lesson Title (`16.5px` bold)**
           - **Progress line:** `Step 2 of 4` + clean `5px` coloured bar (or `4 Steps`).
           - **Origin / Trust line (`12.5px` muted):**
             - Official Syntax: `[13px Cobalt Shield] Official Syntax`
             - Teacher: `[16px Avatar] Teacher A [✓]`
             - **AI-Made lesson:** Distinct violet pill **`[12px AI Spark] Made With AI`** + `You` (or `Friend A`).
         - Right: `32x32px` `...` menu button:
           - Standard lessons: `Open Lesson`, `Remove` (5-second `Undo` toast).
           - **AI-Made lessons (extra honest tools because AI output may miss what you imagined):** **`Preview Outline`** (1-screen glance at all steps before starting), **`Edit With AI`** (reopens Syntax Create on this lesson to revise it), and **`Remove`** (with Undo).
   - **View 2: `Finished`:**
     - Header: **`Finished`** (`24px` bold) + quiet **`View Earned Cards`** 3D button (opens Accolades directly).
     - 2-column grid of calm finished rows (`56x56px` art with green corner check, Title, `Finished Dec 14`, quick **`View Card`** pill, and `...` for `Review Again` or `Remove`).
   - **View 3: Study Kit / Bundle Detail (Completely Redesigned!):**
     - **Bundle Hero Card (`padding: 26px 28px`, `border-radius: 24px`, subtle `6%` hue-tinted raised surface, `1.5px` border):**
       - **Row 1, Prominent Maker Identity Strip (zero tiny corner dots!):**
         - **`56px` Teacher / Maker Avatar** on left.
         - Beside it: **`Teacher A`** (`17px` bold) + unmistakable Trust Pill **`[✓] Official · Study Academy`** (cobalt tint) OR **`[Users] Community · Student A`** (neutral) OR **`[AI] Made With AI · You`** (violet). Line 2: `Study Kit · 3 Lessons` (`13px` muted).
       - **Row 2:** Bold **`28px` Title** (`Study Kit for Friday's Math Test`) + 1 crisp sentence description (`15px` muted, max `58ch`).
       - **Row 3 (Action & Progress):** Primary **`48px`** 3D button **`Continue Kit ->`** (or **`Start Kit ->`**, launches the exact next unfinished lesson immediately!) + segmented step bar (`[■■□] 2 of 3 Done`). If all done: green **`All Done`** pill + **`View Cards`**.
     - **Numbered Lesson Sequence below Hero (`gap: 12px`):**
       - Preserves the teacher's exact order (`1`, `2`, `3`) while respecting real student behavior:
         - **Finished lessons inside the kit** collapse into calm, compact **`58px` done milestones** (`✓ 1. Counting Arrangements · Done · View Card`) so you see progress without clutter.
         - **Unfinished lessons** stand tall as full **`96px` raised 3D cards** (`2. Charts That Fool You · 4 Steps · Start ->`), pulling your eye straight to what remains before Friday!
   - **View 4: `Browse All` tab (Official & Community Catalogue):**
     - Calm shelves by Subject (`Math`, `Science`, `Computing`, `Data`), each lesson a raised 3D card with `Official Syntax` check, 3D/pixel art, title, and one-tap **`+ Add`** (flips to `✓ Added` instantly).

- **Empty states:**
  - Zero installed lessons: Centered calm card (`max-width: 460px`): Sema (`72px`), **`No Installed Lessons Yet`**, and **`Browse All Lessons`** primary 3D button + quiet **`Add From File`**.
  - Zero search matches: `Nothing Matches "[query]"` + **`Clear Search`** 3D button.
  - Zero finished lessons: `Finished lessons move here automatically.`
- **Phone Layout (`390x844`, collapsing 7 stacked rows down to 2!):**
  - **Row 1 (`padding: 8px 16px`, `height: 52px`):** Centered **`My Lessons | Browse All`** capsule + `40x40px` Search icon on right. Zero redundant H1, zero `Everything` bar, zero status strip!
  - **Row 2 (`padding: 4px 16px 8px`):** Wide horizontal snap-scrolling rail of prominent **`56px`-tall 3D swap cards** (`All Active`, `Friday's Study Kit` with `34px` Teacher A avatar + official check, `Math`, `Science`, `Finished`) with smooth right-edge fade.
  - **Immediately below (~176px from top):** 1-column active lesson cards (or Bundle Hero + numbered sequence). Three to four real lesson cards are immediately visible above the unified bottom taskbar!
- **How it moves:** Left-rail card press depresses `2px` and cross-fades the right pane (`opacity: 0 -> 1, y: 6 -> 0`, `180ms`). Completing a lesson gently animates its card into the `Finished` group on the left rail.

---

### 2.5 Accolades (One Button, Class Pockets, Collector Cards Front & Back)

- **Single job:** Turn finishing a lesson into a genuine collector moment through tactile Class Pockets and physical 3D cards that tilt and flip to reveal custom facts.
- **Entry Point (Strictly ONE Button):**
  - School tab header: ONE raised 3D button (`[Card-Fan Glyph] Accolades` desktop; `40x40px` square 3D key phone). **No count badge nested inside the button.**
  - On My Own Library header: the exact same ONE `Accolades` 3D button.
  - Profile page: one `Accolades` button opening the same view.
- **Gallery Sheet Layout (`max-width: 1020px` desktop centered sheet / full-height swipe sheet phone):**
  1. **Header (`padding: 20px 24px`):**
     - Left: **`Accolades`** (`24px` bold) + quiet **`2 of 8 Earned`** (`14px` semibold muted) + sleek `120px` progress bar right beside it.
     - Right: `36x36px` circular Close (`×`) button. Zero instructional subtext banner!
  2. **Class Pockets Grid (`2 columns` desk `gap: 28px`; `1 column` phone `gap: 22px`):**
     - **With My School mode:** One tactile **Class Pocket** per joined class (`Math`, `Science`, `English`, `Computing Club`), followed by an **`Installed Lessons`** pocket in cool slate for personal lessons.
     - **On My Own mode:** One **Subject Pocket** per subject (`Math`, `Science`, `Computing`, `Data`).
     - **Anatomy of Each Class Pocket (`height: 256px` desk / `232px` phone, `border-radius: 24px`):**
       - **Back Layer:** Deepened shade of the class's colour forming physical pouch interior depth.
       - **Middle Layer (Peeking Card Carousel):** Up to 3 mini `HoloCard` tops (`140px` wide, peeking `136px` above the front lip, subtle fan `-3deg`, `0deg`, `+3deg`). Earned cards glow with pixel art and subtle metallic sheen; locked cards sit dimmed with `AnimatedPadlock`.
         - Desktop hover fans and lifts the hovered card upward (`translateY(-22px) rotate(0deg) scale(1.04)`, `220ms` spring); acrylic left/right arrows appear ONLY when a pocket has 4+ cards.
         - Phone touch swipes smoothly horizontally across the peeking cards inside the pocket rim with snap points.
       - **Front Pocket Lip (bottom `108px`, overlapping lower half of cards):** Rich solid/tinted class colour with `1.5px` top rim highlight and subtle 3D bottom lip. Left shows **`40px` Teacher Avatar** (or subject glyph for Installed/Solo) + **`Math`** (`19px` bold white) + `Teacher A` (`13px` white at 82% opacity); right shows **`2 / 3`** (`15px` bold tabular white).
  3. **Card Inspection Stage (clicking ANY card from a pocket):**
     - Card glides smoothly out of its pocket to center stage (`300x420px` desk / `268x376px` phone) over a calm dimmed backdrop (`Esc` or backdrop click drops it cleanly back).
     - **If Locked:** Padlock shackle rattles (`480ms`), shows locked card front (`Charts That Fool You`, `0 / 4 Steps`), and below it one primary 3D button **`Open Lesson`** (navigates straight into that lesson to earn it!) + quiet `Close`.
     - **If Earned, Front Face (`HoloCard` hero):**
       - Spring-driven 3D pointer tilt (`±12deg`) + studio lamp glare + escalating tier metallic edge shimmer (`Earned`, `Foil Rare`, `Secret Gold`).
       - Contains Title (`16px` bold), sculpted 4:3 animated pixel-art window, engraved hairline (`Math · Grade 10`), 2 concept lines, and footer (`Earned` / `Foil Rare` + `07 / 12`).
     - **If Earned, Back Face (Clicking card or `Flip Card` flips smoothly 180° with true two-sided `backface-visibility: hidden` on BOTH faces!):**
       - Deep engraved dark-tinted backplate in the lesson's hue with subtle geometric border and reactive tilt sheen.
       - Top to bottom inside card back:
         1. **Trust & Serial Header:** `[Cobalt Shield] Official Syntax` (or `[✓] Teacher A · Study Academy` / `[AI] Made With AI`) left; `07 / 12` serial right.
         2. **Title & Earned Date:** **`Counting Arrangements`** (`18px` bold white) + `Earned Dec 14 · Math` (`12.5px` muted light).
         3. **Three Custom Facts (pulled directly from `.syntax` file's `facts[]`):**
            - Subtle hairline + `Did You Know` (`11.5px` muted).
            - Three cleanly spaced fact rows (`13px`, line-height `1.42`, `6px` hue accent dot each).
         4. **Back Footer:** `By Syntax` (or maker name) left + subtle flip icon cue right.
     - **Below the centered card:** Two tactile 3D buttons: **`Flip Card`** (primary) and **`Open Lesson`** (quiet).
- **Empty state:** One calm muted pocket (`Your First Card Waits Here`) with **`Browse Official Lessons`**.
- **Phone layout (`390x844`):** Full-height bottom sheet with top grab handle, single-column Class Pockets (`height: 224px`) with horizontal card swipe, and full-focus `268x376px` card inspection overlay with thumb-friendly `Flip Card` button.
- **How it moves:** Pocket hover lift uses `translateY` + `scale` (`220ms` spring). Card flip uses interruptible quintic `rotateY(0deg <-> 180deg)` (`480ms`). Reduced motion snaps tilt to `0deg` and cross-fades faces (`140ms`).

---

### 2.6 Top Tab Bar (Desktop) & Unified Scrollable Taskbar (Phone)

- **Single job:** Make switching between Home, your School(s), Installed, Profile, and any open lesson effortless on desktop and genuinely comfortable on a 390px phone with zero awkward truncation or separated orphan buttons.

#### Desktop Top Bar (`height: 64px`, `padding: 0 24px`, sticky top)
- **Left Group (`gap: 12px`, center-aligned):**
  1. **Syntax Mark** (`Syntax`, `20px` bold; clicks return to `/`).
  2. **Main Capsule (`height: 42px`, `padding: 3px`, translucent pill with sliding active indicator):**
     - **With My School mode:** `Home` | `[18px SchoolCrest] Study Academy` (one tab per joined school; scrolls cleanly inside the capsule if 3+ schools).
     - **On My Own mode:** `Home` | `Library`.
     - **Lesson bubble from Main Capsule:** Opening a lesson from `Home`, `Study Academy`, or `Library` smoothly expands the Main Capsule's right edge (`300ms` GPU `transform`) while sliding the `Installed` capsule rightward in `1:1` lockstep (`followerRef`) to show **`[● Unit Circle ×]`**.
  3. **Standalone `Installed` Capsule (`With My School` mode only, `10px` right of Main Capsule, `height: 42px`):**
     - **Inactive:** Clean standalone rounded capsule reading **`Installed`**.
     - **Active on `/installed` (no open lesson):** Single crisp raised active pill (zero nested border-inside-border ring!).
     - **Lesson Bubble Popping Out of `Installed`:**
       - Opening any lesson from `/installed` expands the `Installed` capsule's outer tray smoothly rightward (`300ms`, `[0.2, 0.8, 0.2, 1]`, pure GPU `transform`) to reveal **`[Installed | ● Counting Arrangements ×]`** inside one unified tray!
       - `Installed` settles slightly quieter (`opacity: 0.72`) with a crisp `1px x 18px` vertical hairline separator so the active lesson bubble clearly owns focus.
       - Inside the lesson bubble: **`8px` solid hue dot** + **Lesson Name** (`14px` semibold, `max-width: 180px`, ellipsis with full-name tooltip) + **`×` close button** (`22x22px` hit target).
       - **Every click:**
         - Clicking **`Installed`** or **`×`** smoothly slides the bubble shut (`300ms`) and returns to `/installed` with your exact scroll position and selected Bundle/Subject preserved!
         - Clicking **`Home`** or **`Study Academy`** navigates there and cleanly retracts the lesson bubble (`300ms`) so stale lesson tabs never clutter the bar.
         - Opening another lesson while one is open cross-fades the dot and name in place (`160ms`) with zero collapse-and-reopen flicker.
- **Right Group (`gap: 8px`):**
  - **Global Search** (`40x40px` circle; automatically steps aside on `/installed` and `/library` so two Search icons never appear together).
  - **Create** (approved 3D Create button with AI icons on hover + shimmer).
  - **Menu** (`40x40px` `≡` opening Settings, Help, About).
  - **Profile** (`40x40px` round button with live glancing Pixel Sema).
- **Settings Swap:** Opening Settings smoothly swaps the tab capsules for `[← Back] [General | Classes | Installed]` in the same slot.

#### Phone Navigation (`390x844`: Complete Mobile Overhaul!)
- **Phone Top Bar (`height: 52px`, `padding: 0 16px`):**
  - Primary tabs: Compact `Syntax` wordmark left; Search (hidden on Installed/Library) + Menu (`≡`) right.
  - Inside a lesson or lesson map: **`←` Back button** (`Back to Installed` or `Back to Math`, `38x38px`) + **Lesson Name** (`17px` bold, single-line ellipsis) + `...` menu.
- **ONE Unified Horizontally Scrollable Bottom Taskbar (replaces the broken separated `Installed` button!):**
  - **Zero separated floating buttons beside the dock!** Everything lives inside **ONE sleek, unified floating glass taskbar** (`width: calc(100vw - 24px)`, `max-width: 460px`, `height: 62px`, `border-radius: 31px`, anchored `10px + env(safe-area-inset-bottom)` from bottom, crisp `1px` glass border, soft depth shadow).
  - **Scrollable Inner Track (`display: flex; align-items: center; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x proximity; scrollbar-width: none; padding: 4px; gap: 4px`):**
    - **With My School mode items (in order):**
      1. **`Home`** (`min-width: 78px`, `Home` icon + `Home`)
      2. **`[20px Crest] Study Academy`** (`flex: none; padding: 0 16px`; **FULL school name, ZERO `Study Acad...` truncation!**)
      3. **`Installed`** (`min-width: 86px`, clean shelf/grid icon + `Installed`, integrated seamlessly right inside the same unified glass taskbar!)
      4. *(If a lesson is opened from `Installed` and you stay on the lesson overview or peek elsewhere:)* an attached compact **`[● Counting... ×]`** bubble expands smoothly right beside `Installed` **inside the same scrollable taskbar**!
      5. *(If joined a 2nd school:)* **`[20px Crest] Example Tutoring`** sits naturally right after Study Academy!
      6. **`Profile`** (`min-width: 78px`, `Profile` icon + `Profile`)
    - **On My Own mode items:** `Home` | `Library` | `Profile` (3 equal items filling the full dock width evenly with zero scroll needed).
  - **Scroll Affordance & Ergonomics:**
    - Dynamic **soft `22px` feather edge masks** (`mask-image`) appear automatically on the right edge when tabs extend past the right rim, and on the left edge once scrolled past `4px`, so the student immediately sees and feels the taskbar scrolls smoothly under their thumb!
    - Tapping any tab glides the sliding active pill (`220ms` GPU `transform`) AND smoothly scrolls that tab into comfortable view (`scrollIntoView({ inline: 'center', behavior: 'smooth' })`).
    - When inside the **active interactive lesson player** (answering questions), the bottom taskbar slides cleanly downward (`translateY(100%)`) so the lesson's `Check` / `Continue` button has 100% of the bottom edge.
    - When Settings opens on phone, the exact same single scrollable taskbar swaps its track cleanly to **`General | Classes | Installed`** while `← Back` sits in the top bar.

---

## 3. Three Ways a Student Could Get Each Screen Wrong (and How This Design Prevents Each)

### 3.1 Onboarding
1. **Thinking Teacher A's link broke on the Sign-Up screen and closing the browser.**
   - *Prevention:* The Sign-Up gate shows a `44px` context pill (`Joining Study Academy` or `Teacher A · Math (MTH-10A)`) right above the form before they type anything.
2. **Picking the wrong Math section or struggling to read teacher names on Your Classes.**
   - *Prevention:* Your Classes uses bright, high-contrast mini-classroom cards with protected `56px` teacher avatars, visible class codes (`MTH-10A`), and cobalt official checkmarks; selection adds a coloured border and top-cap checkmark without ever turning the card dark.
3. **Getting derailed by unrelated starter lessons when rushing for Friday's trig test, or losing the Continue button off-screen on a phone.**
   - *Prevention:* School links and With My School skip Starter Lessons entirely and launch straight into Study Academy / Math. On `390x844` phones, the bottom action bar is permanently pinned above safe area and mode previews scale to `78px` so every control fits above the fold.

### 3.2 Home
1. **Landing on a confusing `0 lessons` donut and five random sample cards instead of Teacher A's trig assignment.**
   - *Prevention:* Home never displays a `0 lessons` donut and never dumps unrequested samples. In school mode, Next Up loads Teacher A's soonest due assignment on day one with a `Your Classes` quick list beside it.
2. **Clicking a finished lesson by mistake because it is still sitting in Try Next.**
   - *Prevention:* Next Up and Try Next filter out completed lessons automatically; once everything is done, Home switches cleanly to `All Caught Up` pointing to Accolades or Browse All.
3. **Missing which assignment is actually due Friday.**
   - *Prevention:* Next Up ranks upcoming due class assignments ahead of self-paced installed lessons and displays a warm amber `Due Friday` pill + `Math · Teacher A` right on the hero tile.

### 3.3 School Tab (School Page, Stream, Classwork, Past Classes)
1. **Doubting whether Study Academy or a class is official versus student-made.**
   - *Prevention:* Study Academy wears its redesigned official shield crest + cobalt `Official` check in the sticky header; official classes carry an inline verified check beside the teacher's name while student clubs show a distinct `Student A` community tag.
2. **Misclicking cramped top-right buttons or reading broken wrapped text on a phone.**
   - *Prevention:* The school header holds strictly two crisp buttons (`Accolades` as ONE button with zero nested count pill, and `+ Add a Class`), zero town subtext, full untruncated `Study Academy` on 390px phones, and a 3-row phone class banner where `MTH-10A` and `Teacher A` never break across lines.
3. **Scrolling past old units or confusing finished work with pending assignments.**
   - *Prevention:* Classes open on **Stream** first, finished attachments drop their loud `Start ->` arrow for a calm `Done` label, Classwork adds sorting (`Teacher's Order`, `Due Soonest`, `Newest`) + `Hide Done`, and old units stay collapsed inside `Archived Work`.

### 3.4 Installed (and Library)
1. **Drowning in seven stacked header rows on phone or failing to spot Friday's Study Kit in a narrow sidebar.**
   - *Prevention:* Desktop widens the left rail to `340px` of prominent, separated swap cards (`88px` tall Study Kits promoted to the top with `48px` maker avatars). Phone collapses seven chrome rows down to two (`My Lessons | Browse All` + prominent `56px` horizontal swap cards).
2. **Wading through finished lessons they will never redo, or getting stuck with a subpar AI-generated lesson.**
   - *Prevention:* Finished lessons automatically move to `Finished` at the bottom of the left rail (and collapse into compact done rows inside Study Kits). AI-made lessons carry a distinct `Made With AI` tag plus `Preview Outline`, `Edit With AI`, and `Remove` (with Undo) in one click.
3. **Not trusting a Study Kit because the maker's icon is a tiny unlabeled dot.**
   - *Prevention:* The Study Kit hero leads with a `56px` maker portrait, bold maker name, and explicit `Official · Study Academy` (or `Community` / `Made With AI`) pill, followed by numbered steps and one primary `Continue Kit ->` button.

### 3.5 Accolades
1. **Flipping a card and seeing mirrored backwards text or no back face at all.**
   - *Prevention:* Every earned collector card implements a true two-sided 3D flip (`backface-visibility: hidden`) with an engraved backplate displaying the Official Syntax seal, earned date, and the three custom `facts` from its `.syntax` file, plus an explicit `Flip Card` button.
2. **Tapping a locked card and hitting a dead end.**
   - *Prevention:* Tapping a locked card rattles the padlock and opens the inspection overlay with a direct **`Open Lesson`** button to go earn it immediately.
3. **Feeling detached from school classes in a flat wall of disconnected cards.**
   - *Prevention:* Accolades groups cards into physical class-coloured **Class Pockets** with teacher portraits, peeking hover/swipe carousels, and an `Installed Lessons` pocket at the end.

### 3.6 Top Tab Bar & Mobile Scrollable Taskbar
1. **Seeing `Study Acad...` chopped off and misclicking a weird floating `Installed` button on phone.**
   - *Prevention:* Mobile removes the separated `Installed` button completely and puts `Home`, full-width `Study Academy`, `Installed`, any open lesson chip, and `Profile` inside **one unified horizontally scrollable glass taskbar** with soft edge fades and smooth auto-centering on tap.
2. **Losing where they came from after opening a lesson from a Study Kit in Installed.**
   - *Prevention:* Opening a lesson from Installed pops **`[● Lesson Name ×]`** directly out of the `Installed` tray (on desktop and inside the scrollable phone taskbar). Clicking `Installed` or `×` retracts the bubble and restores their exact scroll position and selected Bundle.
3. **Seeing two Search icons at once or accumulating stuck lesson tabs across capsules.**
   - *Prevention:* Global Search steps aside automatically on Installed and Library. Only one active lesson bubble exists at a time, and switching to `Home` or `Study Academy` cleanly retracts it.

---

## 4. Open Questions for the Owner

1. **Mobile scrollable taskbar order:** Inside the single unified scrollable bottom taskbar on phone, should the order be `Home | Study Academy | Installed | Profile` (keeping `Installed` right beside your school where you jump between them) or `Home | Study Academy | Profile | Installed`?
   - *Recommended answer:* `Home | Study Academy | Installed | Profile`. Grouping your two learning spaces (`Study Academy` and `Installed`) side by side feels natural, and `Profile` stays anchored cleanly at the far right end like every phone app.
2. **Open lesson bubble inside the mobile scrollable taskbar:** When you open a lesson from `Installed` on a phone, should the lesson pill (`● Counting... ×`) sit right next to `Installed` inside the scrollable bottom taskbar while on the lesson overview (and hide while actively answering questions), or should phone rely purely on `← Back to Installed` in the top bar?
   - *Recommended answer:* Show `● Lesson Name ×` inside the scrollable taskbar on overview/navigation pages AND hide the bottom taskbar while answering questions inside the player. That keeps desktop and phone conceptually identical without crowding the question screen.
3. **Class Pockets placement:** Confirm keeping Google Classroom-style class tiles on the **School tab** (for fast reading of class codes and Teacher A's Stream notes) and placing the tactile **Class Pockets + peeking card carousels** inside **Accolades**?
   - *Recommended answer:* Yes. It gives the School tab maximum scannability before a test while making Accolades feel like opening a real physical binder of class pockets.
4. **Two Trigonometry scenes vs three in General onboarding:** Should General onboarding use **2 cohesive Trigonometry scenes** (Scene 1: drag the real Unit Circle to 30°; Scene 2: tilt and flip the Unit Circle collector card front and back), or add a 3rd quick check-your-thinking question on the same Unit Circle?
   - *Recommended answer:* 2 tight scenes. Dragging the Unit Circle to 30° already checks your thinking live when `sin 30° = 1/2 Exact` locks in, keeping onboarding crisp and memorable.
5. **Direct teacher class link speed:** When arriving from a teacher's direct class link (e.g., Grade 10 Math), should onboarding drop straight into Math's Stream with a quiet `Add More Classes` link on the ending screen, or ask them to tick Science and English first?
   - *Recommended answer:* Drop straight into Math's Stream so they reach Friday's practice in 10 seconds, with `Add More Classes` one tap away.
6. **Auto-moving finished lessons in Installed:** Should finished lessons automatically move out of `All Active` into the `Finished` swap card at the bottom of the left rail (while staying as compact done milestones inside Study Kits)?
   - *Recommended answer:* Yes. It honors real use (nobody redoes finished lessons) while keeping Study Kit progress and earned cards completely visible.
7. **AI-made lesson safeguard:** Is `Preview Outline` + `Edit With AI` + `Remove` (with Undo) inside an AI lesson's `...` menu and overview banner the right level of help without adding an annoying popup before starting?
   - *Recommended answer:* Yes. Clear `Made With AI` labelling plus one-click outline peek and edit makes AI lessons trustworthy without adding friction.
8. **Study Academy crest redesign:** Are you happy replacing the current blue spiderweb-constellation icon with a crisp geometric deep-cobalt open-book shield crest?
   - *Recommended answer:* Yes. It reads instantly as an official school at both 18px in the taskbar and 84px in onboarding.
9. **Empty Home (On My Own mode, 0 lessons):** Confirm removing both the `0 lessons` empty donut and the 5-card "Start With a Lesson" sample row so empty Home shows only `Join Your School` (Recommended) and `Browse Official Lessons`?
   - *Recommended answer:* Yes. Starter lessons belong only inside the On My Own onboarding step; empty Home should stay calm and unmistakable.
10. **Flipped collector card back content:** Should the back of an earned card feature the 3 custom facts from its `.syntax` file, earned date, and Official Syntax / maker seal (without tries or accuracy scores)?
    - *Recommended answer:* Yes. Facts and official provenance make cards feel like real collectibles rather than graded report cards.
