// Capture real Syntax app screens from http://localhost:7299/ with real seeded courses (FULL_LIBRARY + Just Made).
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');

const name = process.argv[2] || 'library';
const hashRoute = process.argv[3] || '#/library';
const port = process.argv[4] || '7299';
const baseUrl = `http://localhost:${port}/`;

const baseDir = path.resolve(path.dirname(new URL(import.meta.url).pathname));
const outDir = path.join(baseDir, 'out', name);
fs.mkdirSync(outDir, { recursive: true });

const chromePath = '/home/tjninja/.local/bin/google-chrome';

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none'],
});

async function seedRealCourses(page) {
  await page.evaluate(async () => {
    const savedWork = await import('/src/site/core/dev/savedWork.ts');
    const courses = await import('/src/site/courses/index.ts');
    savedWork.saveCourses(savedWork.FULL_LIBRARY);
    // Also add one "Just Made" course authored by You so Library shows Just Made first!
    courses.installSiteExtension({
      id: 'made-linear-functions',
      kind: 'course',
      name: 'Linear Functions',
      subject: 'Math',
      author: 'You',
      quietLine: 'A course you made.',
      cover: { hue: 'indigo', art: 'graph', description: 'Linear Functions cover' },
      lessons: [
        { id: 'l1', name: 'Seeing Slope', pages: [{ id: 'p1', kind: 'explain', input: { heading: 'Seeing Slope', body: 'Watch how slope tilts the line.' } }] },
        { id: 'l2', name: 'Finding the Line', pages: [{ id: 'p2', kind: 'explain', input: { heading: 'Finding the Line', body: 'Where it crosses y.' } }] },
        { id: 'l3', name: 'Real-World Rates', pages: [{ id: 'p3', kind: 'explain', input: { heading: 'Real-World Rates', body: 'Charging a battery.' } }] },
      ],
      source: 'device',
    });
  });
}

async function openAndPrep(ctx, theme) {
  const page = await ctx.newPage();
  await page.goto(`${baseUrl}${hashRoute}`, { waitUntil: 'networkidle' });
  await seedRealCourses(page);
  await page.evaluate((t) => {
    localStorage.setItem('syntax.color-mode.v1', t);
    localStorage.setItem('syntax-dev/syntax.color-mode.v1', t);
    document.documentElement.setAttribute('data-theme', t);
  }, theme);
  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate((t) => {
    document.documentElement.setAttribute('data-theme', t);
    return document.fonts.ready;
  }, theme);
  await page.waitForTimeout(900);
  return page;
}

async function snap(label, width, height, theme) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    colorScheme: theme,
  });
  const page = await openAndPrep(ctx, theme);
  const outPath = path.join(outDir, `${name}-${label}.png`);
  await page.screenshot({ path: outPath, fullPage: false });
  await ctx.close();
  console.log('CAPTURED:', outPath);
}

await snap('1440-light', 1440, 900, 'light');
await snap('1440-dark', 1440, 900, 'dark');
await snap('390-light', 390, 844, 'light');
await snap('390-dark', 390, 844, 'dark');

// Record short motion clip on 1440 light
const vidCtx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  colorScheme: 'light',
  recordVideo: { dir: outDir, size: { width: 1440, height: 900 } },
});
const vPage = await openAndPrep(vidCtx, 'light');
await vPage.waitForTimeout(450);

if (name === 'library') {
  const inProg = vPage.locator('.sx-library-filter-strip button', { hasText: 'In Progress' });
  if (await inProg.count()) {
    await inProg.click();
    await vPage.waitForTimeout(600);
  }
  const fin = vPage.locator('.sx-library-filter-strip button', { hasText: 'Finished' });
  if (await fin.count()) {
    await fin.click();
    await vPage.waitForTimeout(600);
  }
  const all = vPage.locator('.sx-library-filter-strip button', { hasText: 'All' });
  if (await all.count()) {
    await all.click();
    await vPage.waitForTimeout(500);
  }
} else if (name === 'home') {
  await vPage.mouse.move(500, 420);
  await vPage.waitForTimeout(600);
  await vPage.mouse.move(720, 620);
  await vPage.waitForTimeout(600);
} else if (name === 'community') {
  const addBtns = vPage.locator('[data-testid="community-add-btn"]');
  if (await addBtns.count() >= 1) {
    await addBtns.first().click();
    await vPage.waitForTimeout(900);
  }
  if (await addBtns.count() >= 1) {
    await addBtns.first().click();
    await vPage.waitForTimeout(900);
  }
}

const videoPath = await vPage.video().path();
await vidCtx.close();
const finalVid = path.join(outDir, `${name}-motion.webm`);
fs.renameSync(videoPath, finalVid);
console.log('RECORDED:', finalVid);

await browser.close();
