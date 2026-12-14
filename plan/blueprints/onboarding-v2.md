# The way in: welcome, account and the first lesson

Written 2026-12-13 for the owner's order of that evening (DECISIONS N87). This file is the text-first design: every moment of a new person's first five minutes, why it is there, what they do, what Sema does, the words on screen and the time it takes. The code in `src/site/welcome/` follows it.

## What the owner asked for

- The old onboarding is scrapped. Nothing of it is reused.
- The way in is its own full-screen thing. No top bar, tabs, Home or Library around it or behind it until the person is in.
- It opens with an animation that welcomes you to Syntax.
- An account comes first and is required. People who already have one sign in from the same place.
- It asks nothing a person might not know. The one question is "Are You 16 or Older?", once, at sign-up (the owner, through the Library team: `plan/library-v2/piece-1-library.md`, line 18 and section 10).
- Onboarding, sign in, sign up and the signed-out Profile are one job, with one place to sign in.
- The sign-in window was split in two by accident (#279). If the screen is two halves, it is designed as two halves.

## The shape

One screen with two halves on a desk, like the two pages of an open book. The left page is Sema's. Its headline is "Learn / by / doing", a word a line, as large as the window allows (80 to 164 px), and Sema stands at its end as its semicolon, with its speech bubble beside it in the room the short middle word leaves. Under it, Try One, a small question you can answer there and then. The right page is only as wide as the form needs (460 to 560 px). On a phone the two pages stack: the headline on one line with Sema at its end, and the form on a sheet with a rounded top under it. The phone has two states of that one design, open and folded (below).

The owner, 2026-12-13, on the first version: the headline and the small lines were too small, there was too much empty space (on a phone the fields were below the fold), and the desk page could do much more with its room. On the second: the bubble and "Hi, I'm Sema." could be far better, Sema should stretch, the line under the headline was not needed, the phone's fold should be the same curved design moving up rather than a bar fading in, a tap or a swipe up should fold it so the whole form fits, sizes should shrink within limits and scroll below them, the slide between Sign Up and Sign In was not needed, and Sema should smile on Sign In.

### Sema's line

Sema speaks in a real speech bubble: rounded, outlined like the site's cards, with a tail pointing at Sema's head. Each new line arrives like a message being typed. First a small bubble with three dots that rise and fall in turn (600 ms for the first line, 300 ms for later ones), then the line's own bubble springs out of Sema's side and its words pop in one after another, 40 ms apart. Sema's name is in the accent colour. The text is large: on a desk it follows the headline (22 to 30 px), on a phone it is 18 px. Reduced motion: no dots, the line fades in whole. Show Sema off: the line is said plainly above the headline, as before.

### Playing with Sema

Sema on the welcome is the same stretchy Sema as on Profile. Press and pull it and it stretches toward the pointer, face kept inside its body, and springs back when let go; pull hard and it pulls a face. A tap pokes it: it makes a face and says one of three short lines in turn ("Boop.", "Hehe, that tickles.", "Again!"). Nothing depends on it. It is there because a learning product that opens with something to touch has already said what it is.

### Sign Up and Sign In

Switching between them swaps the form in place: nothing slides. Sema answers the switch. On Sign In it gives its widest smile, eyes shut in happy arches, with a small hop, and says "Welcome back!". On Sign Up it is happy and says "Hi, I'm Sema." The steps after the account (You're In, the question, the first lesson) come in with a short rise and fade, never a sideways slide.

### A phone: open and folded

Open is how the welcome arrives: Syntax at the top, the headline with Sema at its end and the bubble over it, the sheet under them. The headline's size follows the screen, 30 to 46 px, from its width and its height, so a short phone gets a smaller headline before anything is cut; Sema is drawn at its true size for each, never stretched pixel art.

Folded is the same design moved up. The wordmark and the bubble go, the headline shrinks to 26 px with Sema still standing at its end, in a short tinted band at the top, and the sheet, rounded top and all, rises to sit right under it. At 390 by 844 the whole Create Your Account form, Continue and the demo button included, is on the screen.

- What folds it: swiping or scrolling up, or touching or tabbing into anything on the sheet (a tab, a button, a field).
- What opens it again: tapping the band, or pulling down when the page is at its top. The steps after the account open it, so Sema celebrates at full size.
- The move is one spring (damping 30, mass 0.9, stiffness 260) of transform only (N41): the browser lays out the folded state and framer-motion animates every part from where it was.
- Within limits: if even the folded form is taller than the screen, the band stays at the top and the sheet scrolls under it.

There are five moments. Only the second and the fourth need the person to do anything.

| Moment | What happens | Time |
|---|---|---|
| 1. Arrival | The welcome animation | 1.9 s, any key or tap skips to the end |
| 2. Account | Sign Up or Sign In, Clerk's own form | as long as the person needs, about 30 to 60 s |
| 3. You're In | Sema celebrates with the person's name | 1.6 s |
| 4. One Question | "Are You 16 or Older?", once per account | one tap |
| 5. First Lesson | New accounts only: one card, Start | 3 s to read, then the real lesson |

## Moment 1. Arrival

Why: the first second says what Syntax is. Syntax's mark is a semicolon, and Sema is a semicolon that woke up. The animation shows exactly that, once.

What the person sees, on the page's own background, nothing else on screen:

1. 0 to 520 ms. A round ink dot falls into the middle of the screen and lands with a small squash (13 percent wider for 90 ms), then settles.
2. 520 to 900 ms. A comma swings in under the dot. Together they are a large semicolon.
3. 900 to 1,150 ms. The semicolon wakes up: Sema's lit pixel body fades in over the ink shape, opens its eyes and gives one small hop.
4. 1,150 to 1,850 ms. Sema glides to its place at the end of the headline and gets smaller: the semicolon of "Learn by doing". Its speech bubble springs out of its side: "Hi, I'm Sema."
5. 1,300 to 1,800 ms. The headline rises in, word by word, then Try One. Sema's bubble types "Hi, I'm Sema."
6. 1,600 to 1,900 ms. The right page slides in with the form (on a phone, the sheet rises).

Rules:

- Pressing any key, clicking or tapping during the animation jumps straight to its last frame. Nobody waits for it.
- Someone who has seen it on this device before gets the short version: Sema and the page fade in together over 400 ms.
- Reduced motion: everything is in place at once, with one 150 ms fade.
- The form starts loading in the background from the first frame, so the animation hides the wait for it.

## Moment 2. Account

Why: the owner's order. An account is what keeps progress, classes and made courses with the person on every device.

Left page: Sema, the bubble and Try One. Right page: a two-choice switch at the top, **Sign Up** and **Sign In**, and under it Clerk's form, centred in a column 400 px wide, with Apple and Google as clear outlined buttons and email under them.

Which tab opens: Sign Up for someone new. Sign In for someone who has been signed in on this device before (they signed out, or their session ended), and Sema smiles and says "Welcome back!" instead.

Sema's bubble follows the step:

| Step | Bubble |
|---|---|
| Sign Up, first step | "Hi, I'm Sema." |
| Sign In, first step | "Welcome back!" |
| Checking a code sent by email | "Check your email for a code." |
| A password step | "Nearly there." |
| Clerk's check that this is a person | "Just checking you're a person." |
| An error under a field | Sema looks curious; the bubble does not change. The error itself says what to do. |

Sema looks toward the field the person is typing in, and back to them when they stop.

**Try One** (desk only, and only while the window is at least 780 px tall): "Two light switches, each on or off. How many ways can they be set?" with Two, Three and Four. Sema answers in its bubble. A first wrong try gets a hint ("Not quite. The two switches don't have to match."), never the answer (N49); a second wrong try, or the right one, says why ("Off off, off on, on off, on on."). Then: "Every lesson goes like that: you try, and it tells you why." Log `welcome.try_answered`. It goes once the account exists.

On the Dev site and on pull request previews only, a small quiet button sits at the foot of the right page: **Try the Demo Account**. It opens the site with the made-up learner and the sample courses, as before. It never appears on the released site.

## Moment 3. You're In

Why: the account is a small achievement; the person should feel the door open.

The form fades out (250 ms). Sema comes back to the middle, a ring of small dots and commas bursts out of it and falls away, and the bubble says "You're in, Ada!" (the first name when there is one, otherwise "You're in!"). 1.6 s, then:

- If the account has not answered the one question, Moment 4.
- If the person arrived on a link to a course, a lesson or anything else inside Syntax, they land there. The link is kept from the moment they arrived, through a Google or Apple sign-in that leaves the page and comes back.
- If they signed in to an account they already had, they land on Home.
- If the account is new (made in the last 30 minutes), Moment 5.

When progress already on the device joined the account, the bubble adds "Your progress came with you."

## Moment 4. One Question

Why: the Library keeps different things for a learner under 16 (everything stays on the device) and one 16 or older (classes and progress are kept on the account). The owner chose one question at sign-up to decide it.

The bubble says "One quick thing." The right page asks **Are You 16 or Older?** with two buttons, **Yes** and **No**. The answer is kept on the account (`syntaxAge` in Clerk's account data) and on the device, so it is asked once per account, never again on another device. The Library reads it with `readAgeAnswer()` from `src/site/welcome/ageAnswer.ts`. An account that has not answered reads as null.

If saving it on the account fails, it stays on the device, the log says `welcome.age_not_on_account`, and the account is asked again the next time it signs in on another device.

## Moment 5. First Lesson

Why: the owner's standard is that a lesson is something you do. The best welcome is the first page of a real lesson, answered, within two minutes of arriving. No questions first: we choose the lesson, and the person can always choose another.

One card on the welcome screen, under Sema: the cover of a Syntax course, its name, and the first lesson's name. The bubble: "Let's try one. It takes a minute."

- **Start** (the main button) opens that lesson in the real lesson page. The person answers its first page there. This is where the way in ends.
- **Look Around First** goes to the Library.
- **I'm Here to Make Courses** goes to Create.

Under them is the `welcome.end` slot, where an extension may add its own card. A broken one is fenced off and the card still works.

## The people

- **A 14 year old alone on a phone.** Taps the link, sees the semicolon wake up, signs up with Google in two taps, sees their name, presses Start and is answering a question about wires in under two minutes. Nothing asked about age, goals or skill.
- **A student sent by a teacher.** Arrives on the teacher's link. Signs up. Lands on what the teacher sent, not on Home. How a class link adds a school and its classes to the Library belongs to the Library team (`plan/library-v2/`); this screen only promises to keep the link and open it after the account exists.
- **A teacher.** The same welcome. On the First Lesson card they press I'm Here to Make Courses and land in Create.
- **Someone who skips everything.** The animation skips with one key. The account cannot be skipped (required). The first lesson can: Look Around First.
- **Someone who comes back.** Still signed in: no welcome at all, straight to Home or their link. Signed out: the short arrival and the Sign In tab.
- **Reduced motion.** Everything in place, one short fade, no burst.
- **Show Sema turned off in Settings.** The welcome keeps its words and its form. Sema's lines are said plainly, with no Sema and no bubble.
- **Someone with no account.** There is no way in without one on the released site. Copies of Syntax with no account service set up (a fork, a local build) have no welcome at all and keep everything on the device, as before.

## Unusual situations

Each has a message, a next step and a log entry.

| Situation | Message | Next step | Log |
|---|---|---|---|
| Offline before the form loads | "You're offline. Connect to the internet to sign in." | Carries on by itself when the connection is back | `welcome.offline` |
| The form does not load in 12 s | "Sign In isn't loading. Something on this network or browser may be blocking it." | Try Again (reloads); on Dev, the demo too | `welcome.form_timeout` |
| A Google or Apple sign-in is cancelled or fails | Clerk's own message in the form | Try again in the form | `auth.sign_in_return` |
| Signed in on another tab | This tab follows within a moment | none needed | `auth.sign_in` |
| Signing out | Sema: "Signed out. See you soon." | The short welcome, Sign In tab | `auth.sign_out` |
| The link they came on no longer exists | The site's "There's nothing at this address." page, after You're In | Go Home | `navigation.not_found` |
| The account was already signed in (another tab) | No ceremony: the site opens at once | none needed | `welcome.finished`, reason `already-signed-in` |
| Browser storage refused | The link to return to is kept for this visit only | none needed | `welcome.return_not_saved` |

## Saved work

- Progress, finished lessons and courses already on the device before the account existed join the new account (the existing merge in `clerkAuth.tsx`). You're In says so; if the welcome did not show (already signed in), the site's notice "Your progress on this device is now in your account" does.
- Courses made in Create stay on the device and go to the course server once it is hosted (STATE 1.3).
- After signing out, the device remembers whose its saved progress was. If a different person then signs in on the same device, the first person's progress is not given to them: it is cleared from the device first (it is already in the first person's account). Progress with no owner, made before any account, always joins.

## Why signing in was broken (2026-12-13)

Reproduced in Firefox and Chromium, desk and phone, from every way in. Three causes:

1. **The Sign In window closed itself in the middle of signing up.** Its history store read Clerk's own steps (`#/protect-check` in Chromium, `#/verify-email-address` in Firefox) as a Back press past its first entry, so the window closed and the site showed "There's nothing at this address." The window is gone; the welcome owns the address while it is up.
2. **Previews had no account service.** The preview build had no Clerk key, so Profile offered no way to sign in at all, and previews count as the released channel, so there was no demo either. Previews are now built like the Dev site.
3. **Clerk waited for a reload that never came.** When a sign-in or sign-up finishes, Clerk moves the page to the "done" address and, by default, waits for the page to unload before it switches the session on. Syntax's "done" address differs only after `#`, so the page never unloads, and the account stayed half made: the email code was accepted and nothing happened. Syntax now gives Clerk its own way to move within the page (`clerkRouter` in `clerkAuth.tsx`): the address changes in place and Clerk carries on.

Once Clerk's form has been drawn, no message replaces it: being offline then shows one line above the form instead.

## What is cut, and why

- The four-step card: subject, goal, a quiz, a route. The subject and goal asked things people may not know, and the quiz was a fake lesson. A real lesson replaces it.
- The Sign In window over the site, its history tricks and its Demo tab and bubble. One place to sign in now: this screen. The history tricks were also the cause of a real bug: Clerk's own steps were read as a Back press and closed the window in the middle of signing up.
- The signed-out Profile and the signed-out Home, wherever accounts are set up. Nobody reaches them.
- The Dev site opening in the demo by itself (N47, item 5). The Dev site now opens on the welcome, with the demo one press away, so the owner sees what a newcomer sees.

## Motion values

From our own measurement of the best onboarding we studied, used as values in our own code:

- Speech bubble: grows from Sema's side, scale 0.4 to 1, spring damping 19, mass 0.95, stiffness 240.
- Typing dots: each rises 4 px and back, 540 ms, 120 ms apart; the words after them: y 6 px to 0 with opacity, 250 ms, 40 ms apart.
- Sema's entrance: 1 s, 13 percent squash, cubic-bezier(.13, .56, .49, .93), settled by 1 s.
- Words rising: y 12 px to 0 with opacity, 420 ms, cubic-bezier(.22, 1, .36, 1), 60 ms apart.
- The form's page, and the phone's fold: spring damping 30, mass 0.9, stiffness 260. A step after the account: y 16 px to 0 with opacity, 300 ms.
- The burst: spring damping 18, mass 0.7, stiffness 180, 30 ms apart.
- Only transform and opacity move (N41).

## The Dev site and the previews

The previews of pull requests are built with the same Clerk key as the Dev site and as the Dev channel, so they show the welcome and its Try the Demo Account button (`.github/workflows/preview.yml`). Clerk's test keys work on any address, so the form works there too.

## Where the code is

| File | What it does |
|---|---|
| `src/site/SiteApp.tsx` | Shows `WelcomeGate` instead of the site while nobody is signed in and accounts are set up |
| `src/site/welcome/WelcomeGate.tsx` | The moments, Clerk's form, the problems, the demo button |
| `src/site/welcome/WelcomeStage.tsx` | The two pages, the headline with Sema as its semicolon, the arrival, Sema's typed lines, the burst, the phone's open and folded states |
| `src/site/welcome/WelcomeTry.tsx` | Try One |
| `src/site/welcome/WelcomeSema.tsx` | The one Sema the welcome uses, with its moves and its stretch (the Sema 3D work replaces what is inside it) |
| `src/site/welcome/WelcomeReplay.tsx` | The welcome again from Settings, for someone signed in |
| `src/site/welcome/returnPath.ts` | The link kept through sign-up |
| `src/site/welcome/ageAnswer.ts` | The one question's answer |
| `src/site/welcome/welcomeStore.ts` | Holds the welcome on screen until it has finished |
| `src/site/welcome/welcomeData.ts` | The first lesson |
| `src/site/core/auth/clerkAuth.tsx` | Whose progress is on the device; the notes for You're In and for signing out |
