import { describe, expect, it } from 'vitest'
import { addressIn, syntaxCourseIn } from './courseLink'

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
