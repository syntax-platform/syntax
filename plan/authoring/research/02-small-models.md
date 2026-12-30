# Getting consistent output from small models

Read on 30 December 2026. Each finding ends with what it means for Syntax.

## Instruction count is the main limit

[Jaroslawicz et al., How Many Instructions Can LLMs Follow at Once? (NeurIPS 2025)](https://arxiv.org/html/2507.11538v1) gave 20 models up to 500 simultaneous instructions.

| Model | 10 instructions | 50 | 100 |
| --- | --- | --- | --- |
| gemini-2.5-flash | 100% | 96% | 82% |
| gpt-4.1-mini | 100% | 93% | 80% |
| gpt-4o-mini | 94% | 66% | 42% |
| llama-4-scout | 100% | 54% | 27% |

- Small models fall fast past a few dozen instructions. Most failures are **omissions**: the instruction is simply not followed.
- Small models show **primacy bias**: instructions late in a list are broken more often (gpt-4.1-mini broke the last third 3.4 times as often as the first third at 100 instructions).
- **Syntax:** today the first `plan_course` reply after a plan holds the whole writing skill, the level notes, every lesson type with its fields and the brief. That is well over 50 directives. A small model will follow the first few and drop the rest. The brief for one lesson should hold about ten directives, with the ones that matter most first.

## Position matters

[Liu et al., Lost in the Middle (TACL 2024)](https://arxiv.org/abs/2307.03172v3): "performance is often highest when relevant information occurs at the beginning or end of the input context."
[Google, Gemini prompting strategies](https://ai.google.dev/gemini-api/docs/prompting-strategies): put essential constraints at the very start; after long material, put the question at the very end.

- **Syntax:** every reply opens with the state and the exact next call, and closes by repeating the next call in one line. Teaching sits between them.

## The model writes like what it reads

[Anthropic, prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-4-best-practices): "Your prompt's formatting might influence Claude's." Explaining why behind a rule lets the model "generalize from the explanation". Say what to do, not only what not to do. Use 3 to 5 relevant, diverse examples so the model "doesn't pick up unintended patterns".
[Google](https://ai.google.dev/gemini-api/docs/prompting-strategies): "always include few-shot examples", keep their format identical, and too many make the model "overfit the response to the examples".

- **Syntax:** the guidance itself must be written the way a lesson should read. Today's directions use a clipped house style ("Say it in short sentences with words used at home.") that a model copies into lessons. Each writing rule comes with one weak and one strong line and the reason, from a different subject than the one being written, so it is not copied.

## Contrast helps, but only with the reason

[Chia et al., Contrastive Chain-of-Thought (2023)](https://arxiv.org/abs/2311.09277v1) gives both valid and invalid demonstrations and reports gains over plain examples.

- **Syntax:** writing guidance is weak/strong pairs with the reason the strong one works, not lists of banned words.

## Models cannot check themselves; a verifier can

[Huang et al., LLMs Cannot Self-Correct Reasoning Yet (ICLR 2024)](https://arxiv.org/abs/2310.01798): without external feedback, self-correction rarely helps and sometimes hurts. [Gou et al., CRITIC (ICLR 2024)](https://arxiv.org/abs/2305.11738) shows correction works when a tool checks the output.

- **Syntax:** "check your answer before sending" in a prompt is weak. The server is the verifier: it runs the code tests, works out the maths answer, checks the angle labels. Its refusal names the exact field and value.

## Strict formats cost reasoning

[Tam et al., Let Me Speak Freely? (EMNLP 2024 Industry)](https://arxiv.org/abs/2408.02442v2): "a significant decline in LLMs reasoning abilities under format restrictions", worse as constraints tighten.

- **Syntax:** page shapes stay flat and small, the brief asks the model to work out the answer in its own words first, and the server fixes harmless shape slips (it already does in `tidyPages`) instead of refusing them.

## Fixed rules, variable blanks

[Duolingo, how we use LLMs to make lessons](https://blog.duolingo.com/large-language-model-duolingo-lessons): each exercise prompt is a template. Rules fixed per exercise type ("two answer options", "under 75 characters") plus blanks filled per lesson (level, grammar focus). Experts pick and edit the output.
[Brilliant, Hand-crafted, machine-made](https://blog.brilliant.org/hand-crafted-machine-made/): authors set the learning goals, the difficulty progression and the "aha moment"; the AI implements the puzzle.

- **Syntax:** Syntax owns the fixed part: what each lesson type is for and the shape it must have. The plan fills the blanks (the idea, the example, the trap). The AI writes inside that frame. This is T'jae's "Syntax owns the curriculum, the AI teaches the current concept".

## Tool design

[Anthropic, Writing effective tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents) and [Google server standards](https://developers.google.com/connected-apps/mcp/server-optimization): few tools, no overlap, inputs that name their source, errors that say the fix with a corrected example, measure calls and errors per task.

- **Syntax:** the Beta Gemini course made 17 write calls for 8 lessons, 9 refused, five of them for "unexplained term" (a word list check). A refusal the model cannot predict from its brief is a design fault. Hard refusals are kept for what breaks a page or makes it wrong. Teaching-quality findings come back as notes on a saved lesson, never as a block.

## What this settles

1. One lesson brief of about ten directives, most important first.
2. Reply opens and closes with the next call.
3. Guidance written in the style lessons should have, with weak/strong pairs and reasons, from another subject.
4. The server checks facts and runs code; the model is not asked to self-verify.
5. Few hard refusals, each predictable from the brief, each with the exact fix.
6. Syntax fixes the frame of each lesson type; the AI fills it.
