# Shared UI parts (`src/site/ui/`)

Each shared UI part lives in its own folder with its own stylesheet and is registered in `src/site/slots/targets.ts` when mods may restyle or replace it.

- `activity/`: Learning activity calendar heatmap and lessons-over-time bar chart (`ActivityTimeline`).
- `countMark/`: Small outline count mark beside headings and nav items (`CountMark`, part target `ui.count-mark@1`).
- `island/`: Thick tab outline container (`Island`, `IslandHeader`) and SVG-notched variant (`NotchedIsland`, part target `ui.island@1`).
- `sheet/`: Bottom sheet on phones (`vaul`, swipe-down with velocity snap, grabber handle) and centred dialog on desk (part target `ui.sheet@1`).
