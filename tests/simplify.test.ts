import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { AGENT_ROLES, teacherRoster } from '../shared/agents'
import { selectedPieceName, simplifyBrief } from '../src/lib/simplify'
import { TOOLS, toolForKey } from '../src/lib/tools'
import { COMMUNITY_CATEGORIES } from '../shared/types'

describe('teacher surface', () => {
  it('hides the design crew and keeps the maker and the polish pass', () => {
    const ids = teacherRoster(AGENT_ROLES).map((role) => role.id)
    expect(ids).not.toContain('ux')
    expect(ids).not.toContain('copy')
    expect(ids).not.toContain('brand')
    expect(ids).not.toContain('a11y')
    expect(ids).toContain('doop')
    expect(ids).toContain('polish')
  })

  it('names the selected piece in the simplify brief', () => {
    expect(simplifyBrief('Slope')).toContain('Slope')
    expect(simplifyBrief('   ')).toContain('this piece')
    const frames = [
      { id: 'slope', name: 'Slope' },
      { id: 'quiz', name: 'Quiz' },
    ]
    expect(selectedPieceName(frames, ['slope'], { selectedId: 'slope' })).toBe('Slope')
    expect(selectedPieceName(frames, ['slope'], { frameId: 'slope', selectedId: 'slope' })).toBe('Slope')
    expect(selectedPieceName(frames, ['slope', 'quiz'], { selectedId: 'slope' })).toBeNull()
    expect(selectedPieceName(frames, [], {})).toBeNull()
    expect(selectedPieceName([{ id: 'blank', name: '  ' }], ['blank'], { selectedId: 'blank' })).toBe('  ')
  })

  it('offers school, grade, and subject, and no drawing tools', () => {
    expect([...COMMUNITY_CATEGORIES]).toEqual(['school', 'grade', 'subject'])
    expect(TOOLS.map((tool) => tool.id)).not.toContain('text')
    expect(toolForKey('t')).toBeNull()
    expect(toolForKey('f')).toBe('frame')
  })

  it('puts Shared on the top bar and takes feedback off the app', () => {
    const rail = readFileSync(new URL('../src/components/AppRail.tsx', import.meta.url), 'utf8')
    const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
    const home = readFileSync(new URL('../src/pages/Home.tsx', import.meta.url), 'utf8')
    const prompt = readFileSync(new URL('../src/components/PromptBar.tsx', import.meta.url), 'utf8')
    expect(rail.includes('sharedWithMe')).toBe(false)
    expect(rail.includes('openFeedback')).toBe(false)
    expect(rail.includes("go('/automations')")).toBe(false)
    expect(rail.includes("go('/integrations')")).toBe(false)
    expect(app.includes('FeedbackHost')).toBe(false)
    expect(home.includes('<CourseBar')).toBe(true)
    expect(prompt.includes('sendSimplify(canvasId, pieceName')).toBe(true)
    expect(prompt.includes('simplifyBrief(name)')).toBe(true)
  })
})
