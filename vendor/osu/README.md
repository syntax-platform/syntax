# osu! source files, copied unchanged

These files are byte-for-byte copies of the osu! source files Syntax's opening intro is converted from. They are here so
anyone can compare Syntax's TypeScript (`src/site/welcome/intro/`) with the original, line by line. They are never
built, tested or shipped: the app build, `tsc`, tests and lint all leave `vendor/` alone.

| Folder | Source | Commit | Licence |
|---|---|---|---|
| `osu/` | https://github.com/ppy/osu | `ffe52fc875102cbc92e6780de9e6081c26d204bc` | MIT, `osu/LICENCE` |
| `osu-framework/` | https://github.com/ppy/osu-framework | `25ba9ae63adbaeca622dcb18f002337e08b088d8` | MIT, `osu-framework/LICENCE` |
| `osu-resources/` | https://github.com/ppy/osu-resources | `9451417dbd49db32a0583355c2f466bc9728a2df` | CC BY-NC 4.0, `osu-resources/LICENCE.md` |

Each file keeps its path inside its repository. The main ones:

- `osu/osu.Game/Screens/Menu/IntroWelcome.cs`: the welcome intro.
- `osu/osu.Game/Screens/Menu/IntroTriangles.cs`: the triangles intro that follows it.
- `osu/osu.Game/Screens/Menu/IntroScreen.cs`, `MainMenu.cs`, `OsuLogo.cs`: what every intro shares and how the menu arrives.
- `osu/osu.Game/Screens/Menu/LogoVisualisation.cs`: the ring of bars in the welcome intro.
- `osu/osu.Game/Graphics/Sprites/LogoAnimation.cs` with `osu-resources/osu.Game.Resources/Shaders/sh_LogoAnimation.fs`:
  how the logo draws itself in.
- `osu-framework/osu.Framework/Graphics/Transforms/DefaultEasingFunction.cs`: the easing curves.

osu! and ppy are trademarks of ppy Pty Ltd. Syntax uses neither the name nor the logo.
