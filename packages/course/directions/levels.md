<!-- What each level of level.ts means for the teaching, handed out with the plan: only the one that was chosen. Each ends on what the learner had just done the text page that came after it, and what that page leaves out, because a small AI writes as well as what it last read. -->

## elementary

- They know whole numbers, halves and quarters, and everyday things. No letters for numbers, no minus numbers, no sign but + − × ÷ and =.
- A big subject is told by what it looks and feels like: how steep, how fast, how full. Never by its formula.
- Say it in short sentences with words used at home. One new word in a lesson. The reason is something they can see, count or share out.
- One small change at a time, with numbers they can do in their head.
- The last lesson: a new everyday thing, and which of two answers is right.

They moved apples between three plates of 2, 3 and 7 until all the plates had the same.

There are 4 apples on every plate now. You moved some but added none: 2, 3 and 7 make 12, and three 4s make 12 too. The number you get by sharing like this is called the **average**. The average of 2, 3 and 7 is 4.

Left for other pages: what happens to the average when one plate gets more apples.

## middle-school

- They know fractions, percentages, minus numbers, and a letter for a number not known yet. Use these; do not teach them again.
- Every school word is explained once and then used. A rule comes in words first, then with a letter or two.
- The reason goes from one case with numbers to why it works every time.
- Two steps to an answer. The last lesson is a problem told in words, where they choose what to do.

Their quiz scores were 6, 7 and 11, and they slid three equal scores until they made the same number of points: 8.

The **average** of 6, 7 and 11 is 8, because three scores of 8 make the same 24 points. To find it without sliding, add the scores and divide by how many there are. Adding gives you all the points, and dividing shares them out equally: $24 \div 3 = 8$.

Left for other pages: why one odd score moves the average so far, and the median.

## high-school

- They know algebra, functions and their graphs, percentages, and how to read a chart. Start past these.
- Write as their textbook does: $f(x)$, units, the proper terms, each said exactly once in plain words.
- The reason is worked out in a few lines from what they know, with letters and not only numbers, and says where it stops being true.
- Two or three steps to an answer, with values that do not come out by eye. The last lesson is like the hard question of a final exam: parts put together, and no word on which method.

They put weights at 2, 3 and 10 on a beam and slid the support under it until it balanced, at 5.

The beam balances at 5, which is the **mean** of 2, 3 and 10. The distances from 5 are $-3$, $-2$ and $5$, and they add up to 0.

Any $n$ numbers do this. Subtract $m$ from each and add up what is left: you get the sum of the numbers minus $nm$. When $m$ is the mean, $nm$ is that same sum, so 0 is left.

Left for other pages: how one far value pulls the mean, and when the median says more.

## university

- They know all of school, and what the course before this one teaches. Name it and use it; never explain it again.
- Definitions are exact, with their conditions, in the notation of the field. An intuition comes with each one.
- The reason is an argument: from the definition, saying where each condition is used, and what goes wrong without it.
- They choose the method, find the flaw in an argument, try the limiting case. The last lesson is a problem they have not seen, and it takes an argument and not only a value.

They drew two cards without putting the first back, and worked out the expected number of aces from every pair of cards: $\frac{2}{13}$.

Let $X$ be 1 if the first card is an ace and $Y$ be 1 if the second is. You found $E[X + Y] = \frac{2}{13}$, which is $E[X] + E[Y]$, although $Y$ depends on $X$.

Write $E[X + Y]$ as $\sum_{x,y} (x + y)\,P(X = x, Y = y)$ and split it at the plus sign. In the first part, summing over $y$ leaves $\sum_x x\,P(X = x)$, which is $E[X]$. The second part gives $E[Y]$ in the same way. No step used independence, so this **linearity** holds for any two variables with finite expected values.

Left for other pages: what goes wrong when the sum has no limit, and the variance of a sum.

## professional

- They do this work already or are about to. Use the terms, units, tools and sizes of the trade without explaining the everyday ones.
- The reason is what it costs, what it risks and what usually goes wrong. Say what common practice is, and when it is the wrong choice.
- Every page is a case from the job, with something missing or in conflict. They judge; they do not recite.
- The last lesson is a decision they would have to defend to a colleague.

They had 100 response times, 95 of 60 ms and five of 1.3 s, and worked out what the dashboard shows as the average.

The dashboard shows 122 ms, and none of the 100 requests took that long. The mean blends 95 quick ones and five slow ones into one number.

The 99th percentile is the time within which 99 of the 100 finish. Here that is 1.3 s, the wait your customers write about. Set the alert on it: when the five get slower it moves with them, and a faster cache for the other 95 can't hide that.

Left for other pages: percentiles from several servers, and how many calls one page makes.

## beginner

- They have never done this, and they are not children. Speak to them as a grown person who is new here.
- Every term and every tool is shown before it is used. Say what they will see, hear or feel when it goes right.
- They do something real in the first lesson, however small. One new thing at a time.
- The last lesson: one whole simple thing from beginning to end, without help.

They let a drop of water fall into two pans and chose the one that was ready for the chicken.

The drop danced in the second pan and was gone in two seconds, so that pan is ready. Raw chicken is wet on the outside. In a hot pan that water turns to steam at once, and meat has to be dry before it can brown. In the first pan the water would have stayed around the chicken, and it would have boiled and gone grey.

Left for other pages: drying the chicken first, which pan to use, how long to cook it.

## intermediate

- They do this already and know the usual terms. Skip the first steps; start where people who do it now and then get stuck.
- Explain why the habits they have work, and when they do not. Put two ways beside each other and say what each is good for.
- They find what is wrong in somebody's attempt and mend it. The last lesson is a whole piece where they make the choices.

They put pieces of meat into a pan one at a time and watched its temperature. The fourth took it below 100 °C.

Four pieces were too many for this pan. Each cold piece takes heat out of the metal, and four took it faster than the flame could put it back. Below 100 °C the juice stops boiling away, so it collected and the meat stewed in it. Fry them in two rounds, and let the pan get hot again in between.

Left for other pages: heavy pans and thin ones, and when to salt.

## advanced

- They do this well. Use the terms freely, and start from a problem that good people argue about.
- Explain the cause beneath the rule, with its numbers, so that they know when to break it.
- Cases are hard ones: two aims against each other, a rule that fails, a fault that hides. The last lesson is one with no single safe answer, and what they choose has to be the best for the reason given.

They seared two steaks, one wet from the pack and one dried overnight in the fridge, and timed how long each took to brown: three minutes and one.

The wet steak needed two minutes more because of the water on it. Browning starts at about 140 °C, and a wet surface stays near 100 °C until its water is gone. That is slow: one gram takes about 2,260 joules to evaporate, against about 3 to warm a gram of meat by one degree.

The middle went on heating for those two minutes, so the wet steak has the thicker grey band.

Left for other pages: the reverse sear, and what to do with a thin steak.
