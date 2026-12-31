import { describe, expect, it, vi } from 'vitest'
import { addressIn, findSyntaxCourse, syntaxCourseIn } from './courseLink'

vi.mock('../core/server', () => ({
  serverUrl: () => 'https://server.invalid',
  callAction: async () => ({ ok: false, why: 'failed' }),
  callServer: async () => ({
    ok: true,
    value: { course: { schemaVersion: 1, kind: 'course', id: 'tide-tables', name: 'Tide Tables', lessons: [{ id: 'one', name: 'High Water', pages: [{ id: 'a', kind: 'text', input: { body: 'Twice a day.' } }] }] } },
  }),
}))

const id = '8c1f0f2e-1111-2222-3333-444455556666'
const courseIn = (pasted: string) => {
  const url = addressIn(pasted)
  return url && syntaxCourseIn(url, 'localhost:5189')
}

describe('a pasted link', () => {
  it('is read from every address an AI or a person hands out', () => {
    for (const link of [
      `https://app.syntax1.one/create?course=${id}`,
      `https://beta.syntax1.one/create?publish=${id}`,
      `https://syntax-alpha.pages.dev/create/edit/${id}`,
      `app.syntax1.one/course/${id}`,
      `Here it is: [Open the course](https://app.syntax1.one/course/${id}).`,
      `http://localhost:5189/create?course=${id}`,
    ]) expect(courseIn(link), link).toBe(id)
    expect(courseIn('https://syntax1.one/get/course/sample-orbits-and-gravity')).toBe('sample-orbits-and-gravity')
  })

  it('is not a Syntax course on somebody else’s site, or with no course in it', () => {
    expect(courseIn(`https://example.org/course/${id}`)).toBeNull()
    expect(courseIn('https://app.syntax1.one/library')).toBeNull()
    expect(courseIn('just some words')).toBeNull()
  })
})

describe('a published course', () => {
  it('is added from its link once, and is then known to be there', async () => {
    const first = await findSyntaxCourse(id)
    if (first.kind !== 'found') throw new Error(first.kind)
    expect(first.course.add()).toMatchObject({ ok: true, id: 'tide-tables' })
    expect(await findSyntaxCourse(id)).toMatchObject({ kind: 'have', id: 'tide-tables', name: 'Tide Tables' })
  })
})
