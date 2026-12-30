# Prompting for good teaching prose: repertoire, exemplars, tells

Research date 2026-12-30. Quotes are verbatim as returned by the fetch tool (short lines). "Not read" = I could not open the primary page; the claim rests on a secondary source named beside it.

---

## 1. What the evidence says

### 1.1 Official vendor guidance

**Anthropic, Claude prompting best practices**: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
- Examples steer hardest: "Examples are one of the most reliable ways to steer Claude's output format, tone, and structure."
- Count and variety: "Include 3–5 examples for best results." Examples should be "Relevant: Mirror your actual use case closely" and "Diverse: Cover edge cases and vary enough that Claude doesn't pick up unintended patterns."
- Separate examples from instructions: "Wrap examples in `<example>` tags (multiple examples in `<examples>` tags) so Claude can distinguish them from instructions."
- Give reasons: "Providing context or motivation behind your instructions, such as explaining to Claude why such behavior is important, can give Claude more information about your goals". The ellipsis/text-to-speech example ends: "Claude can generalize from the explanation."
- Positive framing: "Tell Claude what to do instead of what not to do". So instead of "Do not use markdown", "Try: 'Your response should be composed of smoothly flowing prose paragraphs.'"
- Style carries over from prompt to output: "Match your prompt style to the output you want". Also "removing Markdown from your prompt can reduce the Markdown in the output."
- Long context: "Place your long documents and inputs near the top of your prompt, above your query, instructions, and examples." "Queries at the end can improve response quality by up to 30 percent in tests".
- Too much emphasis now backfires: "Claude Opus 4.5 and Claude Opus 4.6 are also more responsive to the system prompt than previous models… The fix is to soften any aggressive language." Instead of "CRITICAL: You MUST use this tool when...", use "Use this tool when...".
- Clarity check: "Show your prompt to a colleague with minimal context on the task and ask them to follow it. If they'd be confused, Claude will be too."
- Prose: "Your goal is readable, flowing text that guides the reader naturally through ideas rather than fragmenting information into isolated points." It also warns: "a prompt this strict can suppress structure that the content needs."
- I looked on this page for an older line about Claude 4 paying close attention "to details and examples" and did not find it (search on the page came back empty). Not verified.

**OpenAI GPT-4.1 prompting guide**: https://developers.openai.com/cookbook/examples/gpt4-1_prompting_guide
- Follows instructions literally: "GPT-4.1 is trained to follow instructions more closely and more literally than its predecessors".
- Conflicts: "If there are conflicting instructions, GPT-4.1 tends to follow the one closer to the end of the prompt."
- Examples need matching rules: "ensure that any important behavior demonstrated in your examples are also cited in your rules."
- Copying risk: when given sample phrases, "models can use those quotes verbatim and start to sound repetitive to users."
- Placement: "ideally place your instructions at both the beginning and end of the provided context". If there is only one block, "above the provided context works better than below."
- "Always" rules overreach: models "may hallucinate tool inputs or call the tool with null values if they do not have enough information."

**OpenAI GPT-5 prompting guide**: https://developers.openai.com/cookbook/examples/gpt-5/gpt-5_prompting_guide
- "GPT-5 follows prompt instructions with surgical precision".
- "contradictory or vague instructions can be more damaging to GPT-5 than to other models", because "it expends reasoning tokens searching for a way to reconcile the contradictions".
- Early users with the optimizer "uncover ambiguities and contradictions in their core prompt libraries".

**Google Gemini prompting strategies**: https://ai.google.dev/gemini-api/docs/prompting-strategies
- "We recommend to always include few-shot examples in your prompts."
- "if you include too many examples, the model may start to overfit the response to the examples."
- "Make sure that the structure and formatting of few-shot examples are the same to avoid responses with undesired formats."
- "you can remove instructions from your prompt if your examples are clear enough in showing the task at hand."
- I could not find the older Gemini line saying that showing a pattern to follow beats showing an anti-pattern to avoid on the current page or the Vertex page (https://docs.cloud.google.com/vertex-ai/docs/generative-ai/learn/prompt-design-strategies, partly read). Not verified.

### 1.2 Research

- **Demonstrations teach form more than content.** Min et al. 2022: "randomly replacing labels in the demonstrations barely hurts performance". What matters is "the label space", "the distribution of the input text", and "the overall format of the sequence." https://arxiv.org/abs/2202.12837. *Implication:* an exemplar lesson's rhythm, structure and openings will spread to the output more than its teaching ideas do. That is exactly the copying risk.
- **Varied examples generalise better than close ones.** Levy et al. found "selecting similar demonstrations is insufficient, as often no example will be similar enough to the input", and propose "diverse demonstrations that aims to collectively cover all of the structures". https://arxiv.org/abs/2212.06800v3. A 2025 study adds that diversity-aware selection is "more likely to perform well" when queries and demonstrations come from different distributions, and that "more challenging tasks benefit more from increased diversity." https://arxiv.org/html/2505.19426v2
- **Pairing good with bad examples helps, at least in reasoning.** Contrastive CoT "provides both valid and invalid reasoning demonstrations" and "can serve as a general enhancement of chain-of-thought prompting." https://arxiv.org/abs/2311.09277v1. This was tested on reasoning, not prose style, so carrying it over to prose is an inference.
- **Naming a forbidden thing can prime it.** "Naming a forbidden word can prime the model to produce it"; in failures, the instruction "raises target probability in 27% of failures vs. 13% of successes." This is a single-author preprint, so treat it as weak evidence. https://arxiv.org/pdf/2601.08070
- **Compliance falls as rules pile up.** IFScale: "even the best frontier models only achieve 68% accuracy at the max density of 500 instructions". Claude 3.7 Sonnet scored 94.8% at 100 instructions and 72.9% at 250. Smaller models show "rapid early degradation". Errors are mostly dropped rules ("Models overwhelmingly err toward omission errors"), and there is a "bias towards earlier instructions". https://arxiv.org/html/2507.11538v1
- **Yes/no checklists improve self-review.** TICK breaks instructions into "a series of YES/NO questions". Self-refining against that checklist "leads to an absolute gain of" 7.8% on LiveBench reasoning. https://arxiv.org/abs/2410.03608
- **Describe teaching behaviour; don't impose a theory.** LearnLM treats the problem as "pedagogical instruction following", which "avoids committing our models to any particular definition of pedagogy". https://arxiv.org/abs/2412.16429v3
- **Khan Academy's practice** (https://blog.khanacademy.org/khan-academys-7-step-approach-to-prompt-engineering-for-khanmigo, summarised by the fetch tool): the steps include "Testing with diverse user personas" and "Iterating based on real user feedback". User reports that the tutor repeated itself led to prompt fixes for "more economical language". They found the fixes through testing, not by adding rules up front.

---

## (a) Principles for writing the repertoire prompt

1. **Give each move a reason, not a count.** Anthropic: "Claude can generalize from the explanation." A count ("3 sentences max") gets obeyed literally (GPT-4.1 and GPT-5 notes above) and can't adapt. Put each move in this shape:
   *Move:* Start from something the learner can see or run. *Why:* a definition only means something once there's a thing for it to name. *Looks like:* one line from an exemplar. *Breaks when:* the topic has nothing visible (then start from a question the learner already has).
2. **Write the moves in plain lesson prose.** Prompt style carries into the output ("Match your prompt style to the output you want"). A repertoire written as terse bullets with bold labels pulls toward terse, bold-labelled lessons.
3. **Keep the repertoire small.** IFScale shows compliance dropping steadily as rules pile up, worst on small models, and omission is the usual failure. Aim for about 6–10 moves, not 40. Put the most important ones first ("packing more important instructions towards the beginning of a prompt may help", IFScale).
4. **Use 2–3 exemplar lessons that differ a lot from each other, on topics unlike the target.** Anthropic recommends 3–5 diverse examples. Gemini warns that too many cause overfitting. Min et al. show examples pass on format and distribution. Use different subjects, different lengths, and different openings (one starts from output, one from a question, one from a mistake). Then no single surface shape can be copied, and the shared moves stand out. One exemplar is the worst case: its exact shape becomes the template.
5. **Annotate the exemplars.** After each exemplar, add a short note naming which moves it used and where. GPT-4.1: behaviour shown in examples should also be "cited in your rules". The annotation tells the model to borrow the move, not the sentences. Add an explicit line: "These are from other subjects. Borrow the moves, not the wording, structure or openings."
6. **Use contrast pairs sparingly and lead with the good version.** A pair (stiff original → plain rewrite) shows the difference better than a ban. But naming a bad pattern can prime it (Rana preprint), and Anthropic says to frame instructions positively. So present each pair as a "rewrite" with the good version emphasised, keep the bad side short, and use 4–6 pairs for the worst tells, not a full blacklist.
7. **Placement.** Put the exemplars and reference material first, wrapped in `<examples>`/`<example>` tags. Put the moves and the task after them. Restate the one or two core intents at the very end (Anthropic long-context tip; GPT-4.1 "both the beginning and end"). In MCP tool replies, send the repertoire once at course start and keep later tool replies short. Repeating the same text in every reply adds rule density without new information.
8. **No contradictions, no shouting.** Audit for conflicts such as "be concise" vs "explain fully" (GPT-5 note). Use normal tone, not "CRITICAL/MUST" (Anthropic 4.5/4.6 note).
9. **Phrase checks as reader questions, not counts.** End with a short self-review the AI runs after drafting, as yes/no questions (TICK):
   - Could a learner who knows nothing about this follow the first paragraph without the definition?
   - Does any sentence only restate the title or the previous sentence?
   - Does each new term appear after the learner has seen the thing it names?
   - Would you say each sentence out loud to someone next to you at the screen?
   - Is any word invented, or used in a special sense the lesson never shows?
   Then: "If any answer is no, rewrite that part." Questions keep judgement on; counts turn it off.
10. **Test with several models, small ones included.** Behaviour differs a lot by model (IFScale's three decay patterns; GPT-4.1 literalness). Test the same repertoire on Claude, GPT, Gemini and a small model, read the output, and change the prompt based on what you see (Khan Academy's loop).

---

## (b) AI-prose tells that show up in lessons, with plain rewrites

Source note: Wikipedia's "Signs of AI writing" (https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) is **not read**: the fetch tool and this network both refused it. Categories below come from secondary sources: the article page https://en.wikipedia.org/wiki/Signs_of_AI_writing (intro only: "undue emphasis on symbolism and importance", "rule of three", "negative parallelism", em dashes as "superficial signs"); TechCrunch https://techcrunch.com/2025/11/20/the-best-guide-to-spotting-ai-writing-comes-from-wikipedia/; The Decoder https://the-decoder.com/heres-how-to-spot-ai-writing-according-to-wikipedia-editors/ ("stands as a testament", "plays a vital role", "underscores its importance"); FlowingData https://flowingdata.com/2025/10/20/signs-of-ai-writing-on-wikipedia/ (em dashes used "in a formulaic, pat way"); and the "humanizer" skill derived from the guide, https://cdn.jsdelivr.net/gh/blader/humanizer@main/SKILL.md. That skill lists "Heading repeated in the first sentence" and "Writing about the document" ("the table below compares"), which are close to the owner's complaints. Wikipedia itself frames the list as "not a ban on certain words" but signs of "a problem, not the problem itself" (quoted via LitHub, https://lithub.com/heres-a-handy-guide-to-help-you-spot-ai-writing/). The rewrites below are mine.

| Tell | Stiff | Plain |
|---|---|---|
| Definition first | "A variable is a named storage location that holds a value." | "Type `age = 12`, then `print(age)`. You get 12. `age` is a variable: a name that holds a value." |
| Subtext repeats the title | Title "Loops" / "In this lesson you'll learn about loops." | Open on the task: "Print the numbers 1 to 5 without writing five print lines." |
| Signposting labels | "First piece: the function." | "Start with the function." |
| Describing the page | "The output panel shows one line: 12" | "You'll see 12." |
| One fact per sentence | "Lists hold items. Items have positions. Positions start at 0." | "A list keeps items in order, and you count positions from 0, so the first item is `fruits[0]`." |
| Invented or unexplained terms | "This is the reveal step." | Use the common word, or none at all. |
| Inflated significance | "Loops play a vital role in programming." | Cut it, or say what they save: "Without a loop you'd write that line 100 times." |
| Negative parallelism | "It's not just a list, it's a sequence." | "A list keeps its order." |
| Rule of three | "fast, flexible, and powerful" | Name the one property this lesson uses. |
| Summary that restates | "In summary, we learned that variables store values." | End on something to try: "Change 12 to your own age and run it again." |
| -ing tail clauses | "…, highlighting the importance of indentation." | "Indentation tells Python which lines belong to the loop." |
| Em-dash joins everywhere | "Run it — you'll see the output — then change it." | "Run it. Then change the number and run it again." |
| Stacked hedges | "This could potentially cause an error." | "This causes an error." |
| Bold inline-header lists | "**Key point:** …" | Write a sentence. |

---

## (c) Principles for writing tutorials

From **Diátaxis, Tutorials** (https://diataxis.fr/tutorials/):
- Say where the learner is heading: "allow the learner to form an idea of what they will achieve right from the start."
- Show results early and often: "Every step the learner follows should produce a comprehensible result, however small."
- "Keep up a narrative of expectations." Tell the learner what they should see.
- Point things out as they happen: "close the loops of learning by pointing things out, in passing, as the lesson moves along."
- Explain as little as possible: "A tutorial is not the place for explanation." Theory belongs in separate explanation pages.
- Stay concrete: "Focus on this problem, this action, this result".
- Skip options and alternatives: "remain focused on what's required to reach the conclusion."
- Be reliable: "A tutorial must inspire confidence."
- Repeat: "Repetition is a key to establishing the feeling of doing."
- Diátaxis accepts "we" in tutorials: "you are not alone; we are in this together."

From the **Google developer documentation style guide** (https://developers.google.com/style/person):
- "use you or your instead of we, our, or us." If you're telling the reader to do something, "use the imperative". This conflicts with Diátaxis's "we". For lessons, "you" plus imperatives is the safer default, with "we" only where the author and learner do something together. The present-tense page (https://developers.google.com/style/tense) is **not read** (blocked by robots).

From **plain language** (https://digital.gov/guides/plain-language/principles/short-simple, the current home of plainlanguage.gov guidance):
- "Choose simple, clear words and the active voice". "Long, complex sentences… can confuse the reader". "Great writing is like a conversation." "Omit information that the audience doesn't need to know." "Using a different term may cause the reader to wonder if you're referring to the same group." Use one term per idea and don't switch between synonyms.

**Combined order for one lesson step:** what we're about to do → do it → what you see → what that thing is called and why it matters → a small change to try. The name comes after the experience, and the explanation is only as long as the step needs.
