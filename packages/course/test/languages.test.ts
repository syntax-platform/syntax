import { beforeEach, describe, expect, it, vi } from 'vitest'
import { rulesOf, WORK_LANGUAGES, type WorkLanguage } from '../src/languages/index.js'
import { writtenWorkspace, type WrittenWorkspace } from '../src/parts/workspace/declaration.js'
import { placeOf, solvedFiles, startFiles, type WorkTask } from '../src/parts/workspace/run.js'
import { checkWorkspace, runWorkspace } from '../src/work/index.js'

/** The same small programs in every language. A language is offered when all of them do what they should. */
const PROGRAMS: Record<WorkLanguage, { types: string; asks: string; endless: string; slip: string; slipAt: [line: number, text: string]; library: string }> = {
  python: {
    types: 'name = input("Name? ")\nprint("Hi " + name)',
    asks: 'EOFError',
    endless: 'n = 1\nwhile n > 0:\n    n = n + 1',
    slip: 'print("a")\nprint(oar)',
    slipAt: [2, 'oar'],
    library: 'import seaborn\n',
  },
  java: {
    types: 'import java.util.Scanner;\npublic class Main {\n    public static void main(String[] args) {\n        Scanner in = new Scanner(System.in);\n        System.out.print("Name? ");\n        System.out.println("Hi " + in.nextLine());\n    }\n}',
    asks: 'EOFError',
    endless: 'public class Main {\n    public static void main(String[] args) {\n        int n = 1;\n        while (n != 0) n = n == 1 ? 2 : 1;\n    }\n}',
    slip: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println(oar);\n    }\n}',
    slipAt: [3, 'oar'],
    library: 'import java.sql.Connection;\n',
  },
}

vi.setConfig({ testTimeout: 90_000 })
// A run holds this thread still, and vitest wants to hear from it between two tests.
beforeEach(() => new Promise<void>(resolve => { setTimeout(resolve) }))
describe.each(WORK_LANGUAGES)('%s', language => {
  const { example, main, libraries, name } = rulesOf(language)
  const task = example as WorkTask
  const program = (code: string, more: Partial<WorkTask> = {}): WorkTask => ({ language, files: [{ name: main, code }], tests: [], ...more })
  const code = PROGRAMS[language]

  it('passes with the solution of its example, and not with its start', () => {
    expect(example.language).toBe(language)
    expect(checkWorkspace(structuredClone(example))).toMatchObject({ ok: true })
    expect(runWorkspace(task, solvedFiles(task)).right).toBe(true)
    expect(runWorkspace(task, startFiles(task)).right).toBe(false)
  })
  it('prints, asks, and takes what is typed', () => {
    const types = ['Ada']
    expect(runWorkspace(program(code.types, { tests: [{ types, prints: 'Hi Ada' }] }), {})).toMatchObject({ right: true })
    expect(runWorkspace(program(code.types), {}).stopped?.name).toBe(code.asks)
  })
  it('stops a loop without an end', () => {
    const began = Date.now()
    expect(runWorkspace(program(code.endless), {}).stopped?.name).toBe('TimeLimit')
    expect(Date.now() - began).toBeLessThan(12_000)
  })
  it('says a mistake in plain words, and exactly where it is', () => {
    const { stopped, note } = runWorkspace(program(code.slip), {})
    const at = placeOf(program(code.slip), {}, stopped!)!
    expect([at.line, code.slip.split('\n')[at.line - 1]!.slice(at.from, at.to)]).toEqual(code.slipAt)
    expect(note).toContain(`\`${code.slipAt[1]}\``)
  })
  it('refuses a library that is not here, by name, before anything runs', () => {
    const written: WrittenWorkspace = structuredClone(example)
    written.files[0]!.solution = code.library + written.files[0]!.solution
    const { error } = writtenWorkspace.safeParse(written)
    expect(error?.issues[0]).toMatchObject({ path: ['files', 0, 'solution'], message: expect.stringContaining(`${name} here has ${libraries.map(library => `\`${library.name}\``).join(', ')}`) })
  })
})

it('offers no other language, and says which there are', () => {
  const { error } = writtenWorkspace.safeParse({ ...rulesOf('python').example, language: 'rust' })
  expect(error?.issues[0]?.message).toContain(WORK_LANGUAGES.map(name => `"${name}"`).join(', '))
})

describe('a Java program', () => {
  const java = (code: string) => runWorkspace({ language: 'java', files: [{ name: 'Main.java', code }], tests: [{ prints: '1' }] }, {})
  const main = (body: string, before = '', more = '') => `${before}\npublic class Main {\n    ${more}\n    public static void main(String[] args) { ${body} }\n}`
  it('cannot reach JavaScript, not through the library and not by asking for it', () => {
    expect(java(main('System.out.println(out());', 'import org.teavm.jso.JSBody;', '@JSBody(script = "return 1;") static native int out();')).stopped).toMatchObject({ name: 'JavaMistake', message: 'package org.teavm.jso does not exist' })
    // A class can be named, and has nothing to call.
    for (const name of ['org.teavm.jso.browser.Window', 'org.teavm.jso.impl.JS', 'java.lang.Runtime'])
      expect(java(main(`Class<?> c = Class.forName("${name}"); System.out.println(1 + c.getMethods().length + c.getDeclaredMethods().length);`).replace('args) {', 'args) throws Exception {')).right, name).toBe(true)
    expect(java(main('System.out.println(System.getenv("PATH") == null && !new java.io.File("/etc/hosts").exists() && !new java.io.File("package.json").exists() ? 1 : 0);')).right).toBe(true)
    expect(java(main('System.load("x");')).right).toBe(false)
  })
})
