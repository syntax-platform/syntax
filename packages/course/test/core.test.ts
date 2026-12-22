import { describe, expect, it } from 'vitest'
import {
  applyOp,
  applyOps,
  builtInKinds,
  checkCourse,
  COURSE_COLOURS,
  courseJsonSchema,
  levelsOf,
  listOps,
  MemoryCourseStore,
  newCourse,
  upgradeCourse,
  ViewRegistry,
  type CourseDoc,
} from '../src/index.js'

const kinds = builtInKinds()

function sample(): CourseDoc {
  return {
    ...newCourse('slope', 'Slope of a Line'),
    lessons: [
      {
        id: 'rise',
        name: 'Rise over run',
        pages: [
          { id: 'read', kind: 'text', input: { body: 'Slope is rise over run.' } },
          {
            id: 'try',
            kind: 'choose-one',
            input: { prompt: 'Rise 2, run 4?', choices: [{ id: 'a', label: '1/2' }, { id: 'b', label: '2' }], answer: 'a' },
          },
        ],
      },
    ],
  }
}

describe('checkCourse', () => {
  it('accepts a good course and fills defaults', () => {
    const result = checkCourse(sample(), kinds)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.course.levelSize).toBe(4)
  })

  it('returns every problem at once, each with where and what to write', () => {
    const bad = sample() as any
    bad.extra = 1
    const result = checkCourse(bad, kinds)
    expect(result.ok).toBe(false)
    expect(result.problems[0]).toEqual({
      at: '(the course)', code: 'shape-unrecognized-keys', fix: 'Remove extra.',
      message: 'Remove "extra": the course format has no such field here.',
    })

    const worse = sample()
    worse.lessons.push({ id: 'rise', name: 'Again', pages: [] })
    worse.lessons[0]!.pages[1]!.input = { prompt: 'x', choices: [{ id: 'a', label: '1' }, { id: 'b', label: '2' }], answer: 'c' }
    worse.lessons[0]!.pages[0]!.kind = 'video'
    const many = checkCourse(worse, kinds)
    expect(many.ok).toBe(false)
    const text = many.problems.map(p => `${p.at}: ${p.message}`)
    expect(text).toContain('lessons[1].id: The id "rise" is already used by lessons[0]. Give each lesson its own id.')
    expect(text).toContain('lessons[1].pages: "Again" has no pages. Add at least one page.')
    expect(text).toContain('lessons[0].pages[0].kind: No kind "video" is installed. Use one of: choose-many, choose-one, match-pairs, plot, put-in-order, read-code, text.')
    expect(text).toContain('lessons[0].pages[1].input.answer: "answer" is "c", which is not a choice. Use one of: a, b.')
  })

  it('takes a colour and a picture, and names the colours when one is wrong', () => {
    const good = checkCourse({ ...sample(), colour: 'teal', picture: 'gate' }, kinds)
    expect(good.ok).toBe(true)
    const bad = checkCourse({ ...sample(), colour: 'mauve' }, kinds)
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(bad.problems[0]!.message).toMatch(/"colour" is one of: blue, violet/)
  })

  it('reads a course with the old lesson "body" as a problem that says what to change', () => {
    const old = { schemaVersion: 1, kind: 'course', id: 'slope', name: 'Slope', lessons: [{ id: 'rise', name: 'Rise', body: 'Text' }] }
    const result = checkCourse(old, kinds)
    expect(result.ok).toBe(false)
    expect(result.problems.map(p => p.at)).toContain('lessons[0]')

    const upgraded = upgradeCourse(old)
    expect(upgraded.notes).toEqual(["lessons[0].body became the lesson's first text page."])
    const again = checkCourse(upgraded.input, kinds)
    expect(again.ok && again.course.lessons[0]!.pages[0]).toEqual({ id: 'text-1', kind: 'text', input: { body: 'Text' } })
  })
})

describe('applyOp', () => {
  it('applies an edit and returns the call that undoes it', () => {
    const course = sample()
    const added = applyOp(
      course,
      { op: 'lesson.add', args: { id: 'sign', name: 'Positive and negative', firstPage: { id: 'read', kind: 'text', input: { body: 'Up is positive.' } } } },
      kinds,
    )
    expect(added.ok).toBe(true)
    if (!added.ok) return
    expect(added.course.lessons.map(l => l.id)).toEqual(['rise', 'sign'])
    expect(course.lessons).toHaveLength(1)

    const undone = applyOp(added.course, added.undo, kinds)
    expect(undone.ok && undone.course.lessons.map(l => l.id)).toEqual(['rise'])
  })

  it('refuses an edit that would add a problem, and says what to do', () => {
    const result = applyOp(
      sample(),
      { op: 'page.set', args: { lessonId: 'rise', pageId: 'try', input: { prompt: 'x', choices: [{ id: 'a', label: '1' }], answer: 'a' } } },
      kinds,
    )
    expect(result).toMatchObject({ ok: false, fix: 'page.set would leave a problem at lessons[0].pages[1].input.choices: Give at least two choices.' })
  })

  it('names the lessons when one is not found, and the ops when an op is unknown', () => {
    expect(applyOp(sample(), { op: 'lesson.rename', args: { lessonId: 'nope', name: 'X' } }, kinds)).toEqual({
      ok: false,
      fix: 'There is no lesson "nope". Lessons are: rise.',
    })
    const unknown = applyOp(sample(), { op: 'lesson.delete', args: {} }, kinds)
    expect(!unknown.ok && unknown.fix).toMatch(/^There is no operation "lesson.delete". Operations are: course.rename/)
  })

  it('removes and restores a lesson exactly, and a batch undoes in reverse', () => {
    const course = sample()
    const steps = applyOps(
      course,
      [
        { op: 'course.rename', args: { name: 'Slopes' } },
        { op: 'page.add', args: { lessonId: 'rise', page: { id: 'more', kind: 'text', input: { body: 'More.' } } } },
        { op: 'lesson.move', args: { lessonId: 'rise', to: 0 } },
      ],
      kinds,
    )
    expect(steps.ok).toBe(true)
    if (!steps.ok) return
    const back = applyOp(steps.course, steps.undo, kinds)
    expect(back.ok && back.course).toEqual(course)
  })

  it('changes only the requested course details, leaving a custom level size alone', () => {
    const course = { ...sample(), levelSize: 8, author: 'Jo' }
    const args = { colour: 'rose', subject: 'Geometry', picture: 'hill', author: null }
    const done = applyOp(course, { op: 'course.set', args }, kinds)
    if (!done.ok) throw new Error(done.fix)
    expect(done.course).toEqual({ ...sample(), levelSize: 8, colour: 'rose', subject: 'Geometry', picture: 'hill' })
    expect(done.undo.args).toEqual({ colour: null, subject: null, picture: null, author: 'Jo' })
    expect(course.author).toBe('Jo')
    const resized = applyOp(done.course, { op: 'course.set', args: { levelSize: 12 } }, kinds)
    expect(resized).toMatchObject({ ok: true, course: { levelSize: 12, colour: 'rose' } })
  })

  it('lists the colours on refusal and enforces the course format', () => {
    const bad = applyOp(sample(), { op: 'course.set', args: { colour: 'invisible' } }, kinds)
    if (bad.ok) throw new Error('Accepted an unknown colour')
    expect(bad.fix).toContain(COURSE_COLOURS.join(', '))
    for (const args of [{}, { name: 'New' }, { levelSize: 13 }, { picture: 'two words' }, { subject: 'a'.repeat(41) }, { author: 'b'.repeat(81) }])
      expect(applyOp(sample(), { op: 'course.set', args }, kinds).ok).toBe(false)
  })

  it('lists every op with JSON Schema arguments, for the MCP', () => {
    const ops = listOps()
    const names = ops.map(op => op.op)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toContain('lesson.add')
    expect(names).toContain('page.move')
    expect(ops.find(op => op.op === 'course.set')?.args).toMatchObject({
      properties: { levelSize: { minimum: 1, maximum: 12 }, colour: {}, picture: {}, subject: {}, author: {} },
    })
    expect((ops.find(op => op.op === 'lesson.rename')!.args as any).required).toEqual(['lessonId', 'name'])
  })

  it('moves a page within its lesson and into another lesson, and undo puts it back', () => {
    const before = sample()
    before.lessons.push({ id: 'sign', name: 'The Sign', pages: [{ id: 'up', kind: 'text', input: { body: 'Up is positive.' } }] })
    const within = applyOp(before, { op: 'page.move', args: { lessonId: 'rise', pageId: 'try', to: 0 } }, kinds)
    expect(within.ok).toBe(true)
    if (!within.ok) return
    expect(within.course.lessons[0]!.pages.map(page => page.id)).toEqual(['try', 'read'])
    const back = applyOp(within.course, within.undo, kinds)
    expect(back.ok && back.course).toEqual(before)

    const across = applyOp(before, { op: 'page.move', args: { lessonId: 'rise', pageId: 'try', toLessonId: 'sign', to: 0 } }, kinds)
    expect(across.ok).toBe(true)
    if (!across.ok) return
    expect(across.course.lessons[0]!.pages.map(page => page.id)).toEqual(['read'])
    expect(across.course.lessons[1]!.pages.map(page => page.id)).toEqual(['try', 'up'])
    const restored = applyOp(across.course, across.undo, kinds)
    expect(restored.ok && restored.course).toEqual(before)
  })

  it('refuses a move onto a missing page, and a move that would empty a lesson', () => {
    const before = sample()
    before.lessons.push({ id: 'sign', name: 'The Sign', pages: [{ id: 'up', kind: 'text', input: { body: 'Up is positive.' } }] })
    const missing = applyOp(before, { op: 'page.move', args: { lessonId: 'rise', pageId: 'nope', to: 0 } }, kinds)
    expect(missing.ok).toBe(false)
    if (!missing.ok) expect(missing.fix).toMatch(/has no page "nope"/)

    const emptied = applyOp(before, { op: 'page.move', args: { lessonId: 'sign', pageId: 'up', toLessonId: 'rise', to: 2 } }, kinds)
    expect(emptied.ok).toBe(false)
    if (!emptied.ok) expect(emptied.fix).toMatch(/has no pages/)
  })
})

describe('older graphs', () => {
  it('keeps the scene and page id, and upgrades only once', () => {
    const course = { lessons: [{ pages: [{ id: 'peak', kind: 'graph', input: { graph: 'cm-4' } }] }] }
    const { input } = upgradeCourse(course)
    expect(input).toMatchObject({ lessons: [{ pages: [{ id: 'peak', kind: 'text', before: [{ motion: 'cm-4' }] }] }] })
    expect(upgradeCourse(input)).toEqual({ input, notes: [] })
  })
})

describe('levels, store, views and schema', () => {
  it('groups lessons into levels of levelSize', () => {
    const lessons = Array.from({ length: 9 }, (_, i) => ({ id: `l${i}`, name: `L${i}`, pages: [] }))
    expect(levelsOf({ lessons, levelSize: 4 }).map(level => level.lessons.length)).toEqual([4, 4, 1])
  })

  it('stores copies and tells listeners', async () => {
    const store = new MemoryCourseStore()
    const seen: string[] = []
    const stop = store.subscribe(change => seen.push(change.type))
    const course = sample()
    await store.save(course)
    course.name = 'Changed outside'
    expect((await store.get('slope'))!.name).toBe('Slope of a Line')
    await store.remove('slope')
    stop()
    await store.save(course)
    expect(seen).toEqual(['saved', 'removed'])
  })

  it('renders through registered views and page renderers', () => {
    const views = new ViewRegistry<string>()
      .register({ id: 'outline', title: 'Outline', render: ({ course }) => course.lessons.map(l => l.name).join(', ') })
      .registerPage('text', page => `text:${page.id}`)
    expect(views.get('outline')!.render({ course: sample(), progress: {} })).toBe('Rise over run')
    const page = sample().lessons[0]!.pages[1]!
    expect(views.renderPage(page, p => `missing:${p.kind}`)).toBe('missing:choose-one')
    expect(() => views.register({ id: 'outline', title: 'Again', render: () => '' })).toThrow(/already registered/)
  })

  it('emits JSON Schema with every kind in $defs', () => {
    const schema = courseJsonSchema(kinds) as any
    expect(schema.properties.lessons.type).toBe('array')
    expect(Object.keys(schema.$defs)).toEqual([
      'kind:choose-many',
      'kind:choose-one',
      'kind:match-pairs',
      'kind:plot',
      'kind:put-in-order',
      'kind:read-code',
      'kind:text',
    ])
    expect(schema.$defs['kind:choose-one'].examples[0].answer).toBe('half')
  })
})
