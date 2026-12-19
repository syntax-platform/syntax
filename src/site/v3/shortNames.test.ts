import { describe, expect, it } from 'vitest'
import { classShort, classShorts, schoolShort, schoolShorts } from './shortNames'

describe('short names for the tabs', () => {
  it('turns a school into its letters and keeps a short one-word name', () => {
    expect(schoolShort('Study Academy')).toBe('SA')
    expect(schoolShort('The Study Academy')).toBe('TSA')
    expect(schoolShort('School of the Arts')).toBe('SA')
    expect(schoolShort('Oakley')).toBe('Oakley')
    expect(schoolShort('Brookfield')).toBe('BRO')
    expect(schoolShort('')).toBe('?')
  })

  it('names a class by the word a student says', () => {
    expect(classShort('Grade 10 Mathematics')).toBe('Math')
    expect(classShort('AP Computer Science')).toBe('CS')
    expect(classShort('Computing Club')).toBe('Computing')
    expect(classShort('Robotics Team')).toBe('Robotics')
    expect(classShort('Period 3')).toBe('Period 3')
    expect(classShort('Electromagnetism')).toBe('Electromagne')
  })

  it('tells two of the same apart by the order they were joined', () => {
    expect(schoolShorts(['Study Academy', 'Spring Academy'])).toEqual(['SA', 'SA 2'])
    expect(classShorts(['Math 10', 'Math 11', 'History'])).toEqual(['Math', 'Math 2', 'History'])
  })
})
