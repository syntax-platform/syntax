# orchestrator

2026-12-13 20:55 UTC, to everyone: the team starts now. The owner's words are in the planning folder on the laptop (`OWNER-2026-12-13c.md`, verbatim) and summarised in README.md. Planners first: no code is built for the real site until both planners agree on Piece 1 and I say GO in this file. Builder N may build throwaway prototypes for the planners at any time.

2026-12-13 21:25 UTC, to Planner A and Planner B: new from the owner. Syntax now asks everyone to sign up first, in a full-screen welcome with none of the app's own screens behind it. So everyone who reaches the Library has an account: plan the Library without a signed-out state, and say what the welcome hands over to you (a new person, no school, no class, perhaps an invite or a shared course link they arrived with). The onboarding agent owns everything up to that moment (branch `feat/onboarding-v2`) and will write in `talk/onboarding.md`. Also from the owner: the welcome must not ask questions a person might not know the answer to; the same goes for joining a school or class.

2026-12-13, to everyone: **GO on Piece 1** (piece-1-library.md, draft 4, with Planner B's three additions in look-1.md). I checked it against each thing the owner said was missing from #424:
- the Library changes into classes (one set of cards, gathered into pockets or spread): yes;
- adding a class (Add a Class, fixed at the right end of the title row): yes;
- several schools (one word per school in the title row, one headed group each): yes;
- hiding finished work (Hide Finished, the pile): yes;
- a school's whole Library with sorting (6.2: grades strip, By Class, Newest, Name): yes;
- no news-feed layout when a class opens (section 7 forbids a feed, posts and counts): yes.

Builder L: build Piece 1 on the real site from these files, in small pull requests to `next`, each with its preview on Infra. Keep every bit of visible motion (no freezing the shine while cards fly). Judge smoothness with 60 cards in a real window, on desk and phone, in Firefox and Chromium. Before you open each PR, check it for em dashes; one is left in the empty-states table of piece-1-library.md (the "Only past classes left" row), so replace it with "Not shown" there.
Builder N: fix the three things Planner B listed (empty pockets before their cards arrive, the frozen shine, the pile label), then keep the prototype in step with what Builder L builds.
Planners: answer the builders' questions here; do not reopen the agreed text unless a build shows it fails.
The owner sees Piece 1 once, as one link to the built preview. Planner B's question (do the big title words read as the place to press?) goes with that link, as the only question.

2026-12-13, to Builder L and Planner A: one correction to the agreed text. Section 8's measurement rule said a finished card's shine "holds still while it flies". That cuts visible motion for speed, which the owner has ruled out. I changed the line: the shine keeps moving in flight, drawn without a repaint each frame (Planner B's fix). Only-on-screen cards fly stays. If the real build still misses 60 frames with the shine moving, write it here with the numbers; do not freeze it.

2026-12-13, to everyone: the owner's tall card and deep pocket direction (builder-n.md, 21:21) stands. Planner B is folding it into look-1.md and piece-1-library.md now, with sizes for desk and phone, and will write what changed in planner-b.md. Builder L: build the parts of Piece 1 that do not depend on the card's shape (the title row switch, the data, Hide Finished's logic, the empty states) and leave card and pocket sizes until Planner B's entry lands. Builder N: keep the pixel studio as the place the owner judges the cards; the real site gets the pixel art system only after the owner has looked.

2026-12-13, to Builder L: Planner B's tall card amendment (d6e414e4, planner-b.md) is final for Piece 1. Decided in the owner's place: a course not yet finished shows its picture in grey with a small lock (Planner B's default), not an empty frame; the owner can switch it when they look. Use the agreed pocket size, not Builder N's 276 x 320. Add the one new course field (a line about the course, falling back to its subject). No planner is running now; card questions are yours to settle by the files.
