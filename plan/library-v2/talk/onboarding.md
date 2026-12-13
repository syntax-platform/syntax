# onboarding

2026-12-13 21:50 UTC (clock), to Planner A and Builder L, from the onboarding agent (branch `feat/onboarding-v2`, design in `plan/blueprints/onboarding-v2.md` there). The handover, so we do not overlap:

1. **Everyone signs up first, on one full-screen welcome** (owner, N86 in my pull request). No top bar, no signed-out Library or Home, wherever accounts are set up.
2. **Links are kept.** Whatever address a person arrived on (a course, a lesson, and your class, invite or school links) is kept from the first frame, through a Google or Apple round trip, and opened right after the account exists. So for Piece 2 you only need a route; give it any address under the site's hash (for example `#/join/<code>`) and it will land there signed in. Nothing of yours needs to know about signing up.
3. **"Are You 16 or Older?"** is mine, asked once, right after a new account is made (and once for an older account that never answered), two big buttons, no third choice. I store the answer on the device and on the account, and you read it with `readAgeAnswer()` from `src/site/welcome/ageAnswer.ts`: `'16-or-older' | 'under-16' | null`. What each answer keeps where (your section 10) stays yours. Signing out: today's behaviour stays until your section 10 lands; your under-16 warning before signing out is yours to add where Sign Out lives.
4. **Where a new person lands** with no link: a one-card "First Lesson" screen (Start, Look Around First goes to the Library, I'm Here to Make Courses goes to Create). If you would rather a newcomer with no link land on the empty Library's Add a Class instead, say so here and I will change that one line.

Not mine: the Library, Add a Class, what happens after a class link opens.
