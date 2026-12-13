# The way in: welcome, account and the first lesson

Written 2026-12-13 for the owner's order of that evening (DECISIONS N86). This file is the text-first design: every moment of a new person's first five minutes, why it is there, what they do, what Sema does, the words on screen and the time it takes. The code in `src/site/welcome/` follows it.

## What the owner asked for

- The old onboarding is scrapped. Nothing of it is reused.
- The way in is its own full-screen thing. No top bar, tabs, Home or Library around it or behind it until the person is in.
- It opens with an animation that welcomes you to Syntax.
- An account comes first and is required. People who already have one sign in from the same place.
- It asks nothing a person might not know. No questions at all.
- Onboarding, sign in, sign up and the signed-out Profile are one job, with one place to sign in.
- The sign-in window was split in two by accident (#279). If the screen is two halves, it is designed as two halves.

## The shape

One screen with two halves on a desk, like the two pages of an open book. The left page is Sema's: Sema, one speech bubble, and one line about Syntax. The right page is the form. On a phone the two pages stack: Sema's page on top, the form on a sheet that rises from the bottom.

There are four moments. Only the second needs the person to do anything.

| Moment | What happens | Time |
|---|---|---|
| 1. Arrival | The welcome animation | 1.9 s, any key or tap skips to the end |
| 2. Account | Sign Up or Sign In, Clerk's own form | as long as the person needs, about 30 to 60 s |
| 3. You're In | Sema celebrates with the person's name | 1.6 s |
| 4. First Lesson | New accounts only: one card, Start | 3 s to read, then the real lesson |

## Moment 1. Arrival

Why: the first second says what Syntax is. Syntax's mark is a semicolon, and Sema is a semicolon that woke up. The animation shows exactly that, once.

What the person sees, on the page's own background, nothing else on screen:

1. 0 to 520 ms. A round ink dot falls into the middle of the screen and lands with a small squash (13 percent wider for 90 ms), then settles.
2. 520 to 900 ms. A comma swings in under the dot. Together they are a large semicolon.
3. 900 to 1,150 ms. The semicolon wakes up: Sema's lit pixel body fades in over the ink shape, opens its eyes and gives one small hop.
4. 1,150 to 1,850 ms. Sema glides to its place on the left page and gets smaller. Its speech bubble springs out of its side: "Hi, I'm Sema."
5. 1,300 to 1,800 ms. The line under Sema rises in, word by word: "Learn by doing." and under it, smaller, "Short lessons you work out yourself."
6. 1,600 to 1,900 ms. The right page slides in with the form (on a phone, the sheet rises).

Rules:

- Pressing any key, clicking or tapping during the animation jumps straight to its last frame. Nobody waits for it.
- Someone who has seen it on this device before gets the short version: Sema and the page fade in together over 400 ms.
- Reduced motion: everything is in place at once, with one 150 ms fade.
- The form starts loading in the background from the first frame, so the animation hides the wait for it.

## Moment 2. Account

Why: the owner's order. An account is what keeps progress, classes and made courses with the person on every device.

Left page: Sema, the bubble and the line. Right page: a two-choice switch at the top, **Sign Up** and **Sign In**, and under it Clerk's form, centred in a column 400 px wide, with Apple and Google as clear outlined buttons and email under them.

Which tab opens: Sign Up for someone new. Sign In for someone who has been signed in on this device before (they signed out, or their session ended), and Sema's bubble says "Welcome back." instead.

Sema's bubble follows the step:

| Step | Bubble |
|---|---|
| Sign Up, first step | "Hi, I'm Sema." |
| Sign In, first step | "Welcome back." |
| Checking a code sent by email | "Check your email for a code." |
| A password step | "Nearly there." |
| An error under a field | Sema looks curious; the bubble does not change. The error itself says what to do. |

Sema looks toward the field the person is typing in, and back to them when they stop.

On the Dev site and on pull request previews only, a small quiet button sits at the foot of the right page: **Try the Demo Account**. It opens the site with the made-up learner and the sample courses, as before. It never appears on the released site.

## Moment 3. You're In

Why: the account is a small achievement; the person should feel the door open.

The form fades out (250 ms). Sema comes back to the middle, a ring of small dots and commas bursts out of it and falls away, and the bubble says "You're in, Ada!" (the first name when there is one, otherwise "You're in!"). 1.6 s, then:

- If the person arrived on a link to a course, a lesson or anything else inside Syntax, they land there. The link is kept from the moment they arrived, through a Google or Apple sign-in that leaves the page and comes back.
- If they signed in to an account they already had, they land on Home.
- If the account is new, Moment 4.

## Moment 4. First Lesson

Why: the owner's standard is that a lesson is something you do. The best welcome is the first page of a real lesson, answered, within two minutes of arriving. No questions first: we choose the lesson, and the person can always choose another.

One card on the welcome screen, under Sema: the cover of a Syntax course, its name, and the first lesson's name. The bubble: "Let's try one. It takes a minute."

- **Start** (the main button) opens that lesson in the real lesson page. The person answers its first page there. This is where the way in ends.
- **Look Around First** goes to the Library.
- **I'm Here to Make Courses** goes to Create.

## The people

- **A 14 year old alone on a phone.** Taps the link, sees the semicolon wake up, signs up with Google in two taps, sees their name, presses Start and is answering a question about wires in under two minutes. Nothing asked about age, goals or skill.
- **A student sent by a teacher.** Arrives on the teacher's link. Signs up. Lands on what the teacher sent, not on Home. How a class link adds a school and its classes to the Library belongs to the Library team (`plan/library-v2/`); this screen only promises to keep the link and open it after the account exists.
- **A teacher.** The same welcome. On the First Lesson card they press I'm Here to Make Courses and land in Create.
- **Someone who skips everything.** The animation skips with one key. The account cannot be skipped (required). The first lesson can: Look Around First.
- **Someone who comes back.** Still signed in: no welcome at all, straight to Home or their link. Signed out: the short arrival and the Sign In tab.
- **Reduced motion.** Everything in place, one short fade, no burst.
- **Someone with no account.** There is no way in without one on the released site. Copies of Syntax with no account service set up (a fork, a local build) have no welcome at all and keep everything on the device, as before.

## Unusual situations

Each has a message, a next step and a log entry.

| Situation | Message | Next step | Log |
|---|---|---|---|
| Offline before the form loads | "You're offline. Connect to the internet to sign in." | Carries on by itself when the connection is back | `welcome.offline` |
| The form does not load in 12 s | "Sign In isn't loading. Something on this network or browser may be blocking it." | Try Again (reloads); on Dev, the demo too | `welcome.form_timeout` |
| A Google or Apple sign-in is cancelled or fails | Clerk's own message in the form | Try again in the form | `auth.sign_in_return` |
| Signed in on another tab | This tab follows within a moment | none needed | `auth.sign_in` |
| Signing out | "Signed out." | The short welcome, Sign In tab | `auth.sign_out` |
| The link they came on no longer exists | The site's "There's nothing at this address." page, after You're In | Go Home | `welcome.return_missing` |
| Browser storage refused | The link to return to is kept for this visit only | none needed | `welcome.return_not_saved` |

## Saved work

- Progress, finished lessons and courses already on the device before the account existed join the new account (the existing merge in `clerkAuth.tsx`, with its notice "Your progress on this device is now in your account").
- Courses made in Create stay on the device and go to the course server once it is hosted (STATE 1.3).
- After signing out, the device remembers whose its saved progress was. If a different person then signs in on the same device, the first person's progress is not given to them: it is cleared from the device first (it is already in the first person's account). Progress with no owner, made before any account, always joins.

## What is cut, and why

- The four-step card: subject, goal, a quiz, a route. The subject and goal asked things people may not know, and the quiz was a fake lesson. A real lesson replaces it.
- The Sign In window over the site, its history tricks and its Demo tab and bubble. One place to sign in now: this screen. The history tricks were also the cause of a real bug: Clerk's own steps were read as a Back press and closed the window in the middle of signing up.
- The signed-out Profile and the signed-out Home, wherever accounts are set up. Nobody reaches them.
- The Dev site opening in the demo by itself (N47, item 5). The Dev site now opens on the welcome, with the demo one press away, so the owner sees what a newcomer sees.

## Motion values

From our own measurement of the best onboarding we studied, used as values in our own code:

- Speech bubble: grows from Sema's side, scale 0.4 to 1, spring damping 19, mass 0.95, stiffness 240.
- Sema's entrance: 1 s, 13 percent squash, cubic-bezier(.13, .56, .49, .93), settled by 1 s.
- Words rising: y 12 px to 0 with opacity, 420 ms, cubic-bezier(.22, 1, .36, 1), 60 ms apart.
- The form's page: spring damping 30, mass 0.9, stiffness 260. Leaving: 220 ms, cubic-bezier(.4, 0, 1, 1).
- The burst: spring damping 18, mass 0.7, stiffness 180, 30 ms apart.
- Only transform and opacity move (N41).
