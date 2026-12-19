# Sema: Whose It Is, How It Is Lit, and Its Face

Written 2026-12-19, rewritten the same day for the remade face. Decision N112. Sema is drawn by the pixel renderer in `src/site/sema/pixel/`, which reads the motion engine in `src/site/sema/bloub/` and draws each frame as pixel art in three layers: the ground shadow, the comma tail and the head. This note says which Sema each place shows, and what changed in how Sema is lit, how its eyes are drawn and how it moves, and why.

The owner: "sema looks weird when i click on profiles its eyes look weird", "if it's a shared library, then how is on the home page it isn't using what I have configured in settings", and "Sema doesn't look as good as Koji ... or Duolingo ... it just doesn't look as 3D or good".

## 1. Whose Sema

There is one look for the learner's Sema: the head shape, the tail and the resting face chosen in Settings. It lives in one place, `src/site/sema/semaLook.tsx`, fed by the saved settings in `SiteApp`. `Sema` (`src/site/sema/Sema.tsx`) fills the shape, the tail and the face from it whenever a place does not give its own. A place gives its own only for a mood that lasts a moment (curious on a hover, excited at the end of a lesson); the shape and the tail are never a place's own.

| Place | Whose Sema |
|---|---|
| Home, the desk bar's button, the phone's button and menu card, the profile menu, Profile's picture, Edit Profile's Picture choice, Settings, the course loading screen, the end of a lesson, Create, onboarding, the signed-out welcome | The learner's. Before anything is chosen it is Syntax's own, so a new learner sees no difference. |
| A maker in Community with no picture of their own | Syntax's own (`SYNTAX_SEMA`), because it stands for somebody else. |
| The dev page `#/dev/sema` | Whatever its controls say. |

Before this, Home drew a round blue Sema whatever was chosen (`shape="classic"`), onboarding did the same, and the frame, the menus and Profile were each handed the shape and face through several layers of props. All of that is gone.

## 2. What we learned from the best

From public sources only (the report is `research/sema-mascot-study.md` in the planning folder, with links). Nothing of either character, its shape, face, colours, artwork or name, enters Syntax.

- **The light makes the form, not the edge.** Few tones, each with one job, and shading from one side. A body that darkens evenly all round its outline looks flat.
- **One shine.** A solid ball has one highlight where it faces the light.
- **Eyes carry the life.** Big, never dead centre, one catchlight on the same side as the light. Dot eyes are kept for small sizes.
- **A turn is shown by where the face sits, not by redrawing the eyes.** The face slides across the body; the eyes keep their shape.
- **Weight comes from the ground.** A flat shadow under the character, which must still show on a dark page.
- **Idle life is quiet and layered.** Breathing, blinks and glances at rhythms that do not line up, so nothing visibly repeats.
- **Fewer details as the size drops.** What reads at 200 px is noise at 40 px.

The product study on the machine the owner calls Iris was not seen. Three agents were sent to run it and watch its mascot; each failed before starting because that machine had no model capacity at the time. So no code of the study was read, and nothing here comes from watching it. When it can be run, the comparison is still owed.

## 3. Trials, and the one chosen

Four directions were drawn side by side on every head shape and size: big dark eyes on a toy ball, white eyes with pupils, a face that covers most of the body, and flat colour with no volume. The first was chosen. It keeps Sema's own dark shining eyes, and it is the only one that still read at 42 px. White eyes looked like every other mascot, the large face hid the body, and flat colour lost the solid ball the owner tuned.

## 4. Light

Sema keeps its six blue tones and its pixel outline. The owner has said twice that smoother shading is worse (N28), so no tone is added and nothing is blended.

- **The big form first.** Each pixel's light leans halfway from the head's own surface toward the ball it is drawn on (`FORM` in `renderer.ts`), so a star or a cloud shades as one solid body.
- **One shine** on the body, at the upper left, placed by the ball's direction.
- **No rim light.** The pale edge light and its loose dots are gone. The only edge light left is the ground's light on the shaded lower edge, drawn as an unbroken seam one pixel inside the edge (`edgeLight` in `shade.ts`, `seams` in `art.ts`).
- **The mouth always reads.** Round the mouth the body is lifted to its base tone, so a mouth on a star's or a triangle's shaded side never sinks into the dark.
- **No bumps.** A head caught between two sizes no longer keeps a two pixel bump on a long side (`shaveBumps` in `art.ts`). A real point, a drop's tip or a star's arm, stays.

## 5. One drawing at every size

A head is about 24 art pixels across at every size, made of whole screen pixels (`chooseArtPixelSize` in `PixelSema.tsx`). A 42 px Sema in the top bar is the same drawing as the 168 px one in Settings, with the same shining eyes. This replaces the older rule that a small Sema used chunky pixels at least two screen pixels wide, which the owner preferred in #178: the owner should know that rule is gone, and why (the chunky small Sema had eyes two pixels wide, with no room for a shine, which the owner called empty and soulless).

## 6. The face

The face is one stencil (`plan/blueprints/sema-face.md`). The motion engine gives plain controls; `composeFace` lays out the eyes, mouth and cheeks once in whole pixels, with the gaps part of the sum so no two parts can touch; `seatFace` puts the whole stencil on the head, where it looks or at the nearest spot where all of it fits, or a size smaller, and never cuts it. A test lays out tens of thousands of faces on every head and fails if any part touches another or the edge.

- **Eyes.** Big, round, dark, a fixed gap apart, with one white shine toward the light and a violet iris at the foot. One shine at most, always inside the dark, in both eyes or neither (the owner: white, black, white in one eye is "horrifying"). An open eye is never an empty dark bar.
- **Moods act with the lids, not new eyes.** Every mood keeps the same round shining eye; a sloped or lowered lid does the acting, and its lash line reaches one pixel past the eye, in toward the nose for anger, out for the others. Both eyes shut together. Sleepy droops both lids with a small soft smile; unimpressed has level half lids and a flat line, so the two read apart.
- **Mouth** centred under the eyes, close under them, never under one eye only.
- **Cheeks** hang under the eyes' outer corners: a whole matching pair, or none.
- **A blink never moves the face, and a glance never shrinks it.** The size and place are chosen for every position of both lids and with room to look a pixel each way.

## 7. Motion

- **Breathing.** A whole Sema at rest rises by one of its own pixels and settles every 3.6 seconds. Only the place moves, never the drawing. A face in its round frame keeps still.
- Blinks every 1.9 to 4.6 seconds with an occasional double blink, the slow drift of the gaze, glances, the squash and spring on a poke, and the reactions are as they were. A mood change now passes through the lids, as a real face does.
- **Sema appears already wearing its mood**, so a paused Sema (reduced motion) never shows a half formed first frame.
- **Reduced motion and sound off.** Sema never breathes when the person asks for less motion, on every screen. Sema makes no sound.

## 8. What it costs

Measured in Chrome, average time to draw one frame, before and now: 42 px face 0.16 and 0.24 ms, 88 px 0.48 and 0.48 ms, 136 px face 0.74 and 0.36 ms, 168 px 0.48 and 0.49 ms, a 24 px whole Sema 0.15 and 0.59 ms. Small Semas cost more because they now have as many art pixels as large ones; every size stays well under a millisecond. A face is laid out once per face state and then stamped. Only `transform` moves, as N41 asks.

## 9. Not done, and why

- **The neutral resting look** still points up and to the right (the engine's measured rest pose); the face now sits inside the head on every shape.
- **Reactions to the learner** belong to the lesson player, not the drawing.
- **The product study** was still not watched.
