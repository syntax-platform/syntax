// The subjects in the hero's orbit, and the real question each one opens in "Try one".
// Every question is one of the course core's own examples, worked out by its own checker.
import { WORKED_QUESTIONS } from './workedQuestions'

export type QuestionId = keyof typeof WORKED_QUESTIONS

export interface Subject {
  /** A planet category id from src/site/ui/planet/categories.ts. */
  category: 'math' | 'logic' | 'data' | 'physics' | 'computing'
  name: string
  /** The word the headline shows while this planet is at the front: "Learn {word} by doing it." */
  word: string
  question: QuestionId
  kind: 'build-from-tiles' | 'keypad'
  /** What the question asks of you, in a few words. */
  ask: string
}

export const SUBJECTS: readonly Subject[] = [
  { category: 'math', word: 'math', name: 'Math', question: 'brackets', kind: 'build-from-tiles', ask: 'Multiply out a bracket' },
  {
    category: 'physics',
    word: 'physics',
    name: 'Physics',
    question: 'distance',
    kind: 'keypad',
    ask: 'How far does a cyclist go',
  },
  { category: 'data', word: 'data', name: 'Data', question: 'chart', kind: 'build-from-tiles', ask: 'Read a chart' },
  { category: 'logic', word: 'logic', name: 'Logic', question: 'signs', kind: 'build-from-tiles', ask: 'Put the steps in order' },
  {
    category: 'computing',
    word: 'code',
    name: 'Computing',
    question: 'words',
    kind: 'build-from-tiles',
    ask: 'Turn words into a rule',
  },
]

export function subjectFor(category: string): Subject {
  return SUBJECTS.find(s => s.category === category) ?? SUBJECTS[0]!
}
