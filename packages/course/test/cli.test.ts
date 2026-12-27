import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// The built command, run as an AI or a pipe runs it.
const CLI = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
const dir = mkdtempSync(join(tmpdir(), 'syntax-cli-'))
const run = (args: string[], input = '') => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [CLI, ...args], { cwd: dir, input, encoding: 'utf8' })
  return { status, stdout, stderr }
}

describe('for an AI, a script or CI', () => {
  it('makes, checks and edits a course in plain lines that say what to do next', () => {
    expect(run(['new', 'slopes', 'Slopes']).stdout).toBe('Made slopes.syntax. Next: write its lessons, then syntax-course check slopes.syntax\n')
    expect(run(['check', 'slopes.syntax'])).toMatchObject({ status: 0, stdout: 'slopes.syntax: no problems. 1 lesson.\nFor the person: they can try it in Syntax with Add from a file.\n' })
    expect(run(['new', 'slopes', 'Again'])).toMatchObject({ status: 1, stderr: 'There is already a file called slopes.syntax. Choose another id.\n' })
    writeFileSync(join(dir, 'edits.json'), '[{"op":"course.rename","args":{"name":"Steeper"}}]')
    expect(run(['apply', 'slopes.syntax', 'edits.json']).stdout).toMatch(/^Made 1 edit in slopes\.syntax\.\nUndo: \{/)
    expect(JSON.parse(readFileSync(join(dir, 'slopes.syntax'), 'utf8')).name).toBe('Steeper')
  })

  it('names every problem and leaves with 1', () => {
    writeFileSync(join(dir, 'bad.syntax'), '{"id":"bad","name":"Bad","lessons":[{"id":"a","name":"A","pages":[]}]}')
    const { status, stdout } = run(['check', 'bad.syntax'])
    expect(status).toBe(1)
    expect(stdout).toContain('lessons[0].pages: "A" has no pages. Add at least one page.')
    expect(stdout).not.toContain('\x1b')
  })

  it('answers --json in the shape of the server action it names', () => {
    writeFileSync(join(dir, 'bad.syntax'), '{"id":"bad","name":"Bad","lessons":[{"id":"a","name":"A","pages":[]}]}')
    const checked = run(['check', 'bad.syntax', '--json'])
    expect(checked.status).toBe(1)
    expect(JSON.parse(checked.stdout)).toMatchObject({ file: 'bad.syntax', ok: false, problems: [{ at: 'lessons[0].pages' }], warnings: [], notes: expect.any(Array) })
    const listed = JSON.parse(run(['types', '--json']).stdout)
    expect(Object.keys(listed)).toEqual(['lessonTypes', 'ops'])
    expect(listed.lessonTypes.find((k: { kind: string }) => k.kind === 'choose-one')).toBeTruthy()
    expect(JSON.parse(run(['new', 'jsoned', 'Jsoned', '--json']).stdout)).toEqual({ file: 'jsoned.syntax', id: 'jsoned', name: 'Jsoned' })
    writeFileSync(join(dir, 'rename.json'), '[{"op":"course.rename","args":{"name":"Renamed"}}]')
    expect(JSON.parse(run(['apply', 'jsoned.syntax', 'rename.json', '--json']).stdout)).toMatchObject({ file: 'jsoned.syntax', applied: 1 })
    expect(run(['help']).stdout).toContain('(as check_course)')
    expect(run(['types', 'choose-two', '--json'])).toMatchObject({ status: 2, stderr: '' })
    expect(JSON.parse(run(['types', 'choose-two', '--json']).stdout)).toMatchObject({ code: 'bad_input', error: expect.stringContaining('The types are: ') })
  })

  it('says what was meant, what is missing and where, and leaves with 2', () => {
    expect(run(['chekc'])).toMatchObject({ status: 2, stderr: expect.stringContaining('Did you mean "check"?') })
    expect(run(['check'])).toMatchObject({ status: 2, stderr: 'Write: syntax-course check <file...>\n' })
    expect(run(['check', 'x.syntax', '--plain'])).toMatchObject({ status: 2, stderr: 'There is no option "--plain". The one option is --json.\n' })
    expect(run(['check', 'nowhere.syntax']).stderr).toBe('There is no course file at "nowhere.syntax".\n')
    expect(run(['types', 'choose-two']).stderr).toContain('The types are: ')
    expect(JSON.parse(run(['types', 'plot']).stdout).example.prompt).toBeTruthy()
  })

  it('plays a lesson from lines, saves the place, and gives nothing away', () => {
    const page = { id: 'q', kind: 'choose-one', input: { prompt: '1 + 1?', answer: 'two', why: 'SECRET', choices: [{ id: 'two', label: '2' }, { id: 'three', label: '3', hint: 'HINT' }, { id: 'four', label: '4' }] } }
    writeFileSync(join(dir, 'play.syntax'), JSON.stringify({ schemaVersion: 1, kind: 'course', id: 'play', name: 'Play', lessons: [{ id: 'one', name: 'One', pages: [page] }] }))
    const first = run(['play', 'play.syntax', 'one', 'place.json'], 'quit\n').stdout
    expect(first).not.toMatch(/SECRET|HINT/)
    expect(run(['play', 'play.syntax'], 'quit\n').stdout).toMatch(/^Lesson: One \(1 page\)\n/)
    expect(run(['play', 'play.syntax'], 'continue\n').stdout).toContain('That line changes nothing on this page. Next: your answer, then check')
    expect(run(['play', 'play.syntax', 'one', 'place.json'], '"three"\ncheck\n').stdout).toContain('Not yet.\nHINT')
    expect(run(['play', 'play.syntax', 'one', 'place.json'], '"two"\ncheck\ncontinue\n').stdout).toContain('Finished. 0 of 1 right first time.')
  })
})
