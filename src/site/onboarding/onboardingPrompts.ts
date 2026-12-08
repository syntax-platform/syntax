import { resolveCategory } from '../ui/planet/categories'

export interface OnboardingPromptChoice {
  id: string
  label: string
}

export interface OnboardingPrompt {
  subjectId: string
  question: string
  choices: readonly OnboardingPromptChoice[]
  correctId: string
  hint: string
  correctFeedback: string
  retryFeedback: string
}

const BUILTIN_PROMPTS: Readonly<Record<string, OnboardingPrompt>> = {
  math: {
    subjectId: 'math',
    question:
      'A line rises by 3 units for every 1 unit you move right. Starting at (0, 2), where is it when x = 2?',
    choices: [
      { id: 'a', label: '(2, 5)' },
      { id: 'b', label: '(2, 8)' },
      { id: 'c', label: '(2, 6)' },
    ],
    correctId: 'b',
    hint: 'Start at y = 2 and add 3 twice, once for each step right.',
    correctFeedback: 'Right on. Two steps right adds 6 to 2, landing at (2, 8).',
    retryFeedback: 'Close. Moving 2 units right adds 3 + 3 to the starting height of 2.',
  },
  computing: {
    subjectId: 'computing',
    question:
      'A loop runs for i = 1, 2, 3 and adds i to a total that starts at 0. What is the total at the end?',
    choices: [
      { id: 'a', label: '3' },
      { id: 'b', label: '6' },
      { id: 'c', label: '9' },
    ],
    correctId: 'b',
    hint: 'Add each number in turn: 0 + 1, then + 2, then + 3.',
    correctFeedback: 'Exactly right. 0 + 1 + 2 + 3 equals 6.',
    retryFeedback: 'Not quite. Trace each step: 1, then 1 + 2 = 3, then 3 + 3 = 6.',
  },
  logic: {
    subjectId: 'logic',
    question: 'Every square is a rectangle. Shape A is a square. What must be true?',
    choices: [
      { id: 'a', label: 'Shape A is a rectangle' },
      { id: 'b', label: 'Every rectangle is a square' },
      { id: 'c', label: 'Shape A has three sides' },
    ],
    correctId: 'a',
    hint: 'If every member of a group shares a rule, any single member follows it too.',
    correctFeedback: 'Spot on. Because all squares are rectangles, Shape A must be one.',
    retryFeedback: 'Check the direction of the rule: squares are inside rectangles, not the other way around.',
  },
  data: {
    subjectId: 'data',
    question: 'Five scores are 4, 6, 6, 8, and 11. Which score is the median (middle value)?',
    choices: [
      { id: 'a', label: '6' },
      { id: 'b', label: '7' },
      { id: 'c', label: '8' },
    ],
    correctId: 'a',
    hint: 'Line the five numbers up in order and pick the third one.',
    correctFeedback: 'Correct. With five ordered numbers, the third value (6) sits right in the middle.',
    retryFeedback: 'Try counting inward from both ends: 4 and 11, then 6 and 8, leaving 6.',
  },
  physics: {
    subjectId: 'physics',
    question: 'A runner moves at a steady 5 meters per second for 4 seconds. How far do they travel?',
    choices: [
      { id: 'a', label: '9 meters' },
      { id: 'b', label: '20 meters' },
      { id: 'c', label: '25 meters' },
    ],
    correctId: 'b',
    hint: 'Multiply steady speed by time: 5 meters each second for 4 seconds.',
    correctFeedback: 'Nice work. 5 meters per second times 4 seconds gives 20 meters.',
    retryFeedback: 'Distance equals speed times time, so multiply 5 by 4.',
  },
  science: {
    subjectId: 'science',
    question: 'When liquid water cools below 0 degrees Celsius at normal air pressure, what happens?',
    choices: [
      { id: 'a', label: 'It boils into steam' },
      { id: 'b', label: 'It freezes into ice' },
      { id: 'c', label: 'It stays liquid' },
    ],
    correctId: 'b',
    hint: '0 degrees Celsius is the freezing point of water.',
    correctFeedback: 'Correct. Below 0 degrees Celsius, liquid water freezes into solid ice.',
    retryFeedback: 'Think about the temperature of an ice cube: 0 degrees Celsius is where water freezes.',
  },
  design: {
    subjectId: 'design',
    question: 'Which change makes dark text on a light page easiest to read?',
    choices: [
      { id: 'a', label: 'Higher contrast between text and page' },
      { id: 'b', label: 'Lighter grey text on white' },
      { id: 'c', label: 'Tighter space between lines' },
    ],
    correctId: 'a',
    hint: 'Clear contrast lets the eye separate letter shapes without strain.',
    correctFeedback: 'Right. Strong contrast keeps text sharp and comfortable to read.',
    retryFeedback: 'Low contrast or cramped lines make letters harder to tell apart.',
  },
  systems: {
    subjectId: 'systems',
    question:
      'A page takes 120 ms to fetch data and 40 ms to draw. If those steps run one after the other, how long is the full load?',
    choices: [
      { id: 'a', label: '80 ms' },
      { id: 'b', label: '120 ms' },
      { id: 'c', label: '160 ms' },
    ],
    correctId: 'c',
    hint: 'When two steps run in sequence, add their durations together.',
    correctFeedback: 'Exactly. Sequential work adds up: 120 ms + 40 ms = 160 ms.',
    retryFeedback: 'Because drawing waits for the fetch to finish, add 120 ms and 40 ms.',
  },
  general: {
    subjectId: 'general',
    question:
      'You spend 10 minutes learning on Monday, Wednesday, and Friday. How many minutes is that for the week?',
    choices: [
      { id: 'a', label: '20 minutes' },
      { id: 'b', label: '30 minutes' },
      { id: 'c', label: '40 minutes' },
    ],
    correctId: 'b',
    hint: 'Count three sessions of 10 minutes each.',
    correctFeedback: 'Right. Three 10-minute sessions add up to 30 minutes.',
    retryFeedback: 'Count the three days: 10 + 10 + 10 makes 30 minutes.',
  },
}

export function getOnboardingPrompt(subjectId: string | null): OnboardingPrompt {
  const category = resolveCategory(subjectId ?? 'general')
  const direct = BUILTIN_PROMPTS[category.id]
  if (direct) return direct

  return {
    subjectId: category.id,
    question: `You practice ${category.name} for 10 minutes on Monday, Wednesday, and Friday. How many minutes is that?`,
    choices: [
      { id: 'a', label: '20 minutes' },
      { id: 'b', label: '30 minutes' },
      { id: 'c', label: '40 minutes' },
    ],
    correctId: 'b',
    hint: 'Add 10 minutes for each of the three days.',
    correctFeedback: 'Right. Three short sessions add up to 30 minutes.',
    retryFeedback: 'Count the three sessions: 10 + 10 + 10 equals 30 minutes.',
  }
}
