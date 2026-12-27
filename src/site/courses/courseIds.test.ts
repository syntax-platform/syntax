import { expect, it } from 'vitest'
import { courseIdFromLink } from './courseIds'

const id = 'e81cfa90-a327-40ee-badc-ce5c2d1fcc37'

it('keeps a plain course id', () => {
  expect(courseIdFromLink(id)).toBe(id)
  expect(courseIdFromLink('java-for-fabric-1-21-modding')).toBe('java-for-fabric-1-21-modding')
})

it('takes the id out of a chat link that glued markdown onto it', () => {
  expect(courseIdFromLink(`${id}](https://app.syntax1.one/create?course=${id}`)).toBe(id)
  expect(courseIdFromLink(`https://app.syntax1.one/create?course=${id}`)).toBe(id)
})

it('leaves a link that names no course', () => {
  expect(courseIdFromLink('](https://app.syntax1.one/create)')).toBe(null)
})
