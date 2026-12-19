import { afterEach, beforeEach, vi } from 'vitest'

/*
 * School is put away by default (DECISIONS N87). Tests of School turn it on: a whole block with withSchoolOn(),
 * or one test with turnSchoolOn(). Either way it is off again after each test of the file.
 */
afterEach(() => {
  vi.unstubAllEnvs()
})

export function turnSchoolOn(): void {
  vi.stubEnv('VITE_SYNTAX_SCHOOL', '1')
}

export function withSchoolOn(): void {
  beforeEach(turnSchoolOn)
}
