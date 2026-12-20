// Fills a page's browser with saved work before a check, the same work the tests use (src/site/__tests__/savedCourses.ts).
// It runs against the dev server, which signs in as the dev account by itself (docs/running/development.md).

/** Opens the app, saves Syntax's own courses at their places when asked, and opens it again. */
export async function openFilled(page, url, { courses = true } = {}) {
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.evaluate(async courses => {
    localStorage.clear()
    if (courses) (await import('/src/site/__tests__/savedCourses.ts')).saveCourses()
  }, courses)
  await page.reload({ waitUntil: 'domcontentloaded' })
}
