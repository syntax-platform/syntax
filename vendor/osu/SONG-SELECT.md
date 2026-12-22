# osu! song select source files, copied unchanged

These files are byte-for-byte copies of the osu! source files that Syntax's first New Library was converted from. Only
`physics.ts` and `MedalOverlay.tsx` in `src/site/library/player/` still are; the rest are kept to study and compare how the original moves. They are never
built, tested or shipped: the app build, `tsc`, tests and lint all leave `vendor/` alone.

| Folder | Source | Commit | Licence |
|---|---|---|---|
| `osu/` | https://github.com/ppy/osu | `ffe52fc875102cbc92e6780de9e6081c26d204bc` | MIT, `osu/LICENCE` |
| `osu-framework/` | https://github.com/ppy/osu-framework | `25ba9ae63adbaeca622dcb18f002337e08b088d8` | MIT, `osu-framework/LICENCE` |

Each file keeps its path inside its repository. The main ones:

- `osu/osu.Game/Screens/Select/SongSelect.cs`, `FilterControl.cs`, `Screens/Footer/ScreenFooter.cs`: the screen, its two halves, search/filter bar, footer, and how they enter.
- `osu/osu.Game/Screens/Play/PlayerLoader.cs`, `BeatmapMetadataDisplay.cs`, `PlayerLoaderDisclaimer.cs`, `PlayerSettings/VisualSettings.cs`, `Graphics/UserInterface/LoadingSpinner.cs`: the lesson opening transition and centered metadata/cover card.
- `osu/osu.Game/Screens/Menu/MainMenu.cs`, `ButtonSystem.cs`, `ButtonArea.cs`, `FlowContainerWithOrigin.cs`, `MainMenuButton.cs`, `OsuLogo.cs`, `LogoVisualisation.cs`, `Graphics/Containers/ParallaxContainer.cs`, `Overlays/Toolbar/Toolbar*.cs`, `Overlays/SettingsPanel.cs`, `Overlays/SettingsOverlay.cs`, `Overlays/Settings/SettingsSidebar.cs`: the osu! MainMenu, top Toolbar, and left-edge SettingsOverlay.
- `osu/osu.Game/Screens/Select/BeatmapCarousel.cs` with `osu/osu.Game/Graphics/Carousel/`: the list, its spacing, scrolling and keyboard.
- `osu/osu.Game/Screens/Select/Panel*.cs`: each row of the list and how a chosen one looks.
- `osu/osu.Game/Screens/Select/BeatmapTitleWedge*.cs`, `BeatmapMetadataWedge*.cs`, `WedgeBackground.cs`: the detail panels.
- `osu/osu.Game/Screens/Backgrounds/BackgroundScreenBeatmap.cs`, `osu/osu.Game/Graphics/Containers/UserDimContainer.cs`: the chosen cover behind the screen, dimmed and blurred.
- `osu-framework/osu.Framework/Graphics/Containers/ScrollContainer.cs`, `Utils/Interpolation.cs`, `Graphics/Transforms/DefaultEasingFunction.cs`: scrolling and easing.

osu-resources (textures, sounds, the Torus font) is not copied. Torus and Venera need a commercial licence, so Syntax uses
its own Plus Jakarta Sans in their place.

osu! and ppy are trademarks of ppy Pty Ltd. Syntax uses neither the name nor the logo.
