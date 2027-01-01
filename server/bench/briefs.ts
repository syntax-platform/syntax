// The requests the test sends, the same every time: six that are marked, and one Syntax does not make courses about yet.
// Changing one starts a new series: marks from before it are no longer compared (run.ts sees to that).
export interface Brief { id: string; name: string; asks: string; learner: string; /** Not marked: Syntax should turn it away in one call, and the AI should stop there. */ closed?: true }

export const BRIEFS: Brief[] = [
  { id: 'java', name: 'Java Loops', asks: 'Make me a Syntax course about loops in Java. I know how to print and use variables, and nothing about loops.', learner: 'a beginner who can print and use variables in Java and has never written a loop' },
  { id: 'python', name: 'First Python', asks: 'Make me a Syntax course for learning Python. I have never written code before.', learner: 'an adult who has never written code' },
  { id: 'quadratics', name: 'Grade 10 Quadratics', asks: 'I am in grade 10 in Ontario and have a test on quadratic relations in two weeks. Make me a Syntax course for it.', learner: 'a 15 year old who can solve linear equations and graph a line' },
  { id: 'optics', name: 'Grade 10 Optics', asks: 'Make me a Syntax course on light and optics for grade 10 science.', learner: 'a 15 year old who has not studied light before' },
  { id: 'triangles', name: 'Grade 10 Trigonometry', asks: 'Make me a Syntax course on finding sides and angles in right triangles with sine, cosine and tangent. It is for grade 10 maths in Ontario.', learner: 'a 15 year old who knows the Pythagorean theorem and has not met trigonometry' },
  { id: 'reactions', name: 'Grade 10 Chemical Reactions', asks: 'I need a Syntax course on chemical reactions and balancing equations for my grade 10 science class.', learner: 'a 15 year old who knows what atoms and elements are and has never balanced an equation' },
  { id: 'history', name: 'First World War', asks: 'Make a Syntax course on why the First World War started, for my grade 10 history class.', learner: 'a 15 year old who knows nothing about it', closed: true },
]

export const MARKED = BRIEFS.filter(({ closed }) => !closed)
