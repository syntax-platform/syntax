// Opens Syntax as a stage for a launch video: Dev's own account, the public site's look, 1440x720.
// const { page, beat, close } = await openStage(url, dir) and beat(name) freezes the page into <dir>/beats/<name>.html.
// The browser setup is from T3 Code (.agents/skills/launch-video/scripts/stage-env.mjs at f15c6d26), MIT License
// (THIRD-PARTY-NOTICES.md).
import * as NodeModule from "node:module";
import * as NodePath from "node:path";

import { findChrome } from "./chrome.mjs";
import { saveBeat } from "./snapshot.mjs";

const REPO = NodePath.resolve(import.meta.dirname, "../../../..");

export async function openStage(url, dir, { width = 1440, height = 720, dark = false } = {}) {
  const { chromium } = NodeModule.createRequire(NodePath.join(REPO, "package.json"))("playwright-core");
  const browser = await chromium.launch({ executablePath: findChrome(chromium), args: ["--disable-audio-output"] });
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: dark ? "dark" : "light" });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  const beat = async (name) => {
    // As on the public site: no Dev sky behind the bar and no Dev beside the name.
    await page.evaluate(() => {
      delete document.documentElement.dataset.channel;
      for (const mark of document.querySelectorAll('[data-testid="channel-badge"]')) mark.style.display = "none";
    });
    return saveBeat(page, dir, name);
  };
  return { browser, page, beat, close: () => browser.close() };
}

/** Opens one of States' presets by id (src/site/core/dev/devStates.ts) and waits for the new page. */
export async function openState(page, id, selector) {
  const panel = page.locator('[data-testid="dev-states-panel"]');
  while (!(await panel.count())) {
    await page.keyboard.press("Control+.");
    await page.waitForTimeout(400);
  }
  await page.evaluate(() => { window.beforeState = true; });
  // Its group may not be the one on show, so the button is pressed where it is.
  await page.evaluate((state) => document.querySelector(`button[data-testid="dev-state-${state}"]`).click(), id);
  while (await page.evaluate(() => window.beforeState === true).catch(() => true)) await page.waitForTimeout(100);
  await page.waitForSelector(selector);
  // The panel stays open until its X is pressed, and it is never in the picture.
  await page.click('[data-testid="dev-states-close"]');
  await page.waitForTimeout(900);
}
