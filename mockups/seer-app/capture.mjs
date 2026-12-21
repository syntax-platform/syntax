// Capture 1440x900 & 390x844 (light & dark) screenshots + motion webm for any SEER-APP mockup.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const screen = process.argv[2] || 'create';
const baseDir = path.resolve(path.dirname(new URL(import.meta.url).pathname));
const outDir = path.join(baseDir, 'out', screen);
fs.mkdirSync(outDir, { recursive: true });

const fileUrl = `file://${path.join(baseDir, `${screen}.html`)}`;
const chromePath = '/home/tjninja/.local/bin/google-chrome';

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none'],
});

async function snap(name, width, height, theme, deviceScaleFactor = 2) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor,
    colorScheme: theme,
  });
  const page = await ctx.newPage();
  await page.goto(`${fileUrl}?theme=${theme}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  const outPath = path.join(outDir, `${screen}-${name}.png`);
  await page.screenshot({ path: outPath, fullPage: false });
  await ctx.close();
  console.log('CAPTURED:', outPath);
}

await snap('1440-light', 1440, 900, 'light');
await snap('1440-dark', 1440, 900, 'dark');
await snap('390-light', 390, 844, 'light');
await snap('390-dark', 390, 844, 'dark');

// Record short motion clip for this screen
const vidCtx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: outDir, size: { width: 1440, height: 900 } },
});
const vPage = await vidCtx.newPage();
await vPage.goto(`${fileUrl}?theme=light`, { waitUntil: 'networkidle' });
await vPage.evaluate(() => document.fonts.ready);
await vPage.waitForTimeout(450);

if (screen === 'create') {
  await vPage.click('[data-focus-board="b-1-2"]');
  await vPage.waitForTimeout(550);
  await vPage.click('#zoom-fit');
  await vPage.waitForTimeout(650);
  await vPage.click('[data-focus-board="b-2-1"]');
  await vPage.waitForTimeout(550);
  await vPage.click('#zoom-fit');
  await vPage.waitForTimeout(500);
} else if (screen === 'library') {
  await vPage.click('[data-pill="last-played"]');
  await vPage.waitForTimeout(550);
  await vPage.click('[data-pill="new"]');
  await vPage.waitForTimeout(550);
  await vPage.click('[data-pill="added"]');
  await vPage.waitForTimeout(550);
  await vPage.click('[data-pill="all"]');
  await vPage.waitForTimeout(450);
} else if (screen === 'home') {
  await vPage.hover('.hm-lead-card');
  await vPage.waitForTimeout(500);
  await vPage.click('[data-demo-state="first"]');
  await vPage.waitForTimeout(700);
  await vPage.click('[data-demo-state="active"]');
  await vPage.waitForTimeout(500);
} else if (screen === 'community') {
  await vPage.click('.cm-add-btn[data-course="c1"]');
  await vPage.waitForTimeout(950);
  await vPage.click('.cm-add-btn[data-course="c2"]');
  await vPage.waitForTimeout(950);
}

const videoPath = await vPage.video().path();
await vidCtx.close();
const finalVid = path.join(outDir, `${screen}-motion.webm`);
fs.renameSync(videoPath, finalVid);
console.log('RECORDED:', finalVid);

await browser.close();
