# Course intake and the chat UI

30 December 2026. A design for T'jae to read and edit. Nothing here is built yet. Branch `authoring-rebuild`, draft PR #741.

## In one minute

1. **Before a course is made, Syntax asks two short questions: how long, and who it is for.** Where the chat app has a built-in form (Claude, ChatGPT), Syntax asks through it, so the person taps answers and the AI never has to wait for another message. Where it has none (Gemini today), the AI asks in fixed words from one file you can edit.
2. **Four lengths: Short, Long, XL and Extreme.** Each changes the brief the AI gets. Extreme adds a research phase before the blueprint.
3. **No card while the course is being made.** Today a card appears under every lesson save. After this change the AI works in text only, and one card appears when the course is finished, with an animation into it and a button that opens the course in Syntax itself.
4. **A real pop-up is not possible inside any of the three apps.** The open standard offers only "in the chat", "full screen" and "picture in picture", and each app decides how they look. Full screen is what looks like a side window. So the finished card opens Syntax in its own browser tab instead of asking the app to expand.
5. **Gemini Helium is better than Gemini 3.1 Pro** on every overall ranking found, and cheaper. 3.1 Pro is no longer in the Gemini app's model menu. Neon is better still, but only on paid Pro and Ultra plans.

```
TODAY                                          AFTER
person: "make me a Java course"                person: "make me a Java course"
AI ─▶ blueprint_course                         AI ─▶ blueprint_course
AI ◀─ text: questions to ask, in prose          AI ◀─ ┌ How long should it be? ───────┐  form in Claude/ChatGPT,
AI: asks in chat, waits for a new message             │ ○ Short  ● Long  ○ XL  ○ Extreme│  slider card if you choose,
AI ─▶ blueprint_course (blueprint)                    │ Who is it for?                 │  fixed text in Gemini
AI ─▶ write_lesson   ┌card┐                           │ ● Just me  ○ My class  ○ Group │
AI ─▶ write_lesson   ┌card┐                           └────────────────────[Start]────┘
AI ─▶ write_lesson   ┌card┐  (one per lesson)     AI ─▶ blueprint_course (blueprint)
...                                            AI ─▶ write_lesson   (text only)
                                               AI ─▶ write_lesson   (text only)
                                               ...
                                               AI ─▶ show_course    ┌ finished card ┐ ─▶ Open in Syntax
```

## 1. What each chat app supports, checked

| | Claude (web, desktop, phone) | ChatGPT | Gemini app |
|---|---|---|---|
| Built-in form for questions (MCP "elicitation") | Yes, forms and links in chat ([Claude docs](https://claude.com/docs/connectors/building/elicitation)) | Forms yes since December tests; links declined ([MCP Tower, 20 Dec 2026](https://mcptower.com/blog/mcp-elicitation-claude-chatgpt)) | No source says so. Treat as no |
| Cards (MCP Apps) | Yes | Yes | Gemini Enterprise yes ([Google Cloud docs](https://docs.cloud.google.com/gemini-enterprise/client/enterprise/web/mcp-apps)). The consumer app: no source says it draws cards for a custom connector |
| Display modes a card can ask for | Inline and full screen. Picture in picture is silently refused ([issue 60](https://github.com/anthropics/claude-ai-mcp/issues/60)) | Inline, full screen, picture in picture (shown full screen on phones) ([OpenAI reference](https://developers.openai.com/apps-sdk/reference.md)) | Enterprise: inline, side panel, full screen. Under 800 px the panel becomes a sheet |
| A true pop-up over the chat | No | Only ChatGPT's own `requestModal`, reported to blur the chat and stay inline ([forum, July 2026](https://community.openai.com/t/requestmodal-blurs-the-background-but-widget-stays-inline-never-switches-to-modal/1386666)) | No: "MCP Apps do not support modals" ([Google guidelines](https://developers.google.com/connected-apps/mcp/guidelines.md)) |
| How a reply reaches Syntax again | Same chat turn | Syntax is on for one message at a time, so a question in chat makes the person type `@Syntax` | A reply reaches Syntax when it starts with `@Syntax` |

Sources disagree on Claude: one matrix, last checked 8 October 2026, saw no forms in Claude.ai ([elicitly](https://www.elicitly.ai/docs/elicitation/support-matrix/)). Claude's own page and the December test say yes. Syntax does not need to know: each call says whether the app can show a form, and Syntax only sends one when it can.

**What this means for Syntax:**

- **Forms fix ChatGPT's biggest problem.** Today a question ends with "begin your reply with @Syntax", and people forget. A form is answered inside the same tool call, so the course goes on without that.
- **Full screen is the "side window".** In Claude and ChatGPT on a computer, full screen gives the card the main area and keeps the chat beside it as a sheet ([Claude design guidelines](https://claude.com/docs/connectors/building/mcp-apps/design-guidelines)). Gemini calls it a side panel. Syntax cannot change how an app draws its own frame.
- **Why the card may not show at all in Gemini.** Gemini's web app connects to Syntax as "mcp" (`packages/mcp/src/apps.ts`). Syntax shows a card only to an app that says it draws cards (`drawsCards` in `tools.ts`). If Gemini does not say so, Syntax hides the card on purpose. The server already logs this as `mcp.session_started` with `drawsCards` and `app`, so one look at Beta's logs settles it. If it is false, nothing Syntax does will draw a card in Gemini today, and the link in the text is the way in.

## 2. Gemini 3.1 Pro or Helium?

**Helium is better.** It is ten months newer, cheaper, and ranks far higher.

| | Gemini 3.1 Pro | Gemini Helium | Gemini 4 Neon |
|---|---|---|---|
| Released | 19 Feb 2026 | 18 Dec 2026 | 18 Nov 2026 |
| Price per million tokens, in / out | $2.00 / $12.00 | $1.50 / $7.50 | |
| BenchLM overall, 29 Dec 2026 | 61.1 | 85.4 | 92.7 (first of all Gemini models) |
| In the Gemini app's menu | No | Every paid plan; free users get it when Auto picks it | AI Pro and Ultra |

Sources: [BenchLM](https://benchlm.ai/best/google-models), [DocsBot](https://docsbot.ai/models/compare/gemini-3-1-pro/gemini-helium), [Google's Helium post](https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-helium/), [Digithall on the app menu](https://www.digithall.co/en/blog/gemini-4). Google's own post compares Helium only with Hydrogen, and the two models share no benchmark run, so BenchLM's single ranking is the fairest side by side.

**For the "switch to Neon" tip:** most students cannot. Free Gemini has no model menu. Google's student offer gives US college students a year of AI Pro (which has Neon), students elsewhere AI Plus (Helium only), and leaves Canada out, ending 31 December 2026 ([Google](https://blog.google/innovation-and-ai/products/gemini-app/student-offer-google-ai/)). So the tip says "if your Gemini lets you choose a model", and never sends anyone to pay. Syntax cannot see which model is talking to it, so the tip is shown once, before the course, and never as a condition.

## 3. The whole flow after the change

```
 1 ASK      AI ─▶ blueprint_course {subject, topic, learner}
            Syntax sees no length yet:
              app can show a form?  ─▶ form inside this call          (Claude, ChatGPT)
              you chose the slider? ─▶ reply says: call choose_length (card)
              neither               ─▶ text: the fixed questions       (Gemini)
 2 SHAPE    AI ─▶ blueprint_course {…, length, audience, key, chapters…}
            Extreme only: the reply first asks for research, then the blueprint
 3 WRITE    AI ─▶ write_lesson … (text replies only, no card, as now)
 4 FINISH   last write_lesson reply: "Every chapter is done. Call show_course."
            AI ─▶ show_course {courseId}  ─▶ the one card, with the way in
 5 CHANGE   after edit_course, the reply says to call show_course again
```

## 4. The questions

Two questions, asked once, before anything is saved. A third line, the Gemini model tip, is shown and not asked.

### How long

| Length | What the person reads | What the AI's brief says |
|---|---|---|
| **Short** | A quick start, about an hour | Teach the core of the topic and stop. Usually one or two chapters. An introduction still opens it, and it still ends with something the learner makes |
| **Long** (default) | A proper course, a few sittings | The course as the brief describes it today |
| **XL** | Everything a full unit or class covers | Cover the whole curriculum unit or the whole beginner course a strong program teaches. More practice before each mixed check |
| **Extreme** | The deepest course Syntax can make. Slower, and uses more of your AI's limits | A research phase first (below), then a course as long as the subject needs, each chapter with a mixed check, and a larger final project |

**Extreme's research phase.** The first reply does not ask for the blueprint. It asks the AI to read how three or more strong programs teach this topic (W3Schools, freeCodeCamp, boot.dev, Khan Academy, Duolingo, or the curriculum document for a school course), with its own search if it has one, and send what it found as `research`: each source, its order of ideas, and the mistake it warns about. The next reply turns that into the blueprint brief. An AI with no search says so and builds from what it knows; the reply then says the research was from memory, and the course is still made. Nothing is refused.

### Who it is for

| Answer | Shown on | Changes |
|---|---|---|
| **Just me** | every app | Today's `ready` |
| **People I teach** | every app | Writes for a class: names the outcomes a teacher checks, keeps answers the class can mark |
| **For school work** | not Claude | Today's `school`: asks for the task sheet, teaches a parallel case, never does the work |
| **A group of friends** | every app | Like Just me, with the group's starting point as the lowest one in it |

Claude's app never asks about school, grade or age (`packages/mcp/directions/asking.md` already says so). There a school course still teaches a parallel case, because the learner's request says what it is for.

### How each app asks

- **Form** (Claude, ChatGPT; any app whose call says it can show one). Syntax sends the form itself, so the words are exactly yours, every time:

  ```json
  {
    "mode": "form",
    "message": "Two quick questions before Syntax makes your course.",
    "requestedSchema": {
      "type": "object",
      "properties": {
        "length": { "type": "string", "title": "How long should it be?",
                    "oneOf": [ { "const": "short",   "title": "Short: a quick start, about an hour" },
                               { "const": "long",    "title": "Long: a proper course, a few sittings" },
                               { "const": "xl",      "title": "XL: everything a full unit covers" },
                               { "const": "extreme", "title": "Extreme: the deepest course, slower" } ],
                    "default": "long" },
        "audience": { "type": "string", "title": "Who is it for?",
                      "oneOf": [ { "const": "me", "title": "Just me" }, { "const": "teach", "title": "People I teach" },
                                 { "const": "school", "title": "For school work" }, { "const": "group", "title": "A group of friends" } ] }
      },
      "required": ["length", "audience"]
    }
  }
  ```

  Under the 2026-07-28 MCP version this is sent as an "input required" result with the form inside, and the app calls `blueprint_course` again with the answers ([spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr.md)). Under older versions it is an `elicitation/create` request during the call. If the person declines or the form times out (Claude waits 90 seconds to four minutes), Syntax answers in text: "The person did not answer, so Long, for them. Say so in one line and go on." A refused form never stops a course.
- **Text** (Gemini, and any app with no form). The reply gives the AI the same questions as a short list, in the file's words, and the line that a reply must start with `@Syntax`. The AI may change a word to fit the person's language, never the options.
- **Slider card** (only if you choose it, below).

## 5. The length slider (optional)

Community copies of the Codex and Claude Code effort sliders show the shape: a few named stops on a rail, the top stop animated. The best documented one, [effort-slider-core](https://github.com/WSL043/effort-slider-core) (MIT, 49 kB, no dependencies), runs "light along the rail": higher effort, the light reaches further; going down, it recedes; with reduced motion, one still frame. Two more ([claude-effort-slider](https://github.com/HanMo-max/claude-effort-slider), [an Ultra tier](https://github.com/wgica/dsh-codex-effort-slider-ultra)) could not be read: the fetch service's limit, not the sites'.

For Syntax, made our own way (rule 4 of AGENTS.md: only our own work ships):

```
 How long should it be?
 Short ─────── Long ─────── XL ─────── Extreme
   ●━━━━━━━━━━━━●━━━━━━━━━━━━○           ○
 "Everything a full unit covers"                  [Start]
```

- Four stops, the course's own colour as the light. Extreme lights the whole rail and the S's two halves breathe once. Only `transform` and `opacity`; still frame with reduced motion.
- Who it is for: chips under the rail, the same answers as the form.
- Start sends one message into the chat ("Long, just me") through the MCP Apps message call, which the AI reads as the answer.

**My recommendation: forms first, slider second.** A form is answered inside the call and works the same in Claude and ChatGPT. The slider needs a new tool (`choose_length`), a card the AI must call, and a press that comes back as a new chat message, which in ChatGPT runs into the one-message rule. It is the prettier choice; it is also one more card in exactly the place cards have been fragile. Build forms now, and the slider as a Lab if you want it after seeing them.

## 6. One card, at the end

**What goes:** the card under `create_course`, `write_lesson` and `edit_course`. A card belongs to a tool, so a tool that draws one draws it on every call; that is why there is a card per lesson today.

**What comes:** one tool, `show_course {courseId}`, the only one that draws a card. The reply to the last `write_lesson` says "Every chapter is done. Call show_course, then give the person the link." `edit_course` says the same after a change. `publish_course` keeps its card, because the person presses Publish there.

**The card:**

```
 ┌───────────────────────────────────────────┐
 │  [course picture]   Java Ticket Prices    │   opens with the door: the course colour
 │                     4 chapters · 11 lessons│   grows from the centre, then settles
 │  1 What Java is for          ✓            │
 │  2 Make the program decide   ✓            │
 │  …                                         │
 │                          [ Open in Syntax ]│   opens Syntax in its own tab
 └───────────────────────────────────────────┘
```

- **The animation in** reuses the door (`src/site/shell/lessonDoor.ts`): the course's colour opens and the card's contents settle. The lesson-finish animations stay where they are, in Syntax.
- **No Expand button.** The app's full screen is the buggy part and looks like a side window. Open in Syntax uses the MCP Apps "open link" call (ChatGPT documents it as `openExternal`, Gemini Enterprise asks the person to confirm), and the course opens as a real page with its own door.
- **Where no card draws** (Gemini today), the same summary is the first lines of the reply, and the link.

This changes decision N190 ("the card in a chat is the lesson: one real page to play"). See the decisions below.

## 7. The file you edit

Everything a person reads or the AI is told about intake lives in one file: `packages/mcp/directions/intake.md`, read by the server like the other files in `directions/` and `apps/`. Draft:

```markdown
## Questions
- length: How long should it be?
  - short: Short: a quick start, about an hour
  - long: Long: a proper course, a few sittings   (default)
  - xl: XL: everything a full unit covers
  - extreme: Extreme: the deepest course, slower
- audience: Who is it for?
  - me: Just me
  - teach: People I teach
  - school: For school work   (not claude)
  - group: A group of friends

## Form message
Two quick questions before Syntax makes your course.

## No answer
The person did not answer, so Long, for them. Say so in one line and go on.

## Brief: short
Teach the core of the topic and stop. Usually one or two chapters. …
## Brief: long
## Brief: xl
## Brief: extreme
Before the blueprint, read how three or more strong programs teach this topic …

## Tip: gemini
If your Gemini lets you choose a model, Neon writes the best courses, then Helium.
```

`(not claude)` hides an option in one app; `(default)` marks the default. Adding a length is adding a line and its brief; nothing in the code changes.

## 8. Your rules, and where this rubs

- **Rule 2, no hard-coded counts.** "Usually one or two chapters" is a number. In this design it is only words in the brief you edit: Syntax never counts chapters, warns or refuses by length. Say if you want even the words gone, and Short becomes "the core of the topic only".
- **Rule 5, no UI beyond chapters.** Your new messages ask for this UI work, so this design takes that as changed for the intake and the finished card only.
- **Rule 6, research before deciding.** Done above. Two things are still unknown and need a real run: whether the Gemini app draws cards or shows forms for a custom connector, and whether ChatGPT's form appears every time.

## 9. Decisions for you

1. **Card in the chat: playable or not?** Today's rule (N190) says the card is one real page to play. The finished card above only summarises and opens Syntax. I suggest the summary: it is the part that cannot break, and playing in Syntax is the real thing.
2. **Forms only, or forms and the slider?** I suggest forms now, the slider later as a Lab.
3. **Is Long the right default?** Short would make the first course quicker to see.
4. **Is the Neon tip worth showing,** given most students cannot switch?

## 10. Building it, when you say yes

1. Read `mcp.session_started` on Beta for Gemini sessions, to confirm why the card is missing there.
2. Add `intake.md` and its reader; `length` and `audience` on `blueprint_course` (replacing `request`).
3. Send the form when the call says the app can take one; the text questions otherwise.
4. Length briefs, and Extreme's research step.
5. `show_course`; take the card off the other three tools; the finished card with the door.
6. Rerun the three pilot courses at Short and Extreme, in text and with forms, and show you the replies.
