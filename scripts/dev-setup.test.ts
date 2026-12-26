import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { fromWords, optionsOf, PARTS, SETTINGS, startOf } from '../src/site/core/choices'
import { DEFAULT_COLOR_MODE, DEFAULT_SITE_PREFS, DEFAULT_SOUND_ON } from '../src/site/settings/settingsModel'
import { choicesInLines, choose, putCourse, readChosen, readCourses, takeCourseOut } from './dev-setup.mjs'

let root = ''
beforeEach(() => { root = mkdtempSync(path.join(tmpdir(), 'syntax-dev-setup-')) })
afterEach(() => rmSync(root, { recursive: true, force: true }))

it('keeps a choice for the checkout, and forgets one that is as it starts', () => {
  choose(root, 'theme', 'dark')
  choose(root, 'versionSwitch', 'on')
  expect(readChosen(root)).toEqual({ theme: 'dark', versionSwitch: true })
  choose(root, 'theme', 'system')
  expect(readChosen(root)).toEqual({ versionSwitch: true })
  expect(choicesInLines(root).filter(line => line.endsWith('  *'))).toHaveLength(1)
})

it('takes only what a thing can be', () => {
  expect(fromWords('theme', 'purple')).toBeUndefined()
  expect(fromWords('sounds', 'off')).toBe(false)
  for (const id of Object.keys(SETTINGS) as (keyof typeof SETTINGS)[]) expect(optionsOf(id)).toContain(fromWords(id, 'on') === true ? 'on' : startOf(id))
})

it('starts each setting as the app does', () => {
  expect(startOf('theme')).toBe(DEFAULT_COLOR_MODE)
  expect(startOf('sounds')).toBe(DEFAULT_SOUND_ON)
  expect(startOf('questionSide')).toBe(DEFAULT_SITE_PREFS.questionSide)
  expect(startOf('logoClickTarget')).toBe(DEFAULT_SITE_PREFS.logoClickTarget)
})

it('leaves the way between versions out of Dev until it is turned on', () => {
  expect(PARTS.versionSwitch.on).toEqual(['alpha', 'beta', 'stable'])
  expect(startOf('versionSwitch')).toBe(false)
})

it('puts a course in and takes it out', () => {
  putCourse(root, { id: 'my-course', name: 'Mine' })
  expect(JSON.parse(readCourses(root)['my-course']!)).toEqual({ id: 'my-course', name: 'Mine' })
  expect(takeCourseOut(root, '../choices')).toBe(false)
  expect(takeCourseOut(root, 'my-course')).toBe(true)
  expect(readCourses(root)).toEqual({})
})
