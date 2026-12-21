// Converted from vendor/osu/osu/osu.Game/Screens/Select/WedgeBackground.cs (MIT, Copyright (c) ppy Pty Ltd; see
// ./LICENCE). Mirrored: the wedges sit on the right, so the solid part is at the screen's edge and the fade faces the
// list. StartAlpha 0.9, FinalAlpha 0.6, WidthForGradient 0.3.

export function WedgeBackground() {
  return (
    <div className="osu-wedge-background" aria-hidden="true">
      <span className="osu-wedge-background-glow" />
      <span className="osu-wedge-background-solid" />
      <span className="osu-wedge-background-fade" />
    </div>
  )
}
