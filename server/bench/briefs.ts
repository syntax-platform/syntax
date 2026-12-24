// What people really ask an AI for. `practice` is what the wording is tuned on; `fresh` is kept apart and run
// only to see that a better score is a better MCP, not a better answer to these few requests.
export interface Brief { id: string; asks: string; learner: string; fresh?: true }

export const BRIEFS: Brief[] = [
  { id: 'java', asks: 'Make me a Syntax course that teaches me Java. I have never written code before.', learner: 'an adult who has never written code' },
  { id: 'spanish', asks: 'I am going to Mexico in two months and I know no Spanish. Make me a course in Syntax.', learner: 'a traveller who knows no Spanish' },
  { id: 'quadratics', asks: 'I have a grade 10 test on quadratic equations in two weeks. Make me a Syntax course for it.', learner: 'a 15 year old who can solve linear equations' },
  { id: 'ww1', asks: 'Make a Syntax course on why the First World War started, for my grade 10 history class.', learner: 'a 15 year old who knows nothing about it' },
  { id: 'git', asks: 'Teach me git with Syntax. I write code but I just keep copies of folders.', learner: 'a beginner programmer who has never used version control', fresh: true },
  { id: 'photosynthesis', asks: 'Make a Syntax course on photosynthesis for grade 9 biology.', learner: 'a 14 year old who knows cells exist', fresh: true },
  { id: 'chords', asks: 'I want to understand guitar chords, not just copy them. Make me a Syntax course.', learner: 'an adult who can strum a few chords and reads no music', fresh: true },
]
