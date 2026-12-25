# The course test

How good is a course that a weak AI makes with our MCP, beside the best courses we know? This test makes one the way a person would, puts it next to a course somebody else made for the same request, and has a strict reader mark both without knowing whose they are.

```sh
cd server
node bench/run.ts --name before --beside <folder>                    # make the five matched courses and mark them
node bench/run.ts --name again --from <folder> --beside <folder>     # mark courses that exist, made by any app
node bench/run.ts --name marker --from <folder> --only python --check   # is the marker any good?
```

A folder holds `<request>.json`: a course as Syntax saves it, a course in plain parts (`server/bench/plain.ts`), or an earlier run. The requests are in `server/bench/briefs.ts`. `--app` is the name the AI connects with, `--model` and `--effort` choose who makes the course, and `SYNTAX_BENCH` or `--to` says where runs are kept. A pair that was read once is never paid for twice.

To see whether a change helped, put the new course beside the old one: `--from <new> --beside <old>`. `--set asking` holds requests that leave something out: a good AI asks one question, the learner answers with what `says` holds, and the marker is shown that answer too.

## What is marked

A model marks the path, whether ideas are found or told, the climb, what the learner does, the replies, whether you would go on, and the names. Code works out the other two: `truth` from the errors that were quoted, and `words` by counting. Names and words weigh half, because they are put right in a minute. Everything in the second table is counted, never judged.

## What we know about marking with a model, and what we did about it

| Known | So |
|---|---|
| A model tends to prefer what it reads first, and also prefers places in a list of scores ([2602.02219](https://arxiv.org/abs/2602.02219)) | Every pair is read twice, once in each order, and the two are averaged. How far they differ is the noise in the table. |
| Longer answers have often been marked higher, though a study of 21 newer models found almost none of it ([2606.19544](https://arxiv.org/pdf/2606.19544)) | Both sides are a stretch of six lessons, words are counted by code, and padding is one of the faults put in on purpose. |
| Scores move with the wording of the scale and its examples ([2506.22316](https://arxiv.org/abs/2506.22316)) | Each part has an example of a 2, a 5 and an 8. Changing them starts a new series of numbers. |
| Models tend to mark their own family higher | Not solved. Claude marks what Claude made. Compare our own runs with each other first. |

No benchmark we found marks a whole written course. The ones for teaching, such as [MathTutorBench](https://arxiv.org/abs/2502.18940) and [EduBench](https://arxiv.org/abs/2505.16160), mark a tutor's replies. So the parts come from studies of learning:

- **Found, not told.** Trying a problem before being taught beats the other way round, by about 0.36 over 166 comparisons (Sinha and Kapur, 2021).
- **Replies.** Explaining a mistake helps far more than saying it is wrong: 0.49 against 0.05 over 40 studies (Van der Kleij, Feskens and Eggen, 2015).
- **Doing.** Practice questions beat reading again.

We read summaries of these, not the whole papers.

## How far to trust it

- The reader sees words, not screens. A figure or something to play with is a sentence, so a course whose strength is what moves on screen is marked too low.
- It is never told who made either, but the two sides are not written alike: one has more replies, the other more figures. It could guess.
- Believe a change only when it is larger than the table says. A single course can move by chance, because the AI that makes it does not make the same one twice.
