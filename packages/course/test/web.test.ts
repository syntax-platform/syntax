// A web page a learner writes: what is on it, how it looks, and the first mistake in it.
import { describe, expect, it } from 'vitest'
import { runPage } from '../src/parts/code/web.js'
import type { CodeTest } from '../src/parts/code/run.js'
import { SITE_PAGE } from '../src/plan.js'
import { workPage } from '../src/work/index.js'

const heading: CodeTest = { find: 'h1', text: 'Daily Bread' }
const brown: CodeTest = { find: 'h1', style: { color: 'brown' } }
/** What a learner is told, or "right". */
const told = (source: string, ...tests: CodeTest[]) => {
  const run = runPage(source, tests)
  return run.stopped?.message ?? run.tests.find(test => !test.ok)?.said ?? 'right'
}
const styled = (css: string, body = '<h1>Daily Bread</h1>') => `<style>\n${css}\n</style>\n${body}`

describe('a web page', () => {
  it.each([
    ['<h1>Daily Bread</h1>', 'right'],
    ['<H1 class=big>\n  Daily   Bread </H1>', 'right'],
    ['<!DOCTYPE html><html><head><title>x</title></head><body><!-- <h1> --><h1>Daily <b>Bread</b></h1></body></html>', 'right'],
    ['', 'There is no `h1` yet.'],
    ['<h1>daily bread</h1>', 'Almost. Check the spaces and the capital letters in the `h1`.'],
    ['<h1>Hi</h1>', 'The `h1` says `Hi`. It should say `Daily Bread`.'],
    ['<h1>Daily Bread', 'The `<h1>` on line 1 is never closed. End it with `</h1>`.'],
    ['<h1>Daily Bread<h1>', 'Line 1 opens `<h1>` a second time. A closing tag has a slash: `</h1>`.'],
    ['<h1>Daily Bread</h2>', 'Line 1 opens `<h1>` and closes `</h2>`. The two must match.'],
    ['<h1>Daily Bread</h1', '`</h1` on line 1 has no `>` at its end.'],
    ['h1>Daily Bread</h1>', 'Line 1 has `</h1>`, and no `<h1>` was opened before it.'],
    ['<hedaing>Daily Bread</hedaing>', 'HTML has no `<hedaing>` tag. Check its spelling on line 1.'],
  ])('reads %j', (source, says) => expect(told(source, heading)).toBe(says))

  it('says which tag inside another is left open, and on which line', () => {
    const run = runPage('<ul>\n  <li>Rye\n  <li>Oat</li>\n</ul>', [{ find: 'ul li', count: 2 }])
    expect(run.stopped).toMatchObject({ line: 2, message: 'The `<li>` on line 2 is not closed before `</ul>`. Write `</li>` first.' })
    expect(told('<p>One\n<p>Two</p>', heading)).toContain('on line 1 is still open at line 2')
    expect(told('<p><ul></ul></p>', heading)).toBe('A `<p>` cannot hold `<ul>`. Close it with `</p>` first.')
  })

  it('counts, and looks inside', () => {
    expect(told('<ul><li>a</li><li>b</li></ul><ol><li>c</li></ol>', { find: 'ul li', count: 2 })).toBe('right')
    expect(told('<ul><li>a</li></ul>', { find: 'ul > li', count: 3 })).toBe('There is 1 `li` inside `ul`, and there should be 3.')
    expect(told('<ul><li>a</li></ul>', { find: 'li', count: 0 })).toBe('There is still a `li`.')
    expect(told('<p>5 < 6</p><p class="price new">4</p>', { find: 'p.price', text: '4' })).toBe('right')
  })

  it('reads attributes, quoted or not, and finds a quote left out', () => {
    const link: CodeTest = { find: 'a', text: 'Menu', has: { href: 'menu.html' } }
    expect(told('<a href=menu.html>Menu</a>', link)).toBe('right')
    expect(told("<a href='menu.html'>Menu</a>", link)).toBe('right')
    expect(told('<a>Menu</a>', link)).toBe('The `a` needs `href="menu.html"`.')
    expect(told('<a href="Menu">Menu</a>', link)).toBe('The `href` of the `a` is `Menu`. It should be `menu.html`.')
    expect(told('<a href="menu.html>Menu</a>', link)).toContain('has a quote that is missing')
    expect(told('<input disabled><br/>', { find: 'input', has: { disabled: '' } })).toBe('right')
  })

  it.each([
    ['h1 { color: brown }', 'right'],
    ['body { color: red } h1, p { COLOR: Brown; }', 'right'],
    ['h1 { color: red } h1 { color: brown }', 'right'],
    ['h1:hover { color: red } @media (max-width: 9px) { h1 { color: red } } h1 { color: brown; }', 'right'],
    ['h1 { }', 'The `h1` has no `color` yet.'],
    ['h1 { color: red; }', 'The `color` of the `h1` is `red`. It should be `brown`.'],
    ['h1 { colour: brown; }', 'CSS spells it `color`, without the u. Look at line 2.'],
    ['h1 {\n  color: brown\n  margin: 0;\n}', 'Line 3 needs a semicolon `;` at its end.'],
    ['h1 { color brown; }', 'Line 2 needs a colon between the property and its value: `color: red;`.'],
    ['h1 { color: brown;', 'The `{` on line 2 is never closed. End it with `}`.'],
    ['h1 { color: brown; } }', 'Line 2 has a `}` too many.'],
  ])('reads the CSS %j', (css, says) => expect(told(styled(css), brown)).toBe(says))

  it('takes the stronger rule, and what is around for a colour but not for a margin', () => {
    expect(told(styled('.sale { color: brown } h1 { color: red }', '<h1 class="sale">x</h1>'), brown)).toBe('right')
    expect(told(styled('div { color: brown; margin: 4px }', '<div><h1>x</h1></div>'), brown)).toBe('right')
    expect(told(styled('div { margin: 4px }', '<div><h1>x</h1></div>'), { find: 'h1', style: { margin: '4px' } })).toBe('The `h1` has no `margin` yet.')
    expect(told(styled('h1 { background: #FAB; margin: 0px }'), { find: 'h1', style: { 'background-color': '#ffaabb', margin: '0' } })).toBe('right')
  })

  it('is never slow, whatever is written', () => {
    const began = Date.now()
    for (const piece of ['<', '<a ', '<a b="', '<div>', '&', 'x{', '<b>', '<style>a{', '</p>', '<!--']) runPage(piece.repeat(6000 / piece.length), [{ find: 'b b b b b b i', style: { color: 'red' } }])
    runPage(`${'<b>'.repeat(1500)}${styled('b b b b b b i { color: red }'.repeat(60))}`, [{ find: 'b b b b b b b', style: { color: 'red' } }])
    expect(Date.now() - began).toBeLessThan(1500)
  })

  it('lets a page be about anything, as long as something is written', () => {
    const own: CodeTest[] = [{ find: 'h1' }, { find: 'li', count: 2 }]
    const said = (code: string) => runPage(code, own).tests.map(test => test.said ?? '')
    expect(said('<h1>Cats</h1><ul><li>Fur</li><li><a href="x"><img src="a.jpg"></a></li></ul>')).toEqual(['', ''])
    expect(said('<h1> </h1><ul><li>Fur</li><li></li></ul>')).toEqual(['The `h1` is empty. Write something between its two tags.', 'One `li` is empty. Write something between its two tags.'])
  })

  it('is checked before anyone sees it, like a program', () => {
    expect(workPage('write-code', SITE_PAGE).ok).toBe(true)
    const wrong = (patch: object) => JSON.stringify(workPage('write-code', { ...SITE_PAGE, ...patch }))
    expect(wrong({ solution: '<a href="menu.html">Menu</a>' })).toContain('It should say `Our menu`')
    expect(wrong({ solution: '<a href="menu.html">Our menu' })).toContain('is never closed')
    expect(wrong({ tests: [{ prints: 'Our menu' }] })).toContain('A page is tested with')
    expect(wrong({ tests: [{ find: 'a:hover' }] })).toContain('takes tags')
    expect(wrong({ language: 'javascript' })).toContain('looks at a web page')
  })
})
