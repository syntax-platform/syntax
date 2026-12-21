# Sema: Whose It Is, How It Is Lit, and Its Eyes

Written 2026-12-19. Decision N112. Sema is drawn by the pixel renderer in `src/site/sema/pixel/`, which reads the motion engine in `src/site/sema/bloub/` and draws each frame as pixel art in three layers: the ground shadow, the comma tail and the head. This note says which Sema each place shows, and what changed in how Sema is lit, how its eyes are drawn and how it moves, and why.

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

## 3. Light

Sema keeps its six blue tones, its shine, its rim light and its pixel outline. The owner has said twice that smoother shading is worse (N28), so no tone is added and nothing is blended.

- **The big form first.** Each pixel's light now leans halfway from the head's own surface toward the ball it is drawn on (`FORM` in `renderer.ts`). A round head is unchanged. A star, a cloud or a hexagon now shades as one solid body with points, instead of separate facets each catching the light.
- **One shine.** The shine is placed by the ball's direction, so every head shape has one shine at the upper left, where a star used to have a bright streak on each point.
- **Edge light as a line, never dots.** The rim light from behind and the light thrown back from the ground (`edgeLight` in `shade.ts`) are drawn only as a seam one pixel inside the edge, and only where it runs on for at least two pixels (`seams` in `art.ts`). Before, they fell on the outline's stair steps as loose cyan dots, and the ground light was a purple band two or three pixels wide on the lower right.

## 4. Eyes

What looked wrong on Profile: Profile's Sema follows the pointer, so its head turns up to 30 degrees. The engine draws each eye on a sphere, so the far eye gets narrower. Drawn smooth that reads as a turn; on a pixel grid it made two different shapes, one tall and one squashed, so Sema looked like it was squinting with one eye. The same happened in the round button, the menus and every full Sema that glances around.

- **The two eyes share one perspective, the nearer eye's.** Each eye still has the shape its expression gives it (a raised eye for curious, a half-shut one for suspicious), and the turn shows in where the eyes sit. Two open eyes are now always a pair.
- **One shine in each eye, with dark all round it.** A large eye used to have a second white dot near its foot, so it read white, black, white, which the owner called horrifying. The second dot is gone.
- **No shine where there is no room.** An eye two pixels wide or under five tall is solid dark, and then the other eye has none either. A first try put the shine on a narrow eye's corner; it looked like a bite out of the eye.
- **Eyes that crowd step apart.** They used to have a column cut off, which left the shine hanging on the outside edge. A column is now cut only when neither eye has face left beside it. The colours go on last, on the finished shape (`paintEyes` in `renderer.ts`), so no cut can expose them.
- **Three pixel wide eyes have square corners.** Rounded, they ended in a single pixel at the top and bottom, like a keyhole.
- **No blush under 20 art pixels across.** On a small face a cheek was one or two pink pixels, often on one side only, and read as a mark.

## 5. Motion

- **Breathing.** A whole Sema at rest rises by one of its own pixels and settles every 3.6 seconds, the classic idle of pixel art: less is rounded away by the grid, more stops being calm, and the tail follows a beat later on its spring. Only the place moves, never the drawing, so the face cannot flicker with it. A face in its round frame keeps still.
- Everything else is as it was: blinks every 1.9 to 4.6 seconds with an occasional double blink, the glances, the reactions. How Sema answers a press, a poke, a drag and a finger is [sema-touch.md](sema-touch.md) (N119).
- **Reduced motion and sound off.** Sema never breathes when the person asks for less motion, on every screen, because Sema checks that itself: not every place pauses Sema (the welcome screen, onboarding, Profile and the lesson's end keep it blinking). Sema makes no sound.

## 6. What it costs

Nothing measurable. The light is worked out once per pixel as before, with one more direction; the seams are one pass over the head's small grid; the face is still drawn once per face state and then stamped. Only `transform` moves, as N41 asks.

## 7. Not done, and why

- **The neutral face's resting look** points up and to the right (the engine's measured rest pose). On a star it sits near the right point. It is the owner's tuned rest pose, so it is left as it is and raised with them.
- **Reactions to the learner** (three sizes of "well done", a patient look after a wrong answer) belong to the lesson player, not the drawing, and are not part of this change.
