// From T3 Code (.agents/skills/launch-video/scripts/chrome.mjs at f15c6d26), MIT License (THIRD-PARTY-NOTICES.md).
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

// Playwright's pinned revision is often not downloaded; any cached Chromium renders the same CSS.
export const findChrome = (chromium) => {
  if (process.env.CHROME) return process.env.CHROME;
  const pinned = chromium.executablePath();
  if (NodeFS.existsSync(pinned)) return pinned;
  const installed = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (NodeFS.existsSync(installed)) return installed;
  const caches = [".cache/ms-playwright", "Library/Caches/ms-playwright"]
    .map((d) => NodePath.join(NodeOS.homedir(), d))
    .filter(NodeFS.existsSync);
  const builds = caches
    .flatMap((cache) =>
      NodeFS.readdirSync(cache)
        .filter((d) => /^chromium-\d+$/.test(d))
        .map((d) => ({ cache, d, rev: Number(d.split("-")[1]) })),
    )
    .sort((a, b) => b.rev - a.rev);
  const candidates = builds.flatMap(({ cache, d }) => [
    NodePath.join(cache, d, "chrome-linux64/chrome"),
    NodePath.join(cache, d, "chrome-linux/chrome"),
    NodePath.join(
      cache,
      d,
      "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
    ),
    NodePath.join(cache, d, "chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium"),
    NodePath.join(cache, d, "chrome-mac/Chromium.app/Contents/MacOS/Chromium"),
  ]);
  const found = candidates.find(NodeFS.existsSync);
  if (!found) {
    console.error(
      "No Chromium found. Set CHROME=/path/to/chrome or run `npx playwright-core install chromium`.",
    );
    process.exit(1);
  }
  return found;
};
