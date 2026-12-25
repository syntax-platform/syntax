// What people really ask an AI for. `matched` requests each stand beside a course made by the best makers we know of
// (`run.ts --beside`), so they ask for a stretch of the same length. `practice` is what the wording was tuned on, and
// `fresh` is kept apart and run only to see that a better score is a better MCP, not a better answer to a few requests.
export interface Brief {
  id: string
  set: 'matched' | 'practice' | 'fresh'
  asks: string
  learner: string
  /** What the learner says when the AI answers with a question in place of a course, one line for each time. */
  says?: string[]
}

export const BRIEFS: Brief[] = [
  { id: 'python', set: 'matched', asks: 'I have never written any code. Make me a Syntax course that gets me started with Python. Just the first six short lessons for now.', learner: 'an adult who has never written code' },
  { id: 'percentages', set: 'matched', asks: 'I never really understood percentages, like what 40% of something really means or what happens when a price goes up by a percent. Can you make me a Syntax course from the beginning? Six short lessons please.', learner: 'somebody who can multiply and divide, and is unsure with percentages' },
  { id: 'circuits', set: 'matched', asks: 'Make me a Syntax course on how electric circuits work, like why a bulb lights up and what current does. I know nothing about it. The first six short lessons.', learner: 'a curious beginner who knows nothing about electricity' },
  { id: 'probability', set: 'matched', asks: 'Teach me probability with Syntax. I hear things like "70% chance to win" and I want to really get what that means. Start from zero, six short lessons.', learner: 'a beginner who knows what a percentage is' },
  { id: 'logic', set: 'matched', asks: 'I like those puzzles where you get clues and have to work out who came first, second and third, but I am bad at them. Make me a Syntax course that teaches me to solve them. Six short lessons.', learner: 'a beginner at logic puzzles' },
  { id: 'java', set: 'practice', asks: 'Make me a Syntax course that teaches me Java. I have never written code before.', learner: 'an adult who has never written code' },
  { id: 'spanish', set: 'practice', asks: 'I am going to Mexico in two months and I know no Spanish. Make me a course in Syntax.', learner: 'a traveller who knows no Spanish' },
  { id: 'quadratics', set: 'practice', asks: 'I have a grade 10 test on quadratic equations in two weeks. Make me a Syntax course for it.', learner: 'a 15 year old who can solve linear equations' },
  { id: 'ww1', set: 'practice', asks: 'Make a Syntax course on why the First World War started, for my grade 10 history class.', learner: 'a 15 year old who knows nothing about it' },
  { id: 'git', set: 'fresh', asks: 'Teach me git with Syntax. I write code but I just keep copies of folders.', learner: 'a beginner programmer who has never used version control' },
  { id: 'photosynthesis', set: 'fresh', asks: 'Make a Syntax course on photosynthesis for grade 9 biology.', learner: 'a 14 year old who knows cells exist' },
  { id: 'chords', set: 'fresh', asks: 'I want to understand guitar chords, not just copy them. Make me a Syntax course.', learner: 'an adult who can strum a few chords and reads no music' },
]
