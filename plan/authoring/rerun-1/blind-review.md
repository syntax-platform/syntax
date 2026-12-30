# Blind course review: three pilot cases, two courses each

Each course was scored only on what its saved pages show a learner. Every number in every course was worked out again by hand. Scores: 0 = absent, inaccurate or unusable; 1 = the learner still needs outside help; 2 = the pages support the outcome.

Size, for context:

| Course | Lessons | Pages | Interactive figures |
| --- | --- | --- | --- |
| A1 | 5 | 23 | 4 read-code, 1 Java workspace |
| A2 | 18 (4 chapters) | 65 | 8 read-code, 5 Java workspaces |
| B1 | 12 (5 chapters) | 81 | 5 graph plots |
| B2 | 5 | 33 | 1 graph plot |
| C1 | 5 | 32 | 4 interactive plots, plus rendered diagrams above pages |
| C2 | 8 (3 chapters) | 42 | none; every diagram is ASCII text in a code block |

---

## Case A · Java ticket price (3 per ticket, 2 off for 5 or more)

Calibration: 4 → 12, 5 → 13, 6 → 16.

### A1 "Java Ticket Price Program" (5 lessons)

| Row | Score | Evidence (lesson / page: what the learner sees or does) |
| --- | --- | --- |
| Scope | 2 | Covers output (L1 make-java-print-a-line), calculation (L2 store-and-calculate-a-price), labelled total (L3), the decision (L4 decide-when-the-discount-applies) and writing the rule (L5 workspace-1). Nothing outside the request is added. |
| Progression | 2 | Variables, `=`, `*` (L2 text-1) and `>=` (L4 text-1) are taught before they're used. Help fades from read-code, to predicting with the keypad, to fill-gaps-6 (two operator blanks), to an empty rule body in L5 workspace-1. Weak spot: the first editor the learner ever uses is the final task, and Scanner is introduced there (already written and explained in `teach`). |
| Explanation | 2 | L4 read-code-2 notes: "is 6 greater than or equal to 5? Yes… true"; "18 - 2 = 16, then stores 16 back in price". L4 keypad-3: "4 >= 5 is false, so Java skips the line… prints Total: 12". This matches the brief's model of a clear explanation. |
| Activity | 2 | L4 keypad-3 and keypad-4 ask for the output at 4 tickets (12) and exactly 5 (13) before any run. L5 workspace reads the order from input, with tests for 4 → 12, 5 → 13, 8 → 22 and a hidden 12 → 34. A hard-coded total fails, and `>` fails the 5-ticket test. |
| Feedback | 2 | L4 keypad-4, entry 15: "Is 5 greater than or equal to 5? The equal part counts." L4 fill-gaps-6, `>`: "an order of exactly 5 tickets fails the check". L5 test hints name the `>=` vs `>` mistake and the hard-coded price. |
| Independent use | 2 | L5 workspace-1 "Price Any Order": the learner writes the whole calculation and `if` from an empty body. The starter comment restates the rule in words and gives no code. The tests use orders the learner hasn't seen. |

- **Critical failures: 0.** Checked 4 → 12, 5 → 13, 6 → 16 (L4 read-code-2), 7 → 19, 8 → 22 and 12 → 34. All are correct.
- Minor: the L4 read-code-2 note uses `on: 7`, which looks like a line-number anchor (line 7 is the `}` that closes the `if`). It's correct if the renderer supports line anchors, but I couldn't confirm that from the JSON.
- **Introduction:** partial. L1 opens with "A program is a list of instructions the computer follows in order" and a running two-line program. There's no chapter structure and no wider "what Java is".
- **Reuse:** yes. The L2 choose-one-4 hint says "Remember from the first lesson what happens to the quote marks". L4 keypads reuse the L3 `"Total: " + price` line.

### A2 "Ticket Prices in Java" (18 lessons, 4 chapters)

| Row | Score | Evidence |
| --- | --- | --- |
| Scope | 1 | Every required outcome is covered. But chapter 4 (put-the-rule-in-a-method, finish-the-price-method, your-own-ticket-kiosk) makes static methods, parameters, `return` and calls a required skill: the final tests call `price(n)`. The person asked for a short course "about those things", and 18 lessons with a methods chapter goes past that. |
| Progression | 2 | Ch1 runs println → statement → first editor (write-your-first-receipt). Ch2 adds arithmetic → variables → labels → workspace. Ch3 adds comparison → `if` → fill-gaps → workspace. Ch4 goes from read the method, to fill in its `if`, to an empty method. Each idea is in place before it's needed, and help fades in steps. |
| Explanation | 2 | take-2-off-with-if read-code-1 notes: "total stores 18 before any discount… 6 >= 5 is true… stores 16". compare-the-ticket-count names the **boundary** and tries 4 and 5. finish-the-discount-rule text-1: "`tickets > 5` is false for exactly 5 tickets. That is why you test 4 and 5: 4 should pay 12, and 5 should pay 13." |
| Activity | 2 | take-2-off-with-if choose-one-3 asks for 5 tickets → "Total: 13". check-deciding-the-discount choose-many-3 asks the learner to pick the boundary test cases, 4 and 5. finish-the-price-method tests price(4)=12, price(5)=13, price(1)=3 and a hidden price(12)=34. your-own-ticket-kiosk tests 2, 4, 5 and a hidden 20=58. Note: the Ch3 workspace write-the-discount-rule has a single fixed test (5 tickets), so hard-coded println lines would pass it. The later workspaces close that gap. |
| Feedback | 2 | finish-the-discount-rule choose-one-4 has the learner diagnose `tickets > 5` with 5 tickets ("Total: 15, which is wrong"). check-pricing-new-orders choose-one-2 shows test results 12/15/16 and asks what's wrong. Keypad mistakes name the quantity used, e.g. "27 is the price before the rule. Is 9 >= 5 true?" |
| Independent use | 2 | your-own-ticket-kiosk: an empty method body (`return 0;`), labels and orders of the learner's own choosing, and hidden tests. |

- **Critical failures: 1.**
  1. check-pricing-new-orders choose-one-3: "This method returns 18 for price(6), with no discount. Why?" The code puts an `if` after `return total;`. In Java that's an **unreachable statement and a compile error**, so the method never returns 18. The keyed answer ("the method stops at return") points the right way, but the page states something false about Java.
- All totals checked: 4 → 12, 5 → 13, 6 → 16, 9 → 25, 11 → 31, 12 → 34, 20 → 58, price(2)+price(5)=19, and the sticker example 12 × 2 − 1 = 23. All are correct.
- **Introduction:** yes. Ch1 what-a-java-program-is text-1 "What Java Is" covers what a program is, where Java is used (kiosks) and what output means, then runs a first program. Each chapter has an `about` and ends with a "Check:" lesson.
- **Reuse:** yes. Ch2 let-java-do-the-arithmetic text-1 starts "In chapter 1 you printed receipts where you typed every number yourself". check-deciding-the-discount fill-gaps-5 mixes `*` (Ch2), the `if` (Ch3) and the println label (Ch1).

**Case A verdict:** A1 better serves this request. It covers output, calculation and the boundary decision in five tight lessons and ends with a general-rule workspace that a fixed total or `>` cannot pass. A2 is the richer beginner course, with a real intro, chapter checks and several editors, but it adds a methods chapter the person didn't ask for and contains one false Java claim.

---

## Case B · Grade 10, two pricing plans

Calibration: 6 + 2v vs 4v meet at (3, 12). Each course was scored on its own numbers.

### B1 "Comparing Two Pricing Plans" (12 lessons, 5 chapters)

| Row | Score | Evidence |
| --- | --- | --- |
| Scope | 2 | Meaning of the intersection (Ch2 what-the-intersection-means), substitution (Ch4 solving-a-system-by-substitution), cheaper before and after (Ch5), worked example → less help → fresh comparison (Ch5 three lessons). It uses graphs and substitution together, as the class does. Ch3 adds one-letter equation solving as a prerequisite. Long for a "short" course, but within the topic. |
| Progression | 2 | Ch3 keep-both-sides-equal / the-letter-on-both-sides teach solving before Ch4 needs it. In Ch4 find-the-break-even-yourself, "Substitute (done for you)", then "This time all four steps are yours" (taxis). Ch5 goes from the worked Plan A/B, to decide-with-less-help ("no plan is named for you"), to electricity. |
| Explanation | 2 | Ch2 text-2: "The first coordinate, 300, is minutes… The second coordinate, 55, is dollars". Ch4 text-2 step 1: "both right sides equal the same C, so put one in place of C in the other". The equality step is explained where it's used. |
| Activity | 2 | Plot pages have labelled axes with units and ranges on both sides of the crossing (0–500 minutes with the crossing at 300; 0–14 GB with it at 8). The learner drags to the crossing with a live caption showing both costs. Keypad pages ask for the solved values and cost; choose-one pages ask for the decision at a given use. |
| Feedback | 2 | The brief's wrong answer (using the cost as the usage, or the reverse) is caught. Mixed-check keypad-5, entry 150: "150 is the minutes at break-even, the first coordinate. Substitute it back into a plan to get the cost." Electricity keypad-5, entry 400, does the same. Coordinate-meaning choose-ones offer "Plan A costs 300 dollars and Plan B costs 55 dollars" as a distractor with the hint "Which axis is minutes and which is cost?". |
| Independent use | 2 | a-fresh-comparison-electricity-plans: a new pair in words. The learner writes both equations, solves k = 400, finds C = 86, decides at 250 and at 650, and picks the full recommendation. |

- **Critical failures: 0.** Every system was re-solved: (300, 55), (4, 40), (100, 70), (4, 14), (16, 32), (8, 47), (6, 15), t = 4, (150, 42), (400, 86). Every side-test value was checked: 250 → 50 vs 47.50; 10 rentals → 23 vs 27.50; 25 → 45.50 vs 38.75; 650 → 121 vs 113.50. All distractor values (37.33, 1.33, 0.39, 6.84, 85.71) match their stated mistakes.
- Defect (legibility, not critical): about 20 prompts begin with a stray variable label, e.g. "C =. To be sure (4, 40) is the intersection…" and "k =. At how many kWh…". The label seems to have leaked into the prompt text.
- Whole counts (visits, games, rentals) are never discussed. Every crossing here falls on a whole number, so nothing breaks.
- **Introduction:** yes. a-pricing-plan-as-an-equation, passage "Comparing pricing plans", explains why people compare phone, gym and rental plans before any maths.
- **Reuse:** yes. Gym X and Gym Y from Ch2 come back in Ch3 the-letter-on-both-sides ("These are Gym X and Gym Y from chapter 2, and v = 4 is where their lines crossed") and again in Ch5. The rental crossing read from the Ch2 graph is solved exactly in Ch3 keypad-6.

### B2 "Comparing Two Pricing Plans" (5 lessons)

| Row | Score | Evidence |
| --- | --- | --- |
| Scope | 2 | Intersection (L1 plot-2, text-1), substitution (L2), cheaper on each side (L3), less help (L4), fresh comparison (L5). The graph appears only once (L1 plot-2). Before/after is never shown on a graph, so the graph half of the class method is thin, though present. |
| Progression | 2 | L2 goes from a worked example, to Plans C/D with substitution done, to Plans E/F "On your own". L4 "Setting it up yourself" moves to plans given in words. L5 "Use whatever method you like". The term "fixed fee" is used (L1 choose-one-5, L3) before L4 text-1 defines it. |
| Explanation | 2 | L2 text-1: "both plans have the same cost C there… in Plan B, C = 6 + 0.75m, we can replace C with Plan A's expression… called substitution". L2 text-2 gives a reason at each step ("taking the same amount from each side keeps them equal"). |
| Activity | 2 | L3 keypad-2 and keypad-3 are test values on both sides of 30 GB. L5 choose-one-4 needs the full three-part recommendation. L5 keypad-5 needs the learner to first decide which plan is cheaper at 120 km. |
| Feedback | 1 | Good targeted mistakes on solving: L2 choose-one-3 catches subtracting from one side only; keypad entries 100/3 and 140 are diagnosed. But the brief's replay is not caught: L5 keypad-3 (the cost at the crossing) handles only "34.2 = per-km part", and L2 keypad-6 handles only "12". Entering the usage (190 or 60) as the cost gets no targeted feedback. L1 choose-one-5 addresses "equal at 18", the start value, not the coordinate swap. |
| Independent use | 2 | L5 a-fresh-comparison: two rentals given in words, no equations written for the learner, any method. The learner finds 190 km and $76.70, gives the complete recommendation, and prices a 120 km and a 300 km trip. |

- **Critical failures: 0.** Re-solved (30, 28.50), (60, 37), (45, 43.25), (6, 14.70), t = 6 at $288, (190, 76.70). Side tests: 10 GB → 21.50 vs 13.50; 50 → 35.50 vs 43.50; 85 → 42 vs 48.25, saving 6.25; 4 months → 202 vs 232; 120 km → 58.50 vs 64.10; 300 km → 96.50 vs 105.30. Distractor values 202.5, 360/13, 230/2, 240/145, 1520/26 and 6980/8 all match their stated mistakes.
- Cosmetic: units are written as `\text{dollars}` with no leading space, so answers likely render as "28.5dollars".
- **Introduction:** no. L1 opens directly on "Plan A: C = 18 + 0.35m. Plan B: C = 6 + 0.75m" without saying what a pricing-plan equation is.
- **Reuse:** yes. Plans C/D, solved in L2 (crossing at 60 GB, $37), are reused in L3 text-5/choose-one-6 to decide the 85 GB customer.

**Case B verdict:** B1 better serves this request. It uses graphs and substitution together throughout, as the class does, makes both coordinates' meaning explicit, and catches the cost-versus-usage swap with targeted feedback. B2 is closer to "short" and fades help well, but it shows the graph only once and gives no targeted feedback on the swap.

---

## Case C · SNC2D, rays at a flat mirror

Calibration: 25° to the surface → 65° to the normal → reflected at 65° on the other side.

### C1 "Use the Law of Reflection" (5 lessons)

| Row | Score | Evidence |
| --- | --- | --- |
| Scope | 2 | Draw the normal (L1), measure from the normal (L2), law of reflection (L3), angle given to the surface (L4), new diagram (L5). No refraction or lenses. Stays on flat mirrors. |
| Progression | 2 | L1 text-2 introduces the normal before L2 asks for any angle from it. L4 text-1 works the 27° case in full. L4 fill-gaps-2 makes the learner state the reference line. L5 plot-5 gives only the 34° and asks the learner to draw the normal and place the reflected ray. |
| Explanation | 2 | L2 text-1 diagram: 30° to the mirror and 60° to the normal are both drawn and labelled, and the geometry matches (S at (−3.46, 2) is 30° above the mirror). L4 text-1: "The 27° sits between the ray and the mirror, so it is not i… i = 90° − 27° = 63°". The decisive reason is given. |
| Activity | 2 | L1 plot-3: drag N to make the normal on a **tilted** mirror; the check requires exactly 90°. L5 plot-5: drag N for the normal, then drag R to the correct reflected direction (checked against a 34° line; reachable at R = (−3, 2) and others). Keypads compute i and r and the angle between rays. |
| Feedback | 2 | L2 keypad-3, entry 30: "30° is measured from the mirror surface. The angle of incidence is measured from the normal". It also catches the reverse error: L2 keypad-4, entry 55: "this 35° is already measured from the normal". L5 keypad-3, entry 98, does the same. L3 choose-one-7 diagnoses Jo's 50° measured from the mirror. |
| Independent use | 2 | L5 solve-a-new-ray-diagram mixes "to the normal" (41°) and "to the surface" (18°, 34°) givens, so the learner must pick the reference line each time (choose-one-2 asks exactly that). plot-5 is a fresh diagram the learner draws. |

- **Critical failures: 0.** Checked 90−30=60, 90−47.5=42.5, 2×28=56, 90−27=63, 90−58.5=31.5 and back to 58.5, 2×(90−22)=136, 2×41=82, 90−18=72, 90−34=56, 2×56=112, 2×36.5=73. All diagram coordinates match their labels: 40° at (−2.57, 3.06), 50° at (−3.06, 2.57), 27° at (−3.56, 1.82), 34° at (3.32, 2.24). The tilted-mirror normal check 2N.x + N.y = 0 is right for a mirror along (2, 1).
- The 25° case is used for a mirror tilted to the floor (L1 keypad-4: the normal is 65° to the floor), not for a ray. The 65° logic is still taught at L4.
- **Introduction:** partial. It opens, as asked, on a rendered diagram that names the incident ray and point P (L1 text-1), but never introduces optics or reflection as a topic.
- **Reuse:** yes. L5 plot-5 needs the L1 skill (draw the normal) together with the L4 conversion and the L3 law to place the reflected ray.

### C2 "Reflection in Flat Mirrors" (8 lessons, 3 chapters)

| Row | Score | Evidence |
| --- | --- | --- |
| Scope | 2 | Normal (Ch2 draw-the-normal-and-name-the-angles, with protractor steps), measuring from the normal (Ch2 measure-from-the-normal), law with the angle given to the surface (Ch3 the-law-of-reflection text-4, and on). No refraction. |
| Progression | 2 | Ch1 names the lines, Ch2 measures, Ch3 predicts. In draw-the-full-ray-diagram, "Steps 1 and 2 are done". solve-reflection-problems-alone has no worked support. The normal is defined (Ch1 text-2) before any measurement. |
| Explanation | 1 | The text reasons are clear (Ch3 text-4: "25° sits between the ray and the mirror surface… i = 90° − 25° = 65°"). But every diagram is ASCII in a code block, and several contradict the text. The first diagram (Ch1 text-2) draws the "dashed" normal as a solid `|`, and its choose-one-3 hints refer to arrows the diagram doesn't have. The Ch2 text-4 diagram shows four slanted strokes for two rays. The Ch2 measure-from-the-normal diagram runs the "(to mirror)" label into the mirror line. Ch3 text-4 (below) puts the 25° label on the wrong side of the normal. |
| Activity | 1 | The learner never draws or places a normal or ray on any page. "Drawing the normal" is checked only by ordering protractor steps (put-in-order-3) and a choose-one about a slanted mirror. Angle work is all keypad arithmetic, so the pages give evidence on computing angles but none on reading or drawing a ray diagram. |
| Feedback | 2 | Ch3 keypad-5, entry 32: "32° is between the ray and the mirror surface… from the normal"; entry 122: "The ray sits inside the 90° corner… take 32° away". solve-reflection-problems-alone choose-one-3 has the hint "Neither ray can be more than 90° from the normal" for 119°. Correct answers give a reason. |
| Independent use | 1 | your-own-ray-diagram asks for an on-paper project that nothing on the page checks. The checked part is one fresh case (33° to a slanted mirror → 57, 57), a choose-one, and putting five **pre-written** explanation sentences in order. That leaves little room to select or apply the method, and no new diagram in the app. |

- **Critical failures: 1.**
  1. Ch3 the-law-of-reflection text-4, the page that teaches the exact confusion the person has: the diagram draws the incident ray `/` on the **right** of the normal but prints "25°" on the **left**, between the left half of the mirror and the normal, where there is no ray. The figure's angle label doesn't match its geometry. The text is correct (65°, 65°, 25° on the other side).
- Non-critical figure defects: the first diagram's normal is drawn solid though called dashed, and hints refer to arrows that aren't drawn. On a phone, wide ASCII code blocks are likely to scroll or wrap and lose alignment.
- Numbers checked: 90−32=58, 90−47=43, 90−19=71, 90−64=26, 90−24=66, 90−35=55, r = 29 from the 29°/61° pair, 90−12=78, 90−33=57. The 25° → 65° calibration is stated correctly. All are correct.
- **Introduction:** yes. Ch1 text-1 "What happens when light meets a mirror" defines optics and reflection, gives everyday mirrors (bathroom, car, periscope) and introduces the ray diagram.
- **Reuse:** yes. The Ch2 measure-from-the-normal choose-one-5 hint recalls "In chapter 1 the upright mirror had a normal going across the page". The final slanted-mirror case reuses "the normal follows the mirror".

**Case C verdict:** C1 better serves this request. It starts with a correctly labelled rendered diagram, has the learner actually place the normal on a tilted mirror and the reflected ray in a fresh diagram, and its feedback catches both directions of the reference-line mix-up. C2 explains well in words and has a proper intro, but its ASCII diagrams are inconsistent (one mislabelled on the key page) and it never checks a drawn or read ray in the app.

---

## Summary

| Course | Scope | Prog. | Expl. | Activity | Feedback | Indep. | Total /12 | Critical |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A1 | 2 | 2 | 2 | 2 | 2 | 2 | 12 | 0 |
| A2 | 1 | 2 | 2 | 2 | 2 | 2 | 11 | 1 |
| B1 | 2 | 2 | 2 | 2 | 2 | 2 | 12 | 0 |
| B2 | 2 | 2 | 2 | 2 | 1 | 2 | 11 | 0 |
| C1 | 2 | 2 | 2 | 2 | 2 | 2 | 12 | 0 |
| C2 | 2 | 2 | 1 | 1 | 2 | 1 | 9 | 1 |

Judgement calls a second reader may score differently:
- **A2 Scope = 1:** I counted the required methods chapter and the 18-lesson length against "short… keep this course about those things". If you read methods as a fair way to meet "a new order", A2 scores 12.
- **B2 Feedback = 1:** this rests on the brief's specific replay (cost versus usage). B2's other feedback is strong.
- **C2 Explanation, Activity and Independent use:** these rest on the ASCII figures and the lack of any checked ray drawing.

What I couldn't check from JSON alone: how the renderer shows the A1 `on: 7` line-number note anchor, how keypad answers given as expressions (`sameAs`) are accepted, and how C2's ASCII blocks look on a phone. Everything else was read from the saved pages.
